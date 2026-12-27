//! Skia, as the rest of the addon sees it: plain values, and objects without any `unsafe`.

mod bridge;
mod matrix;

use std::pin::Pin;

use cxx::{SharedPtr, UniquePtr};

use self::bridge::ffi;
pub use self::{
    bridge::ffi::{
        BlendMode, Color, ColorStop, Ellipse, FillRule, Filter, Image, Kernel, Layer, LightKind,
        Lighting, LineCap, LineJoin, Paint, Picture, Pixels, Point, Rect, Sampling, Shader, Spread,
        Stroke,
    },
    matrix::Matrix,
};

// SAFETY: Skia's images and filters never change after they are made, and count their owners
// atomically.
unsafe impl Send for Image {}
unsafe impl Sync for Image {}

/// Pixels in memory that can be drawn on.
pub struct Surface(UniquePtr<ffi::Surface>);

impl Surface {
    /// A transparent surface, or `None` when there is no memory for it.
    pub fn new(width: i32, height: i32) -> Option<Self> {
        let surface = ffi::new_surface(width, height);
        (!surface.is_null()).then_some(Self(surface))
    }

    pub fn canvas(&mut self) -> Canvas<'_> {
        Canvas(self.0.pin_mut().canvas())
    }

    pub fn clear(&mut self) {
        let clear = Paint { blend: BlendMode::Clear, ..Paint::default() };
        self.canvas().fill(&clear);
    }

    /// What is on the surface now; it doesn't change when the surface does.
    pub fn snapshot(&mut self) -> SharedPtr<Image> {
        self.0.pin_mut().snapshot()
    }

    /// The pixels in a rectangle, transparent where it is outside the surface.
    pub fn read(&mut self, x: i32, y: i32, width: i32, height: i32) -> Pixels {
        let data = vec![0; 4 * width as usize * height as usize];
        let mut pixels = Pixels { width, height, data };
        self.0.pin_mut().read(x, y, &mut pixels);
        pixels
    }

    pub fn write(&mut self, x: i32, y: i32, pixels: &Pixels) {
        self.0.pin_mut().write(x, y, pixels);
    }
}

/// Something to draw on, with a matrix and a clip that [`Canvas::restore`] puts back as they
/// were at the last [`Canvas::save`].
pub struct Canvas<'a>(Pin<&'a mut ffi::Canvas>);

