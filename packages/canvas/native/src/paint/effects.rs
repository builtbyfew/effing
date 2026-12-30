//! What happens to a box and everything in it as a whole: opacity, blending, filters and masks.

use cxx::SharedPtr;
use takumi_core::{
    geometry::Size,
    paint_tree::{Effects, NodeKind, PaintFilter, PaintStep, PaintTree},
    style::{Filters, FromCssStr},
};

use super::{
    Painter,
    shapes::{blend_mode, color},
};
use crate::{
    fonts::Fonts,
    skia::{BlendMode, Filter, Layer, Matrix, Paint, Path, Point, Rect, Spread, filter},
    text::TextStyle,
};

impl<'a> Painter<'a, '_> {
    /// Starts the layer of a box, whose steps are the first of `steps`. A layer is a pixel larger
    /// than what is on it, for smooth edges.
    pub(super) fn begin_group(&mut self, node: usize, steps: &[PaintStep]) {
        let page = &Matrix::IDENTITY;
        self.canvas.save();

        let Some(effects) = self.effects(node) else {
            self.canvas.set_matrix(&self.origin);
            let bounds = self.bounds(&mut steps.iter(), page).outset(1.0);
            self.canvas.begin_layer(&Layer { bounds, ..Layer::default() });
            return;
        };
        self.enter(node);

        if let Some(clip) = &effects.clip {
            self.canvas.clip(&clip.into());
        }

        let mut layer = Layer {
            opacity: effects.opacity,
            blend: blend_mode(&effects.blend_mode),
            filter: filter(&effects.filters, SharedPtr::null()),
            ..Layer::default()
        };
        if let Some(clip) = &effects.backdrop_clip {
            let bounds = self.group_bounds(node, &mut steps.iter(), page).outset(1.0);
            self.begin_backdrop(effects, &clip.into(), &bounds);
            layer.opacity = 1.0;
        } else if has_outer_layer(effects) {
            let Layer { opacity, blend, .. } = layer;
            let bounds = self.group_bounds(node, &mut steps.iter(), page).outset(1.0);
            self.canvas.set_matrix(&self.origin);
            self.canvas.begin_layer(&Layer { bounds, opacity, blend, ..Layer::default() });
            (layer.opacity, layer.blend) = (1.0, BlendMode::SrcOver);
        }

        if effects.filters.is_empty() {
            self.canvas.set_matrix(&self.origin);
            layer.bounds = self.bounds(&mut steps.iter(), page).outset(1.0);
        } else {
            // A filter goes by the space of the box: it turns and grows along.
            self.enter(node);
            let bounds = self.bounds_on(node, &mut steps.iter());
            layer.bounds = bounds.outset(1.0 / self.canvas.matrix().magnification(bounds.center()));
        }
        self.canvas.begin_layer(&layer);
    }

    pub(super) fn end_group(&mut self, node: usize) {
        if let Some(effects) = self.effects(node) {
            if has_outer_layer(effects) {
                self.canvas.restore();
            }
            self.mask(node, effects);
        }

        self.canvas.restore();
        self.canvas.restore();
    }

    pub(super) fn effects(&self, node: usize) -> Option<&'a Effects> {
        match &self.node(node).kind {
            NodeKind::Box { effects, .. } => effects.as_deref(),
            _ => None,
        }
    }

    /// Starts a layer with what is below a box, filtered and in the shape of the box. What the box
    /// draws comes on top of that, all within `bounds`, and its opacity and mask are for both
    /// together. Chrome moves it to whole pixels under any transform, which would make it shake in
    /// an animation.
    fn begin_backdrop(&mut self, effects: &Effects, shape: &Path, bounds: &Rect) {
        let place = self.canvas.matrix();
        // Skia doesn't go by the bounds of a layer that starts with what is below it, but it does by
        // a clip. In perspective it isn't easily said which pixels to clip to.
        if self.origin.is_affine() {
            // One more pixel, for a layer whose pixels don't fall on those of the canvas.
            let pixels = self.origin.map_rect(bounds).rounded_out().outset(1.0);
            self.canvas.set_matrix(&Matrix::IDENTITY);
            self.canvas.clip(&Path::rect(&pixels));
            self.canvas.set_matrix(&place);
        }

        // A box that is turned looks through an upright window that is just as large as it needs.
        let mut window = shape.bounds();
        let size = place.magnification(window.center());
        if !place.is_upright() && size.is_normal() {
            window = (Matrix::scale(1.0 / size, 1.0 / size) * place).map_rect(&window);
            self.canvas.set_matrix(&Matrix::scale(size, size));
        }

        // Past the edges of the window it sees it mirrored, not what is next to it.
        let below = filter::crop(&window, Spread::Reflect, &SharedPtr::null());
        let seen = filter(&effects.backdrop_filters, below);
        // The filters of the box itself don't get to see that it has edges. Only the window is
        // filtered, not all of the layer: that would be slow.
        let seen = filter(&effects.filters, seen);
        self.canvas.begin_layer(&Layer {
            opacity: effects.opacity,
            backdrop: filter::crop(&window, Spread::Decal, &seen),
            ..Layer::default()
        });

        self.canvas.set_matrix(&place);
        self.canvas.save();
        self.canvas.clip_out(shape);
        self.canvas.fill(&Paint { blend: BlendMode::Clear, ..Paint::default() });
        self.canvas.restore();
    }

    /// Keeps of the current layer what the mask of a box covers.
    fn mask(&mut self, node: usize, effects: &Effects) {
        if let Some(mask) = &effects.mask {
            self.canvas.begin_layer(&Layer { blend: BlendMode::DstIn, ..Layer::default() });
            self.enter(node);
            for drawable in mask {
                self.draw(node, drawable);
            }
            self.canvas.restore();
        }
    }
}

