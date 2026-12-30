use std::ops::Mul;

use super::{Point, Rect, bridge::ffi};

/// What is at the eye or behind it can't be seen. This is how close to it things can come, where 1
/// is as far as the page is.
const NEAREST: f32 = 1e-4;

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

    /// The same, but all of it ends up at depth 0, as on a page that is flat.
    pub fn onto_page(mut self) -> Self {
        for column in 0..4 {
            self.0[4 * column + 2] = 0.0;
        }
        self
    }

    /// Whether the canvas is seen from behind.
    pub fn shows_back(&self) -> bool {
        self.inverse().is_some_and(|back| back.0[10] < 0.0)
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
        let corners = self.map_corners(rect).into_iter();
        corners.map(|[x, y, _]| Point::new(x, y)).fold(Rect::NOTHING, Rect::with)
    }

    /// The corners of where it puts `rect`, each with how near it is, without what is behind the
    /// eye.
    pub fn map_corners(&self, rect: &Rect) -> Vec<[f32; 3]> {
        let Rect { left, top, right, bottom } = *rect;
        let corners = [(left, top), (right, top), (right, bottom), (left, bottom)].map(|(x, y)| {
            let row = |i: usize| self.0[i] * x + self.0[4 + i] * y + self.0[12 + i];
            [row(0), row(1), row(2), row(3)]
        });
        let seen = keep_positive(&corners, |[.., w]| w - NEAREST);

        seen.into_iter().map(|[x, y, z, w]| [x / w, y / w, z / w]).collect()
    }

    /// How much larger it makes things around a point, roughly: the root of what it does to an area.
    pub fn magnification(&self, at: Point) -> f32 {
        let [a, b, _, g, c, d, _, h, _, _, _, _, e, f, _, i] = self.0;
        let area = a * (d * i - f * h) - c * (b * i - f * g) + e * (b * h - d * g);
        let distance = g * at.x + h * at.y + i;
        (area / distance.powi(3)).abs().sqrt()
    }
}

/// Cuts off a shape, given by its corners, where `distance` is less than 0.
pub fn keep_positive<const N: usize>(
    corners: &[[f32; N]],
    distance: impl Fn(&[f32; N]) -> f32,
) -> Vec<[f32; N]> {
    let mut kept = Vec::with_capacity(corners.len() + 1);

    for (corner, next) in corners.iter().zip(corners.iter().cycle().skip(1)) {
        let (here, there) = (distance(corner), distance(next));
        if here >= 0.0 {
            kept.push(*corner);
        }
        if here * there < 0.0 {
            let way = here / (here - there);
            kept.push(std::array::from_fn(|i| corner[i] + way * (next[i] - corner[i])));
        }
    }
    kept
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
