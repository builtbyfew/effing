//! PNG, compressed lightly: to make it as small as can be takes longer than it took to draw.

use png::{ColorType, DeflateCompression, EncodingError, Filter, SrgbRenderingIntent};

use super::{Pixel, straight};

pub fn encode(pixels: &[Pixel], size: [u32; 2]) -> Vec<u8> {
    let opaque = pixels.iter().all(|pixel| pixel[3] == 255);
    let file = if opaque {
        let colors: Vec<_> =
            pixels.iter().map(|&[red, green, blue, _]| [red, green, blue]).collect();
        write(colors.as_flattened(), ColorType::Rgb, size)
    } else {
        let colors: Vec<_> = pixels.iter().copied().map(straight).collect();
        write(colors.as_flattened(), ColorType::Rgba, size)
    };
    file.expect("there is a color for each pixel, and memory takes all that is written")
}

fn write(
    data: &[u8],
    colors: ColorType,
    [width, height]: [u32; 2],
) -> Result<Vec<u8>, EncodingError> {
    let mut file = Vec::new();
    let mut encoder = png::Encoder::new(&mut file, width, height);
    encoder.set_color(colors);
    encoder.set_source_srgb(SrgbRenderingIntent::Perceptual);
    encoder.set_filter(Filter::Adaptive);
    // `Compression::Fast` is faster still, but makes a file of many megabytes of a mere pattern.
    encoder.set_deflate_compression(DeflateCompression::Level(1));
    let mut writer = encoder.write_header()?;
    writer.write_image_data(data)?;
    writer.finish()?;
    Ok(file)
}
