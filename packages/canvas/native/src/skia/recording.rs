//! What is drawn on a surface, noted down to draw it later: on any thread, and without what ends up
//! behind something else.

use std::{collections::HashMap, mem, pin::Pin};

use cxx::SharedPtr;

use super::{
    Image, Layer, Matrix, Paint, Point, Rect, Sampling, Shader,
    bridge::ffi::{self, Outline},
    covers::{Covers, Seen, is_opaque},
    matrix::NEAREST,
};

/// One thing to do on a canvas. Where it does it is up to the matrix.
pub enum Act {
    Save,
    Layer(Layer),
    /// Ends what the last [`Act::Save`] or [`Act::Layer`] began.
    Restore,
    Clip(SharedPtr<Outline>),
    ClipOut(SharedPtr<Outline>),
    /// To what a shader fills, or to everything else.
    ClipSide(SharedPtr<Shader>, bool),
    Draw(SharedPtr<Outline>, Paint),
    Fill(Paint),
    Picture {
        image: SharedPtr<Image>,
        from: Rect,
        to: Rect,
        sampling: Sampling,
        paint: Paint,
    },
}

impl Act {
    pub fn perform(&self, canvas: Pin<&mut ffi::Canvas>) {
        match self {
            Self::Save => ffi::save(canvas),
            Self::Layer(layer) => ffi::save_layer(canvas, layer),
            Self::Restore => ffi::restore(canvas),
            Self::Clip(path) => ffi::clip_path(canvas, path),
            Self::ClipOut(path) => ffi::clip_out_path(canvas, path),
            Self::ClipSide(shader, inside) => ffi::clip_shader(canvas, shader, *inside),
            Self::Draw(path, paint) => ffi::draw_path(canvas, path, paint),
            Self::Fill(paint) => ffi::draw_paint(canvas, paint),
            Self::Picture { image, from, to, sampling, paint } => {
                ffi::draw_image(canvas, image, from, to, *sampling, paint);
            }
        }
    }

    fn paint(&self) -> Option<&Paint> {
        match self {
            Self::Draw(_, paint) | Self::Fill(paint) | Self::Picture { paint, .. } => Some(paint),
            _ => None,
        }
    }

    /// Whether a part of what it paints is the same as when it paints everything. Skia goes through an
    /// image in steps that it rounds, from where a row starts, except when one side is farther away.
    fn has_parts(&self, matrix: &Matrix) -> bool {
        let Some(paint) = self.paint() else { return false };
        let reads = matches!(self, Self::Picture { .. })
            || paint.shader.as_ref().is_some_and(|shader| shader.reads_pixels());
        let is_slanted = (matrix.0[3], matrix.0[7]) != (0.0, 0.0);
        !reads || is_slanted
    }

    /// Whether it can change more than what is under it.
    fn spreads(&self) -> bool {
        match self {
            Self::Layer(layer) => {
                layer.blend.reaches_everything()
                    || !layer.filter.is_null()
                    || !layer.backdrop.is_null()
            }
            _ => self.paint().is_some_and(|paint| paint.blur > 0.0),
        }
    }

    /// How much memory it takes, apart from images.
    fn bytes(&self) -> usize {
        let path = match self {
            Self::Clip(path) | Self::ClipOut(path) | Self::Draw(path, _) => path.bytes(),
            _ => 0,
        };
        mem::size_of::<Step>() + path
    }
}

/// An act, and where it takes place.
pub(super) struct Step {
    pub act: Act,
    /// Balanced already.
    pub matrix: Matrix,
    /// Around the pixels that it can change, and for a group around those of everything in it.
    bounds: Rect,
    /// Which step comes after it, or after the group that it begins.
    next: usize,
}

/// What is open at some point: a [`Act::Save`], a [`Act::Layer`], or the recording itself.
struct Scope {
    /// The step that opened it.
    start: usize,
    /// What [`Act::Restore`] goes back to.
    matrix: Matrix,
    /// The same for the clip.
    visible: Rect,
    /// Around the pixels that what was before it changes, in the scope around it.
    drawn: Rect,
}

