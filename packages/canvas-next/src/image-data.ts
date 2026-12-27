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
    if (typeof args[0] === "number") {
      const [width, height] = args as [number, number];
      this.width = positive("width", width);
      this.height = positive("height", height);
      this.data = new Uint8ClampedArray(4 * width * height);
      return;
    }
    const [data, width, height] = args as [Uint8ClampedArray, number, number?];
    this.data = data;
    this.width = positive("width", width);
    this.height = positive("height", height ?? data.length / 4 / width);
    if (data.length !== 4 * this.width * this.height) {
      throw new Error(
        `${data.length} bytes aren't the pixels of ${this.width} by ${this.height}`,
      );
    }
  }

  /** What is in a rectangle, and where that starts; nothing if it is outside. */
  part(x: number, y: number, width: number, height: number) {
    const left = Math.max(0, Math.min(x, x + width));
    const top = Math.max(0, Math.min(y, y + height));
    const right = Math.min(this.width, Math.max(x, x + width));
    const bottom = Math.min(this.height, Math.max(y, y + height));
    if (left >= right || top >= bottom) return undefined;
    if (right - left === this.width && bottom - top === this.height) {
      return { image: this as ImageData, x: 0, y: 0 };
    }

    const image = new ImageData(right - left, bottom - top);
    for (let row = 0; row < image.height; row++) {
      const start = 4 * ((top + row) * this.width + left);
      const pixels = this.data.subarray(start, start + 4 * image.width);
      image.data.set(pixels, 4 * row * image.width);
    }
    return { image, x: left, y: top };
  }
}

function positive(name: string, size: number): number {
  if (Number.isInteger(size) && size > 0) return size;
  throw new Error(`The ${name} of ImageData has to be a whole number: ${size}`);
}
