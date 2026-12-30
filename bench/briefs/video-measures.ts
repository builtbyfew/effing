import { FPS } from "../src/brief.ts";
import type { Output } from "../src/output.ts";

/** Whether the pictures last this long, give or take a frame. */
export const lasts = (seconds: number) => (output: Output) =>
  Math.abs(output.duration - seconds) < 1.5 / FPS;

/** Whether there is sound in the first and in the last second. */
export async function hasSoundThroughout({ loudest, duration }: Output) {
  return (
    (await loudest(0, 1)) > -30 && (await loudest(duration - 1, duration)) > -30
  );
}

/**
 * Whether the picture changes at each of these times and at no other: they
 * start with 0 and end with the length. Each change can be a frame early or
 * late, and what is between two of them must stand still.
 */
export async function changesAt(output: Output, times: number[]) {
  const frames = times.map(toFrame);
  const stills = frames.slice(1).map((end, i) => ({ start: frames[i]!, end }));
  const middles = await picturesOf(
    output,
    stills.map(({ start, end }) => Math.floor((start + end) / 2)),
  );
  const edges = await picturesOf(
    output,
    stills.flatMap(({ start, end }) => [start + 1, end - 2]),
  );
  return middles.every((middle, i) => {
    const others = [middles[i - 1], middles[i + 1]].filter((p) => !!p);
    const change = Math.min(...others.map((other) => changed(middle, other)));
    return (
      change > LEAST_CHANGE &&
      [edges[2 * i]!, edges[2 * i + 1]!].every(
        (edge) => changed(edge, middle) < change * SAME,
      )
    );
  });
}

/**
 * Whether every frame around these times shows either what is there before or
 * what is there after, and never something of both. `margin` is how long, in
 * seconds, both are there at least.
 */
export async function neverShowsBoth(
  output: Output,
  times: number[],
  margin: number,
) {
  for (const time of times) {
    const frame = toFrame(time);
    const [before, after, ...around] = await picturesOf(output, [
      toFrame(time - margin / 2),
      toFrame(time + margin / 2),
      ...[-2, -1, 0, 1, 2].map((offset) => frame + offset),
    ]);
    // A word that is still there next to a long text is little of the change
    const most = (before!.columns * before!.rows) / 2000;
    const isOne = around.every(
      (picture) =>
        Math.min(changed(picture, before!), changed(picture, after!)) < most,
    );
    if (!isOne) return false;
  }
  return true;
}

/**
 * Whether something in this colour is at the same place all the time: what has
 * the colour at each of the `rests`, where the rest of the picture differs,
 * must have it at each of the `moments` too.
 */
export async function keepsInPlace(
  output: Output,
  color: [number, number, number],
  rests: number[],
  moments: number[],
) {
  const has = ({ rgb }: Picture, i: number) =>
    color.every((value, channel) => Math.abs(rgb[i + channel]! - value) < 40);
  const [first, ...others] = await picturesOf(output, rests.map(toFrame));
  const places: number[] = [];
  for (let i = 0; i < first!.rgb.length; i += 3) {
    if ([first!, ...others].every((picture) => has(picture, i))) places.push(i);
  }
  // Smaller than this can't be a block with a readable name in it
  if (places.length < first!.rgb.length / 3 / 1000) return false;
  const pictures = await picturesOf(output, moments.map(toFrame));
  return pictures.every(
    (picture) =>
      places.filter((i) => has(picture, i)).length > places.length * 0.97,
  );
}

/**
 * Whether what is there after each of these times comes in from the right: at
 * some moment around it, the right of the picture has what is at the left when
 * it's there. Reads a band above the middle, where there's less text.
 */
export async function slidesInFromRight(output: Output, times: number[]) {
  for (const time of times) {
    const [before, after, ...around] = await picturesOf(output, [
      toFrame(time - 1),
      toFrame(time + 1),
      ...Array.from({ length: 13 }, (_, i) => toFrame(time) + (i - 6) * 2),
    ]);
    const slides = around.some((picture) => {
      for (let x = 10; x < picture.columns * 0.8; x += 1) {
        const moved = bandDifference(picture, after!, x);
        // Not when that part of the picture is what was there before
        const stayed = bandDifference(picture, before!, x, x);
        const arrived = bandDifference(picture, after!, x, x);
        if (moved < 8 && stayed > 2 * moved && arrived > 2 * moved) return true;
      }
      return false;
    });
    if (!slides) return false;
  }
  return true;
}

