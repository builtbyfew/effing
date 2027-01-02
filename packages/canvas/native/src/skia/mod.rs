//! Skia, as the rest of the addon sees it: plain values, and objects without any `unsafe`.

mod bridge;
mod covers;
mod matrix;
mod recording;

use std::{f32::consts::SQRT_2, pin::Pin};

use cxx::{SharedPtr, UniquePtr, memory::SharedPtrTarget};

use self::{
    bridge::ffi::{self, Outline},
    recording::Act,
};
pub use self::{
    bridge::ffi::{
        BlendMode, Color, ColorStop, Ellipse, FillRule, Filter, Image, Kernel, Layer, LightKind,
        Lighting, LineCap, LineJoin, Paint, Picture, Pixels, Point, Rect, Sampling, Shader, Spread,
        Stroke, init,
    },
    matrix::{Matrix, keep_positive},
    recording::Recording,
};

// SAFETY: none of these ever changes after it is made, apart from what Skia and `bridge.h` keep with
// it behind a lock, and their owners are counted atomically.
unsafe impl Send for Image {}
unsafe impl Sync for Image {}
unsafe impl Send for Outline {}
unsafe impl Sync for Outline {}
unsafe impl Send for Shader {}
unsafe impl Sync for Shader {}
unsafe impl Send for Filter {}
unsafe impl Sync for Filter {}

/// Pixels in memory that can be drawn on.
pub struct Surface {
    pixels: UniquePtr<ffi::Surface>,
    /// What is drawn since the last [`Surface::reset`], when it isn't on the pixels yet.
    recording: Option<Recording>,
    records: bool,
}

// SAFETY: nobody else has its canvas, and images of it count as above.
unsafe impl Send for Surface {}

/// How much memory a recording can take, and what it alone keeps in memory. What is drawn after that
/// goes right on the pixels.
const MOST_RECORDED: usize = 64 << 20;

impl Surface {
    /// A transparent surface, or `None` when there is no memory for it.
    pub fn new(width: i32, height: i32) -> Option<Self> {
        let pixels = ffi::new_surface(width, height);
        (!pixels.is_null()).then_some(Self { pixels, recording: None, records: false })
    }

    /// Makes it as it was when it was new.
    pub fn reset(&mut self) {
        if self.recording.is_none() {
            let mut canvas = self.pixels.pin_mut().canvas();
            ffi::restore_all(canvas.as_mut());
            ffi::draw_paint(canvas, &Paint { blend: BlendMode::Clear, ..Paint::default() });
        }
        self.recording = self.records.then(Recording::new);
    }

    /// Makes it as it was when it was new, and from then on only notes down what is drawn, every time
    /// until somebody needs the pixels. Who takes that first can do the drawing elsewhere.
    pub fn record(&mut self) {
        self.records = true;
        self.reset();
    }

    /// What is drawn since the last [`Surface::reset`], unless that is on the pixels already.
    pub fn take(&mut self) -> Option<Recording> {
        let recording = self.recording.take();
        if recording.is_some() {
            self.recording = Some(Recording::new());
        }
        recording
    }

    pub fn canvas(&mut self) -> Canvas<'_> {
        if (self.recording.as_ref()).is_some_and(|recording| recording.bytes() > MOST_RECORDED) {
            self.settle();
        }
        match &mut self.recording {
            Some(recording) => Canvas::Recording(recording),
            None => Canvas::Direct(self.pixels.pin_mut().canvas()),
        }
    }

    /// What is on the surface now; it doesn't change when the surface does.
    pub fn snapshot(&mut self) -> SharedPtr<Image> {
        self.settle();
        self.pixels.snapshot()
    }

    /// Reads the pixels at `x`, `y`. Those outside the surface stay as they are.
    pub fn read(&mut self, x: i32, y: i32, pixels: &mut Pixels) {
        self.settle();
        self.pixels.pin_mut().read(x, y, pixels);
    }

    pub fn write(&mut self, x: i32, y: i32, pixels: &Pixels) {
        self.settle();
        self.pixels.pin_mut().write(x, y, pixels);
    }

    /// Draws a recording, and returns what is around all that it has changed.
    pub fn draw(&mut self, recording: &Recording) -> Rect {
        let size = Point::new(self.pixels.width() as f32, self.pixels.height() as f32);
        let around = recording.draw(self.pixels.pin_mut().canvas(), size);
        ffi::restore_all(self.pixels.pin_mut().canvas());
        around
    }

    /// The red, green, blue and alpha of each pixel, multiplied by that alpha. Nobody has a snapshot
    /// with the same ones, or that would change too.
    pub fn pixels(&mut self) -> &mut [u8] {
        self.pixels.pin_mut().pixels()
    }

    /// Draws what is recorded, and goes on without recording.
    fn settle(&mut self) {
        if let Some(recording) = self.recording.take() {
            recording.draw_all(self.pixels.pin_mut().canvas());
        }
    }
}

