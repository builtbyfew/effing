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

/** Where layout puts everything, in document order. */
export interface Layout {
  /** Every element with a box of its own; `name` says which. */
  boxes: (Box & { name: string })[];
  lines: Line[];
}

/** How far a box or line may be from Chrome's, in pixels. */
export const LAYOUT_TOLERANCE = 0.5;

/** How far a channel may be from Chrome's, of 255, before it shows. */
const VISIBLE = 32;

/** The share of a picture's pixels, in percent, that may visibly differ. */
export const PIXEL_TOLERANCE = 0.5;

/** The largest difference of a pixel's channels, as premultiplied colour. */
function differenceAt(a: Picture, b: Picture, i: number): number {
  const alphaA = a.data[i + 3]!;
  const alphaB = b.data[i + 3]!;
  let most = Math.abs(alphaA - alphaB);
  for (let channel = i; channel < i + 3; channel++) {
    const difference =
      (a.data[channel]! * alphaA - b.data[channel]! * alphaB) / 255;
    most = Math.max(most, Math.abs(difference));
  }
  return most;
}

/** The share of pixels, in percent, that visibly differ. */
export function pixelDifference(a: Picture, b: Picture): number {
  if (a.width !== b.width || a.height !== b.height) return 100;
  let differing = 0;
  for (let i = 0; i < a.data.length; i += 4) {
    if (differenceAt(a, b, i) > VISIBLE) differing++;
  }
  return (100 * differing) / (a.width * a.height);
}

/** A picture of where `a` and `b` differ, black where they don't. */
export function differencePicture(a: Picture, b: Picture): Picture {
  const data = new Uint8ClampedArray(a.width * a.height * 4);
  for (let i = 0; i < data.length; i += 4) {
    const difference = differenceAt(a, b, i);
    data[i] = difference > VISIBLE ? 255 : difference * 4;
    data[i + 1] = data[i + 2] = difference > VISIBLE ? 60 : difference * 4;
    data[i + 3] = 255;
  }
  return { width: a.width, height: a.height, data };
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
