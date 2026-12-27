import type { Picture } from "./pictures.ts";

export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** A piece of text on one line. */
export interface Line extends Box {
  /** What it says, to name it by. */
  text: string;
}

/** Where layout puts everything on the page, transforms included. */
export interface Layout {
  /**
   * The border box of every element that has one: not of an inline element,
   * unless it is an image. `name` says which it is.
   */
  boxes: (Box & { name: string })[];
  /**
   * Each piece of text between two tags or line breaks, with the spaces it
   * starts and ends with, as high as its font.
   */
  lines: Line[];
}

/** How far a box or line may be from Chrome's, in pixels. */
export const LAYOUT_TOLERANCE = 0.5;

/**
 * Pictures are compared by squares of this many pixels. The edges of shapes
 * and letters differ a bit from pixel to pixel, but not on average; anything
 * else does.
 */
const SQUARE = 4;

/** How a picture differs from another, in levels of a channel, of 255. */
export interface PictureDifference {
  /** How far off the worst square is. */
  worst: number;
  /** The share of squares that are off by more than `OFF`, in percent. */
  share: number;
}

const OFF = 12;

/** What still counts as the same picture. */
export const PICTURE_TOLERANCE: PictureDifference = { worst: 24, share: 2 };

export const within = (
  difference: PictureDifference,
  limit: PictureDifference,
) => difference.worst <= limit.worst && difference.share <= limit.share;

/** The mean of each square of the picture, as premultiplied colour. */
function squaresOf({ width, height, data }: Picture): Float64Array {
  const columns = Math.ceil(width / SQUARE);
  const squares = new Float64Array(columns * Math.ceil(height / SQUARE) * 4);
  // Those at the right and the bottom can be cut off.
  const sideAt = (at: number, end: number) =>
    Math.min(SQUARE, end - (at - (at % SQUARE)));
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const from = (y * width + x) * 4;
      const to =
        (Math.floor(y / SQUARE) * columns + Math.floor(x / SQUARE)) * 4;
      const pixels = sideAt(x, width) * sideAt(y, height);
      const alpha = data[from + 3]! / pixels;
      for (let channel = 0; channel < 3; channel++) {
        squares[to + channel]! += (data[from + channel]! * alpha) / 255;
      }
      squares[to + 3]! += alpha;
    }
  }
  return squares;
}

/** How far off each square of `a` is from that of `b`: its worst channel. */
function squareDifferences(a: Picture, b: Picture): number[] {
  const [squaresA, squaresB] = [squaresOf(a), squaresOf(b)];
  const differences: number[] = [];
  for (let i = 0; i < squaresA.length; i += 4) {
    let worst = 0;
    for (let channel = i; channel < i + 4; channel++) {
      worst = Math.max(
        worst,
        Math.abs(squaresA[channel]! - squaresB[channel]!),
      );
    }
    differences.push(worst);
  }
  return differences;
}

export function pictureDifference(a: Picture, b: Picture): PictureDifference {
  if (a.width !== b.width || a.height !== b.height) {
    return { worst: 255, share: 100 };
  }
  const squares = squareDifferences(a, b);
  return {
    worst: Math.max(...squares),
    share: (100 * squares.filter((off) => off > OFF).length) / squares.length,
  };
}

/** A picture of the squares where `a` and `b` differ, black where they don't. */
export function differencePicture(a: Picture, b: Picture): Picture {
  const { width, height } = a;
  const data = new Uint8ClampedArray(width * height * 4);
  const squares = squareDifferences(a, b);
  const columns = Math.ceil(width / SQUARE);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const off =
        squares[Math.floor(y / SQUARE) * columns + Math.floor(x / SQUARE)]!;
      const others = off > OFF ? 60 : off * 4;
      data.set(
        [off > OFF ? 255 : off * 4, others, others, 255],
        (y * width + x) * 4,
      );
    }
  }
  return { width, height, data };
}

const at = ({ x, y, width, height }: Box) =>
  `${x.toFixed(1)},${y.toFixed(1)} ${width.toFixed(1)}x${height.toFixed(1)}`;

/** The one of `boxes` whose furthest side in `sides` is nearest to `wanted`. */
function nearest<T extends Box>(
  wanted: Box,
  boxes: T[],
  sides: ((box: Box) => number)[],
) {
  let found: { box: T; distance: number } | undefined;
  for (const box of boxes) {
    const distance = Math.max(
      ...sides.map((side) => Math.abs(side(box) - side(wanted))),
    );
    if (!found || distance < found.distance) found = { box, distance };
  }
  return found;
}

const left = ({ x }: Box) => x;
const right = ({ x, width }: Box) => x + width;
const top = ({ y }: Box) => y;
const bottom = ({ y, height }: Box) => y + height;

/**
 * What `layout` puts elsewhere than Chrome. Each of Chrome's boxes and lines
 * must be in it. It can have more, such as boxes that CSS makes without an
 * element, and a line can be in pieces, such as one for each font.
 */
export function layoutDifferences(chrome: Layout, layout: Layout): string[] {
  const differences: string[] = [];
  const look = (
    name: string,
    wanted: Box,
    boxes: Box[],
    sides: ((box: Box) => number)[],
  ) => {
    const found = nearest(wanted, boxes, sides);
    if (found && found.distance <= LAYOUT_TOLERANCE) return true;
    differences.push(
      found
        ? `${name} is at ${at(found.box)}, not ${at(wanted)}`
        : `${name} is missing`,
    );
    return false;
  };
  for (const box of chrome.boxes) {
    look(box.name, box, layout.boxes, [left, right, top, bottom]);
  }
  for (const line of chrome.lines) {
    const name = JSON.stringify(line.text);
    if (look(name, line, layout.lines, [left, top, bottom])) {
      look(name, line, layout.lines, [right, top, bottom]);
    }
  }
  return differences;
}

/** The centre of what is drawn, each pixel weighed by its opacity. */
export function centreOf({ width, height, data }: Picture) {
  let total = 0;
  let x = 0;
  let y = 0;
  for (let i = 0; i < width * height; i++) {
    const alpha = data[i * 4 + 3]!;
    total += alpha;
    x += alpha * ((i % width) + 0.5);
    y += alpha * (Math.floor(i / width) + 0.5);
  }
  return { x: x / total, y: y / total };
}
