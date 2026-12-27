import { describe, expect, it } from "vitest";
import {
  PICTURE_TOLERANCE,
  centreOf,
  layoutDifferences,
  pictureDifference,
  within,
} from "./compare.ts";
import type { Layout } from "./compare.ts";
import { shrink } from "./pictures.ts";
import type { Picture } from "./pictures.ts";

/** A square picture, each pixel of the colour `at` gives. */
function picture(at: (x: number, y: number) => number[], side = 10): Picture {
  const data = new Uint8ClampedArray(side ** 2 * 4);
  for (let i = 0; i < side ** 2; i++) {
    data.set(at(i % side, Math.floor(i / side)), i * 4);
  }
  return { width: side, height: side, data };
}
const red = [255, 0, 0, 255];
const nothing = [0, 0, 0, 0];

const large = (at: (x: number, y: number) => number[]) => picture(at, 40);

describe("pictureDifference", () => {
  const same = (a: Picture, b: Picture) =>
    within(pictureDifference(a, b), PICTURE_TOLERANCE);
  const grey = (level: number, alpha = 255) => [level, level, level, alpha];

  it("gives the worst square, and the share of squares that are off", () => {
    const dot = large((x, y) => (x < 4 && y < 4 ? red : nothing));
    expect(
      pictureDifference(
        dot,
        large(() => nothing),
      ),
    ).toEqual({ worst: 255, share: 1 });
    expect(pictureDifference(dot, dot)).toEqual({ worst: 0, share: 0 });
  });

  it("passes over the edge of a shape, but not a shape a pixel off", () => {
    const box = (edge: number) =>
      large((x) => grey(0, x < 10 ? 255 : x === 10 ? edge : 0));
    expect(same(box(100), box(140))).toBe(true);
    expect(same(box(0), box(255))).toBe(false);
  });

  it("doesn't pass over a slight difference that is everywhere", () => {
    expect(
      same(
        large(() => grey(100)),
        large(() => grey(105)),
      ),
    ).toBe(true);
    expect(
      same(
        large(() => grey(100)),
        large(() => grey(115)),
      ),
    ).toBe(false);
  });

  it("passes over the colour of a pixel that is all but clear", () => {
    expect(
      same(
        large(() => grey(0, 10)),
        large(() => grey(255, 10)),
      ),
    ).toBe(true);
  });

  it("takes the mean of a square that is cut off over the pixels it has", () => {
    // The last squares of 11 pixels are 3 wide, or high, or both.
    const black = picture(() => grey(0), 11);
    for (const last of [
      (x: number) => x > 7,
      (_: number, y: number) => y > 7,
      (x: number, y: number) => x > 7 && y > 7,
    ]) {
      const other = picture((x, y) => grey(last(x, y) ? 24 : 0), 11);
      expect(pictureDifference(black, other).worst).toBe(24);
    }
  });

  it("takes pictures of different sizes as all different", () => {
    expect(
      same(
        picture(() => nothing),
        large(() => nothing),
      ),
    ).toBe(false);
  });
});

describe("layoutDifferences", () => {
  const chrome: Layout = {
    boxes: [{ name: "<div> 1", x: 0, y: 0, width: 100, height: 40 }],
    lines: [{ text: "one two", x: 10, y: 10, width: 60, height: 20 }],
  };

  it("allows a fraction of a pixel, and boxes that Chrome has no element for", () => {
    expect(
      layoutDifferences(chrome, {
        boxes: [
          { name: "", x: 5, y: 5, width: 5, height: 5 },
          { name: "", x: 0.3, y: 0, width: 100, height: 40.2 },
        ],
        lines: [{ text: "one two", x: 10.1, y: 9.7, width: 60, height: 20 }],
      }),
    ).toEqual([]);
  });

  it("names what is elsewhere, and what is missing", () => {
    expect(
      layoutDifferences(chrome, {
        boxes: [{ name: "", x: 0, y: 0, width: 100, height: 41 }],
        lines: [],
      }),
    ).toEqual([
      "<div> 1 is at 0.0,0.0 100.0x41.0, not 0.0,0.0 100.0x40.0",
      '"one two" is missing',
    ]);
  });

  it("allows a line in pieces that start and end where Chrome's does", () => {
    const pieces = (end: number) =>
      layoutDifferences(chrome, {
        boxes: chrome.boxes,
        lines: [
          { text: "one ", x: 10, y: 10, width: 30, height: 20 },
          { text: "two", x: 40, y: 10, width: end - 40, height: 20 },
        ],
      });
    expect(pieces(70)).toEqual([]);
    expect(pieces(75)).toHaveLength(1);
  });
});

describe("centreOf", () => {
  it("weighs each pixel by its opacity", () => {
    const { x, y } = centreOf(
      picture((x, y) =>
        y !== 2
          ? nothing
          : x === 0
            ? [0, 0, 0, 200]
            : x === 4
              ? [0, 0, 0, 50]
              : nothing,
      ),
    );
    expect(x).toBeCloseTo(0.5 + 4 * 0.2);
    expect(y).toBeCloseTo(2.5);
  });
});

describe("shrink", () => {
  it("takes the mean of the pixels, without the colour of clear ones", () => {
    const { width, height, data } = shrink(
      picture((x) => (x % 2 === 0 ? red : [0, 255, 0, 0])),
      2,
    );
    expect([width, height]).toEqual([5, 5]);
    expect([...data.slice(0, 4)]).toEqual([255, 0, 0, 128]);
  });
});