/**
 * Whether what is there around these times makes way bit by bit, not in a cut:
 * how much of all that changes does so from one frame to the next.
 */
export async function hasNoCutsAt(output: Output, times: number[]) {
  /** How much changes between each of these frames. */
  const changesOf = async (frames: number[]) => {
    const pictures = (await picturesOf(output, frames)).map(coarsely);
    return pictures.slice(1).map((b, i) => distance(pictures[i]!, b));
  };
  for (const time of times) {
    const start = toFrame(time - 1);
    const changes = await changesOf(range(start, 13, 5));
    const largest = changes.indexOf(Math.max(...changes));
    const steps = await changesOf(range(start + largest * 5, 6));
    const all = changes.reduce((sum, change) => sum + change, 0);
    if (Math.max(...steps) > all / 2) return false;
  }
  return true;
}

const range = (start: number, count: number, step = 1) =>
  Array.from({ length: count }, (_, i) => start + i * step);

/** Below this part of what a change changes, two pictures are the same. */
const SAME = 0.15;

/** How many pixels a change must change, for it to be one. */
const LEAST_CHANGE = 50;

/** The colours of every third pixel both ways. */
type Picture = { rgb: Uint8Array; columns: number; rows: number };

const STEP = 3;

const toFrame = (seconds: number) => Math.round(seconds * FPS);

/** Reads frames by their numbers, some at a time as they are large. */
async function picturesOf(
  { pixelsOfAll, width, height }: Output,
  frames: number[],
): Promise<Picture[]> {
  const columns = Math.floor(width / STEP);
  const rows = Math.floor(height / STEP);
  const pictures: Picture[] = [];
  for (let start = 0; start < frames.length; start += 16) {
    const some = frames.slice(start, start + 16);
    // The middle of a frame, so rounding can't give the one next to it
    const at = some.map((frame) => (Math.max(0, frame) + 0.5) / FPS);
    for (const rgba of await pixelsOfAll(at)) {
      const rgb = new Uint8Array(columns * rows * 3);
      for (let y = 0, to = 0; y < rows; y++) {
        for (let x = 0; x < columns; x++, to += 3) {
          const from = (y * width + x) * STEP * 4;
          rgb.set(rgba.subarray(from, from + 3), to);
        }
      }
      pictures.push({ rgb, columns, rows });
    }
  }
  return pictures;
}

/** How many pixels clearly differ. */
function changed(a: Picture, b: Picture): number {
  let count = 0;
  for (let i = 0; i < a.rgb.length; i += 3) {
    const isOther = [0, 1, 2].some(
      (channel) => Math.abs(a.rgb[i + channel]! - b.rgb[i + channel]!) > 48,
    );
    if (isOther) count++;
  }
  return count;
}

/** How much `a` from column `x` on differs from `b` from column `xb` on. */
function bandDifference(a: Picture, b: Picture, x: number, xb = 0): number {
  let sum = 0;
  let count = 0;
  for (let y = Math.round(a.rows * 0.3); y < a.rows * 0.45; y += 4) {
    for (let column = 0; column < a.columns - x; column += 2) {
      const from = (y * a.columns + x + column) * 3;
      const to = (y * a.columns + xb + column) * 3;
      for (let channel = 0; channel < 3; channel++) {
        sum += Math.abs(a.rgb[from + channel]! - b.rgb[to + channel]!);
        count++;
      }
    }
  }
  return sum / count;
}

/** The mean colours of 6 by 6 parts, which a move changes bit by bit. */
function coarsely({ rgb, columns, rows }: Picture): number[] {
  const sums = new Array<number>(6 * 6 * 3).fill(0);
  for (let i = 0; i < rgb.length; i++) {
    const pixel = Math.floor(i / 3);
    const column = Math.floor(((pixel % columns) * 6) / columns);
    const row = Math.floor((Math.floor(pixel / columns) * 6) / rows);
    sums[(row * 6 + column) * 3 + (i % 3)]! += rgb[i]!;
  }
  return sums.map((sum) => (sum * 36) / (columns * rows));
}

function distance(a: number[], b: number[]): number {
  return a.reduce((sum, value, i) => sum + Math.abs(value - b[i]!), 0);
}
