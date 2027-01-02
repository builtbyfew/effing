//! The Rust half of the bridge to Skia. `bridge.cpp` is the other half, and `cxx` checks at
//! compile time that the two agree. Everything that crosses is either plain data or an object
//! that C++ owns; [`crate::skia`] is what the rest of the addon uses.

#[cxx::bridge(namespace = "effing")]
pub mod ffi {
    #[derive(Debug, Clone, Copy, PartialEq, Default)]
    struct Point {
        x: f32,
        y: f32,
    }

    #[derive(Debug, Clone, Copy, PartialEq, Default)]
    struct Rect {
        left: f32,
        top: f32,
        right: f32,
        bottom: f32,
    }

    #[derive(Debug, Clone, Copy, PartialEq)]
    struct Ellipse {
        center: Point,
        radii: Point,
        /// How far it is turned, in degrees.
        rotation: f32,
    }

    /// A colour in sRGB, each part from 0 to 1, not premultiplied.
    #[derive(Debug, Clone, Copy, PartialEq)]
    struct Color {
        r: f32,
        g: f32,
        b: f32,
        a: f32,
    }

    #[derive(Debug, Clone, Copy, PartialEq)]
    struct ColorStop {
        offset: f32,
        color: Color,
    }

    /// The names of `SkBlendMode`, whose values these are.
    #[derive(Debug)]
    #[repr(i32)]
    enum BlendMode {
        Clear,
        Src,
        Dst,
        SrcOver,
        DstOver,
        SrcIn,
        DstIn,
        SrcOut,
        DstOut,
        SrcATop,
        DstATop,
        Xor,
        Plus,
        Modulate,
        Screen,
        Overlay,
        Darken,
        Lighten,
        ColorDodge,
        ColorBurn,
        HardLight,
        SoftLight,
        Difference,
        Exclusion,
        Multiply,
        Hue,
        Saturation,
        Color,
        Luminosity,
    }

    /// Which points are inside a path: `SkPathFillType`.
    #[derive(Debug)]
    #[repr(i32)]
    enum FillRule {
        NonZero,
        EvenOdd,
    }

    #[derive(Debug)]
    #[repr(i32)]
    enum LineCap {
        Butt,
        Round,
        Square,
    }

    #[derive(Debug)]
    #[repr(i32)]
    enum LineJoin {
        Miter,
        Round,
        Bevel,
    }

    /// What there is past the edge of a gradient, a tile or a blurred picture: `SkTileMode`.
    #[derive(Debug)]
    #[repr(i32)]
    enum Spread {
        /// Its last colour goes on.
        Pad,
        Repeat,
        Reflect,
        /// Nothing.
        Decal,
    }

    /// How a picture is read when its pixels don't fall on those it is drawn on.
    #[derive(Debug)]
    #[repr(i32)]
    enum Sampling {
        /// The nearest pixel.
        Nearest,
        /// Between the pixels, and of a picture that gets much smaller between those of a smaller
        /// version, or most of them wouldn't count.
        Smooth,
        /// Mitchell's cubic, for a picture that gets larger.
        Cubic,
    }

    #[derive(Debug, Clone, PartialEq)]
    struct Stroke {
        width: f32,
        cap: LineCap,
        join: LineJoin,
        miter_limit: f32,
        /// Lengths of dashes and gaps, an even number of them. Empty for a solid line.
        dash: Vec<f32>,
        dash_offset: f32,
    }

    /// How something is drawn. A value: there is no paint object to keep.
    #[derive(Clone)]
    struct Paint {
        /// Where there is a `shader`, only its alpha counts.
        color: Color,
        shader: SharedPtr<Shader>,
        blend: BlendMode,
        /// Strokes a path rather than filling it; its `width` is 0 for a fill.
        stroke: Stroke,
        /// The standard deviation of a blur of the shape's edge, in the units of the canvas.
        blur: f32,
        anti_alias: bool,
    }

    /// How a layer goes onto what is below it.
    #[derive(Clone)]
    struct Layer {
        /// What it holds stays within this. The smaller it is, the less time the layer takes.
        bounds: Rect,
        opacity: f32,
        blend: BlendMode,
        filter: SharedPtr<Filter>,
        /// What the layer starts with: the picture below it, through this filter.
        backdrop: SharedPtr<Filter>,
        /// Turns the layer's luminance into its alpha, as an SVG mask does.
        luminance: bool,
    }

