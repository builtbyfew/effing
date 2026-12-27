//! QOI, which <https://qoiformat.org> specifies on one page. It is made straight from Skia's
//! pixels, so that they are gone through once.

use super::{Pixel, straight};

// What a chunk starts with. The first four leave six bits for a number.
const INDEX: u8 = 0b0000_0000;
const DIFF: u8 = 0b0100_0000;
const LUMA: u8 = 0b1000_0000;
const RUN: u8 = 0b1100_0000;
const RGB: u8 = 0b1111_1110;
const RGBA: u8 = 0b1111_1111;

/// More would look like `RGB` and `RGBA`.
const LONGEST_RUN: usize = 62;

/// The limit of the reference decoder, which it checks as is done here.
const PIXELS_MAX: u32 = 400_000_000;

/// Empty when it is too large.
pub fn encode(pixels: &[Pixel], [width, height]: [u32; 2]) -> Vec<u8> {
    if height >= PIXELS_MAX / width {
        return Vec::new();
    }
    let mut file = Vec::with_capacity(pixels.len());
    file.extend(b"qoif");
    file.extend(width.to_be_bytes());
    file.extend(height.to_be_bytes());
    file.extend([4, 0]); // four channels, sRGB

    let mut seen = [[0; 4]; 64];
    let mut last = [0, 0, 0, 255];
    for same in pixels.chunk_by(|a, b| a == b) {
        let pixel = straight(same[0]);
        let mut repeats = same.len();
        if pixel != last {
            write(&mut file, pixel, last, &mut seen);
            last = pixel;
            repeats -= 1;
        }
        while repeats > 0 {
            let run = repeats.min(LONGEST_RUN);
            file.push(RUN | (run - 1) as u8);
            repeats -= run;
        }
    }

    file.extend([0, 0, 0, 0, 0, 0, 0, 1]);
    file
}

/// Writes a pixel that differs from the last one, in as few bytes as it can.
fn write(file: &mut Vec<u8>, pixel: Pixel, last: Pixel, seen: &mut [Pixel; 64]) {
    let [red, green, blue, alpha] = pixel;
    let [r, g, b, a] = pixel.map(usize::from);
    let index = (r * 3 + g * 5 + b * 7 + a * 11) % 64;
    if seen[index] == pixel {
        return file.push(INDEX | index as u8);
    }
    seen[index] = pixel;
    if alpha != last[3] {
        return file.extend([RGBA, red, green, blue, alpha]);
    }

    let r = red.wrapping_sub(last[0]);
    let g = green.wrapping_sub(last[1]);
    let b = blue.wrapping_sub(last[2]);
    let small = [r, g, b].map(|change| change.wrapping_add(2));
    let luma = g.wrapping_add(32);
    let beside_luma = [r, b].map(|change| change.wrapping_sub(g).wrapping_add(8));
    if (small[0] | small[1] | small[2]) < 4 {
        file.push(DIFF | small[0] << 4 | small[1] << 2 | small[2]);
    } else if luma < 64 && (beside_luma[0] | beside_luma[1]) < 16 {
        file.extend([LUMA | luma, beside_luma[0] << 4 | beside_luma[1]]);
    } else {
        file.extend([RGB, red, green, blue]);
    }
}
