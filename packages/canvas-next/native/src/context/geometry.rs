//! Points and matrices as JavaScript has them.

use napi::{Either, Result};
use napi_derive::napi;

use super::path::finite;
use crate::{error, skia::Matrix};

/// A 4x4 matrix, column by column. A `DOMMatrix` is one.
#[napi(object, js_name = "Matrix4x4")]
#[derive(Clone, Copy)]
pub struct DomMatrix {
    pub m11: f64,
    pub m12: f64,
    pub m13: f64,
    pub m14: f64,
    pub m21: f64,
    pub m22: f64,
    pub m23: f64,
    pub m24: f64,
    pub m31: f64,
    pub m32: f64,
    pub m33: f64,
    pub m34: f64,
    pub m41: f64,
    pub m42: f64,
    pub m43: f64,
    pub m44: f64,
}

impl DomMatrix {
    /// `None` when one of its numbers isn't finite.
    pub fn read(&self) -> Option<Matrix> {
        let Self { m11, m12, m13, m14, m21, m22, m23, m24, .. } = *self;
        let Self { m31, m32, m33, m34, m41, m42, m43, m44, .. } = *self;

        finite([m11, m12, m13, m14, m21, m22, m23, m24, m31, m32, m33, m34, m41, m42, m43, m44])
            .map(Matrix)
    }
}

impl From<Matrix> for DomMatrix {
    fn from(matrix: Matrix) -> Self {
        let [m11, m12, m13, m14, m21, m22, m23, m24, m31, m32, m33, m34, m41, m42, m43, m44] =
            matrix.0.map(f64::from);
        Self { m11, m12, m13, m14, m21, m22, m23, m24, m31, m32, m33, m34, m41, m42, m43, m44 }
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
