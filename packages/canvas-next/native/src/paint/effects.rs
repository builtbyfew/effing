//! What happens to a box and everything in it as a whole: opacity, blending, filters and masks.

use cxx::SharedPtr;
use takumi_core::{
    geometry::Size,
    paint_tree::{Effects, NodeKind, PaintFilter, PaintStep, PaintTree},
    style::{Filters, FromCssStr},
};

use super::{
    Painter,
    shapes::{blend_mode, color, matrix},
};
use crate::{
    fonts::Fonts,
    skia::{BlendMode, Filter, Layer, Matrix, Path, Point, Spread, filter},
};

impl<'a> Painter<'a, '_> {
    /// Starts the layer of a box, whose steps are the first of `steps`.
    pub(super) fn begin_group(&mut self, node: usize, steps: &[PaintStep]) {
        self.canvas.save();
        self.enter(node);

        let Some(effects) = self.effects(node) else {
            self.canvas.begin_layer(&Layer::default());
            return;
        };

        if let Some(clip) = &effects.clip {
            self.canvas.clip(&clip.into());
        }
        if !effects.backdrop_filters.is_empty() {
            self.filter_backdrop(node, effects);
        }

        let filter = filter(&effects.filters, SharedPtr::null());
        let opacity = effects.opacity;
        let blend = blend_mode(&effects.blend_mode);
        // A layer as small as can be saves the most time there is to save here.
        let bounds = self.bounds(steps).unwrap_or_default();
        if effects.filters.is_empty() {
            self.canvas.set_matrix(&self.origin);
            self.canvas.begin_layer(&Layer { bounds, opacity, blend, ..Layer::default() });
            return;
        }

        // A filter goes by the space of the box: it turns and grows along.
        let place = matrix(&self.node(node).transform);
        let bounds = place.inverse().map(|back| back.map_rect(&bounds)).unwrap_or_default();
        if effects.mask.is_none() {
            self.canvas.begin_layer(&Layer { bounds, opacity, blend, filter, ..Layer::default() });
        } else {
            // The mask is not to be filtered, so what it masks has a layer to itself.
            self.canvas.begin_layer(&Layer { opacity, blend, ..Layer::default() });
            self.canvas.begin_layer(&Layer { bounds, filter, ..Layer::default() });
        }
    }

    pub(super) fn end_group(&mut self, node: usize) {
        if let Some(effects) = self.effects(node)
            && effects.mask.is_some()
        {
            if !effects.filters.is_empty() {
                self.canvas.restore();
            }
            self.mask(node, effects);
        }

        self.canvas.restore();
        self.canvas.restore();
    }

    fn effects(&self, node: usize) -> Option<&'a Effects> {
        match &self.node(node).kind {
            NodeKind::Box { effects, .. } => effects.as_deref(),
            _ => None,
        }
    }

    /// Filters what is below a box, in the shape of the box.
    fn filter_backdrop(&mut self, node: usize, effects: &Effects) {
        let Some(clip) = effects.backdrop_clip.as_ref().map(Path::from) else { return };

        self.canvas.save();
        self.canvas.clip(&clip);

        // A box that is turned looks through an upright window that is just as large as it needs.
        let matrix = self.canvas.matrix();
        let mut window = clip.bounds();
        let size = matrix.magnification(window.center());
        if !matrix.is_upright() && size.is_normal() {
            window = (Matrix::scale(1.0 / size, 1.0 / size) * matrix).map_rect(&window);
            self.canvas.set_matrix(&Matrix::scale(size, size));
        }

        // Past the edges of the window it sees it mirrored, not what is next to it.
        let below = filter::crop(&window, Spread::Reflect, &SharedPtr::null());
        self.canvas.begin_layer(&Layer {
            opacity: effects.opacity,
            backdrop: filter(&effects.backdrop_filters, below),
            ..Layer::default()
        });
        self.mask(node, effects);
        self.canvas.restore();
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

/// The value of CSS's `filter` for something that isn't in a document. `None` if it isn't one.
pub fn css_filter(value: &str, fonts: &Fonts) -> Option<SharedPtr<Filter>> {
    let filters = Filters::from_css_str(value).ok()?;
    let filters = PaintFilter::chain(&filters, Size::default(), &fonts.context(Point::default()));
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
