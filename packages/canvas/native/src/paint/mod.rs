//! Paints what Takumi has laid out.
//!
//! Takumi's paint tree is a list of nodes, each with what it draws in its own space, and of steps
//! that say in which order to draw them and what to put on a layer of its own. This follows the
//! steps; `drawables` draws what a node holds, `fills` what that is filled with, and `svg` the
//! pictures that are drawings themselves. `places` and `planes` are for what is turned in depth.

mod bounds;
mod drawables;
mod effects;
mod fills;
mod glyph;
mod places;
mod planes;
mod shapes;
mod svg;
mod svg_filters;

use std::iter::successors;

use takumi_core::paint_tree::{DrawPart, Drawable, NodeKind, PaintNode, PaintStep, PaintTree};

pub use self::{
    effects::{css_filter, unknown_filter},
    glyph::Glyph,
    places::Places,
    shapes::{color, run_matrix, run_start},
    svg::draw as draw_svg,
};
use crate::{
    image::Pictures,
    skia::{Canvas, Matrix},
};

/// Draws a paint tree, its top left corner where the canvas has its origin.
pub fn paint(canvas: &mut Canvas, tree: &PaintTree, pictures: &Pictures) {
    let origin = canvas.matrix();
    let places = Places::new(&tree.document);
    let mut painter = Painter { canvas, tree, pictures, origin, places: &places, within: None };

    painter.canvas.save();
    painter.follow_steps(&tree.document.steps);
    painter.canvas.restore();
}

struct Painter<'a, 'c> {
    canvas: &'a mut Canvas<'c>,
    tree: &'a PaintTree,
    pictures: &'a Pictures,
    /// Where the paint tree is on the canvas.
    origin: Matrix,
    places: &'a Places<'a>,
    /// The box of the space whose planes are being drawn.
    within: Option<usize>,
}

impl<'a> Painter<'a, '_> {
    fn follow_steps(&mut self, mut steps: &[PaintStep]) {
        while let Some((step, rest)) = steps.split_first() {
            let space = self.places.space(node_of(step));
            if let Some(space) = space
                && self.within != Some(space)
            {
                let (inside, after) = steps.split_at(self.count_in(space, steps));
                self.draw_space(space, inside);
                steps = after;
                continue;
            }
            steps = rest;

            match *step {
                PaintStep::Draw { node, .. } if self.places.is_hidden(node) => {}
                // All in a group is flat on it.
                PaintStep::BeginGroup { node } if self.places.is_hidden(node) => {
                    steps = &rest[self.count_in(node, rest)..];
                }
                PaintStep::Draw { node, part } => {
                    self.enter(node);
                    for drawable in drawables(self.node(node), part) {
                        self.draw(node, drawable);
                    }
                }
                PaintStep::BeginGroup { node } => self.begin_group(node, rest),
                PaintStep::EndGroup { node } => self.end_group(node),
                PaintStep::BeginClip { node } => {
                    self.canvas.save();
                    self.enter(node);
                    if let NodeKind::Box { overflow_clip: Some(clip), .. } = &self.node(node).kind {
                        self.canvas.clip(&clip.into());
                    }
                }
                PaintStep::EndClip { .. } => self.canvas.restore(),
            }
        }
    }

    /// How many of the steps, from the first on, are for a box or what is in it. That is all of
    /// them for a box that is a group or has a space: nothing else is drawn in between.
    fn count_in(&self, container: usize, steps: &[PaintStep]) -> usize {
        let is_inside = |step: &&PaintStep| {
            let mut around = successors(Some(node_of(step)), |node| self.node(*node).parent);
            around.any(|node| node == container)
        };
        steps.iter().take_while(is_inside).count()
    }

    fn node(&self, node: usize) -> &'a PaintNode {
        &self.tree.document.nodes[node]
    }

    /// Makes the canvas's space that of a node.
    fn enter(&mut self, node: usize) {
        let place = self.places.on_page(node);
        self.canvas.set_matrix(&(self.origin * place));
    }
}

/// The node that a step is about.
fn node_of(step: &PaintStep) -> usize {
    match *step {
        PaintStep::Draw { node, .. }
        | PaintStep::BeginGroup { node }
        | PaintStep::EndGroup { node }
        | PaintStep::BeginClip { node }
        | PaintStep::EndClip { node } => node,
    }
}

fn drawables(node: &PaintNode, part: DrawPart) -> &[Drawable] {
    match (part, &node.kind) {
        (DrawPart::Outline, NodeKind::Box { outline, .. }) => outline,
        _ => &node.drawables,
    }
}
