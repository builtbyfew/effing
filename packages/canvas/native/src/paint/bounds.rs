//! How far the drawing of a group reaches, so that its layer needn't be as large as the canvas:
//! clearing a layer and putting it on the canvas often takes longer than what is drawn on it.

use std::slice::Iter;

use takumi_core::{
    geometry::Size,
    paint_tree::{Drawable, NodeKind, PaintFilter, PaintStep},
};

use super::{Painter, drawables, fills::stretched, matrix, run_matrix, svg};
use crate::skia::{Matrix, Path, Point, Rect};

/// Past this many standard deviations there is nothing left of a blur.
const BLUR_REACH: f32 = 3.0;

impl Painter<'_, '_> {
    /// What the steps up to the end of their group can touch, in the space of the paint tree.
    pub(super) fn bounds(&self, steps: &[PaintStep]) -> Rect {
        self.touched(&mut steps.iter())
    }

    fn touched(&self, steps: &mut Iter<PaintStep>) -> Rect {
        let mut bounds = Rect::NOTHING;

        while let Some(step) = steps.next() {
            let drawn = match *step {
                PaintStep::EndGroup { .. } | PaintStep::EndClip { .. } => break,
                PaintStep::BeginGroup { node } => {
                    let content = self.touched(steps);
                    self.group_bounds(node, &content)
                }
                PaintStep::Draw { node, part } => {
                    let drawn = self.all_drawn(node, drawables(self.node(node), part));
                    // One more pixel, for smooth edges.
                    matrix(&self.node(node).transform).map_rect(&drawn).outset(1.0)
                }
                PaintStep::BeginClip { node } => {
                    let content = self.touched(steps);
                    match &self.node(node).kind {
                        NodeKind::Box { overflow_clip: Some(clip), .. } => {
                            let clip = Path::from(clip).bounds();
                            let place = matrix(&self.node(node).transform);
                            // One more here too.
                            content.intersection(place.map_rect(&clip).outset(1.0))
                        }
                        _ => content,
                    }
                }
            };
            bounds = bounds.union(drawn);
        }
        bounds
    }

    /// What a group touches whose steps touch `content`: its filters can reach further, and a
    /// filter for what is below the box draws all of the box.
    pub(super) fn group_bounds(&self, node: usize, content: &Rect) -> Rect {
        let Some(effects) = self.effects(node) else { return *content };
        let place = matrix(&self.node(node).transform);
        let mut bounds = *content;

        if !effects.filters.is_empty() {
            bounds = place.map_rect(&filtered(&effects.filters, inside(&place, content)));
        }
        if let Some(clip) = &effects.backdrop_clip {
            bounds = bounds.union(place.map_rect(&Path::from(clip).bounds()).outset(1.0));
        }
        bounds
    }

    fn all_drawn(&self, node: usize, drawables: &[Drawable]) -> Rect {
        drawables.iter().map(|one| self.drawn(node, one)).fold(Rect::NOTHING, Rect::union)
    }

    /// What a drawable covers in the space of its node.
    pub(super) fn drawn(&self, node: usize, drawable: &Drawable) -> Rect {
        match drawable {
            Drawable::Fill { shape, .. } => Path::from(shape).bounds(),
            Drawable::Stroke { shape, stroke, .. } => {
                Path::from(shape).bounds().outset(stroke.width)
            }
            Drawable::Shadow { shape, stroke, offset, blur, .. } => {
                let stroke = stroke.as_ref().map_or(0.0, |stroke| stroke.width);
                let reach = BLUR_REACH * blur + stroke;
                Path::from(shape).bounds().outset(reach).offset((*offset).into())
            }
            Drawable::Image { image, rect, clip, .. } => {
                let to = (*rect).into();
                // An SVG can draw outside its own box.
                let drawn = image.picture.as_ref().map_or(to, |svg| {
                    let Size { width, height } = svg.viewport();
                    stretched(Point::new(width, height), &to).map_rect(&svg::bounds(svg.ops()))
                });
                match clip {
                    Some(clip) => drawn.intersection(Path::from(clip).bounds()),
                    None => drawn,
                }
            }
            Drawable::Glyphs { run: index, offset, blur, stroke, .. } => {
                let NodeKind::Text { runs, .. } = &self.node(node).kind else {
                    return Rect::NOTHING;
                };
                let run = &runs[*index];
                let glyphs = self.glyphs(node, *index, run);
                let letters = glyphs.iter().map(|glyph| glyph.filled().bounds());
                // The points of a stroke reach further than its sides.
                let stroke = stroke.as_ref().map_or(0.0, |stroke| 2.0 * stroke.width);
                let drawn = letters.fold(Rect::NOTHING, Rect::union).outset(stroke);

                (run_matrix(run).map_rect(&drawn))
                    .outset(BLUR_REACH * blur)
                    .offset((*offset).into())
            }
            Drawable::Masked { content, .. } | Drawable::Group { drawables: content, .. } => {
                self.all_drawn(node, content)
            }
        }
    }
}

/// `bounds` in the space of a box that is at `place`. Nothing can be seen of a box that is so flat
/// that there is no way back.
pub(super) fn inside(place: &Matrix, bounds: &Rect) -> Rect {
    place.inverse().map_or(Rect::NOTHING, |back| back.map_rect(bounds))
}

/// What a list of CSS filters can make of something in `bounds`.
fn filtered(filters: &[PaintFilter], bounds: Rect) -> Rect {
    filters.iter().fold(bounds, |bounds, filter| match filter {
        PaintFilter::Blur { radius } => bounds.outset(BLUR_REACH * radius),
        PaintFilter::DropShadow { offset, blur, .. } => {
            bounds.union(bounds.outset(BLUR_REACH * blur).offset((*offset).into()))
        }
        PaintFilter::ColorMatrix { .. } | PaintFilter::Unsupported { .. } => bounds,
    })
}
