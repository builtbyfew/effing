//! Where nodes are once those with a 3D transform are turned, and which of them are in one space.
//! Takumi lays out and places everything as if nothing had depth; this adds it.

use takumi_core::paint_tree::{Depth, PaintDocument, PaintNode};

use super::matrix;
use crate::skia::Matrix;

#[derive(Default)]
pub struct Space {
    /// Nothing for a document without depth, whose nodes are just where they are placed.
    nodes: Vec<Place>,
}

#[derive(Clone, Copy)]
struct Place {
    /// Where it is in the paint tree. What is flat on another has no depth there.
    on_page: Matrix,
    /// Where it is in the space that it shares with others, or in its own.
    in_space: Matrix,
    /// The outermost box whose children share a space that this one is in.
    space: Option<usize>,
    /// The box in that space that this is flat on, or is.
    plane: usize,
    is_hidden: bool,
}

/// Leaves out how near something is.
fn flattened(mut matrix: Matrix) -> Matrix {
    for column in 0..4 {
        matrix.0[4 * column + 2] = 0.0;
    }
    matrix
}

impl Space {
    pub fn of(document: &PaintDocument) -> Self {
        let nodes = &document.nodes;
        if nodes.iter().all(|node| node.depth.is_none()) {
            return Self { nodes: Vec::new() };
        }
        let mut places = vec![None; nodes.len()];
        for node in nodes {
            place(node.id, nodes, &mut places);
        }
        Self { nodes: places.into_iter().flatten().collect() }
    }

    /// Where a node is in the paint tree.
    pub fn place(&self, node: &PaintNode) -> Matrix {
        self.nodes.get(node.id).map_or_else(|| matrix(&node.transform), |it| it.on_page.flat())
    }

    /// Where a plane is in its space, depth included.
    pub fn in_space(&self, plane: usize) -> Matrix {
        self.nodes[plane].in_space
    }

    /// The box whose space a node is in, unless it is in none.
    pub fn space(&self, node: usize) -> Option<usize> {
        self.nodes.get(node)?.space
    }

    pub fn plane(&self, node: usize) -> usize {
        self.nodes[node].plane
    }

    /// Whether it is seen from behind and can't be.
    pub fn is_hidden(&self, node: usize) -> bool {
        self.nodes.get(node).is_some_and(|it| it.is_hidden)
    }
}

fn place(id: usize, nodes: &[PaintNode], places: &mut Vec<Option<Place>>) -> Place {
    if let Some(place) = places[id] {
        return place;
    }
    let node = &nodes[id];
    let depth = node.depth.as_deref();
    let turn = depth.and_then(|depth| depth.transform).map(Matrix);
    let is_shared = |depth: Option<&Depth>| depth.is_some_and(|depth| depth.is_shared);

    let mut placed = match node.parent {
        None => {
            let step = matrix(&node.transform) * turn.unwrap_or(Matrix::IDENTITY);
            let on_page = flattened(step);
            Place { on_page, in_space: step, space: None, plane: id, is_hidden: false }
        }
        Some(parent) => {
            let above = place(parent, nodes, places);
            let parent = &nodes[parent];
            // A box that is flattened to a line shows nothing.
            let back = matrix(&parent.transform).inverse().unwrap_or(Matrix::IDENTITY);
            let mut step = back * matrix(&node.transform) * turn.unwrap_or(Matrix::IDENTITY);
            if let Some(perspective) = parent.depth.as_ref().and_then(|depth| depth.perspective) {
                step = Matrix(perspective) * step;
            }

            if is_shared(parent.depth.as_deref()) {
                Place {
                    on_page: above.on_page * step,
                    in_space: above.in_space * step,
                    plane: if turn.is_some() { id } else { above.plane },
                    is_hidden: turn.is_none() && above.is_hidden,
                    ..above
                }
            } else {
                Place { on_page: above.on_page * flattened(step), in_space: step, ..above }
            }
        }
    };
    if is_shared(depth) && !node.parent.is_some_and(|it| is_shared(nodes[it].depth.as_deref())) {
        (placed.space, placed.plane) = (Some(id), id);
    }
    if depth.is_some_and(|depth| depth.hides_back) && faces_away(&placed.in_space) {
        placed.is_hidden = true;
    }
    places[id] = Some(placed);
    placed
}

fn faces_away(matrix: &Matrix) -> bool {
    matrix.inverse().is_some_and(|back| back.0[10] < 0.0)
}
