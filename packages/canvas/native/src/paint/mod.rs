//! Paints what Takumi has laid out.
//!
//! Takumi's paint tree is a list of nodes, each with what it draws in its own space, and of steps
//! that say in which order to draw them and what to put on a layer of its own. This follows the
//! steps; `drawables` draws what a node holds, `fills` what that is filled with, and `svg` the
//! pictures that are drawings themselves.

mod bounds;
mod drawables;
mod effects;
mod fills;
mod glyph;
mod shapes;
mod svg;
mod svg_filters;

use takumi_core::paint_tree::{DrawPart, Drawable, NodeKind, PaintNode, PaintStep, PaintTree};

pub use self::{
    effects::{css_filter, unknown_filter},
    glyph::Glyph,
    shapes::{color, matrix, run_matrix, run_start},
    svg::draw as draw_svg,
};
use crate::{
    image::Pictures,
    skia::{Canvas, Matrix},
};

/// Draws a paint tree, its top left corner where the canvas has its origin.
pub fn paint(canvas: &mut Canvas, tree: &PaintTree, pictures: &Pictures) {
    let origin = canvas.matrix();
    let mut painter = Painter { canvas, tree, pictures, origin };

    painter.canvas.save();
    painter.follow_steps();
    painter.canvas.restore();
}

struct Painter<'a, 'c> {
    canvas: &'a mut Canvas<'c>,
    tree: &'a PaintTree,
    pictures: &'a Pictures,
    /// Where the paint tree is on the canvas.
    origin: Matrix,
}

impl<'a> Painter<'a, '_> {
    fn follow_steps(&mut self) {
        let steps = &self.tree.document.steps;

        for (i, step) in steps.iter().enumerate() {
            match *step {
                PaintStep::Draw { node, part } => {
                    self.enter(node);
                    for drawable in drawables(self.node(node), part) {
                        self.draw(node, drawable);
                    }
                }
                PaintStep::BeginGroup { node } => self.begin_group(node, &steps[i + 1..]),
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

    fn node(&self, node: usize) -> &'a PaintNode {
        &self.tree.document.nodes[node]
    }

    /// Makes the canvas's space that of a node.
    fn enter(&mut self, node: usize) {
        let place = matrix(&self.node(node).transform);
        self.canvas.set_matrix(&(self.origin * place));
    }
}

fn drawables(node: &PaintNode, part: DrawPart) -> &[Drawable] {
    match (part, &node.kind) {
        (DrawPart::Outline, NodeKind::Box { outline, .. }) => outline,
        _ => &node.drawables,
    }
}
