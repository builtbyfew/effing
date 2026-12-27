//! Paths: `Path2D`, and the methods that a context has in common with it.

use std::f32::consts::TAU;

use napi::{Either, Result, bindgen_prelude::ClassInstance};
use napi_derive::napi;

use super::transform::MatrixInit;
use crate::{
    error,
    skia::{Ellipse, FillRule, Matrix, Path, Point, Rect},
};

#[napi]
#[derive(Clone, Default)]
pub struct Path2D {
    pub(super) path: CanvasPath,
}

#[napi]
impl Path2D {
    /// An empty path, a copy of another, or what SVG path data draws.
    #[napi(constructor)]
    pub fn new(from: Option<Either<ClassInstance<Path2D>, String>>) -> Result<Self> {
        let path = match from {
            None => Path::new(),
            Some(Either::A(other)) => other.path.path.clone(),
            Some(Either::B(data)) => Path::from_svg(&data)
                .ok_or_else(|| error(format!("This isn't SVG path data: {data:?}")))?,
        };
        Ok(Self { path: CanvasPath { path, frozen: false } })
    }

    #[napi]
    pub fn add_path(&mut self, other: &Path2D, matrix: Option<MatrixInit>) {
        let matrix = matrix.map_or(Some(Matrix::IDENTITY), |matrix| matrix.read());
        if let Some(matrix) = matrix {
            self.path.path.add(&other.path.path, &matrix);
        }
    }
}

/// `value` as a fill rule: `nonzero` when it is left out.
pub fn fill_rule(value: Option<&str>) -> Result<FillRule> {
    match value {
        None | Some("nonzero") => Ok(FillRule::NonZero),
        Some("evenodd") => Ok(FillRule::EvenOdd),
        Some(other) => Err(error(format!("There is no fill rule {other:?}"))),
    }
}

/// The numbers as Skia takes them, or `None` when one of them isn't finite. As in a browser, a
/// call with such a number does nothing.
pub fn finite<const N: usize>(numbers: [f64; N]) -> Option<[f32; N]> {
    numbers.iter().all(|number| number.is_finite()).then(|| numbers.map(|number| number as f32))
}

/// The rectangle from a corner that may be any of its four.
pub fn rect([x, y, width, height]: [f32; 4]) -> Rect {
    Rect {
        left: x.min(x + width),
        top: y.min(y + height),
        right: x.max(x + width),
        bottom: y.max(y + height),
    }
}

/// How round a corner is: across and down.
#[napi(object)]
#[derive(Clone, Copy)]
pub struct CornerRadius {
    pub x: Option<f64>,
    pub y: Option<f64>,
}

pub type Corner = Either<f64, CornerRadius>;

/// The radii that `roundRect` takes: a list of up to four as CSS's `border-radius` has it, or one.
/// The list comes first, as it is an object too.
pub type Corners = Either<Vec<Corner>, Corner>;

/// The radii of the four corners, clockwise from the first, each across and down.
pub fn corners(radii: Option<Corners>) -> Result<[[f64; 2]; 4]> {
    let radii = match radii {
        None => vec![Either::A(0.0)],
        Some(Either::A(radii)) => radii,
        Some(Either::B(radius)) => vec![radius],
    };
    let order = match radii.len() {
        1 => [0, 0, 0, 0],
        2 => [0, 1, 0, 1],
        3 => [0, 1, 2, 1],
        4 => [0, 1, 2, 3],
        n => return Err(error(format!("roundRect takes 1 to 4 radii, not {n}"))),
    };

    Ok(order.map(|i| match radii[i] {
        Either::A(radius) => [radius, radius],
        Either::B(CornerRadius { x, y }) => [x.unwrap_or(0.0), y.unwrap_or(0.0)],
    }))
}

