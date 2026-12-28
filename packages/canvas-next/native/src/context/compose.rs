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
    Paths(Vec<Path>, Paint),
    /// Drawings that each mix with what is already there.
    Parts(Vec<Self>),
    /// Drawings over each other that mix with what is already there as one, and how opaque it is.
    Group(Vec<Self>, f32),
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
                for path in paths {
                    canvas.draw(path, &paint);
                }
            }
            Self::Parts(parts) => {
                for part in parts {
                    part.draw(canvas, opacity, blend, fonts);
                }
            }
            Self::Group(drawings, own) => {
                let opacity = opacity * own;
                let bounds = self.covered();
                as_one(canvas, &Layer { bounds, opacity, blend, ..Layer::default() }, |canvas| {
                    for drawing in drawings {
                        drawing.draw(canvas, 1.0, BlendMode::SrcOver, fonts);
                    }
                });
            }
            Self::Picture { picture, from, to, sampling } => {
                let paint = Paint { blend, ..Color::BLACK.faded(opacity).into() };
                picture.draw(canvas, [from, to], *sampling, &paint, fonts);
            }
            Self::Tree(tree, pictures) => {
                as_one(canvas, &Layer { opacity, blend, ..Layer::default() }, |canvas| {
                    paint(canvas, tree, pictures);
                });
            }
        }
    }

    /// What it can cover on the canvas, or an empty rectangle when that isn't known.
    fn bounds(&self, matrix: &Matrix) -> Rect {
        let covered = self.covered();
        if covered == Rect::NOTHING || !matrix.is_affine() {
            return Rect::default();
        }
        // The smooth edges are another pixel.
        matrix.map_rect(&covered).outset(1.0)
    }

    /// The same before the matrix, or `Rect::NOTHING`.
    fn covered(&self) -> Rect {
        match self {
            Self::Paths(paths, paint) => (paths.iter().map(Path::bounds))
                .fold(Rect::NOTHING, Rect::union)
                .outset(paint.stroke.reach()),
            Self::Parts(drawings) | Self::Group(drawings, _) => {
                drawings.iter().map(Self::covered).fold(Rect::NOTHING, Rect::union)
            }
            Self::Picture { to, .. } => *to,
            Self::Tree(..) => Rect::NOTHING,
        }
    }

    /// The outline of a drawing that is all of one colour, and how opaque it is.
    fn silhouette(&self, matrix: &Matrix) -> Option<(Path, f32)> {
        let (paths, paint) = match self {
            Self::Paths(paths, paint) => (paths, paint),
            Self::Parts(parts) => {
                return match &parts[..] {
                    [] => Some((Path::new(), 0.0)),
                    [part] => part.silhouette(matrix),
                    _ => None,
                };
            }
            _ => return None,
        };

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
        // Nothing can be seen of it, and a browser leaves the canvas as it is.
        if self.path.frozen {
            return;
        }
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

        if everywhere || !filter.is_null() {
            // What the shadow does to the canvas comes before what the drawing does.
            if shadow.is_visible() {
                through(canvas, shadow.alone(filter));
            }
            through(canvas, filter.clone());
            return;
        }
        if shadow.is_visible() {
            match drawing.silhouette(&canvas.matrix()) {
                Some((outline, opacity)) => draw_shadow(canvas, state, outline, opacity * alpha),
                None => through(canvas, shadow.alone(filter)),
            }
        }
        drawing.draw(canvas, *alpha, blend, fonts);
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

/// Draws on a layer, or right away when that is the same.
fn as_one(canvas: &mut Canvas, layer: &Layer, draw: impl FnOnce(&mut Canvas)) {
    if layer.opacity == 1.0 && layer.blend == BlendMode::SrcOver {
        return draw(canvas);
    }
    canvas.begin_layer(layer);
    draw(canvas);
    canvas.restore();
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
