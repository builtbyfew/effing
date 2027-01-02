use std::ops::Mul;

use super::{Point, Rect, bridge::ffi};

/// What is at the eye or behind it can't be seen. This is how close to it things can come in a matrix
/// that is [`Matrix::balanced`]: Skia cuts off what is nearer.
pub(super) const NEAREST: f32 = 1.0 / 16384.0;

/// How large the numbers are that the distance to the horizon is the sum of, in a matrix that is
/// balanced: 2 to this power, or up to twice that. Lower cuts off more that is near, but from 8 on
/// the rounding can put a cut behind the eye, and what is there then shows, upside down.
const SIZE_AT_HORIZON: i32 = 5;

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

    /// The same transform, in numbers that suit Skia when it draws what is in `bounds`.
    ///
    /// All numbers of a matrix can be multiplied by the same number without a change to where it
    /// puts things, but not to how far away it says that they are. When that is a lot, [`NEAREST`]
    /// gets lost in the rounding, and when it is very little, everything is nearer than that.
    ///
    /// It can still go wrong for a shape that reaches ten million units or more along a horizon that
    /// is askew on it: its numbers are too rough there.
    pub fn balanced(&self, bounds: &Rect) -> Self {
        let size = self.size_at_horizon(bounds);
        if self.is_affine() || !size.is_normal() {
            return *self;
        }
        // Times a power of two nothing is rounded.
        let times = 2.0_f32.powi(SIZE_AT_HORIZON - size.log2().floor() as i32);
        Self(self.0.map(|number| number * times))
    }

    /// How large the numbers are that add up to the distance from the eye, where `bounds` meets the
    /// horizon or else comes nearest to it. The distance there can be as wrong as they are rounded.
    fn size_at_horizon(&self, bounds: &Rect) -> f32 {
        let Rect { left, top, right, bottom } = *bounds;
        let [across, down, start] = [self.0[3], self.0[7], self.0[15]];
        let distance = |x: f32, y: f32| across * x + down * y + start;
        let size = |x: f32, y: f32| (across * x).abs() + (down * y).abs() + start.abs();
        let meets = |one: f32, other: f32| (one < 0.0) != (other < 0.0);

        // On the horizon, what one side adds is what the others take away.
        let on_rows = ([top, bottom].into_iter())
            .filter(|y| meets(distance(left, *y), distance(right, *y)))
            .map(|y| size(0.0, y) + distance(0.0, y).abs());
        let on_columns = ([left, right].into_iter())
            .filter(|x| meets(distance(*x, top), distance(*x, bottom)))
            .map(|x| size(x, 0.0) + distance(x, 0.0).abs());

        on_rows.chain(on_columns).reduce(f32::max).unwrap_or_else(|| {
            let corners = [(left, top), (right, top), (right, bottom), (left, bottom)];
            let how_far = |(x, y): &(f32, f32)| distance(*x, *y).abs();
            let nearest = corners.into_iter().min_by(|a, b| how_far(a).total_cmp(&how_far(b)));
            nearest.map_or(0.0, |(x, y)| size(x, y))
        })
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
        let matrix = self.balanced(rect);
        let corners = [(left, top), (right, top), (right, bottom), (left, bottom)].map(|(x, y)| {
            let row = |i: usize| matrix.0[i] * x + matrix.0[4 + i] * y + matrix.0[12 + i];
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