/// Gives a class the methods of [`CanvasPath`], on its `path`.
macro_rules! canvas_path {
    ($class:ident) => {
        #[napi]
        impl $class {
            #[napi]
            pub fn move_to(&mut self, x: f64, y: f64) {
                self.path.move_to([x, y]);
            }

            #[napi]
            pub fn line_to(&mut self, x: f64, y: f64) {
                self.path.line_to([x, y]);
            }

            #[napi]
            pub fn quadratic_curve_to(&mut self, x1: f64, y1: f64, x: f64, y: f64) {
                self.path.quadratic_curve_to([x1, y1, x, y]);
            }

            #[napi]
            pub fn bezier_curve_to(&mut self, x1: f64, y1: f64, x2: f64, y2: f64, x: f64, y: f64) {
                self.path.bezier_curve_to([x1, y1, x2, y2, x, y]);
            }

            #[napi]
            pub fn arc_to(
                &mut self,
                x1: f64,
                y1: f64,
                x2: f64,
                y2: f64,
                radius: f64,
            ) -> Result<()> {
                self.path.arc_to([x1, y1, x2, y2, radius])
            }

            #[napi]
            pub fn arc(
                &mut self,
                x: f64,
                y: f64,
                radius: f64,
                start: f64,
                end: f64,
                counterclockwise: Option<bool>,
            ) -> Result<()> {
                let ellipse = [x, y, radius, radius, 0.0];
                let back = counterclockwise.unwrap_or(false);
                self.path.ellipse(ellipse, [start, end], back)
            }

            #[napi]
            #[allow(clippy::too_many_arguments)]
            pub fn ellipse(
                &mut self,
                x: f64,
                y: f64,
                radius_x: f64,
                radius_y: f64,
                rotation: f64,
                start: f64,
                end: f64,
                counterclockwise: Option<bool>,
            ) -> Result<()> {
                let ellipse = [x, y, radius_x, radius_y, rotation];
                let back = counterclockwise.unwrap_or(false);
                self.path.ellipse(ellipse, [start, end], back)
            }

            #[napi]
            pub fn rect(&mut self, x: f64, y: f64, width: f64, height: f64) {
                self.path.rect([x, y, width, height]);
            }

            #[napi(ts_args_type = "x: number, y: number, width: number, height: number, radii?: number | CornerRadius | Array<number | CornerRadius>")]
            pub fn round_rect(
                &mut self,
                x: f64,
                y: f64,
                width: f64,
                height: f64,
                radii: Option<Corners>,
            ) -> Result<()> {
                self.path.round_rect([x, y, width, height], corners(radii)?)
            }

            #[napi]
            pub fn close_path(&mut self) {
                self.path.close();
            }
        }
    };
}
pub(super) use canvas_path;

canvas_path!(Path2D);

/// A path as the methods of `CanvasPath` build it: like `skia::Path`, but with the rules of the web.
#[derive(Clone, Default)]
pub struct CanvasPath {
    pub path: Path,
    /// Whether it takes no points now, which is so for a context whose matrix flattens everything.
    pub frozen: bool,
}

impl CanvasPath {
    pub fn move_to(&mut self, to: [f64; 2]) {
        if let Some([x, y]) = self.points(to) {
            self.path.move_to(Point::new(x, y));
        }
    }

    pub fn line_to(&mut self, to: [f64; 2]) {
        if let Some([x, y]) = self.points(to) {
            let to = Point::new(x, y);
            self.start_at(to);
            self.path.line_to(to);
        }
    }

    pub fn quadratic_curve_to(&mut self, points: [f64; 4]) {
        if let Some([x1, y1, x, y]) = self.points(points) {
            let control = Point::new(x1, y1);
            self.start_at(control);
            self.path.quad_to(control, Point::new(x, y));
        }
    }

    pub fn bezier_curve_to(&mut self, points: [f64; 6]) {
        if let Some([x1, y1, x2, y2, x, y]) = self.points(points) {
            let control = Point::new(x1, y1);
            self.start_at(control);
            self.path.cubic_to(control, Point::new(x2, y2), Point::new(x, y));
        }
    }

