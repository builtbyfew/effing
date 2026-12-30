use std::ops::Mul;

use super::{Point, Rect, bridge::ffi};

/// A 4x4 matrix, column by column: `DOMMatrix`'s m11, m12 … m44.
#[derive(Debug, Clone, Copy, PartialEq)]
pub struct Matrix(pub [f32; 16]);

impl Matrix {
    pub const IDENTITY: Self = Self::affine([1.0, 0.0, 0.0, 1.0, 0.0, 0.0]);

    /// From the six numbers of a flat transform, in the order of CSS's `matrix()`.
    pub const fn affine([a, b, c, d, e, f]: [f32; 6]) -> Self {
        Self([a, b, 0.0, 0.0, c, d, 0.0, 0.0, 0.0, 0.0, 1.0, 0.0, e, f, 0.0, 1.0])
    }

    pub const fn translation(x: f32, y: f32) -> Self {
        Self::affine([1.0, 0.0, 0.0, 1.0, x, y])
    }

    pub const fn scale(x: f32, y: f32) -> Self {
        Self::affine([x, 0.0, 0.0, y, 0.0, 0.0])
    }

    /// Clockwise, in radians.
    pub fn rotation(angle: f32) -> Self {
        // Exact for a quarter turn, for which `cos` gives something just next to 0.
        let [sin, cos] =
            [angle.sin(), angle.cos()].map(|it| if it.abs() < 1e-6 { 0.0 } else { it });
        Self::affine([cos, sin, -sin, cos, 0.0, 0.0])
    }

    /// What it does to the flat canvas, without the depth that it gives or takes: what it is to a
    /// path, and the only part of it that can be undone.
    pub fn flat(&self) -> Self {
        let [a, b, _, g, c, d, _, h, _, _, _, _, e, f, _, i] = self.0;
        Self([a, b, 0.0, g, c, d, 0.0, h, 0.0, 0.0, 1.0, 0.0, e, f, 0.0, i])
    }

    /// Whether it draws all parts of the canvas from as near.
    pub fn is_affine(&self) -> bool {
        (self.0[3], self.0[7], self.0[15]) == (0.0, 0.0, 1.0)
    }

    /// Whether what is horizontal stays so, and what is vertical too.
    pub fn is_upright(&self) -> bool {
        self.is_affine() && (self.0[1], self.0[4]) == (0.0, 0.0)
    }

    /// `None` when it flattens everything to a line or a point.
    pub fn inverse(&self) -> Option<Self> {
        let mut inverse = [0.0; 16];
        ffi::invert(&self.0, &mut inverse).then_some(Self(inverse))
    }

    /// Where it puts a point of the flat canvas.
    pub fn map(&self, point: Point) -> Point {
        let row = |i: usize| self.0[i] * point.x + self.0[4 + i] * point.y + self.0[12 + i];
        Point::new(row(0) / row(3), row(1) / row(3))
    }

    /// The smallest rectangle around where it puts `rect`.
    pub fn map_rect(&self, rect: &Rect) -> Rect {
        if [Rect::NOTHING, Rect::EVERYTHING].contains(rect) {
            return *rect;
        }
        let Rect { left, top, right, bottom } = *rect;
        let corners = [(left, top), (right, top), (right, bottom), (left, bottom)];
        let row = |i: usize, x: f32, y: f32| self.0[i] * x + self.0[4 + i] * y + self.0[12 + i];
        if corners.iter().any(|(x, y)| row(3, *x, *y) < 1e-4) {
            // Some of it is behind the viewer.
            return Rect::EVERYTHING;
        }

        corners.map(|(x, y)| self.map(Point::new(x, y))).into_iter().fold(Rect::NOTHING, Rect::with)
    }

    /// How much larger it makes things around a point, roughly: the root of what it does to an area.
    pub fn magnification(&self, at: Point) -> f32 {
        let [a, b, _, g, c, d, _, h, _, _, _, _, e, f, _, i] = self.0;
        let area = a * (d * i - f * h) - c * (b * i - f * g) + e * (b * h - d * g);
        let distance = g * at.x + h * at.y + i;
        (area / distance.powi(3)).abs().sqrt()
    }
}

/// Does the right one first.
impl Mul for Matrix {
    type Output = Self;

    fn mul(self, right: Self) -> Self {
        Self(std::array::from_fn(|i| {
            let (column, row) = (i / 4, i % 4);
            (0..4).map(|k| self.0[4 * k + row] * right.0[4 * column + k]).sum()
        }))
    }
}