pub struct Recording {
    steps: Vec<Step>,
    scopes: Vec<Scope>,
    matrix: Matrix,
    /// Around what the clip leaves.
    visible: Rect,
    /// Around the pixels that have changed since the last scope opened.
    drawn: Rect,
    is_blank: bool,
    covers: Covers,
    /// See the methods with these names.
    images: HashMap<u32, usize>,
    bytes: usize,
    has_copies: bool,
}

impl Recording {
    pub(super) fn new() -> Self {
        Self {
            steps: Vec::new(),
            scopes: Vec::new(),
            matrix: Matrix::IDENTITY,
            visible: Rect::EVERYTHING,
            drawn: Rect::NOTHING,
            is_blank: true,
            covers: Covers::default(),
            images: HashMap::new(),
            bytes: 0,
            has_copies: false,
        }
    }

    pub(super) fn matrix(&self) -> Matrix {
        self.matrix
    }

    pub(super) fn set_matrix(&mut self, matrix: Matrix) {
        self.matrix = matrix;
    }

    /// How much memory it takes, with the pictures that nobody else has.
    pub fn bytes(&self) -> usize {
        self.bytes
    }

    /// Whether it has a picture of a canvas that was only just drawn. Once something else is drawn on
    /// that, the picture needs memory of its own.
    pub fn has_copies(&self) -> bool {
        self.has_copies
    }

    /// The images that it draws, and how large each is when that isn't counted in
    /// [`Self::bytes`].
    pub fn images(&self) -> &HashMap<u32, usize> {
        &self.images
    }

    /// Notes down what happens to what is in `bounds`.
    pub(super) fn add(&mut self, act: Act, bounds: &Rect) {
        let matrix = self.matrix.balanced(bounds);
        let within = device_bounds(&matrix, bounds);
        let start = self.steps.len();

        match &act {
            Act::Save | Act::Layer(_) => {
                let Self { visible, drawn, .. } = *self;
                self.scopes.push(Scope { start, matrix, visible, drawn });
                self.drawn = Rect::NOTHING;
                self.covers.open(match &act {
                    Act::Layer(layer) => Some(layer),
                    _ => None,
                });
            }
            Act::Clip(path) => {
                self.covers.clip(Some((path, &matrix)));
                self.visible = self.visible.common(within);
            }
            Act::ClipOut(_) | Act::ClipSide(..) => self.covers.clip(None),
            // There is nothing yet that it could hide.
            _ if self.is_blank => {}
            Act::Draw(path, paint) if is_opaque(paint) => self.covers.path(start, path, &matrix),
            Act::Fill(paint) if is_opaque(paint) => self.covers.fill(start),
            // The cubic way to read a picture, never used in perspective, rounds its alpha so that what
            // is under it can matter.
            Act::Picture { image, from, to, sampling, paint }
                if is_opaque(paint) && (*sampling != Sampling::Cubic || !matrix.is_affine()) =>
            {
                self.covers.picture(start, image, [from, to], &matrix);
            }
            _ => {}
        }

        self.bytes += act.bytes();
        self.note_images(&act);
        self.is_blank &= act.paint().is_none();

        let bounds = match &act {
            Act::Draw(..) | Act::Picture { .. } if !act.spreads() => self.visible.common(within),
            _ => self.visible,
        };
        if act.paint().is_some() || act.spreads() {
            self.drawn = self.drawn.union(bounds);
        }
        self.steps.push(Step { act, matrix, bounds, next: start + 1 });
    }

    /// Ends the last [`Act::Save`] or [`Act::Layer`].
    pub(super) fn restore(&mut self) {
        let Some(Scope { start, matrix, visible, drawn }) = self.scopes.pop() else { return };
        let next = self.steps.len() + 1;
        self.steps.push(Step { act: Act::Restore, matrix, bounds: Rect::EVERYTHING, next });
        self.steps[start].next = next;
        self.steps[start].bounds = self.drawn;

        self.covers.close();
        self.matrix = matrix;
        self.visible = visible;
        self.drawn = self.drawn.union(drawn);
    }