/// Something to draw on, with a matrix and a clip that [`Canvas::restore`] puts back as they
/// were at the last [`Canvas::save`].
pub enum Canvas<'a> {
    Direct(Pin<&'a mut ffi::Canvas>),
    Recording(&'a mut Recording),
}

impl Canvas<'_> {
    pub fn save(&mut self) {
        self.act(Act::Save, || Rect::EVERYTHING);
    }

    pub fn restore(&mut self) {
        match self {
            Self::Direct(canvas) => ffi::restore(canvas.as_mut()),
            Self::Recording(recording) => recording.restore(),
        }
    }

    /// Goes on drawing on a layer of its own, which [`Canvas::restore`] puts on the canvas. The
    /// matrix that it puts back can be the same one in other numbers, see [`Matrix::balanced`].
    pub fn begin_layer(&mut self, layer: &Layer) {
        self.act(Act::Layer(layer.clone()), || layer.bounds);
    }

    pub fn matrix(&self) -> Matrix {
        match self {
            Self::Direct(canvas) => Matrix(ffi::matrix(canvas)),
            Self::Recording(recording) => recording.matrix(),
        }
    }

    pub fn set_matrix(&mut self, matrix: &Matrix) {
        match self {
            Self::Direct(canvas) => ffi::set_matrix(canvas.as_mut(), &matrix.0),
            Self::Recording(recording) => recording.set_matrix(*matrix),
        }
    }

    pub fn concat(&mut self, matrix: &Matrix) {
        match self {
            Self::Direct(canvas) => ffi::concat(canvas.as_mut(), &matrix.0),
            Self::Recording(recording) => {
                recording.set_matrix(Matrix(ffi::multiply(&recording.matrix().0, &matrix.0)));
            }
        }
    }

    pub fn clip(&mut self, path: &Path) {
        self.act(Act::Clip(path.0.outline().clone()), || path.bounds());
    }

    /// Clips to where `a * x + b * y` is more than `c`, or to everything else. Each pixel is on one
    /// side of that line, so there is no seam between the two.
    pub fn clip_side(&mut self, [a, b, c]: [f32; 3], is_more: bool) {
        let square = a * a + b * b;
        let at = |distance: f32| Point::new(a * distance / square, b * distance / square);
        let step = [Color::TRANSPARENT, Color::BLACK].map(|color| ColorStop { offset: 0.5, color });
        let shader = ffi::linear_gradient(
            at(c - square.sqrt()),
            at(c + square.sqrt()),
            &step,
            Spread::Pad,
            true,
            &Matrix::IDENTITY.0,
        );
        // There is none for a line that isn't one.
        if let Some(shader) = made(shader) {
            self.act(Act::ClipSide(shader, is_more), || Rect::NOTHING.with(at(c)));
        }
    }

    /// Leaves out what is inside `path`.
    pub fn clip_out(&mut self, path: &Path) {
        self.act(Act::ClipOut(path.0.outline().clone()), || path.bounds());
    }

    pub fn draw(&mut self, path: &Path, paint: &Paint) {
        let bounds = || path.bounds().outset(paint.stroke.reach());
        match self {
            // This happens a lot, so without a copy of the paint.
            Self::Direct(canvas) => directly(canvas.as_mut(), bounds, |canvas| {
                ffi::draw_path(canvas, path.0.outline(), paint);
            }),
            Self::Recording(recording) => {
                recording.add(Act::Draw(path.0.outline().clone(), paint.clone()), &bounds());
            }
        }
    }

    /// Paints everything the clip leaves.
    pub fn fill(&mut self, paint: &Paint) {
        self.act(Act::Fill(paint.clone()), || Rect::EVERYTHING);
    }

    /// Draws the part `from` of an image on `to`.
    pub fn draw_image(
        &mut self,
        image: &SharedPtr<Image>,
        from: &Rect,
        to: &Rect,
        sampling: Sampling,
        paint: &Paint,
    ) {
        let (image, paint) = (image.clone(), paint.clone());
        self.act(Act::Picture { image, from: *from, to: *to, sampling, paint }, || *to);
    }

    /// Does something with what is in `bounds`.
    fn act(&mut self, act: Act, bounds: impl FnOnce() -> Rect) {
        match self {
            Self::Direct(canvas) => directly(canvas.as_mut(), bounds, |canvas| act.perform(canvas)),
            Self::Recording(recording) => recording.add(act, &bounds()),
        }
    }
}

