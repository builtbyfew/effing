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
pub fn get_matrix(context: &mut Context) -> DomMatrix {
    context.surface.canvas().matrix().into()
}

#[napi]
pub fn set_matrix(context: &mut Context, matrix: DomMatrix) {
    if let Some(matrix) = matrix.read() {
        context.change_matrix(|canvas| canvas.set_matrix(&matrix));
    }
}

#[napi]
pub fn multiply_matrix(context: &mut Context, matrix: DomMatrix) {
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
        let matrix = canvas.matrix();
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
