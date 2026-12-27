import { describe, expect, it } from "vitest";
import { ImageData, partOf } from "./image-data.ts";

/** Pixels that are all different: the nth has n in each of its channels. */
function numbered(width: number, height: number) {
  const image = new ImageData(width, height);
  image.data.forEach((_, i) => (image.data[i] = Math.floor(i / 4)));
  return image;
}

describe("ImageData", () => {
  it("is transparent when it is new", () => {
    const image = new ImageData(2, 3);
    expect(image.data).toEqual(new Uint8ClampedArray(24));
  });

  it("is as high as its pixels go", () => {
    expect(new ImageData(new Uint8ClampedArray(24), 2).height).toBe(3);
  });

  it("refuses sizes that aren't those of its pixels", () => {
    const data = new Uint8ClampedArray(24);
    expect(() => new ImageData(data, 2, 2)).toThrow("24 bytes");
    expect(() => new ImageData(data, 5)).toThrow("height");
    expect(() => new ImageData(0, 2)).toThrow("width");
    expect(() => new ImageData(1.5, 2)).toThrow("width");
  });
});

describe("partOf", () => {
  it("gives what is in a rectangle, and where that starts", () => {
    const { image, x, y } = partOf(numbered(4, 4), 1, 2, 2, 5)!;
    expect([x, y, image.width, image.height]).toEqual([1, 2, 2, 2]);
    const pixels = image.data.filter((_, i) => i % 4 === 0);
    expect(Array.from(pixels)).toEqual([9, 10, 13, 14]);
  });

  it("takes a rectangle with a negative size", () => {
    const { x, y, image } = partOf(numbered(4, 4), 3, 3, -2, -1)!;
    expect([x, y, image.width, image.height]).toEqual([1, 2, 2, 1]);
  });

  it("gives itself for all of it, and nothing for a rectangle outside", () => {
    const image = numbered(4, 4);
    expect(partOf(image, 0, 0, 4, 4)!.image).toBe(image);
    expect(partOf(image, 4, 0, 2, 2)).toBeUndefined();
  });
});
