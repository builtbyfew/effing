//! Pictures and pixels: what goes on a context and what comes off it.

use napi::{
    Either, Env, Result,
    bindgen_prelude::{Buffer, ClassInstance, PromiseRaw, Uint8ClampedArray},
};
use napi_derive::napi;

use super::{
    Context,
    compose::Drawing,
    path::{finite, rect},
};
use crate::{
    encode::{Encode, Format},
    error,
    image::{Image, Picture},
    skia::{Pixels, Point, Rect},
};

/// What can be drawn on a context: an image, or another canvas as it is now.
pub type Drawn<'a> = Either<ClassInstance<'a, Image>, ClassInstance<'a, Context>>;

/// The picture of something that can be drawn, unless it has text that these fonts lack.
pub fn picture_of(drawn: &Drawn, context: &Context) -> Result<Picture> {
    match drawn {
        Either::A(image) => {
            image.picture.check(&context.fonts)?;
            Ok(image.picture.clone())
        }
        Either::B(canvas) => Ok(Picture::Bitmap(canvas.surface.snapshot())),
    }
}

/// Takes the numbers that a browser's `drawImage` has after the image: `x, y`,
/// `x, y, width, height`, or those four for a part of the image and then for where it goes. The
/// canvas of the context itself is drawn as a `snapshot`.
#[napi]
pub fn draw_image(
    context: &mut Context,
    #[napi(ts_arg_type = "Image | Context")] image: Drawn,
    numbers: Vec<f64>,
) -> Result<()> {
    let picture = picture_of(&image, context)?;
    let size = picture.size();
    let [width, height] = [size.x, size.y].map(f64::from);
    let (from, to) = match numbers[..] {
        [x, y] => ([0.0, 0.0, width, height], [x, y, width, height]),
        [x, y, to_width, to_height] => ([0.0, 0.0, width, height], [x, y, to_width, to_height]),
        [sx, sy, sw, sh, x, y, w, h] => ([sx, sy, sw, sh], [x, y, w, h]),
        _ => return Err(error("drawImage takes 2, 4 or 8 numbers")),
    };
    let (Some(from), Some(to)) = (finite(from), finite(to)) else { return Ok(()) };

    if let Some((from, to)) = within(size, &rect(from), &rect(to)) {
        let sampling = context.state().sampling();
        context.compose(&Drawing::Picture { picture: &picture, from, to, sampling });
    }
    Ok(())
}

/// What is on the canvas now, as an image to draw.
#[napi]
pub fn snapshot(env: Env, context: &Context) -> Result<Image> {
    Image::new(env, Picture::Bitmap(context.surface.snapshot()))
}

/// RGBA that isn't premultiplied, transparent outside the canvas.
#[napi]
pub fn read_pixels(
    context: &mut Context,
    x: i32,
    y: i32,
    width: i32,
    height: i32,
) -> Result<Uint8ClampedArray> {
    let mut pixels = Pixels::new(width, height)
        .ok_or_else(|| error(format!("Can't read {width} by {height} pixels at once")))?;
    context.surface.read(x, y, &mut pixels);
    Ok(pixels.data.into())
}

/// Replaces what is on the canvas at `x`, `y`.
#[napi]
pub fn write_pixels(
    context: &mut Context,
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
    context.surface.write(x, y, &pixels);
    Ok(())
}

/// The canvas as a file. `quality` goes from 0 to 100, and is for JPEG.
#[napi(ts_args_type = "context: Context, format: ImageFormat, quality: number")]
pub fn encode<'env>(
    env: &'env Env,
    context: &Context,
    format: String,
    quality: i32,
) -> Result<PromiseRaw<'env, Buffer>> {
    let format = match format.as_str() {
        "png" => Format::Png,
        "jpeg" => Format::Jpeg(quality),
        "qoi" => Format::Qoi,
        other => return Err(error(format!("There is no format {other:?}: png, jpeg or qoi"))),
    };
    // An `AsyncTask` would keep the canvas from being drawn on until the file is there.
    let encoding = env.spawn(Encode { image: context.surface.snapshot(), format })?;
    Ok(encoding.promise_object())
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
