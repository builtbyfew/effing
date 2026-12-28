//! How far the drawing of a group reaches, so that its layer needn't be as large as the canvas.

use takumi_core::paint_tree::{Drawable, NodeKind, PaintStep};

use super::{Painter, drawables, matrix, run_matrix};
use crate::skia::{Path, Rect};

/// Past this many standard deviations there is nothing left of a blur.
const BLUR_REACH: f32 = 3.0;

impl Painter<'_, '_> {
    /// What the steps up to the end of their group can touch, in the space of the paint tree.
    /// `None` when that isn't easily said.
    pub(super) fn bounds(&self, steps: &[PaintStep]) -> Option<Rect> {
        let mut depth = 0;
        let mut bounds = Rect::NOTHING;

        for step in steps {
            match *step {
                PaintStep::BeginGroup { .. } => depth += 1,
                PaintStep::EndGroup { .. } if depth == 0 => break,
                PaintStep::EndGroup { .. } => depth -= 1,
                PaintStep::Draw { node, part } => {
                    let place = matrix(&self.node(node).transform);
                    for drawable in drawables(self.node(node), part) {
                        let drawn = self.drawn(node, drawable)?;
                        if drawn != Rect::NOTHING {
                            // One more pixel, for smooth edges.
                            bounds = bounds.union(place.map_rect(&drawn).outset(1.0));
                        }
                    }
                }
                _ => {}
            }
            if let PaintStep::BeginGroup { node } = *step
                && let NodeKind::Box { effects: Some(effects), .. } = &self.node(node).kind
                && !(effects.filters.is_empty() && effects.backdrop_filters.is_empty())
            {
                return None;
            }
        }

        (bounds.right > bounds.left).then_some(bounds)
    }

    /// What a drawable covers in the space of its node.
    fn drawn(&self, node: usize, drawable: &Drawable) -> Option<Rect> {
        match drawable {
            Drawable::Fill { shape, .. } => Some(Path::from(shape).bounds()),
            Drawable::Stroke { shape, stroke, .. } => {
                Some(Path::from(shape).bounds().outset(stroke.width))
            }
            Drawable::Shadow { shape, stroke, offset, blur, .. } => {
                let stroke = stroke.as_ref().map_or(0.0, |stroke| stroke.width);
                let reach = BLUR_REACH * blur + stroke;
                Some(Path::from(shape).bounds().outset(reach).offset((*offset).into()))
            }
            Drawable::Image { image, rect, .. } if image.picture.is_none() => Some((*rect).into()),
            // An SVG can draw outside its own box.
            Drawable::Image { clip, .. } => clip.as_ref().map(|clip| Path::from(clip).bounds()),
            Drawable::Glyphs { run: index, offset, blur, stroke, .. } => {
                let NodeKind::Text { runs, .. } = &self.node(node).kind else { return None };
                let run = &runs[*index];
                let glyphs = self.glyphs(node, *index, run);
                let letters = glyphs.iter().map(|glyph| glyph.filled().bounds());
                // The points of a stroke reach further than its sides.
                let stroke = stroke.as_ref().map_or(0.0, |stroke| 2.0 * stroke.width);
                let drawn = letters.fold(Rect::NOTHING, Rect::union);

                Some(if drawn == Rect::NOTHING {
                    drawn
                } else {
                    (run_matrix(run).map_rect(&drawn.outset(stroke)))
                        .outset(BLUR_REACH * blur)
                        .offset((*offset).into())
                })
            }
            Drawable::Masked { content, .. } | Drawable::Group { drawables: content, .. } => {
                (content.iter())
                    .try_fold(Rect::NOTHING, |all, one| Some(all.union(self.drawn(node, one)?)))
            }
        }
    }
}
