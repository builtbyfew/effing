/** Fails on a size in pixels that a picture can't have. */
export function checkSize(of: string, width: number, height: number): void {
  for (const [name, size] of Object.entries({ width, height })) {
    if (Number.isInteger(size) && size > 0) continue;
    throw new Error(
      `The ${name} of ${of} has to be a whole number above 0: ${size}`,
    );
  }
}
