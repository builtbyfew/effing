import { PNG } from "pngjs";

/** Pixels of a picture: RGBA, not premultiplied. */
export interface Picture {
  width: number;
  height: number;
  data: Uint8Array | Uint8ClampedArray;
}

export const fromPng = (png: Buffer): Picture => PNG.sync.read(png);

export function toPng({ width, height, data }: Picture): Buffer {
  const png = new PNG({ width, height });
  png.data = Buffer.from(data.buffer, data.byteOffset, data.byteLength);
  return PNG.sync.write(png);
}

/** The picture at one in `times` of its size, each pixel the mean of its own. */
export function shrink(picture: Picture, times: number): Picture {
  const width = picture.width / times;
  const height = picture.height / times;
  const sums = new Float64Array(width * height * 4);
  for (let y = 0; y < picture.height; y++) {
    for (let x = 0; x < picture.width; x++) {
      const from = (y * picture.width + x) * 4;
      const to = (Math.floor(y / times) * width + Math.floor(x / times)) * 4;
      const alpha = picture.data[from + 3]!;
      for (let channel = 0; channel < 3; channel++) {
        sums[to + channel]! += picture.data[from + channel]! * alpha;
      }
      sums[to + 3]! += alpha;
    }
  }
  const data = new Uint8ClampedArray(sums.length);
  for (let i = 0; i < data.length; i += 4) {
    const alpha = sums[i + 3]!;
    if (alpha === 0) continue;
    for (let channel = i; channel < i + 3; channel++) {
      data[channel] = sums[channel]! / alpha;
    }
    data[i + 3] = alpha / times ** 2;
  }
  return { width, height, data };
}
