//! How a drawing gets on the canvas: with its shadow, through the filter, and mixed with what is
//! already there.

use cxx::SharedPtr;
use takumi_core::paint_tree::PaintTree;

use super::{Context, state::State};
use crate::{
    fonts::Fonts,
    image::Picture,
    jsx::Pictures,
    paint::paint,
    skia::{BlendMode, Canvas, Color, Layer, Matrix, Paint, Path, Rect, Sampling},
};

pub enum Drawing<'a> {
    /// Paths that are drawn one by one.
    Paths(&'a [Path], Paint),
    /// The part `from` of a picture.
    Picture { picture: &'a Picture, from: Rect, to: Rect, sampling: Sampling },
    /// JSX that is laid out.
    Tree(&'a PaintTree, &'a Pictures),
}

impl Drawing<'_> {
    fn draw(&self, canvas: &mut Canvas, opacity: f32, blend: BlendMode, fonts: &Fonts) {
        match self {
            Self::Paths(paths, paint) => {
                let color = paint.color.faded(opacity);
                let paint = Paint { color, blend, ..paint.clone() };
                for path in *paths {
                    canvas.draw(path, &paint);
                }
            }
            Self::Picture { picture, from, to, sampling } => {
                let paint = Paint { blend, ..Color::BLACK.faded(opacity).into() };
                picture.draw(canvas, [from, to], *sampling, &paint, fonts);
            }
            Self::Tree(tree, pictures) => {
                let plain = opacity == 1.0 && blend == BlendMode::SrcOver;
                if !plain {
                    canvas.begin_layer(&Layer { opacity, blend, ..Layer::default() });
                }
                paint(canvas, tree, pictures);
                if !plain {
                    canvas.restore();
                }
            }
        }
    }

    /// The outline of a drawing that is all of one colour, and how opaque it is.
    fn silhouette(&self) -> Option<(Path, f32)> {
        let Self::Paths(paths, paint) = self else { return None };

        paint.shader.is_null().then(|| {
            let mut outline = Path::new();
            for path in *paths {
                if paint.stroke.width > 0.0 {
                    outline.add(&path.stroked(&paint.stroke), &Matrix::IDENTITY);
                } else {
                    outline.add(path, &Matrix::IDENTITY);
                }
            }
            (outline, paint.color.a)
        })
    }
}

impl Context {
    pub(super) fn compose(&mut self, drawing: &Drawing) {
        let Self { surface, states, fonts, .. } = self;
        let canvas = &mut surface.canvas();
        let state = states.last().expect("the current state is always there");
        let State { alpha, blend, shadow, filter: (_, filter), .. } = state;
        let blend = *blend;

        if filter.is_null() && !reaches_everything(blend) {
            if shadow.is_visible() {
                if let Some((outline, opacity)) = drawing.silhouette() {
                    draw_shadow(canvas, state, outline, opacity * alpha);
                } else {
                    let filter = shadow.filter(true, &SharedPtr::null());
                    on_layer(canvas, &Layer { blend, filter, ..Layer::default() }, |canvas| {
                        drawing.draw(canvas, *alpha, BlendMode::SrcOver, fonts);
                    });
                }
            }
            drawing.draw(canvas, *alpha, blend, fonts);
            return;
        }

        // First the drawing by itself, so that the filter and the blending see all of it.
        let mut filter = filter.clone();
        if shadow.is_visible() {
            filter = shadow.filter(false, &filter);
        }
        on_layer(canvas, &Layer { blend, filter, ..Layer::default() }, |canvas| {
            drawing.draw(canvas, *alpha, BlendMode::SrcOver, fonts);
        });
    }
}

/// Whether a mode also changes the canvas where nothing is drawn.
fn reaches_everything(blend: BlendMode) -> bool {
    matches!(
        blend,
        BlendMode::Src
            | BlendMode::SrcIn
            | BlendMode::SrcOut
            | BlendMode::DstIn
            | BlendMode::DstATop
    )
}

/// Draws on a layer whose filter works in pixels of the canvas, whatever its matrix is.
fn on_layer(canvas: &mut Canvas, layer: &Layer, draw: impl FnOnce(&mut Canvas)) {
    let matrix = canvas.matrix();

    canvas.save();
    canvas.set_matrix(&Matrix::IDENTITY);
    canvas.begin_layer(layer);
    canvas.set_matrix(&matrix);
    draw(canvas);
    canvas.restore();
    canvas.restore();
}

/// The shadow of what is all of one colour: its outline again, blurred. Much faster than a filter.
fn draw_shadow(canvas: &mut Canvas, state: &State, mut outline: Path, opacity: f32) {
    let shadow = &state.shadow;
    let matrix = canvas.matrix();
    outline.transform(&matrix);
    outline.offset(shadow.offset);

    canvas.save();
    canvas.set_matrix(&Matrix::IDENTITY);
    canvas.draw(
        &outline,
        &Paint {
            color: Color::from(shadow.color).faded(opacity),
            blend: state.blend,
            blur: shadow.deviation(),
            ..Paint::default()
        },
    );
    canvas.restore();
}
