//! Paths: `Path2D`, and the methods that a context has in common with it.

use std::f64::consts::TAU;

use napi::{Either, Result, bindgen_prelude::ClassInstance};
use napi_derive::napi;

use super::geometry::{Corners, DomMatrix, corners};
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
            Some(Either::A(other)) => other.path.0.clone(),
            Some(Either::B(data)) => Path::from_svg(&data)
                .ok_or_else(|| error(format!("This isn't SVG path data: {data:?}")))?,
        };
        Ok(Self { path: CanvasPath(path) })
    }

    #[napi]
    pub fn add_path(&mut self, other: &Path2D, matrix: Option<DomMatrix>) {
        let matrix = matrix.map_or(Some(Matrix::IDENTITY), |matrix| matrix.read());
        if let Some(matrix) = matrix {
            self.path.0.add(&other.path.0, &matrix);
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

            #[napi]
            pub fn round_rect(
                &mut self,
                x: f64,
                y: f64,
                width: f64,
                height: f64,
                #[napi(ts_arg_type = "number | CornerRadius | Array<number | CornerRadius>")]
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
pub struct CanvasPath(pub Path);

impl CanvasPath {
    pub fn move_to(&mut self, to: [f64; 2]) {
        if let Some([x, y]) = finite(to) {
            self.0.move_to(Point::new(x, y));
        }
    }

    pub fn line_to(&mut self, to: [f64; 2]) {
        if let Some([x, y]) = finite(to) {
            let to = Point::new(x, y);
            self.start_at(to);
            self.0.line_to(to);
        }
    }

    pub fn quadratic_curve_to(&mut self, points: [f64; 4]) {
        if let Some([x1, y1, x, y]) = finite(points) {
            let control = Point::new(x1, y1);
            self.start_at(control);
            self.0.quad_to(control, Point::new(x, y));
        }
    }

    pub fn bezier_curve_to(&mut self, points: [f64; 6]) {
        if let Some([x1, y1, x2, y2, x, y]) = finite(points) {
            let control = Point::new(x1, y1);
            self.start_at(control);
            self.0.cubic_to(control, Point::new(x2, y2), Point::new(x, y));
        }
    }

    pub fn arc_to(&mut self, numbers: [f64; 5]) -> Result<()> {
        let Some([x1, y1, x2, y2, radius]) = finite(numbers) else { return Ok(()) };
        not_negative(radius)?;

        let corner = Point::new(x1, y1);
        self.start_at(corner);
        self.0.arc_to(corner, Point::new(x2, y2), radius);
        Ok(())
    }

    /// Part of the ellipse `[x, y, radius_x, radius_y, rotation]`, with the angles in radians.
    pub fn ellipse(&mut self, ellipse: [f64; 5], angles: [f64; 2], back: bool) -> Result<()> {
        let Some([x, y, radius_x, radius_y, rotation]) = finite(ellipse) else { return Ok(()) };
        let Some([start, _]) = finite(angles) else { return Ok(()) };
        not_negative(radius_x)?;
        not_negative(radius_y)?;

        let ellipse = Ellipse {
            center: Point::new(x, y),
            radii: Point::new(radius_x, radius_y),
            rotation: rotation.to_degrees(),
        };
        self.0.add_arc(&ellipse, start.to_degrees(), sweep(angles, back).to_degrees() as f32);
        Ok(())
    }

    pub fn rect(&mut self, numbers: [f64; 4]) {
        let Some([x, y, width, height]) = finite(numbers) else { return };

        // By its corners, since the direction it goes round in counts for the fill rule.
        self.0.move_to(Point::new(x, y));
        self.0.line_to(Point::new(x + width, y));
        self.0.line_to(Point::new(x + width, y + height));
        self.0.line_to(Point::new(x, y + height));
        self.0.close();
    }

    /// The radii go clockwise from the corner at `x`, `y`.
    pub fn round_rect(&mut self, numbers: [f64; 4], radii: [[f64; 2]; 4]) -> Result<()> {
        let numbers = finite(numbers);
        let mut corners = [Point::default(); 4];
        for (corner, radius) in corners.iter_mut().zip(radii) {
            let Some([x, y]) = finite(radius) else { return Ok(()) };
            not_negative(x.min(y))?;
            *corner = Point::new(x, y);
        }
        let Some(numbers) = numbers else { return Ok(()) };

        let [_, _, width, height] = numbers;
        if width < 0.0 {
            corners = [1, 0, 3, 2].map(|i| corners[i]);
        }
        if height < 0.0 {
            corners = [3, 2, 1, 0].map(|i| corners[i]);
        }
        self.0.add_rounded_rect(&rect(numbers), &corners);
        Ok(())
    }

    pub fn close(&mut self) {
        self.0.close();
    }

    /// A path that has no point yet starts at `point`.
    fn start_at(&mut self, point: Point) {
        if self.0.is_empty() {
            self.0.move_to(point);
        }
    }
}

/// How far to go from one angle to another: never more than a whole turn, and never the other way
/// round, whatever the angles are.
fn sweep([start, end]: [f64; 2], back: bool) -> f64 {
    let forth = if back { start - end } else { end - start };
    let sweep = if forth >= TAU { TAU } else { forth.rem_euclid(TAU) };

    if back { -sweep } else { sweep }
}

fn not_negative(radius: f32) -> Result<()> {
    if radius < 0.0 {
        return Err(error(format!("A radius can't be negative: {radius}")));
    }
    Ok(())
}
