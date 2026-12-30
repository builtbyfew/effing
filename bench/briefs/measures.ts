import type { Output } from "../src/output.ts";

/** How much a colour channel may be off, of 255, to still look the same. */
const NOTICEABLE = 16;

/**
 * How many pixels of two moments differ enough to see it. Where a picture is
 * see-through, its colours don't count.
 */
export function changedPixels(a: Buffer, b: Buffer): number {
  let changed = 0;
  for (let i = 0; i < a.length; i += 4) {
    if (isChanged(a, i, b, i)) changed++;
  }
  return changed;
}

function isChanged(a: Buffer, i: number, b: Buffer, j: number): boolean {
  const [alphaA, alphaB] = [a[i + 3]!, b[j + 3]!];
  if (Math.abs(alphaA - alphaB) > NOTICEABLE) return true;
  for (let c = 0; c < 3; c++) {
    const difference = a[i + c]! * alphaA - b[j + c]! * alphaB;
    if (Math.abs(difference) > NOTICEABLE * 255) return true;
  }
  return false;
}

/** Fewer than one digit of a number that still counts. */
const FEW = 100;

/** Whether two moments look the same, the second is the last if left out. */
export const isSame =
  (from: number, to?: number) =>
  async ({ pixels }: Output) =>
    changedPixels(await pixels(from), await pixels(to)) < FEW;

/** Whether nothing can be seen through at the start, halfway and at the end. */
export async function fillsFrame({ pixels, duration }: Output) {
  for (const at of [0, duration / 2, duration]) {
    const rgba = await pixels(at);
    for (let i = 3; i < rgba.length; i += 4) {
      if (rgba[i]! < 250) return false;
    }
  }
  return true;
}

/** Whether nothing is drawn in the upper half, at some moments. */
export async function leavesUpperHalf({ pixels, duration }: Output) {
  for (const at of [0, duration / 4, duration / 2, duration]) {
    const rgba = await pixels(at);
    if (!isEmpty(rgba.subarray(0, rgba.length / 2))) return false;
  }
  return true;
}

/** Whether all of it is see-through. */
export function isEmpty(rgba: Buffer): boolean {
  for (let i = 3; i < rgba.length; i += 4) {
    if (rgba[i]! > 2) return false;
  }
  return true;
}

/**
 * How many pixels have another colour than the middle of their row: none in a
 * plain strip, some in one with text.
 */
export function unevenPixels(rgba: Buffer, width: number): number {
  let uneven = 0;
  for (let i = 0; i < rgba.length; i += 4) {
    const row = i - (i % (width * 4));
    if (isChanged(rgba, i, rgba, row + (width >> 1) * 4)) uneven++;
  }
  return uneven;
}

/** Whether it is over in time. It may be shorter, as its last frame stays. */
export const lastsAtMost =
  (seconds: number) =>
  ({ duration }: Output) =>
    duration < seconds + 0.05;