/// Whether what a box draws has a layer to itself in the one with its opacity and mask: neither the
/// mask nor what is below the box goes through the filter of what it draws.
fn has_outer_layer(effects: &Effects) -> bool {
    effects.backdrop_clip.is_some() || (effects.mask.is_some() && !effects.filters.is_empty())
}

/// A list of CSS filters as one, each applied to what the one before it gives and the first to
/// `input`.
fn filter(filters: &[PaintFilter], input: SharedPtr<Filter>) -> SharedPtr<Filter> {
    filters.iter().fold(input, |input, one| match one {
        PaintFilter::Blur { radius } => filter::blur(*radius, *radius, Spread::Decal, &input),
        PaintFilter::ColorMatrix { matrix } => {
            let matrix = matrix.as_slice().try_into().expect("four rows of five");
            filter::color_matrix(matrix, &input)
        }
        PaintFilter::DropShadow { offset, blur, color: shadow } => {
            let blur = Point::new(*blur, *blur);
            filter::drop_shadow((*offset).into(), blur, color(*shadow, 1.0), false, &input)
        }
        // Refused before it gets here: see `unknown`.
        PaintFilter::Unsupported { .. } => input,
    })
}

/// The value of CSS's `filter` for something that isn't in a document, where text is in `style`.
/// `None` if it isn't one.
pub fn css_filter(value: &str, style: &TextStyle, fonts: &Fonts) -> Option<SharedPtr<Filter>> {
    let filters = Filters::from_css_str(value).ok()?;
    let mut context = fonts.context(Point::default());
    context.sizing.font_size = style.font_size(&context.sizing);
    let filters = PaintFilter::chain(&filters, Size::default(), &context);
    unknown(&filters).is_none().then(|| filter(&filters, SharedPtr::null()))
}

/// A filter in a document that can't be drawn: one of an SVG that is somewhere else.
pub fn unknown_filter(tree: &PaintTree) -> Option<&str> {
    tree.document.nodes.iter().find_map(|node| match &node.kind {
        NodeKind::Box { effects: Some(effects), .. } => {
            unknown(&effects.filters).or_else(|| unknown(&effects.backdrop_filters))
        }
        _ => None,
    })
}

fn unknown(filters: &[PaintFilter]) -> Option<&str> {
    filters.iter().find_map(|filter| match filter {
        PaintFilter::Unsupported { css } => Some(css.as_str()),
        _ => None,
    })
}
