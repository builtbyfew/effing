import { inspect } from "node:util";

/** Fails on a size in pixels that a picture can't have. */
export function checkSize(of: string, width: number, height: number): void {
  for (const [name, size] of Object.entries({ width, height })) {
    if (Number.isInteger(size) && size > 0 && size < 2 ** 31) continue;
    throw new Error(
      `The ${name} of ${of} has to be a whole number above 0: ${inspect(size)}`,
    );
  }
}

/** Whole numbers for the addon, those far outside any picture kept there. */
export function whole(...numbers: number[]): number[] {
  const far = 2 ** 30;
  return numbers.map((n) => Math.max(-far, Math.min(Math.trunc(n) || 0, far)));
}
