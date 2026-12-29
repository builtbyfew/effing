//! What is on a canvas, as a file.

mod png;
mod qoi;

use cxx::SharedPtr;
use napi::{Env, Result, Task, bindgen_prelude::Buffer};

use crate::{error, skia::Image};

pub enum Format {
    Png,
    /// With a quality from 0 to 100.
    Jpeg(i32),
    Qoi,
}

/// Encodes a picture away from the thread that JavaScript runs on.
pub struct Encode {
    pub image: SharedPtr<Image>,
    pub format: Format,
}

impl Task for Encode {
    type Output = Vec<u8>;
    type JsValue = Buffer;

    fn compute(&mut self) -> Result<Vec<u8>> {
        let (width, height) = (self.image.width(), self.image.height());
        let size = [width as u32, height as u32];
        let mut file = match self.format {
            Format::Png => png::encode(self.image.pixels(), size),
            Format::Jpeg(quality) => self.image.jpeg(quality),
            Format::Qoi => qoi::encode(self.image.pixels(), size),
        };

        if file.is_empty() {
            return Err(error(format!("{width} by {height} pixels is too large for this format")));
        }
        // It lives on in JavaScript, which only sees its length and not the room it was given.
        file.shrink_to_fit();
        Ok(file)
    }

    fn resolve(&mut self, _: Env, file: Vec<u8>) -> Result<Buffer> {
        Ok(file.into())
    }
}

/// The red, green, blue and alpha of a pixel.
type Pixel = [u8; 4];

/// A pixel as files have it: Skia's colours are multiplied by their alpha.
fn straight(pixel @ [red, green, blue, alpha]: Pixel) -> Pixel {
    if alpha == 0 || alpha == 255 {
        return pixel;
    }
    let whole = u32::from(alpha);
    let [red, green, blue] =
        [red, green, blue].map(|level| ((u32::from(level) * 255 + whole / 2) / whole) as u8);
    [red, green, blue, alpha]
}
