//! The matrix of a context.

use napi_derive::napi;

use super::{Context, path::finite};
use crate::skia::{Canvas, Matrix};

#[napi]
impl Context {
    #[napi]
    pub fn translate(&mut self, x: f64, y: f64) {
        if let Some([x, y]) = finite([x, y]) {
            self.concat(Matrix::translation(x, y));
        }
    }

    #[napi]
    pub fn scale(&mut self, x: f64, y: f64) {
        if let Some([x, y]) = finite([x, y]) {
            self.concat(Matrix::scale(x, y));
        }
    }

    #[napi]
    pub fn rotate(&mut self, angle: f64) {
        if let Some([angle]) = finite([angle]) {
            self.concat(Matrix::rotation(angle));
        }
    }
}

#[napi]
pub fn get_matrix(context: &mut Context) -> Vec<f64> {
    context.surface.canvas().matrix().0.map(f64::from).into()
}

#[napi]
pub fn set_matrix(context: &mut Context, matrix: MatrixInit) {
    if let Some(matrix) = matrix.read() {
        context.change_matrix(|canvas| canvas.set_matrix(&matrix));
    }
}

#[napi]
pub fn multiply_matrix(context: &mut Context, matrix: MatrixInit) {
    if let Some(matrix) = matrix.read() {
        context.concat(matrix);
    }
}

impl Context {
    fn concat(&mut self, matrix: Matrix) {
        self.change_matrix(|canvas| canvas.concat(&matrix));
    }

    /// Changes the matrix, and has the current path stay where it is.
    pub(super) fn change_matrix(&mut self, change: impl FnOnce(&mut Canvas)) {
        let mut canvas = self.surface.canvas();
        change(&mut canvas);
        let matrix = canvas.matrix().flat();
        let inverse = matrix.inverse();

        self.path.frozen = inverse.is_none();
        if let Some(inverse) = inverse {
            if !self.path.path.is_empty() {
                self.path.path.transform(&(inverse * self.path_matrix));
            }
            self.path_matrix = matrix;
        }
    }
}

/// A matrix by its numbers: a `DOMMatrix`, or an object with some of them. Those of a flat matrix
/// also go by one letter, and what is left out is as in a matrix that changes nothing.
#[napi(object, object_to_js = false)]
#[derive(Clone, Copy)]
pub struct MatrixInit {
    pub a: Option<f64>,
    pub b: Option<f64>,
    pub c: Option<f64>,
    pub d: Option<f64>,
    pub e: Option<f64>,
    pub f: Option<f64>,
    pub m11: Option<f64>,
    pub m12: Option<f64>,
    pub m13: Option<f64>,
    pub m14: Option<f64>,
    pub m21: Option<f64>,
    pub m22: Option<f64>,
    pub m23: Option<f64>,
    pub m24: Option<f64>,
    pub m31: Option<f64>,
    pub m32: Option<f64>,
    pub m33: Option<f64>,
    pub m34: Option<f64>,
    pub m41: Option<f64>,
    pub m42: Option<f64>,
    pub m43: Option<f64>,
    pub m44: Option<f64>,
}

impl MatrixInit {
    /// `None` when one of its numbers isn't finite.
    pub fn read(&self) -> Option<Matrix> {
        let or = |number: Option<f64>, other: f64| number.unwrap_or(other);
        finite([
            or(self.m11.or(self.a), 1.0),
            or(self.m12.or(self.b), 0.0),
            or(self.m13, 0.0),
            or(self.m14, 0.0),
            or(self.m21.or(self.c), 0.0),
            or(self.m22.or(self.d), 1.0),
            or(self.m23, 0.0),
            or(self.m24, 0.0),
            or(self.m31, 0.0),
            or(self.m32, 0.0),
            or(self.m33, 1.0),
            or(self.m34, 0.0),
            or(self.m41.or(self.e), 0.0),
            or(self.m42.or(self.f), 0.0),
            or(self.m43, 0.0),
            or(self.m44, 1.0),
        ])
        .map(Matrix)
    }
}
