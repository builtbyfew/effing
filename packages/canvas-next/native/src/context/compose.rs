//! How a drawing gets on the canvas: with its shadow, through the filter, and mixed with what is
//! already there.

use cxx::SharedPtr;
use takumi_core::paint_tree::PaintTree;

use super::{Context, state::State};
use crate::{
    fonts::Fonts,
    image::{Picture, Pictures},
    paint::paint,
    skia::{BlendMode, Canvas, Color, Filter, Layer, Matrix, Paint, Path, Rect, Sampling},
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

    /// What it can cover on the canvas, or an empty rectangle when that isn't known.
    fn bounds(&self, matrix: &Matrix) -> Rect {
        let covered = match self {
            Self::Paths(paths, paint) => (paths.iter().map(Path::bounds))
                .fold(Rect::NOTHING, Rect::union)
                .outset(paint.stroke.reach()),
            Self::Picture { to, .. } => *to,
            Self::Tree(..) => Rect::NOTHING,
        };
        if covered == Rect::NOTHING || !matrix.is_affine() {
            return Rect::default();
        }
        // The smooth edges are another pixel.
        matrix.map_rect(&covered).outset(1.0)
    }

    /// The outline of a drawing that is all of one colour, and how opaque it is.
    fn silhouette(&self, matrix: &Matrix) -> Option<(Path, f32)> {
        let Self::Paths(paths, paint) = self else { return None };

        paint.shader.is_null().then(|| {
            let outlines = paths.iter().map(|path| match &paint.stroke {
                stroke if stroke.width > 0.0 => path.stroked(stroke, matrix),
                _ => path.clone(),
            });
            (Path::merged(outlines), paint.color.a)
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

        let bounds = drawing.bounds(&canvas.matrix());
        let everywhere = reaches_everything(blend);

        // The drawing by itself, so that a filter and the blending see all of it at once.
        let through = |canvas: &mut Canvas, filter: SharedPtr<Filter>| {
            let bounds = if everywhere { Rect::default() } else { bounds };
            on_layer(canvas, &Layer { bounds, blend, filter, ..Layer::default() }, |canvas| {
                drawing.draw(canvas, *alpha, BlendMode::SrcOver, fonts);
            });
        };

        if everywhere {
            // What the shadow does to the rest of the canvas comes before what the drawing does.
            if shadow.is_visible() {
                through(canvas, shadow.filter(true, filter));
            }
            through(canvas, filter.clone());
        } else if !filter.is_null() {
            let shadowed = shadow.is_visible().then(|| shadow.filter(false, filter));
            through(canvas, shadowed.unwrap_or_else(|| filter.clone()));
        } else {
            if shadow.is_visible() {
                match drawing.silhouette(&canvas.matrix()) {
                    Some((outline, opacity)) => {
                        draw_shadow(canvas, state, outline, opacity * alpha);
                    }
                    None => through(canvas, shadow.filter(true, filter)),
                }
            }
            drawing.draw(canvas, *alpha, blend, fonts);
        }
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