/// Does something with what is in `bounds`, with a matrix that suits that.
fn directly(
    mut canvas: Pin<&mut ffi::Canvas>,
    bounds: impl FnOnce() -> Rect,
    perform: impl FnOnce(Pin<&mut ffi::Canvas>),
) {
    let matrix = Matrix(ffi::matrix(&canvas));
    if matrix.is_affine() {
        return perform(canvas);
    }
    ffi::set_matrix(canvas.as_mut(), &matrix.balanced(&bounds()).0);
    perform(canvas.as_mut());
    ffi::set_matrix(canvas, &matrix.0);
}

pub struct Path(UniquePtr<ffi::Path>);

impl Path {
    pub fn new() -> Self {
        Self(ffi::new_path())
    }

    /// `None` when `data` isn't SVG path data.
    pub fn from_svg(data: &str) -> Option<Self> {
        let path = ffi::path_from_svg(data);
        (!path.is_null()).then_some(Self(path))
    }

    pub fn rect(rect: &Rect) -> Self {
        let mut path = Self::new();
        path.add_rect(rect);
        path
    }

    pub fn rounded_rect(rect: &Rect, radii: &[Point; 4]) -> Self {
        let mut path = Self::new();
        path.add_rounded_rect(rect, radii, true);
        path
    }

    /// All of them as one, with the fill rule of the first.
    pub fn merged(paths: impl IntoIterator<Item = Self>) -> Self {
        (paths.into_iter())
            .reduce(|mut all, path| {
                all.add(&path, &Matrix::IDENTITY);
                all
            })
            .unwrap_or_default()
    }

    pub fn with_fill_rule(mut self, rule: FillRule) -> Self {
        self.set_fill_rule(rule);
        self
    }

    pub fn is_empty(&self) -> bool {
        self.0.is_empty()
    }

    /// The smallest rectangle around what a fill covers.
    pub fn bounds(&self) -> Rect {
        self.0.bounds()
    }

    pub fn contains(&self, point: Point) -> bool {
        self.0.contains(point.x, point.y)
    }

    pub fn set_fill_rule(&mut self, rule: FillRule) {
        self.0.pin_mut().set_fill_rule(rule);
    }

    pub fn move_to(&mut self, to: Point) {
        self.0.pin_mut().move_to(to.x, to.y);
    }

    pub fn line_to(&mut self, to: Point) {
        self.0.pin_mut().line_to(to.x, to.y);
    }

    pub fn quad_to(&mut self, control: Point, to: Point) {
        self.0.pin_mut().quad_to(control.x, control.y, to.x, to.y);
    }

    pub fn cubic_to(&mut self, first: Point, second: Point, to: Point) {
        self.0.pin_mut().cubic_to(first.x, first.y, second.x, second.y, to.x, to.y);
    }

    /// Rounds the corner between a line to `corner` and one from there to `to`.
    pub fn arc_to(&mut self, corner: Point, to: Point, radius: f32) {
        self.0.pin_mut().arc_to(corner.x, corner.y, to.x, to.y, radius);
    }

    /// Adds a line to the start of an arc, and the arc. Both angles are in degrees.
    pub fn add_arc(&mut self, ellipse: &Ellipse, start: f32, sweep: f32) {
        self.0.pin_mut().add_arc(ellipse, start, sweep);
    }

    pub fn add_rect(&mut self, rect: &Rect) {
        self.0.pin_mut().add_rect(rect);
    }