    fn note_images(&mut self, act: &Act) {
        if let Act::Picture { image, .. } = act {
            let mut bytes = image.bytes() as usize;
            if image.is_fresh() && !self.images.contains_key(&image.id()) {
                self.bytes += mem::take(&mut bytes);
                self.has_copies = true;
            }
            self.images.entry(image.id()).or_insert(bytes);
        }
        if let Some(shader) = act.paint().and_then(|paint| paint.shader.as_ref())
            && shader.image_bytes() > 0
        {
            self.images.entry(shader.image_id()).or_insert(shader.image_bytes());
        }
    }

    /// Draws everything, and leaves the matrix, the clip and the layers as they are at the end.
    pub(super) fn draw_all(&self, mut canvas: Pin<&mut ffi::Canvas>) {
        for step in &self.steps {
            ffi::set_matrix(canvas.as_mut(), &step.matrix.0);
            step.act.perform(canvas.as_mut());
        }
        ffi::set_matrix(canvas, &self.matrix.0);
    }

    /// Draws what can be seen of it on a canvas of `size`, and returns what that is around. It can
    /// leave groups open.
    pub(super) fn draw(&self, mut canvas: Pin<&mut ffi::Canvas>, size: Point) -> Rect {
        let all = Rect::sized(0.0, 0.0, size.x, size.y);
        let hidden = self.covers.hide(size, |step| self.steps[step].bounds);
        let mut around = Rect::NOTHING;
        let mut i = 0;

        while let Some(Step { act, matrix, bounds, next }) = self.steps.get(i) {
            let bounds = bounds.common(all);
            let seen = match act {
                // These matter to what comes after them too.
                Act::Restore | Act::Clip(_) | Act::ClipOut(_) | Act::ClipSide(..) => Seen::All,
                _ => hidden.leaves(&bounds, *next),
            };
            if seen == Seen::Nothing {
                i = *next;
                continue;
            }
            let areas = match &seen {
                Seen::Part(areas) if act.has_parts(matrix) => Some(areas),
                _ => None,
            };
            if let Some(areas) = areas {
                ffi::save(canvas.as_mut());
                ffi::clip_to_areas(canvas.as_mut(), areas);
            }
            ffi::set_matrix(canvas.as_mut(), &matrix.0);
            act.perform(canvas.as_mut());
            if areas.is_some() {
                ffi::restore(canvas.as_mut());
            }
            i += 1;

            if let Act::Layer(_) = act {
                // All of it, as a filter brings in what is elsewhere.
                for Step { act, matrix, .. } in &self.steps[i..*next] {
                    ffi::set_matrix(canvas.as_mut(), &matrix.0);
                    act.perform(canvas.as_mut());
                }
                i = *next;
            }
            if act.paint().is_some() || matches!(act, Act::Layer(_)) {
                around = around.union(bounds);
            }
        }
        around
    }
}

/// Around the pixels that what is in `bounds` can end up on.
fn device_bounds(matrix: &Matrix, bounds: &Rect) -> Rect {
    /// From here on the sums below could be infinite.
    const LARGE: f32 = 1e15;

    if *bounds == Rect::NOTHING {
        return Rect::NOTHING;
    }
    let Rect { left, top, right, bottom } = *bounds;
    let is_small = |number: &f32| number.abs() < LARGE;
    if ![left, top, right, bottom].iter().chain(&matrix.0).all(is_small) {
        return Rect::EVERYTHING;
    }
    let corners = [(left, top), (right, top), (right, bottom), (left, bottom)].map(|(x, y)| {
        let [x, y] = [x, y].map(f64::from);
        let row = |i: usize| {
            let [across, down, start] = [i, 4 + i, 12 + i].map(|i| f64::from(matrix.0[i]));
            across * x + down * y + start
        };
        [row(0), row(1), row(3)]
    });
    // Skia leaves out what is nearer than that, and where it does so isn't precise.
    let nearest = f64::from(NEAREST);
    if corners.iter().all(|[.., distance]| *distance < nearest / 2.0) {
        return Rect::NOTHING;
    }
    if corners.iter().any(|[.., distance]| *distance < nearest * 2.0) {
        return Rect::EVERYTHING;
    }
    // The smooth edges are another pixel, and one more is for the rounding.
    let points =
        corners.map(|[x, y, distance]| Point::new((x / distance) as f32, (y / distance) as f32));
    points.into_iter().fold(Rect::NOTHING, Rect::with).outset(2.0)
}
