//! Pictures and pixels on a context.

use napi::{Result, bindgen_prelude::Uint8ClampedArray};
use napi_derive::napi;

use super::{
    Context,
    compose::Drawing,
    path::{finite, rect},
};
use crate::{
    error,
    image::Image,
    skia::{Pixels, Point, Rect},
};

#[napi]
impl Context {
    /// Takes the numbers that `drawImage` has after the image: `x, y`, `x, y, width, height`, or
    /// those four for a part of the image and then for where it goes.
    #[napi]
    pub fn draw_picture(&mut self, image: &Image, numbers: Vec<f64>) -> Result<()> {
        let size = image.picture.size();
        let [width, height] = [size.x, size.y].map(f64::from);
        let (from, to) = match numbers[..] {
            [x, y] => ([0.0, 0.0, width, height], [x, y, width, height]),
            [x, y, to_width, to_height] => ([0.0, 0.0, width, height], [x, y, to_width, to_height]),
            [sx, sy, sw, sh, x, y, w, h] => ([sx, sy, sw, sh], [x, y, w, h]),
            _ => return Err(error("drawImage takes 2, 4 or 8 numbers")),
        };
        let (Some(from), Some(to)) = (finite(from), finite(to)) else { return Ok(()) };

        if let Some((from, to)) = within(size, &rect(from), &rect(to)) {
            let sampling = self.state().sampling();
            let picture = Drawing::Picture { picture: &image.picture, from, to, sampling };
            self.compose(&picture);
        }
        Ok(())
    }

    /// RGBA that isn't premultiplied, transparent outside the canvas.
    #[napi]
    pub fn read_pixels(&mut self, x: i32, y: i32, width: i32, height: i32) -> Uint8ClampedArray {
        self.surface.read(x, y, width.max(0), height.max(0)).data.into()
    }

    /// Replaces what is on the canvas at `x`, `y`.
    #[napi]
    pub fn write_pixels(
        &mut self,
        data: Uint8ClampedArray,
        x: i32,
        y: i32,
        width: i32,
        height: i32,
    ) -> Result<()> {
        let pixels = Pixels { width, height, data: data.to_vec() };
        if width <= 0 || height <= 0 || pixels.data.len() != 4 * width as usize * height as usize {
            return Err(error(format!("These aren't the pixels of {width} by {height}")));
        }
        self.surface.write(x, y, &pixels);
        Ok(())
    }
}

/// The part of `from` that is in an image of `size`, and where on `to` it goes. `None` when there
/// is nothing to draw.
fn within(size: Point, from: &Rect, to: &Rect) -> Option<(Rect, Rect)> {
    let inside = Rect {
        left: from.left.max(0.0),
        top: from.top.max(0.0),
        right: from.right.min(size.x),
        bottom: from.bottom.min(size.y),
    };
    if inside.width() <= 0.0 || inside.height() <= 0.0 {
        return None;
    }
    let across = |x: f32| to.left + (x - from.left) * to.width() / from.width();
    let down = |y: f32| to.top + (y - from.top) * to.height() / from.height();
    let place = Rect {
        left: across(inside.left),
        top: down(inside.top),
        right: across(inside.right),
        bottom: down(inside.bottom),
    };

    Some((inside, place))
}
