//! Paints what Takumi has laid out.
//!
//! Takumi's paint tree is a list of nodes, each with what it draws in its own space, and of steps
//! that say in which order to draw them and what to put on a layer of its own. This follows the
//! steps; `drawables` draws what a node holds, `fills` what that is filled with, and `svg` the
//! pictures that are drawings themselves.

mod bounds;
mod depth;
mod drawables;
mod effects;
mod fills;
mod glyph;
mod shapes;
mod space;
mod svg;
mod svg_filters;

use takumi_core::paint_tree::{DrawPart, Drawable, NodeKind, PaintNode, PaintStep, PaintTree};

use self::space::Space;
use self::{
    bounds::inside,
    depth::{Part, sorted},
};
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
    let mut painter =
        Painter { canvas, tree, pictures, origin, space: Space::of(&tree.document), within: None };

    painter.canvas.save();
    painter.follow(&tree.document.steps);
    painter.canvas.restore();
}

struct Painter<'a, 'c> {
    canvas: &'a mut Canvas<'c>,
    tree: &'a PaintTree,
    pictures: &'a Pictures,
    /// Where the paint tree is on the canvas.
    origin: Matrix,
    space: Space,
    /// The space whose planes are being drawn.
    within: Option<usize>,
}

impl<'a> Painter<'a, '_> {
    fn follow(&mut self, steps: &[PaintStep]) {
        let mut next = 0;

        while let Some(step) = steps.get(next) {
            let i = next;
            if let Some(space) = self.space_entered(step) {
                let length =
                    steps[i..].iter().take_while(|step| self.is_inside(step, space)).count();
                next += length;
                self.draw_space(space, &steps[i..next]);
                continue;
            }
            next += 1;

            match *step {
                PaintStep::Draw { node, .. } if self.space.is_hidden(node) => {}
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

    /// The space that a step is in, unless its planes are what is being drawn.
    fn space_entered(&self, step: &PaintStep) -> Option<usize> {
        self.space.space(owner(step)).filter(|space| self.within != Some(*space))
    }

    fn is_inside(&self, step: &PaintStep, space: usize) -> bool {
        std::iter::successors(Some(owner(step)), |node| self.node(*node).parent)
            .any(|node| node == space)
    }

    /// Draws the planes of a space from the back to the front.
    fn draw_space(&mut self, space: usize, steps: &[PaintStep]) {
        let mut planes: Vec<(usize, Vec<PaintStep>)> = Vec::new();
        for step in steps {
            let plane = self.plane_of(owner(step), space);
            match planes.iter_mut().find(|(it, _)| *it == plane) {
                Some((_, steps)) => steps.push(step.clone()),
                None => planes.push((plane, vec![step.clone()])),
            }
        }
        let parts = planes.iter().enumerate().map(|(i, (plane, steps))| {
            let place = self.space.place(self.node(*plane));
            let bounds = inside(&place, &self.bounds(steps)).outset(1.0);
            Part::new(i, &bounds, &self.space.in_space(*plane))
        });
        let parts = sorted(parts.collect());
        // Where the space itself is on the page.
        let root = self.space.place(self.node(space));
        let back = self.space.in_space(space).flat().inverse().unwrap_or(Matrix::IDENTITY);
        let outer = self.within.replace(space);

        for part in parts {
            self.canvas.save();
            if part.is_cut {
                self.canvas.set_matrix(&(self.origin * root * back));
                self.canvas.clip(&part.outline());
            }
            self.follow(&planes[part.plane].1);
            self.canvas.restore();
        }
        self.within = outer;
    }

    /// The plane of a space that a node is on, which can have spaces of its own.
    fn plane_of(&self, mut node: usize, space: usize) -> usize {
        while self.space.space(node) != Some(space) {
            node = self.node(node).parent.expect("a space is around what is in it");
        }
        self.space.plane(node)
    }

    fn node(&self, node: usize) -> &'a PaintNode {
        &self.tree.document.nodes[node]
    }

    /// Makes the canvas's space that of a node.
    fn enter(&mut self, node: usize) {
        let place = self.space.place(self.node(node));
        self.canvas.set_matrix(&(self.origin * place));
    }
}

fn owner(step: &PaintStep) -> usize {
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
