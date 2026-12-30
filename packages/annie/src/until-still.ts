/**
 * End an annie at its last change, by leaving out the copies of a frame at the
 * end. FFS holds an annie's last frame until its layer ends, so an effie looks
 * the same without them.
 *
 * Frames are compared by their bytes, as an encoder makes the same bytes from
 * the same pixels. Copies are held back, and follow after all once the picture
 * changes again, so a pause halfway keeps its length.
 *
 * @param frames Async iterator yielding PNG, JPEG or QOI frame buffers
 * @returns The frames up to and including the last one that differs from the
 * one before it
 *
 * @example
 * ```ts
 * yield* untilStill(tween(90, async ({ upper }) => renderFrame(upper)));
 * ```
 */
export async function* untilStill(
  frames: AsyncIterable<Buffer>,
): AsyncGenerator<Buffer> {
  let last: Buffer | undefined;
  let copies = 0;
  for await (const frame of frames) {
    if (last?.equals(frame)) {
      copies++;
      continue;
    }
    for (; last && copies > 0; copies--) yield last;
    yield frame;
    last = frame;
  }
}
