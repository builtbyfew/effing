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
        match self.format {
            Format::Png => Ok(self.image.png()),
            Format::Jpeg(quality) => Ok(self.image.jpeg(quality)),
            Format::Qoi => {
                let pixels = self.image.pixels();
                qoi::encode_to_vec(&pixels.data, pixels.width as u32, pixels.height as u32)
                    .map_err(error)
            }
        }
    }

    fn resolve(&mut self, _: Env, file: Vec<u8>) -> Result<Buffer> {
        Ok(file.into())
    }
}
