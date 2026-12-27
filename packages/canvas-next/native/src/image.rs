//! Pictures to draw: files that Skia reads, and SVGs, which Takumi lays out anew at every size.

use std::sync::Arc;

use cxx::SharedPtr;
use napi::{Result, bindgen_prelude::Uint8Array};
use napi_derive::napi;
use takumi_core::{
    geometry::Size,
    resources::image::{EncodedBitmap, ImageSource, SvgPicture, SvgSource, is_svg_bytes},
};

use crate::{
    error,
    fonts::Fonts,
    paint::draw_svg,
    skia::{self, BlendMode, Canvas, Layer, Matrix, Paint, Path, Point, Rect, Sampling, Surface},
};

#[derive(Clone)]
pub enum Picture {
    Bitmap(SharedPtr<skia::Image>),
    Svg(Arc<SvgSource>),
}

#[napi]
pub struct Image {
    pub(crate) picture: Picture,
}

#[napi]
impl Image {
    /// Reads a PNG, JPEG, WebP or SVG file.
    #[napi(factory)]
    pub fn decode(data: Uint8Array) -> Result<Self> {
        let picture = if is_svg_bytes(&data) {
            let markup = str::from_utf8(&data).map_err(error)?;
            Picture::Svg(Arc::new(markup.parse().map_err(error)?))
        } else {
            let bitmap = skia::Image::decode(&data)
                .ok_or_else(|| error("This isn't a PNG, JPEG, WebP or SVG file"))?;
            Picture::Bitmap(bitmap)
        };

        Ok(Self { picture })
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

impl Picture {
    pub fn size(&self) -> Point {
        let (width, height) = self.source().dimensions();
        Point::new(width, height)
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
        self.draw(canvas, [&whole, &whole], Sampling::Linear, &Paint::default(), fonts);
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

/// Lays out an SVG that is in no document, with the fonts of the canvas.
fn lay_out(svg: &SvgSource, size: Point, fonts: &Fonts) -> Arc<SvgPicture> {
    svg.picture(&fonts.context(size), Size { width: size.x, height: size.y })
}
