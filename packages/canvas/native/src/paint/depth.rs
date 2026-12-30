//! The order in which to draw planes that are in one space: from the back to the front, where those
//! that go through each other are cut in two.

use crate::skia::{Matrix, Path, Point, Rect};

/// What is off by no more pixels than this lies on a plane.
const TOLERANCE: f32 = 0.05;
/// Nothing is drawn that is nearer to the eye than this.
const NEAREST: f32 = 1e-4;

type Corner = [f32; 3];

/// A part of a plane.
#[derive(Clone)]
pub struct Part {
    pub plane: usize,
    /// As they are seen, with how near each is.
    corners: Vec<Corner>,
    pub is_cut: bool,
}

struct Side {
    normal: Corner,
    at: f32,
}

fn dot(a: Corner, b: Corner) -> f32 {
    a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
}

/// `corners` up to where `distance` is 0.
fn cut<const N: usize>(corners: &[[f32; N]], distance: impl Fn(&[f32; N]) -> f32) -> Vec<[f32; N]> {
    let mut kept = Vec::with_capacity(corners.len() + 1);
    for (i, corner) in corners.iter().enumerate() {
        let next = &corners[(i + 1) % corners.len()];
        let (here, there) = (distance(corner), distance(next));
        if here >= 0.0 {
            kept.push(*corner);
        }
        if (here > 0.0 && there < 0.0) || (here < 0.0 && there > 0.0) {
            let share = here / (here - there);
            kept.push(std::array::from_fn(|k| corner[k] + share * (next[k] - corner[k])));
        }
    }
    kept
}

impl Part {
    /// The part of `bounds` that is in front of the eye, in a plane that is at `place`.
    pub fn new(plane: usize, bounds: &Rect, place: &Matrix) -> Self {
        let Rect { left, top, right, bottom } = *bounds;
        let corners = [(left, top), (right, top), (right, bottom), (left, bottom)].map(|(x, y)| {
            let row = |i: usize| place.0[i] * x + place.0[4 + i] * y + place.0[12 + i];
            [row(0), row(1), row(2), row(3)]
        });
        let corners = cut(&corners, |[.., w]| w - NEAREST);
        let corners = corners.into_iter().map(|[x, y, z, w]| [x / w, y / w, z / w]).collect();
        Self { plane, corners, is_cut: false }
    }

    /// What it covers of the page.
    pub fn outline(&self) -> Path {
        let mut path = Path::new();
        for (i, [x, y, _]) in self.corners.iter().enumerate() {
            let point = Point::new(*x, *y);
            if i == 0 { path.move_to(point) } else { path.line_to(point) }
        }
        path.close();
        path
    }

    /// `None` when all there is to see is a line.
    fn side(&self) -> Option<Side> {
        // Newell's method, which any corners that are in a line don't disturb.
        let mut normal = [0.0; 3];
        for (i, a) in self.corners.iter().enumerate() {
            let b = &self.corners[(i + 1) % self.corners.len()];
            for k in 0..3 {
                let (u, v) = ((k + 1) % 3, (k + 2) % 3);
                normal[k] += (a[u] - b[u]) * (a[v] + b[v]);
            }
        }
        let length = dot(normal, normal).sqrt();
        if !length.is_normal() {
            return None;
        }
        // Towards the viewer.
        let length = if normal[2] < 0.0 { -length } else { length };
        let normal = normal.map(|it| it / length);
        Some(Side { normal, at: dot(normal, self.corners[0]) })
    }
}

/// From the back to the front. Those in the same plane keep their order.
pub fn sorted(parts: Vec<Part>) -> Vec<Part> {
    let mut parts = parts.into_iter();
    let Some(first) = parts.next() else { return Vec::new() };
    let Some(side) = first.side() else { return sorted(parts.collect()) };
    let (mut behind, mut level, mut before) = (Vec::new(), vec![first], Vec::new());

    for part in parts {
        let distance = |corner: &Corner| dot(side.normal, *corner) - side.at;
        let nearest = part.corners.iter().map(distance).fold(f32::NEG_INFINITY, f32::max);
        let furthest = part.corners.iter().map(distance).fold(f32::INFINITY, f32::min);

        match (furthest < -TOLERANCE, nearest > TOLERANCE) {
            (false, false) => level.push(part),
            (true, false) => behind.push(part),
            (false, true) => before.push(part),
            (true, true) => {
                let half = |corners| Part { plane: part.plane, corners, is_cut: true };
                behind.push(half(cut(&part.corners, |corner| -distance(corner))));
                before.push(half(cut(&part.corners, distance)));
            }
        }
    }
    let mut all = sorted(behind);
    all.append(&mut level);
    all.append(&mut sorted(before));
    all
}
