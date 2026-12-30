//! Where the nodes of a paint tree are, and which of them share a space.
//!
//! Takumi places a box that has a 3D transform as if it had none, and all that is in it too. This
//! adds the transforms and the perspective, as <https://drafts.csswg.org/css-transforms-2/> has it.

use std::iter::successors;

use takumi_core::paint_tree::{PaintDocument, PaintNode};

use super::shapes::matrix;
use crate::skia::Matrix;

pub struct Places<'a> {
    nodes: &'a [PaintNode],
    /// By node. Empty when nothing is turned in depth: all are where Takumi has them then.
    places: Vec<Place>,
}

#[derive(Clone, Copy)]
struct Place {
    /// Where it is in the paint tree, which is flat.
    on_page: Matrix,
    /// Where it is in the space that it shares, or else only in the box around it.
    in_space: Matrix,
    /// The box that the space is of, when it shares one.
    space: Option<usize>,
    /// What it is flat on: the box of a space, or one that is turned in it.
    plane: usize,
    /// Whether it is seen from behind and `backface-visibility` hides it.
    is_hidden: bool,
}

impl<'a> Places<'a> {
    pub fn new(PaintDocument { nodes, .. }: &'a PaintDocument) -> Self {
        let mut places = Vec::new();
        if nodes.iter().any(is_turned) {
            let mut known = vec![None; nodes.len()];
            places = nodes.iter().map(|node| Place::of(node, nodes, &mut known)).collect();
        }
        Self { nodes, places }
    }

    /// Where a node is in the paint tree.
    pub fn on_page(&self, node: usize) -> Matrix {
        match self.places.get(node) {
            Some(place) => place.on_page.flat(),
            None => matrix(&self.nodes[node].transform),
        }
    }

    /// Where a plane is in its space, with how near it is.
    pub fn in_space(&self, plane: usize) -> Matrix {
        self.places[plane].in_space
    }

    /// Where the space of a box is in the paint tree.
    pub fn of_space(&self, space: usize) -> Matrix {
        box_around(&self.nodes[space], self.nodes)
            .map_or(Matrix::IDENTITY, |around| self.on_page(around.id))
    }

    /// The box whose space a node is in, unless it shares none.
    pub fn space(&self, node: usize) -> Option<usize> {
        self.places.get(node)?.space
    }

    /// What a node that shares a space is flat on.
    pub fn plane(&self, node: usize) -> usize {
        self.places[node].plane
    }

    /// Whether nothing of it can be seen, as it is seen from behind.
    pub fn is_hidden(&self, node: usize) -> bool {
        self.places.get(node).is_some_and(|place| place.is_hidden)
    }
}

impl Place {
    /// `known` has those that were asked for already: a node can come before the box that it is in.
    fn of(node: &PaintNode, nodes: &[PaintNode], known: &mut [Option<Self>]) -> Self {
        if let Some(place) = known[node.id] {
            return place;
        }
        let place = match box_around(node, nodes) {
            Some(parent) => Self::of(parent, nodes, known).inside(node, parent),
            None => {
                let page = Self {
                    on_page: Matrix::IDENTITY,
                    in_space: Matrix::IDENTITY,
                    space: None,
                    plane: node.id,
                    is_hidden: false,
                };
                page.with(node, matrix(&node.transform), false)
            }
        };
        known[node.id] = Some(place);
        place
    }

    /// The place of a node in the box that is at this one.
    fn inside(&self, node: &PaintNode, parent: &PaintNode) -> Self {
        // Without a way back the box is a line, and there is nothing to see in it.
        let back = matrix(&parent.transform).inverse().unwrap_or(Matrix::IDENTITY);
        let step = back * matrix(&node.transform);
        let depth = parent.depth.as_deref();
        let step = match depth.and_then(|depth| depth.perspective) {
            Some(perspective) => Matrix(perspective) * step,
            None => step,
        };
        self.with(node, step, shares_space(parent))
    }

    /// `step` is from the box at this place to where the node is before it is turned.
    fn with(&self, node: &PaintNode, step: Matrix, in_same_space: bool) -> Self {
        let depth = node.depth.as_deref();
        let turn = depth.and_then(|depth| depth.transform).map(Matrix);
        let step = turn.map_or(step, |turn| step * turn);

        let mut place = if in_same_space {
            Self {
                on_page: self.on_page * step,
                in_space: self.in_space * step,
                plane: if is_turned(node) { node.id } else { self.plane },
                is_hidden: self.is_hidden && !depth.is_some_and(|depth| depth.has_own_back),
                ..*self
            }
        } else {
            Self { on_page: self.on_page * step.onto_page(), in_space: step, ..*self }
        };
        if shares_space(node) && !in_same_space {
            (place.space, place.plane) = (Some(node.id), node.id);
        }
        if depth.is_some_and(|depth| depth.hides_back) && place.in_space.shows_back() {
            place.is_hidden = true;
        }
        place
    }
}

/// The box of the element that a node is in. One that is only there for the layout, around text next
/// to other boxes, has no element and changes nothing about the space.
fn box_around<'a>(node: &PaintNode, nodes: &'a [PaintNode]) -> Option<&'a PaintNode> {
    let around = successors(node.parent, |parent| nodes[*parent].parent);
    around.map(|parent| &nodes[parent]).find(|parent| parent.element.is_some())
}

/// Whether it has a transform with depth.
fn is_turned(node: &PaintNode) -> bool {
    node.depth.as_ref().is_some_and(|depth| depth.transform.is_some())
}

/// Whether what is in it shares its space, with `transform-style: preserve-3d`.
fn shares_space(node: &PaintNode) -> bool {
    node.depth.as_ref().is_some_and(|depth| depth.is_shared)
}
