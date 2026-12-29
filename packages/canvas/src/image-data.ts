import { checkSize } from "./size.ts";

/** Pixels as RGBA, 8 bits each, not premultiplied. */
export class ImageData {
  readonly data: Uint8ClampedArray;
  readonly width: number;
  readonly height: number;

  /** Transparent pixels. */
  constructor(width: number, height: number);
  /** The pixels in `data`, as many high as there are. */
  constructor(data: Uint8ClampedArray, width: number, height?: number);
  constructor(
    ...args: [number, number] | [Uint8ClampedArray, number, number?]
  ) {
    const [first, second, third] = args;
    if (typeof first === "number") {
      checkSize("ImageData", first, second);
      [this.width, this.height] = [first, second];
      this.data = new Uint8ClampedArray(4 * first * second);
      return;
    }
    const height = third ?? first.length / 4 / second;
    checkSize("ImageData", second, height);
    if (first.length !== 4 * second * height) {
      throw new Error(
        `${first.length} bytes aren't the pixels of ${second} by ${height}`,
      );
    }
    [this.data, this.width, this.height] = [first, second, height];
  }
}

/**
 * What of `image` is in a rectangle, which can have a negative size, and where
 * that starts. Nothing when the rectangle is outside.
 */
export function partOf(
  image: ImageData,
  x: number,
  y: number,
  width: number,
  height: number,
): { image: ImageData; x: number; y: number } | undefined {
  const left = Math.max(0, Math.min(x, x + width));
  const top = Math.max(0, Math.min(y, y + height));
  const right = Math.min(image.width, Math.max(x, x + width));
  const bottom = Math.min(image.height, Math.max(y, y + height));
  if (left >= right || top >= bottom) return undefined;
  if (right - left === image.width && bottom - top === image.height) {
    return { image, x: 0, y: 0 };
  }

  const part = new ImageData(right - left, bottom - top);
  for (let row = 0; row < part.height; row++) {
    const start = 4 * ((top + row) * image.width + left);
    const pixels = image.data.subarray(start, start + 4 * part.width);
    part.data.set(pixels, 4 * row * part.width);
  }
  return { image: part, x: left, y: top };
}