    /// `feConvolveMatrix`: what of each pixel's neighbours goes into it.
    struct Kernel {
        columns: i32,
        rows: i32,
        weights: Vec<f32>,
        /// Which of the weights is that of the pixel itself.
        target_column: i32,
        target_row: i32,
        gain: f32,
        bias: f32,
        edge: Spread,
        alpha_too: bool,
    }

    #[derive(Debug)]
    enum LightKind {
        /// From infinitely far, in the direction of `from`.
        Distant,
        Point,
        /// Points at `to`.
        Spot,
    }

    /// `feDiffuseLighting`, or `feSpecularLighting` for one with a `shininess`.
    struct Lighting {
        kind: LightKind,
        color: Color,
        from: [f32; 3],
        to: [f32; 3],
        focus: f32,
        /// The angle between the axis of a spot and its edge, in degrees.
        cone: f32,
        /// How high the surface is where it is opaque.
        height: f32,
        reflectance: f32,
        shininess: f32,
    }

    /// Pixels as RGBA, 8 bits each, not premultiplied.
    struct Pixels {
        pub(in crate::skia) width: i32,
        pub(in crate::skia) height: i32,
        pub(in crate::skia) data: Vec<u8>,
    }

    unsafe extern "C++" {
        include!("effing-canvas/src/skia/bridge.h");

        /// Has Skia use the instructions of this processor, rather than those that all have.
        fn init();

        /// A picture in memory that can be drawn on.
        type Surface;
        type Canvas;
        type Path;
        /// A path that never changes again, so that any thread can draw it.
        type Outline;
        type Shader;
        type Filter;
        type Image;
        /// Recorded drawing.
        type Picture;
        type Recorder;

        fn new_surface(width: i32, height: i32) -> UniquePtr<Surface>;
        fn width(self: &Surface) -> i32;
        fn height(self: &Surface) -> i32;
        fn canvas(self: Pin<&mut Surface>) -> Pin<&mut Canvas>;
        /// What is on the surface now. Shares its pixels until either is drawn on.
        fn snapshot(self: &Surface) -> SharedPtr<Image>;
        /// Reads the pixels at `x`, `y` into `pixels`; those outside the surface stay as they are.
        fn read(self: Pin<&mut Surface>, x: i32, y: i32, pixels: &mut Pixels);
        /// Replaces the pixels at `x`, `y`.
        fn write(self: Pin<&mut Surface>, x: i32, y: i32, pixels: &Pixels);
        /// The pixels themselves, row by row, multiplied by their alpha. Whoever changes them sees
        /// to it that there are no snapshots that share them.
        fn pixels(self: Pin<&mut Surface>) -> &mut [u8];

        fn new_recorder(area: &Rect) -> UniquePtr<Recorder>;
        fn recording(self: Pin<&mut Recorder>) -> Pin<&mut Canvas>;
        fn finish(self: Pin<&mut Recorder>) -> SharedPtr<Picture>;

        fn save(canvas: Pin<&mut Canvas>);
        fn save_layer(canvas: Pin<&mut Canvas>, layer: &Layer);
        fn restore(canvas: Pin<&mut Canvas>);
        /// Back to no matrix and no clip.
        fn restore_all(canvas: Pin<&mut Canvas>);
        /// The 4x4 matrix, column by column.
        fn matrix(canvas: &Canvas) -> [f32; 16];
        fn set_matrix(canvas: Pin<&mut Canvas>, matrix: &[f32; 16]);
        fn concat(canvas: Pin<&mut Canvas>, matrix: &[f32; 16]);
        fn clip_path(canvas: Pin<&mut Canvas>, path: &Outline);
        /// May leave out what isn't in any of these areas of whole pixels, for speed. What is in them
        /// is drawn as it would be without this, apart from a pixel that is now and then a level
        /// or two off: Skia rounds a little differently under such a clip.
        fn clip_to_areas(canvas: Pin<&mut Canvas>, areas: &[Rect]);
        /// Clips to what a shader fills, or to everything else.
        fn clip_shader(canvas: Pin<&mut Canvas>, shader: &Shader, inside: bool);
        /// Clips to everything but the inside of `path`.
        fn clip_out_path(canvas: Pin<&mut Canvas>, path: &Outline);
        fn draw_path(canvas: Pin<&mut Canvas>, path: &Outline, paint: &Paint);
        /// Fills everything that isn't clipped away.
        fn draw_paint(canvas: Pin<&mut Canvas>, paint: &Paint);
        fn draw_image(
            canvas: Pin<&mut Canvas>,
            image: &Image,
            from: &Rect,
            to: &Rect,
            sampling: Sampling,
            paint: &Paint,
        );

        fn invert(matrix: &[f32; 16], inverse: &mut [f32; 16]) -> bool;
        /// Does the right one first, rounded as [`concat`] does it.
        fn multiply(left: &[f32; 16], right: &[f32; 16]) -> [f32; 16];

        fn new_path() -> UniquePtr<Path>;
        /// `None`, as a null pointer, when `data` isn't SVG path data.
        fn path_from_svg(data: &str) -> UniquePtr<Path>;
        /// As it is now.
        fn outline(self: &Path) -> &SharedPtr<Outline>;
        /// Whether its fill is that of a rectangle, and of which.
        fn is_rect(self: &Outline, rect: &mut Rect) -> bool;
        fn bytes(self: &Outline) -> usize;
        fn copy(self: &Path) -> UniquePtr<Path>;
        fn is_empty(self: &Path) -> bool;
        fn bounds(self: &Path) -> Rect;
        fn contains(self: &Path, x: f32, y: f32) -> bool;
        fn set_fill_rule(self: Pin<&mut Path>, rule: FillRule);
        fn move_to(self: Pin<&mut Path>, x: f32, y: f32);
        fn line_to(self: Pin<&mut Path>, x: f32, y: f32);
        fn quad_to(self: Pin<&mut Path>, x1: f32, y1: f32, x: f32, y: f32);
        #[allow(clippy::too_many_arguments)]
        fn cubic_to(self: Pin<&mut Path>, x1: f32, y1: f32, x2: f32, y2: f32, x: f32, y: f32);
        /// An arc of the corner at `x1`, `y1` on the way to `x2`, `y2`.
        fn arc_to(self: Pin<&mut Path>, x1: f32, y1: f32, x2: f32, y2: f32, radius: f32);
        /// Part of an ellipse, in degrees, joined to the path by a line.
        fn add_arc(self: Pin<&mut Path>, ellipse: &Ellipse, start: f32, sweep: f32);
        fn add_rect(self: Pin<&mut Path>, rect: &Rect);
        /// From the left of the top edge. The radii always go clockwise from the top left corner.
        fn add_rounded_rect(self: Pin<&mut Path>, rect: &Rect, radii: &[Point; 4], clockwise: bool);
        fn add_path(self: Pin<&mut Path>, other: &Path, matrix: &[f32; 16]);
        fn close(self: Pin<&mut Path>);
        /// Moves every point, with perspective if the matrix has any.
        fn transform(self: Pin<&mut Path>, matrix: &[f32; 16]);
        /// The outline of the path's stroke, as precise as it takes to draw it with `matrix`.
        fn stroked(self: &Path, stroke: &Stroke, matrix: &[f32; 16]) -> UniquePtr<Path>;
        /// The outline of the path and a stroke of `width` together.
        fn emboldened(self: &Path, width: f32) -> UniquePtr<Path>;

        /// Whether it certainly is, everywhere.
        fn is_opaque(self: &Shader) -> bool;
        /// Whether it reads those of an image, or of a picture that Skia makes an image of first.
        fn reads_pixels(self: &Shader) -> bool;
        /// Which image it reads, 0 for none.
        fn image_id(self: &Shader) -> u32;
        fn image_bytes(self: &Shader) -> usize;
        fn linear_gradient(
            start: Point,
            end: Point,
            stops: &[ColorStop],
            spread: Spread,
            premultiplied: bool,
            matrix: &[f32; 16],
        ) -> SharedPtr<Shader>;
        #[allow(clippy::too_many_arguments)]
        fn radial_gradient(
            start: Point,
            start_radius: f32,
            end: Point,
            end_radius: f32,
            stops: &[ColorStop],
            spread: Spread,
            premultiplied: bool,
            matrix: &[f32; 16],
        ) -> SharedPtr<Shader>;
        /// The angles are in degrees, clockwise from the right.
        fn conic_gradient(
            center: Point,
            start: f32,
            end: f32,
            stops: &[ColorStop],
            spread: Spread,
            premultiplied: bool,
            matrix: &[f32; 16],
        ) -> SharedPtr<Shader>;
        fn image_shader(
            image: &Image,
            across: Spread,
            down: Spread,
            sampling: Sampling,
            matrix: &[f32; 16],
        ) -> SharedPtr<Shader>;
        /// Repeats the `tile` of a picture both ways.
        fn picture_shader(picture: &Picture, tile: &Rect, matrix: &[f32; 16]) -> SharedPtr<Shader>;

        /// The noise of SVG's `feTurbulence`. It repeats after `tile`, unless that is empty.
        fn noise(
            fractal: bool,
            frequency: Point,
            octaves: i32,
            seed: f32,
            tile: Point,
        ) -> SharedPtr<Shader>;

        // A null input is what the filter is applied to.
        fn blur(x: f32, y: f32, edge: Spread, input: &SharedPtr<Filter>) -> SharedPtr<Filter>;
        /// Four rows of five, as `feColorMatrix` has them.
        fn color_matrix(matrix: &[f32; 20], input: &SharedPtr<Filter>) -> SharedPtr<Filter>;
        /// What each value of alpha, red, green and blue becomes.
        fn color_tables(tables: &[[u8; 256]; 4], input: &SharedPtr<Filter>) -> SharedPtr<Filter>;
        fn to_linear(input: &SharedPtr<Filter>) -> SharedPtr<Filter>;
        fn from_linear(input: &SharedPtr<Filter>) -> SharedPtr<Filter>;
        fn drop_shadow(
            offset: Point,
            blur: Point,
            color: Color,
            shadow_only: bool,
            input: &SharedPtr<Filter>,
        ) -> SharedPtr<Filter>;
        fn blend(
            mode: BlendMode,
            below: &SharedPtr<Filter>,
            above: &SharedPtr<Filter>,
        ) -> SharedPtr<Filter>;
        /// `k[0] * above * below + k[1] * above + k[2] * below + k[3]`
        fn arithmetic(
            k: &[f32; 4],
            below: &SharedPtr<Filter>,
            above: &SharedPtr<Filter>,
        ) -> SharedPtr<Filter>;
        /// Moves each pixel by what two channels, 0 to 3 for RGBA, of `by` say.
        fn displace(
            channels: [i32; 2],
            scale: f32,
            by: &SharedPtr<Filter>,
            input: &SharedPtr<Filter>,
        ) -> SharedPtr<Filter>;
        fn dilate(x: f32, y: f32, input: &SharedPtr<Filter>) -> SharedPtr<Filter>;
        fn erode(x: f32, y: f32, input: &SharedPtr<Filter>) -> SharedPtr<Filter>;
        fn shift(by: Point, input: &SharedPtr<Filter>) -> SharedPtr<Filter>;
        /// What is outside `area` follows from the edge of the kernel.
        fn convolve(kernel: &Kernel, area: &Rect, input: &SharedPtr<Filter>) -> SharedPtr<Filter>;
        /// Lights a surface that is as high as the input is opaque.
        fn light(lighting: &Lighting, input: &SharedPtr<Filter>) -> SharedPtr<Filter>;
        fn tile(from: &Rect, to: &Rect, input: &SharedPtr<Filter>) -> SharedPtr<Filter>;
        /// `edge` says what there is outside `to`.
        fn crop(to: &Rect, edge: Spread, input: &SharedPtr<Filter>) -> SharedPtr<Filter>;
        fn shader_filter(shader: &Shader) -> SharedPtr<Filter>;
        fn picture_filter(picture: &Picture) -> SharedPtr<Filter>;

        /// A null pointer when `data` isn't a picture that Skia can read. Stands the way its EXIF
        /// orientation says, in sRGB.
        fn decode(data: &[u8]) -> SharedPtr<Image>;
        /// `premultiplied` says whether the colours are multiplied by their alpha already.
        fn image_from_pixels(pixels: &Pixels, premultiplied: bool) -> SharedPtr<Image>;
        fn width(self: &Image) -> i32;
        fn height(self: &Image) -> i32;
        /// The same for images with the same pixels in memory, and for no others.
        fn id(self: &Image) -> u32;
        /// Whether it is a snapshot of a surface that has changed since the last one.
        fn is_fresh(self: &Image) -> bool;
        /// Whether all pixels in an area are opaque, and there are any. `false` can also mean that
        /// one just outside it isn't.
        fn is_opaque(self: &Image, area: &Rect) -> bool;
        /// The red, green, blue and alpha of each pixel, multiplied by that alpha.
        fn premultiplied(self: &Image) -> &[u8];
        /// `quality` goes from 0 to 100. Empty when Skia can't make one of this image.
        fn jpeg(self: &Image, quality: i32) -> Vec<u8>;
    }
}
