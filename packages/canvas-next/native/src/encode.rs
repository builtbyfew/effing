//! What is on a canvas, as a file.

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
        let mut file = match self.format {
            Format::Png => self.image.png(),
            Format::Jpeg(quality) => self.image.jpeg(quality),
            Format::Qoi => (self.image.pixels())
                .and_then(|pixels| {
                    qoi::encode_to_vec(pixels.into_rgba(), width as u32, height as u32).ok()
                })
                .unwrap_or_default(),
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