impl Canvas<'_> {
    pub fn save(&mut self) {
        ffi::save(self.0.as_mut());
    }

    pub fn restore(&mut self) {
        ffi::restore(self.0.as_mut());
    }

    /// Goes on drawing on a layer of its own, which [`Canvas::restore`] puts on the canvas.
    pub fn begin_layer(&mut self, layer: &Layer) {
        ffi::save_layer(self.0.as_mut(), layer);
    }

    pub fn matrix(&self) -> Matrix {
        Matrix(ffi::matrix(&self.0))
    }

    pub fn set_matrix(&mut self, matrix: &Matrix) {
        ffi::set_matrix(self.0.as_mut(), &matrix.0);
    }

    pub fn concat(&mut self, matrix: &Matrix) {
        ffi::concat(self.0.as_mut(), &matrix.0);
    }

    pub fn clip(&mut self, path: &Path) {
        ffi::clip_path(self.0.as_mut(), &path.0, true);
    }

    /// Leaves out what is inside `path`.
    pub fn clip_out(&mut self, path: &Path) {
        ffi::clip_out_path(self.0.as_mut(), &path.0, true);
    }

    pub fn draw(&mut self, path: &Path, paint: &Paint) {
        ffi::draw_path(self.0.as_mut(), &path.0, paint);
    }

    /// Paints everything the clip leaves.
    pub fn fill(&mut self, paint: &Paint) {
        ffi::draw_paint(self.0.as_mut(), paint);
    }

    /// Draws the part `from` of an image on `to`.
    pub fn draw_image(
        &mut self,
        image: &Image,
        from: &Rect,
        to: &Rect,
        sampling: Sampling,
        paint: &Paint,
    ) {
        ffi::draw_image(self.0.as_mut(), image, from, to, sampling, paint);
    }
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
        path.add_rounded_rect(rect, radii);
        path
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

    /// The radii go clockwise from the top left corner.
    pub fn add_rounded_rect(&mut self, rect: &Rect, radii: &[Point; 4]) {
        self.0.pin_mut().add_rounded_rect(rect, radii);
    }

    pub fn add(&mut self, path: &Path, matrix: &Matrix) {
        self.0.pin_mut().add_path(&path.0, &matrix.0);
    }

    pub fn close(&mut self) {
        self.0.pin_mut().close();
    }

    pub fn transform(&mut self, matrix: &Matrix) {
        self.0.pin_mut().transform(&matrix.0);
    }

    pub fn offset(&mut self, by: Point) {
        self.transform(&Matrix::translation(by.x, by.y));
    }

    /// This path with a stroke of `width` around it.
    pub fn emboldened(&self, width: f32) -> Self {
        Self(self.0.emboldened(width))
    }

    /// The outline of what `stroke` covers.
    pub fn stroked(&self, stroke: &Stroke) -> Self {
        Self(self.0.stroked(stroke))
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

    pub const fn sized(x: f32, y: f32, width: f32, height: f32) -> Self {
        Self { left: x, top: y, right: x + width, bottom: y + height }
    }

    pub fn width(&self) -> f32 {
        self.right - self.left
    }

    pub fn height(&self) -> f32 {
        self.bottom - self.top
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
        self.with(Point::new(other.left, other.top)).with(Point::new(other.right, other.bottom))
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

impl Default for Paint {
    /// Fills with black.
    fn default() -> Self {
        Self {
            color: Color::BLACK,
            shader: SharedPtr::null(),
            blend: BlendMode::SrcOver,
            stroke: Stroke::default(),
            blur: 0.0,
            filter: SharedPtr::null(),
            anti_alias: true,
        }
    }
}

impl From<Color> for Paint {
    fn from(color: Color) -> Self {
        Self { color, ..Self::default() }
    }
}

impl From<SharedPtr<Shader>> for Paint {
    fn from(shader: SharedPtr<Shader>) -> Self {
        Self { shader, ..Self::default() }
    }
}

impl Default for Layer {
    /// Goes on what is below it as it is.
    fn default() -> Self {
        Self {
            bounds: Rect::default(),
            opacity: 1.0,
            blend: BlendMode::SrcOver,
            filter: SharedPtr::null(),
            backdrop: SharedPtr::null(),
            luminance: false,
        }
    }
}

/// The colours of a gradient and how they go on.
pub struct Gradient<'a> {
    pub stops: &'a [ColorStop],
    pub spread: Spread,
    /// Whether colours mix as CSS mixes them, by how opaque they are, or as canvas and SVG do.
    pub premultiplied: bool,
    pub matrix: Matrix,
}

impl Gradient<'_> {
    pub fn linear(&self, start: Point, end: Point) -> SharedPtr<Shader> {
        let matrix = &self.matrix.0;
        ffi::linear_gradient(start, end, self.stops, self.spread, self.premultiplied, matrix)
    }

    /// Goes from one circle to another.
    pub fn radial(
        &self,
        (start, start_radius): (Point, f32),
        (end, end_radius): (Point, f32),
    ) -> SharedPtr<Shader> {
        ffi::radial_gradient(
            start,
            start_radius,
            end,
            end_radius,
            self.stops,
            self.spread,
            self.premultiplied,
            &self.matrix.0,
        )
    }

    /// Goes round from one angle to another, in degrees clockwise from the right.
    pub fn conic(&self, center: Point, start: f32, end: f32) -> SharedPtr<Shader> {
        let matrix = &self.matrix.0;
        ffi::conic_gradient(center, start, end, self.stops, self.spread, self.premultiplied, matrix)
    }
}

impl Image {
    /// Reads a PNG, JPEG or WebP file, turned the way its EXIF orientation says.
    pub fn decode(data: &[u8]) -> Option<SharedPtr<Self>> {
        Some(ffi::decode(data)).filter(|image| !image.is_null())
    }

    pub fn from_pixels(pixels: &Pixels) -> SharedPtr<Self> {
        ffi::image_from_pixels(pixels)
    }

    pub fn shader(
        &self,
        across: Spread,
        down: Spread,
        sampling: Sampling,
        matrix: &Matrix,
    ) -> SharedPtr<Shader> {
        ffi::image_shader(self, across, down, sampling, &matrix.0)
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
    ) -> SharedPtr<Self> {
        ffi::noise(fractal, frequency, octaves, seed, tile)
    }
}

impl Picture {
    /// Records what `draw` draws in the rectangle from 0, 0.
    pub fn record(width: f32, height: f32, draw: impl FnOnce(&mut Canvas)) -> SharedPtr<Self> {
        let mut recorder = ffi::new_recorder(width, height);
        draw(&mut Canvas(recorder.pin_mut().recording()));
        recorder.pin_mut().finish()
    }

    /// Repeats the picture, `tile` by `tile`.
    pub fn shader(&self, tile: &Rect, matrix: &Matrix) -> SharedPtr<Shader> {
        ffi::picture_shader(self, tile, &matrix.0)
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
