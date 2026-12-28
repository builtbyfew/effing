import { inspect } from "node:util";

/** Fails on a size in pixels that a picture can't have. */
export function checkSize(of: string, width: number, height: number): void {
  for (const [name, size] of Object.entries({ width, height })) {
    if (Number.isInteger(size) && size > 0) continue;
    throw new Error(
      `The ${name} of ${of} has to be a whole number above 0: ${inspect(size)}`,
    );
  }
  if (4 * width * height >= 2 ** 31) {
    throw new Error(`${width} by ${height} pixels is too large for ${of}`);
  }
}

/** A place in whole pixels. One that is too far away for the addon is off any canvas anyway. */
export function wholePixels(place: number): number {
  const far = 2 ** 30;
  return Math.max(-far, Math.min(Math.trunc(place) || 0, far));
}
