//! What a node draws, in the space of the node.

use takumi_core::paint_tree::{
    Drawable, LineCapName, LineJoinName, NodeKind, Paint as TakumiPaint, ShadowSide, Shape,
    Stroke as TakumiStroke, TextRun,
};

use super::{
    Glyph, Painter,
    shapes::{blend_mode, color, run_matrix, run_scale, run_start},
};
use crate::skia::{BlendMode, Layer, LineCap, LineJoin, Matrix, Paint, Path, Point, Stroke};

impl Painter<'_, '_> {
    pub(super) fn draw(&mut self, node: usize, drawable: &Drawable) {
        self.canvas.save();
        match drawable {
            Drawable::Fill { shape, paint, blend_mode: blend, clips, .. } => {
                self.clip(clips);
                match blend.as_deref().map(blend_mode) {
                    None => self.fill(&shape.into(), paint, &Paint::default()),
                    // Some modes also change what is there where nothing is drawn, but only in it.
                    Some(blend) => {
                        let shape = Path::from(shape);
                        self.canvas.clip(&shape);
                        self.canvas.begin_layer(&Layer { blend, ..Layer::default() });
                        self.fill(&Path::rect(&shape.bounds()), paint, &Paint::default());
                        self.canvas.restore();
                    }
                }
            }
            Drawable::Stroke { shape, stroke, paint, clips, .. } => {
                self.clip(clips);
                let how = Paint { stroke: stroke.into(), ..Paint::default() };
                self.fill(&shape.into(), paint, &how);
            }
            Drawable::Shadow {
                shape,
                stroke,
                offset,
                blur,
                color: shadow,
                visible,
                region,
                ..
            } => {
                match visible {
                    ShadowSide::Outside => self.canvas.clip_out(&region.into()),
                    ShadowSide::Inside => self.canvas.clip(&region.into()),
                }
                self.canvas.concat(&Matrix::translation(offset.x, offset.y));
                let stroke = stroke.as_ref().map(Stroke::from).unwrap_or_default();
                let paint = Paint { stroke, blur: *blur, ..color(*shadow, 1.0).into() };
                self.canvas.draw(&shape.into(), &paint);
            }
            Drawable::Glyphs { run: index, paint, offset, blur, stroke, .. } => {
                if let NodeKind::Text { runs, .. } = &self.node(node).kind {
                    let run = &runs[*index];
                    self.canvas.concat(&Matrix::translation(offset.x, offset.y));
                    self.canvas.concat(&run_matrix(run));
                    let glyphs = self.glyphs(node, *index, run);
                    let blur = blur / run_scale(run);
                    let glyphs: Vec<_> = match stroke {
                        None => glyphs.iter().map(Glyph::filled).collect(),
                        Some(stroke) => {
                            let (stroke, matrix) = (stroke.into(), self.canvas.matrix());
                            glyphs.iter().map(|glyph| glyph.stroked(&stroke, &matrix)).collect()
                        }
                    };
                    self.draw_glyphs(&glyphs, paint, &Paint { blur, ..Paint::default() });
                }
            }
            Drawable::Image { image, rect, clip, sampling, .. } => {
                let to = (*rect).into();
                match clip {
                    Some(shape) => self.fill_with_picture(&shape.into(), image, &to, *sampling),
                    None => self.draw_picture(image, &to, *sampling),
                }
            }
            Drawable::Masked { mask, content, .. } => {
                let bounds = self.drawn(node, drawable);
                self.canvas.begin_layer(&Layer { bounds, ..Layer::default() });
                self.draw_all(node, content);
                self.canvas.begin_layer(&Layer { blend: BlendMode::DstIn, ..Layer::default() });
                self.draw_all(node, mask);
                self.canvas.restore();
                self.canvas.restore();
            }
            Drawable::Group { opacity, drawables } => {
                let (opacity, bounds) = (*opacity, self.drawn(node, drawable));
                self.canvas.begin_layer(&Layer { bounds, opacity, ..Layer::default() });
                self.draw_all(node, drawables);
                self.canvas.restore();
            }
        }
        self.canvas.restore();
    }

    fn draw_all(&mut self, node: usize, drawables: &[Drawable]) {
        for drawable in drawables {
            self.draw(node, drawable);
        }
    }

    fn clip(&mut self, shapes: &[Shape]) {
        for shape in shapes {
            self.canvas.clip(&shape.into());
        }
    }

    /// The glyphs of a run, where the run is in its node but for its own scale.
    pub(super) fn glyphs(&self, node: usize, index: usize, run: &TextRun) -> Vec<Glyph> {
        let start = run_start(run);

        (self.tree.glyphs(node, index))
            .map(|(outline, at)| {
                Glyph::new(run, outline, Point::new(start.x + at.x, start.y + at.y))
            })
            .collect()
    }

    fn draw_glyphs(&mut self, glyphs: &[Path], paint: &TakumiPaint, how: &Paint) {
        if how.blur > 0.0 {
            // The glyphs of a shadow blur into each other rather than over each other.
            self.fill(&Path::merged(glyphs.iter().cloned()), paint, how);
        } else {
            // One by one, as Chrome does: where two overlap, half-transparent text is darker.
            for glyph in glyphs {
                self.fill(glyph, paint, how);
            }
        }
    }
}

impl From<&TakumiStroke> for Stroke {
    fn from(stroke: &TakumiStroke) -> Self {
        Self {
            width: stroke.width,
            cap: match stroke.cap {
                LineCapName::Butt => LineCap::Butt,
                LineCapName::Round => LineCap::Round,
            },
            join: match stroke.join {
                LineJoinName::Miter => LineJoin::Miter,
                LineJoinName::Round => LineJoin::Round,
                LineJoinName::Bevel => LineJoin::Bevel,
            },
            dash: stroke.dash.clone().unwrap_or_default(),
            ..Self::default()
        }
    }
}