    /// From the left of the top edge. The radii always go clockwise from the top left corner.
    pub fn add_rounded_rect(&mut self, rect: &Rect, radii: &[Point; 4], clockwise: bool) {
        self.0.pin_mut().add_rounded_rect(rect, radii, clockwise);
    }

    pub fn add(&mut self, path: &Path, matrix: &Matrix) {
        self.0.pin_mut().add_path(&path.0, &matrix.balanced(&path.bounds()).0);
    }

    pub fn close(&mut self) {
        self.0.pin_mut().close();
    }

    pub fn transform(&mut self, matrix: &Matrix) {
        let matrix = matrix.balanced(&self.bounds());
        self.0.pin_mut().transform(&matrix.0);
    }

    pub fn offset(&mut self, by: Point) {
        self.transform(&Matrix::translation(by.x, by.y));
    }

    /// This path with a stroke of `width` around it.
    pub fn emboldened(&self, width: f32) -> Self {
        Self(self.0.emboldened(width))
    }

    /// The outline of what `stroke` covers, as precise as it takes to draw it with `matrix`.
    pub fn stroked(&self, stroke: &Stroke, matrix: &Matrix) -> Self {
        Self(self.0.stroked(stroke, &matrix.balanced(&self.bounds()).0))
    }
}

impl Clone for Path {
    fn clone(&self) -> Self {
        Self(self.0.copy())
    }
}

impl Default for Path {
    fn default() -> Self {
        Self::new()
    }
}

impl Point {
    pub const fn new(x: f32, y: f32) -> Self {
        Self { x, y }
    }
}

impl Rect {
    /// Holds no point: what to start from to go round some.
    pub const NOTHING: Self = Self {
        left: f32::INFINITY,
        top: f32::INFINITY,
        right: f32::NEG_INFINITY,
        bottom: f32::NEG_INFINITY,
    };

    /// Holds every point.
    pub const EVERYTHING: Self = Self {
        left: f32::NEG_INFINITY,
        top: f32::NEG_INFINITY,
        right: f32::INFINITY,
        bottom: f32::INFINITY,
    };

    pub const fn sized(x: f32, y: f32, width: f32, height: f32) -> Self {
        Self { left: x, top: y, right: x + width, bottom: y + height }
    }

    pub fn width(&self) -> f32 {
        self.right - self.left
    }

    pub fn height(&self) -> f32 {
        self.bottom - self.top
    }

    pub fn center(&self) -> Point {
        Point::new((self.left + self.right) / 2.0, (self.top + self.bottom) / 2.0)
    }

    pub fn contains(&self, other: &Self) -> bool {
        self.left <= other.left
            && self.top <= other.top
            && self.right >= other.right
            && self.bottom >= other.bottom
    }

    /// This rectangle, made large enough to hold `point`.
    pub fn with(self, point: Point) -> Self {
        Self {
            left: self.left.min(point.x),
            top: self.top.min(point.y),
            right: self.right.max(point.x),
            bottom: self.bottom.max(point.y),
        }
    }

    /// The smallest rectangle around this one and `other`.
    pub fn union(self, other: Self) -> Self {
        Self {
            left: self.left.min(other.left),
            top: self.top.min(other.top),
            right: self.right.max(other.right),
            bottom: self.bottom.max(other.bottom),
        }
    }

    /// What this one and `other` both hold. With nothing in common, its sides have changed places.
    pub fn intersection(self, other: Self) -> Self {
        Self {
            left: self.left.max(other.left),
            top: self.top.max(other.top),
            right: self.right.min(other.right),
            bottom: self.bottom.min(other.bottom),
        }
    }

    /// The same, but without anything in common it is [`Self::NOTHING`].
    pub fn common(self, other: Self) -> Self {
        let both = self.intersection(other);
        if both.is_empty() { Self::NOTHING } else { both }
    }

    pub fn is_empty(&self) -> bool {
        self.left >= self.right || self.top >= self.bottom
    }

    /// Larger by `margin` on every side.
    pub fn outset(self, margin: f32) -> Self {
        Self {
            left: self.left - margin,
            top: self.top - margin,
            right: self.right + margin,
            bottom: self.bottom + margin,
        }
    }

    /// The smallest rectangle of whole numbers around this one.
    pub fn rounded_out(self) -> Self {
        Self {
            left: self.left.floor(),
            top: self.top.floor(),
            right: self.right.ceil(),
            bottom: self.bottom.ceil(),
        }
    }

