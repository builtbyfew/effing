//! Pictures to draw: files that Skia reads, and SVGs, which Takumi lays out anew at every size.

use std::{collections::HashMap, sync::Arc};

use cxx::SharedPtr;
use napi::{
    Env, Result,
    bindgen_prelude::{ObjectFinalize, Uint8Array},
};
use napi_derive::napi;
use takumi_core::{
    geometry::Size,
    layout::node::{ImageData, ImageSourceInput, Node},
    resources::image::{EncodedBitmap, ImageSource, SvgPicture, SvgSource, is_svg_bytes},
};

use crate::{
    error,
    fonts::{Fonts, whole_pixels},
    paint::draw_svg,
    skia::{self, BlendMode, Canvas, Layer, Matrix, Paint, Path, Point, Rect, Sampling, Surface},
    styled::{Needed, Supplies},
    text::compose,
};

#[derive(Clone)]
pub enum Picture {
    Bitmap(SharedPtr<skia::Image>),
    Svg(Arc<SvgSource>),
}

/// The pictures of a document, by the URL or the emoji they are for.
pub type Pictures = HashMap<Arc<str>, Picture>;

#[napi(custom_finalize)]
pub struct Image {
    pub(crate) picture: Picture,
}

#[napi]
impl Image {
    /// Reads a PNG, JPEG, WebP or SVG file.
    #[napi(factory)]
    pub fn decode(env: Env, data: Uint8Array) -> Result<Self> {
        Self::new(env, Picture::decode(&data)?)
    }

    #[napi(getter)]
    pub fn width(&self) -> f64 {
        self.picture.size().x.into()
    }

    #[napi(getter)]
    pub fn height(&self) -> f64 {
        self.picture.size().y.into()
    }
}

impl Image {
    pub fn new(env: Env, picture: Picture) -> Result<Self> {
        let image = Self { picture };
        // Else JavaScript sees a small object, and is in no hurry to clean it up.
        env.adjust_external_memory(image.bytes())?;
        Ok(image)
    }

    fn bytes(&self) -> i64 {
        match &self.picture {
            // A third more is for the smaller versions that Skia draws it from when it shrinks.
            Picture::Bitmap(bitmap) => bitmap.bytes() * 4 / 3,
            Picture::Svg(_) => 0,
        }
    }
}

/// The characters in an SVG that no font has, for `effing render` to say so.
#[napi]
pub fn missing_in_image(image: &Image, fonts: &Fonts) -> Result<Vec<String>> {
    Ok(image.picture.check(fonts)?.missing())
}

/// The characters in an SVG whose font isn't loaded.
#[napi]
pub fn unloaded_in_image(image: &Image, fonts: &Fonts) -> Result<Vec<String>> {
    Ok(image.picture.check(fonts)?.unloaded())
}

impl ObjectFinalize for Image {
    fn finalize(self, env: Env) -> Result<()> {
        env.adjust_external_memory(-self.bytes()).map(drop)
    }
}

impl Picture {
    fn decode(file: &[u8]) -> Result<Self> {
        if is_svg_bytes(file) {
            let svg = compose(str::from_utf8(file).map_err(error)?).parse().map_err(error)?;
            check_images(&svg)?;
            return Ok(Self::Svg(Arc::new(svg)));
        }
        skia::Image::decode(file)
            .map(Self::Bitmap)
            .ok_or_else(|| error("This isn't a PNG, JPEG, WebP or SVG file"))
    }

    /// A square one that nothing is on.
    pub fn blank() -> Result<Self> {
        let mut surface = Surface::new(1, 1).ok_or_else(|| error("There is no memory left"))?;
        Ok(Self::Bitmap(surface.snapshot()))
    }

    pub fn size(&self) -> Point {
        let (width, height) = self.source().dimensions();
        Point::new(width, height)
    }

    /// What the text in an SVG needs of `fonts`. Fails when one of its own fonts isn't there.
    pub fn check(&self, fonts: &Fonts) -> Result<Needed> {
        match self {
            Self::Bitmap(_) => Ok(Needed::default()),
            Self::Svg(_) => {
                let image = ImageData {
                    src: ImageSourceInput::Loaded(self.source()),
                    width: None,
                    height: None,
                };
                let supplies = Supplies { fonts, pictures: &Pictures::new(), emoji: &[] };
                let (_, needed) = supplies.style(Node::image(image), whole_pixels(self.size()))?;
                Ok(needed)
            }
        }
    }

    /// Draws the part `from` on `to`.
    pub fn draw(
        &self,
        canvas: &mut Canvas,
        [from, to]: [&Rect; 2],
        sampling: Sampling,
        paint: &Paint,
        fonts: &Fonts,
    ) {
        match self {
            Self::Bitmap(bitmap) => canvas.draw_image(bitmap, from, to, sampling, paint),
            Self::Svg(svg) => {
                let (opacity, blend) = (paint.color.a, paint.blend);
                let layered = opacity < 1.0 || blend != BlendMode::SrcOver;
                let scale = Matrix::scale(to.width() / from.width(), to.height() / from.height());

                canvas.save();
                canvas.clip(&Path::rect(to));
                if layered {
                    canvas.begin_layer(&Layer { opacity, blend, ..Layer::default() });
                }
                canvas.concat(&Matrix::translation(to.left, to.top));
                canvas.concat(&scale);
                canvas.concat(&Matrix::translation(-from.left, -from.top));
                draw_svg(canvas, lay_out(svg, self.size(), fonts).ops());
                if layered {
                    canvas.restore();
                }
                canvas.restore();
            }
        }
    }

    /// Its pixels, an SVG's at its own size.
    pub fn bitmap(&self, fonts: &Fonts) -> Result<SharedPtr<skia::Image>> {
        if let Self::Bitmap(bitmap) = self {
            return Ok(bitmap.clone());
        }
        let size = self.size();
        let whole = Rect::sized(0.0, 0.0, size.x, size.y);
        let mut surface = Surface::new(size.x.ceil() as i32, size.y.ceil() as i32)
            .ok_or_else(|| error("This SVG has no size to draw it at"))?;

        let canvas = &mut surface.canvas();
        self.draw(canvas, [&whole, &whole], Sampling::Smooth, &Paint::default(), fonts);
        Ok(surface.snapshot())
    }

    /// What Takumi needs to know of it: an SVG whole, of a bitmap only the size.
    pub fn source(&self) -> ImageSource {
        match self {
            Self::Bitmap(bitmap) => {
                let size = EncodedBitmap::sized(bitmap.width() as u32, bitmap.height() as u32);
                ImageSource::Encoded(Arc::new(size))
            }
            Self::Svg(svg) => ImageSource::Svg(svg.clone()),
        }
    }
}

/// Fails when there is an image in an SVG that can't be read: Takumi just leaves it out.
pub fn check_images(svg: &SvgSource) -> Result<()> {
    for (link, file) in svg.images() {
        if file.is_none_or(|file| Picture::decode(&file).is_err()) {
            let start: String = link.chars().take(60).collect();
            return Err(error(format!(
                "Can't read an image in an SVG, which has to be a data: URL of a PNG, JPEG, WebP \
                 or SVG file: {start:?}"
            )));
        }
    }
    Ok(())
}

/// Lays out an SVG that is in no document, with the fonts of the canvas.
fn lay_out(svg: &SvgSource, size: Point, fonts: &Fonts) -> Arc<SvgPicture> {
    svg.picture(&fonts.context(size), Size { width: size.x, height: size.y })
}
