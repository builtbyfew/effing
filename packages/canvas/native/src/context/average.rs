//! The average of many drawings, for `renderAverage`.

use std::{iter, mem};

use napi::{Env, Result, bindgen_prelude::ObjectFinalize};
use napi_derive::napi;

use super::{Context, compose::Drawing};
use crate::{
    error,
    image::Picture,
    skia::{Image, Matrix, Rect, Sampling},
};

/// The canvases that are in it so far, all of one size.
#[napi(custom_finalize)]
pub struct Average {
    size: [u32; 2],
    /// What the red, green, blue and alpha of each pixel add up to. The colours are multiplied by
    /// their alpha, or what is transparent would darken the edges of what isn't.
    sums: Vec<u16>,
    /// The sums of earlier canvases, once there are more than `sums` can hold.
    earlier: Vec<u32>,
    count: u32,
}

/// How many canvases `sums` can hold. In 32 bits there would be no end to it, but adding one would
/// take twice as long.
const FULL: u32 = u16::MAX as u32 / 255;

/// With more, the sums could be too large for 32 bits. `renderAverage` refuses them beforehand.
const MOST: u32 = 1 << 24;

#[napi]
impl Average {
    #[napi(constructor)]
    pub fn new(env: Env, width: u32, height: u32) -> Result<Self> {
        let sums = vec![0; 4 * width as usize * height as usize];
        let average = Self { size: [width, height], sums, earlier: Vec::new(), count: 0 };
        // Else JavaScript sees a small object, and is in no hurry to clean it up.
        env.adjust_external_memory(average.bytes())?;
        Ok(average)
    }

    /// Adds a canvas as it is now.
    #[napi]
    pub fn add(&mut self, canvas: &Context) {
        if self.count > 0 && self.count.is_multiple_of(FULL) {
            self.earlier.resize(self.sums.len(), 0);
            for (earlier, sum) in self.earlier.iter_mut().zip(&mut self.sums) {
                *earlier += u32::from(mem::take(sum));
            }
        }
        let picture = canvas.surface.snapshot();
        for (sum, level) in self.sums.iter_mut().zip(picture.pixels().as_flattened()) {
            *sum += u16::from(*level);
        }
        self.count += 1;
    }
}

/// Draws an average on all of the canvas, whatever its matrix is: the drawings had that already.
#[napi]
pub fn draw_average(context: &mut Context, average: &Average) -> Result<()> {
    if !(1..=MOST).contains(&average.count) {
        return Err(error(format!("Can't draw the average of {} canvases", average.count)));
    }
    let [width, height] = average.size;
    let picture = Image::from_premultiplied(width as i32, height as i32, average.pixels())
        .map(Picture::Bitmap)
        .ok_or_else(|| error(format!("Can't average {width} by {height} pixels")))?;
    let all = Rect::sized(0.0, 0.0, width as f32, height as f32);
    let sampling = Sampling::Nearest;

    let matrix = context.surface.canvas().matrix();
    context.surface.canvas().set_matrix(&Matrix::IDENTITY);
    context.compose(&Drawing::Picture { picture: &picture, from: all, to: all, sampling });
    context.surface.canvas().set_matrix(&matrix);
    Ok(())
}

impl Average {
    /// Rounds up in more pixels the closer the average is to the level above, so that a soft
    /// gradient has no bands. An average that is a whole level stays as it is.
    fn pixels(&self) -> Vec<u8> {
        let [width, height] = self.size;
        let earlier = self.earlier.iter().copied().chain(iter::repeat(0));
        let mut sums =
            self.sums.iter().zip(earlier).map(|(sum, earlier)| u32::from(*sum) + earlier);
        let mut data = Vec::with_capacity(self.sums.len());
        for y in 0..height {
            for x in 0..width {
                // The same for all four: a grey gets no tint, and no colour more than its alpha.
                let extra = (u64::from(noise(x, y)) * u64::from(self.count)) >> 32;
                let pixel = sums.by_ref().take(4);
                data.extend(pixel.map(|sum| ((sum + extra as u32) / self.count) as u8));
            }
        }
        data
    }

    fn bytes(&self) -> i64 {
        8 * i64::from(self.size[0]) * i64::from(self.size[1])
    }
}

/// The same for a pixel every time, or a still picture would flicker. Neighbours are far apart, and
/// any few of them spread evenly from 0 to `u32::MAX`, as each step across or down adds a fraction
/// of that: 1/p and 1/p², with p³ = p + 1.
/// See <https://extremelearning.com.au/unreasonable-effectiveness-of-quasirandom-sequences>.
fn noise(x: u32, y: u32) -> u32 {
    x.wrapping_mul(0xC13F_A9A9).wrapping_add(y.wrapping_mul(0x91E1_0DA5))
}

impl ObjectFinalize for Average {
    fn finalize(self, env: Env) -> Result<()> {
        env.adjust_external_memory(-self.bytes()).map(drop)
    }
}