    pub fn offset(self, by: Point) -> Self {
        Self::sized(self.left + by.x, self.top + by.y, self.width(), self.height())
    }
}

impl BlendMode {
    /// Whether it also changes the canvas where nothing is drawn.
    pub fn reaches_everything(self) -> bool {
        matches!(self, Self::Src | Self::SrcIn | Self::SrcOut | Self::DstIn | Self::DstATop)
    }
}

impl Color {
    /// The same colour, its channels in proportion to the light.
    pub fn linear(self) -> Self {
        let linear = |it: f32| match it {
            ..=0.04045 => it / 12.92,
            _ => ((it + 0.055) / 1.055).powf(2.4),
        };
        Self { r: linear(self.r), g: linear(self.g), b: linear(self.b), a: self.a }
    }

    pub const BLACK: Self = Self { r: 0.0, g: 0.0, b: 0.0, a: 1.0 };
    pub const TRANSPARENT: Self = Self { a: 0.0, ..Self::BLACK };

    /// This colour, `opacity` times as opaque.
    pub fn faded(self, opacity: f32) -> Self {
        Self { a: self.a * opacity, ..self }
    }
}

/// From red, green, blue and alpha, each up to 255.
impl From<[u8; 4]> for Color {
    fn from(rgba: [u8; 4]) -> Self {
        let [r, g, b, a] = rgba.map(|part| f32::from(part) / 255.0);
        Self { r, g, b, a }
    }
}

impl Default for Stroke {
    /// No stroke: a fill.
    fn default() -> Self {
        Self {
            width: 0.0,
            cap: LineCap::Butt,
            join: LineJoin::Miter,
            miter_limit: 4.0,
            dash: Vec::new(),
            dash_offset: 0.0,
        }
    }
}

impl Stroke {
    /// How far from a line it can draw: at the end of a miter, or the corner of a square.
    pub fn reach(&self) -> f32 {
        let corner = match self.join {
            LineJoin::Miter => self.miter_limit.max(SQRT_2),
            _ => SQRT_2,
        };
        self.width / 2.0 * corner
    }
}

impl Default for Paint {
    /// Fills with black.
    fn default() -> Self {
        Self {
            color: Color::BLACK,
            shader: SharedPtr::null(),
            blend: BlendMode::SrcOver,
            stroke: Stroke::default(),
            blur: 0.0,
            anti_alias: true,
        }
    }
}

impl From<Color> for Paint {
    fn from(color: Color) -> Self {
        Self { color, ..Self::default() }
    }
}

/// Paints with a shader, and without one nothing.
impl From<Option<SharedPtr<Shader>>> for Paint {
    fn from(shader: Option<SharedPtr<Shader>>) -> Self {
        match shader {
            Some(shader) => Self { shader, ..Self::default() },
            None => Color::TRANSPARENT.into(),
        }
    }
}

impl Default for Layer {
    /// Goes on what is below it as it is.
    fn default() -> Self {
        Self {
            bounds: Rect::EVERYTHING,
            opacity: 1.0,
            blend: BlendMode::SrcOver,
            filter: SharedPtr::null(),
            backdrop: SharedPtr::null(),
            luminance: false,
        }
    }
}

/// What Skia made, or `None` when it wouldn't.
fn made<T: SharedPtrTarget>(object: SharedPtr<T>) -> Option<SharedPtr<T>> {
    (!object.is_null()).then_some(object)
}

/// The colours of a gradient and how they go on. Without any there is no shader.
pub struct Gradient<'a> {
    pub stops: &'a [ColorStop],
    pub spread: Spread,
    /// Whether colours mix as CSS mixes them, by how opaque they are, or as canvas and SVG do.
    pub premultiplied: bool,
    pub matrix: Matrix,
}

