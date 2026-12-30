//! Draws what is in one space, with `transform-style: preserve-3d`: from the back to the front,
//! where planes that go through each other are cut in two, as Chrome does.

use takumi_core::paint_tree::PaintStep;

use super::{Painter, node_of};
use crate::skia::keep_positive;

/// What is no more pixels than this off a plane is on it.
const TOLERANCE: f32 = 0.05;

/// A point as it is seen, and how near it is.
type Corner = [f32; 3];

/// A part of a plane, and what is drawn on it.
struct Part<'a> {
    steps: &'a [PaintStep],
    /// The side of the plane that is to the front.
    side: Side,
    corners: Vec<Corner>,
    cuts: Vec<Cut>,
}

/// Where a plane is cut in two.
#[derive(Clone, Copy)]
struct Cut {
    /// It is where `a * x + b * y = c`, and what is in front of the other plane is where it is more.
    line: [f32; 3],
    is_before: bool,
}

/// Which way a plane faces, and how far it is that way.
#[derive(Clone, Copy)]
struct Side {
    normal: [f32; 3],
    at: f32,
}

impl Painter<'_, '_> {
    /// Draws the planes of the space of a box, whose steps these are.
    pub(super) fn draw_space(&mut self, space: usize, steps: &[PaintStep]) {
        let plane_of = |step: &PaintStep| self.plane_of(node_of(step), space);
        // A plane can have more than one run of steps, with those of other planes in between. Runs
        // that are level are drawn in the order of the steps.
        let runs = steps.chunk_by(|step, next| plane_of(step) == plane_of(next));
        let parts = runs.filter_map(|steps| {
            let plane = plane_of(&steps[0]);
            let bounds = self.bounds_on(plane, &mut steps.iter());
            let corners = self.places.in_space(plane).map_corners(&bounds);
            Some(Part { steps, side: Side::of(&corners)?, corners, cuts: Vec::new() })
        });
        let parts = back_to_front(parts.collect());

        let on_page = self.places.of_space(space);
        let outer = self.within.replace(space);
        for part in parts {
            self.canvas.save();
            self.canvas.set_matrix(&(self.origin * on_page));
            for Cut { line, is_before } in part.cuts {
                self.canvas.clip_side(line, is_before);
            }
            self.follow_steps(part.steps);
            self.canvas.restore();
        }
        self.within = outer;
    }

    /// The plane of `space` that a node is on. It can be in another space in between, which is flat
    /// on that plane.
    fn plane_of(&self, mut node: usize, space: usize) -> usize {
        while self.places.space(node) != Some(space) {
            node = self.node(node).parent.expect("the box of the space is around it");
        }
        self.places.plane(node)
    }
}

impl Part<'_> {
    /// The part that is before a plane, or the one behind it.
    fn cut(&self, by: &Side, is_before: bool) -> Self {
        let sign = if is_before { 1.0 } else { -1.0 };
        let corners = keep_positive(&self.corners, |corner| sign * by.distance(corner));

        let ([a, b, c], [by_a, by_b, by_c]) = (self.side.normal, by.normal);
        let line = [c * by_a - by_c * a, c * by_b - by_c * b, c * by.at - by_c * self.side.at];
        let cuts = self.cuts.iter().copied().chain([Cut { line, is_before }]).collect();

        Self { corners, cuts, ..*self }
    }
}

impl Side {
    /// `None` for a plane without a surface.
    fn of(corners: &[Corner]) -> Option<Self> {
        // Newell's method, which goes by all corners: any three can be in a line.
        let mut normal = [0.0; 3];
        for (corner, next) in corners.iter().zip(corners.iter().cycle().skip(1)) {
            for (i, sum) in normal.iter_mut().enumerate() {
                let (j, k) = ((i + 1) % 3, (i + 2) % 3);
                *sum += (corner[j] - next[j]) * (corner[k] + next[k]);
            }
        }
        let length = dot(normal, normal).sqrt().copysign(normal[2]);
        if !length.is_normal() {
            return None;
        }
        let normal = normal.map(|it| it / length);
        let along = corners.iter().map(|corner| dot(normal, *corner)).sum::<f32>();
        Some(Self { normal, at: along / corners.len() as f32 })
    }

    /// How far a point is in front of it, or less than 0 for one behind it.
    fn distance(&self, corner: &Corner) -> f32 {
        dot(self.normal, *corner) - self.at
    }
}

/// Those that are level stay in the order they are in.
fn back_to_front(parts: Vec<Part<'_>>) -> Vec<Part<'_>> {
    let mut parts = parts.into_iter();
    let Some(first) = parts.next() else { return Vec::new() };
    let side = first.side;
    let (mut behind, mut level, mut before) = (Vec::new(), vec![first], Vec::new());

    for part in parts {
        let mut distances = part.corners.iter().map(|corner| side.distance(corner));
        let is_behind = distances.clone().any(|distance| distance < -TOLERANCE);
        let is_before = distances.any(|distance| distance > TOLERANCE);

        match (is_behind, is_before) {
            (false, false) => level.push(part),
            (true, false) => behind.push(part),
            (false, true) => before.push(part),
            (true, true) => {
                behind.push(part.cut(&side, false));
                before.push(part.cut(&side, true));
            }
        }
    }
    let mut sorted = back_to_front(behind);
    sorted.append(&mut level);
    sorted.append(&mut back_to_front(before));
    sorted
}

fn dot(a: [f32; 3], b: [f32; 3]) -> f32 {
    a.iter().zip(b).map(|(a, b)| a * b).sum()
}
