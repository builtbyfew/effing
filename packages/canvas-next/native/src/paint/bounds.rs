//! How far the drawing of a group reaches, so that its layer needn't be as large as the canvas.

use takumi_core::paint_tree::{Drawable, NodeKind, PaintStep};

use super::{Painter, drawables, matrix};
use crate::skia::{Path, Point, Rect};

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
                    let node = self.node(node);
                    for drawable in drawables(node, part) {
                        let drawn = drawn(drawable, &node.kind)?;
                        // One more pixel, for smooth edges.
                        let drawn = matrix(&node.transform).map_rect(&drawn).outset(1.0);
                        bounds = bounds.union(drawn);
                    }
                }
                _ => {}
            }
            if let PaintStep::BeginGroup { node } = *step
                && let NodeKind::Box { effects: Some(effects), .. } = &self.node(node).kind
                && !effects.filters.is_empty()
            {
                return None;
            }
        }

        (bounds.right > bounds.left).then_some(bounds)
    }
}

/// What a drawable covers in the space of its node.
fn drawn(drawable: &Drawable, node: &NodeKind) -> Option<Rect> {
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
        // An SVG can draw outside its own box.
        Drawable::Image { image, rect, clip, .. } => {
            (image.picture.is_none() || clip.is_some()).then(|| (*rect).into())
        }
        Drawable::Glyphs { run, offset, blur, stroke, .. } => {
            let NodeKind::Text { runs, .. } = node else { return None };
            let run = runs.get(*run).filter(|run| run.transform.is_none())?;
            // Hardly any glyph reaches further from its line than another of these.
            let line = Rect::sized(run.x, run.y - run.ascent, run.width, run.ascent + run.descent);
            let stroke = stroke.as_ref().map_or(0.0, |stroke| 2.0 * stroke.width);
            let reach = run.font_size + BLUR_REACH * blur + stroke;

            Some(line.outset(reach).offset(Point::from(*offset)))
        }
        Drawable::Masked { content, .. } | Drawable::Group { drawables: content, .. } => {
            content.iter().try_fold(Rect::NOTHING, |all, one| Some(all.union(drawn(one, node)?)))
        }
    }
}