impl Gradient<'_> {
    pub fn linear(&self, start: Point, end: Point) -> Option<SharedPtr<Shader>> {
        let matrix = &self.matrix.0;
        made(ffi::linear_gradient(start, end, self.stops, self.spread, self.premultiplied, matrix))
    }

    /// Goes from one circle to another.
    pub fn radial(
        &self,
        (start, start_radius): (Point, f32),
        (end, end_radius): (Point, f32),
    ) -> Option<SharedPtr<Shader>> {
        made(ffi::radial_gradient(
            start,
            start_radius,
            end,
            end_radius,
            self.stops,
            self.spread,
            self.premultiplied,
            &self.matrix.0,
        ))
    }

    /// Goes round from one angle to another, in degrees clockwise from the right.
    pub fn conic(&self, center: Point, start: f32, end: f32) -> Option<SharedPtr<Shader>> {
        let matrix = &self.matrix.0;
        let Self { stops, spread, premultiplied, .. } = *self;
        made(ffi::conic_gradient(center, start, end, stops, spread, premultiplied, matrix))
    }
}

impl Pixels {
    /// Transparent ones, or `None` for a size that is negative or takes gigabytes.
    pub fn new(width: i32, height: i32) -> Option<Self> {
        let bytes = Self::bytes(width, height)?;
        (bytes <= i32::MAX as usize).then(|| Self { width, height, data: vec![0; bytes] })
    }

    /// `None` when `data` isn't what `width` by `height` pixels take.
    pub fn from_rgba(width: i32, height: i32, data: Vec<u8>) -> Option<Self> {
        (Self::bytes(width, height)? == data.len()).then_some(Self { width, height, data })
    }

    pub fn into_rgba(self) -> Vec<u8> {
        self.data
    }

    fn bytes(width: i32, height: i32) -> Option<usize> {
        let [across, down] = [width, height].map(usize::try_from);
        across.ok()?.checked_mul(down.ok()?)?.checked_mul(4)
    }
}

impl Image {
    /// Reads a PNG, JPEG or WebP file, turned the way its EXIF orientation says.
    pub fn decode(data: &[u8]) -> Option<SharedPtr<Self>> {
        made(ffi::decode(data))
    }

    /// The red, green, blue and alpha of each pixel, multiplied by that alpha.
    pub fn pixels(&self) -> &[[u8; 4]] {
        self.premultiplied().as_chunks().0
    }

    /// How much memory it takes.
    pub fn bytes(&self) -> i64 {
        4 * i64::from(self.width()) * i64::from(self.height())
    }

    pub fn from_pixels(pixels: &Pixels) -> SharedPtr<Self> {
        ffi::image_from_pixels(pixels, false)
    }

    /// From what [`Self::pixels`] gives. `None` when that isn't `width` by `height` pixels.
    pub fn from_premultiplied(width: i32, height: i32, data: Vec<u8>) -> Option<SharedPtr<Self>> {
        let pixels = Pixels::from_rgba(width, height, data)?;
        made(ffi::image_from_pixels(&pixels, true))
    }

    pub fn shader(
        &self,
        across: Spread,
        down: Spread,
        sampling: Sampling,
        matrix: &Matrix,
    ) -> Option<SharedPtr<Shader>> {
        made(ffi::image_shader(self, across, down, sampling, &matrix.0))
    }
}

impl Shader {
    /// The noise of SVG's `feTurbulence`. It repeats after `tile`, unless that is empty.
    pub fn noise(
        fractal: bool,
        frequency: Point,
        octaves: i32,
        seed: f32,
        tile: Point,
    ) -> Option<SharedPtr<Self>> {
        made(ffi::noise(fractal, frequency, octaves, seed, tile))
    }
}

impl Picture {
    /// Records what `draw` draws in `area`.
    pub fn record(area: &Rect, draw: impl FnOnce(&mut Canvas)) -> SharedPtr<Self> {
        let mut recorder = ffi::new_recorder(area);
        draw(&mut Canvas::Direct(recorder.pin_mut().recording()));
        recorder.pin_mut().finish()
    }

    /// Repeats the picture, `tile` by `tile`.
    pub fn shader(&self, tile: &Rect, matrix: &Matrix) -> Option<SharedPtr<Shader>> {
        made(ffi::picture_shader(self, tile, &matrix.0))
    }
}

/// What a drawing or a layer goes through. Most take what comes out of an earlier one, or, when
/// that is a null pointer, the drawing itself.
pub mod filter {
    pub use super::bridge::ffi::{
        arithmetic, blend, blur, color_matrix, color_tables, convolve, crop, dilate, displace,
        drop_shadow, erode, from_linear, light, picture_filter as picture, shader_filter as shader,
        shift, tile, to_linear,
    };
}
