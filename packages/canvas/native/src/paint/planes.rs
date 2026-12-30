//! Draws what is in one space, with `transform-style: preserve-3d`: from the back to the front,
//! where planes that go through each other are cut in two, as Chrome does.

use takumi_core::paint_tree::PaintStep;

use super::{Painter, node_of};
use crate::skia::{Path, Point, keep_positive};

/// What is no more pixels than this off a plane is on it.
const TOLERANCE: f32 = 0.05;

/// A point as it is seen, and how near it is.
type Corner = [f32; 3];

/// A part of a plane.
struct Part {
    /// Which plane, by its index in the list of them.
    plane: usize,
    /// The corners of what is drawn on it.
    corners: Vec<Corner>,
    /// The same with its smooth edges, for when it is cut: not all of the plane is in this part then.
    outline: Vec<Corner>,
    is_cut: bool,
}

/// Which way a plane faces, and how far it is that way.
struct Side {
    normal: [f32; 3],
    at: f32,
}

impl Painter<'_, '_> {
    /// Draws the planes of the space of a box, whose steps these are.
    pub(super) fn draw_space(&mut self, space: usize, steps: &[PaintStep]) {
        let mut planes: Vec<(usize, Vec<PaintStep>)> = Vec::new();
        for step in steps {
            let plane = self.plane_of(node_of(step), space);
            match planes.iter_mut().find(|(known, _)| *known == plane) {
                Some((_, steps)) => steps.push(step.clone()),
                None => planes.push((plane, vec![step.clone()])),
            }
        }
        let parts = planes.iter().enumerate().map(|(i, (plane, steps))| {
            let bounds = self.bounds_on(*plane, &mut steps.iter());
            let place = self.places.in_space(*plane);
            Part {
                plane: i,
                corners: place.map_corners(&bounds),
                outline: place.map_corners(&self.with_edges(*plane, bounds)),
                is_cut: false,
            }
        });
        let parts = back_to_front(parts.collect());

        let on_page = self.places.of_space(space);
        let outer = self.within.replace(space);
        for part in parts {
            self.canvas.save();
            if part.is_cut {
                self.canvas.set_matrix(&(self.origin * on_page));
                self.canvas.clip_sharply(&part.path());
            }
            self.follow_steps(&planes[part.plane].1);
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

impl Part {
    fn path(&self) -> Path {
        let mut path = Path::new();
        for (i, [x, y, _]) in self.outline.iter().enumerate() {
            let corner = Point::new(*x, *y);
            if i == 0 { path.move_to(corner) } else { path.line_to(corner) }
        }
        path.close();
        path
    }

    /// The side that is to the front. `None` when it is seen as a line, or not at all.
    fn side(&self) -> Option<Side> {
        // Newell's method, which goes by all corners: any three can be in a line.
        let mut normal = [0.0; 3];
        let next = self.corners.iter().cycle().skip(1);
        for (corner, next) in self.corners.iter().zip(next) {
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
        let along = self.corners.iter().map(|corner| dot(normal, *corner)).sum::<f32>();
        Some(Side { normal, at: along / self.corners.len() as f32 })
    }
}

/// Those that are level stay in the order they are in.
fn back_to_front(parts: Vec<Part>) -> Vec<Part> {
    let mut parts = parts.into_iter();
    let Some((first, side)) = parts.find_map(|part| part.side().map(|side| (part, side))) else {
        return Vec::new();
    };
    let (mut behind, mut level, mut before) = (Vec::new(), vec![first], Vec::new());

    for part in parts {
        let distance = |corner: &Corner| dot(side.normal, *corner) - side.at;
        let is_behind = part.corners.iter().any(|corner| distance(corner) < -TOLERANCE);
        let is_before = part.corners.iter().any(|corner| distance(corner) > TOLERANCE);

        match (is_behind, is_before) {
            (false, false) => level.push(part),
            (true, false) => behind.push(part),
            (false, true) => before.push(part),
            (true, true) => {
                let cut = |distance: &dyn Fn(&Corner) -> f32| {
                    let [corners, outline] = [&part.corners, &part.outline]
                        .map(|corners| keep_positive(corners, distance));
                    Part { plane: part.plane, corners, outline, is_cut: true }
                };
                behind.push(cut(&|corner| -distance(corner)));
                before.push(cut(&distance));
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