    pub fn arc_to(&mut self, numbers: [f64; 5]) -> Result<()> {
        let Some([x1, y1, x2, y2, radius]) = self.points(numbers) else { return Ok(()) };
        not_negative(radius)?;

        let corner = Point::new(x1, y1);
        self.start_at(corner);
        self.path.arc_to(corner, Point::new(x2, y2), radius);
        Ok(())
    }

    /// Part of the ellipse `[x, y, radius_x, radius_y, rotation]`, with the angles in radians.
    pub fn ellipse(&mut self, ellipse: [f64; 5], angles: [f64; 2], back: bool) -> Result<()> {
        let Some([x, y, radius_x, radius_y, rotation]) = self.points(ellipse) else {
            return Ok(());
        };
        let Some([start, _]) = finite(angles) else { return Ok(()) };
        not_negative(radius_x)?;
        not_negative(radius_y)?;

        let ellipse = Ellipse {
            center: Point::new(x, y),
            radii: Point::new(radius_x, radius_y),
            rotation: rotation.to_degrees(),
        };
        self.path.add_arc(&ellipse, start.to_degrees(), sweep(angles, back).to_degrees());
        Ok(())
    }

    pub fn rect(&mut self, numbers: [f64; 4]) {
        let Some([x, y, width, height]) = self.points(numbers) else { return };

        // By its corners, since the direction it goes round in counts for the fill rule.
        self.path.move_to(Point::new(x, y));
        self.path.line_to(Point::new(x + width, y));
        self.path.line_to(Point::new(x + width, y + height));
        self.path.line_to(Point::new(x, y + height));
        self.path.close();
    }

    /// The radii go clockwise from the corner at `x`, `y`. It starts at the top left, whichever
    /// corner that is, and so does what is drawn after it. Without a width or height it is `rect`.
    pub fn round_rect(&mut self, numbers: [f64; 4], radii: [[f64; 2]; 4]) -> Result<()> {
        let Some(sides @ [_, _, width, height]) = self.points(numbers) else { return Ok(()) };
        let mut corners = [Point::default(); 4];
        for (corner, radius) in corners.iter_mut().zip(radii) {
            let Some([x, y]) = finite(radius) else { return Ok(()) };
            not_negative(x.min(y))?;
            *corner = Point::new(x, y);
        }

        if width == 0.0 || height == 0.0 {
            self.rect(numbers);
            return Ok(());
        }
        if width < 0.0 {
            corners = [1, 0, 3, 2].map(|i| corners[i]);
        }
        if height < 0.0 {
            corners = [3, 2, 1, 0].map(|i| corners[i]);
        }
        let rect = rect(sides);
        self.path.add_rounded_rect(&rect, &corners, (width < 0.0) == (height < 0.0));
        self.path.move_to(Point::new(rect.left, rect.top));
        Ok(())
    }

    pub fn close(&mut self) {
        self.path.close();
    }

    fn points<const N: usize>(&self, numbers: [f64; N]) -> Option<[f32; N]> {
        finite(numbers).filter(|_| !self.frozen)
    }

    /// A path that has no point yet starts at `point`.
    fn start_at(&mut self, point: Point) {
        if self.path.is_empty() {
            self.path.move_to(point);
        }
    }
}

/// How far to go from one angle to another: never more than a whole turn, and never the other way
/// round, whatever the angles are.
///
/// Angles that are whole turns apart can come to all of it or to nothing. That is up to how they
/// are rounded, so this is done in the steps, and with the precision, that Chrome does it in.
fn sweep([start, end]: [f64; 2], back: bool) -> f32 {
    let (start, end) = (start as f32, end as f32);
    let from = start.rem_euclid(TAU);
    let from = if from >= TAU { 0.0 } else { from };
    let to = end + (from - start);

    let forth = if back { from - to } else { to - from };
    let sweep = match forth {
        TAU.. => TAU,
        0.0.. => forth,
        _ => TAU - (-forth) % TAU,
    };
    if back { -sweep } else { sweep }
}

fn not_negative(radius: f32) -> Result<()> {
    if radius < 0.0 {
        return Err(error(format!("A radius can't be negative: {radius}")));
    }
    Ok(())
}
