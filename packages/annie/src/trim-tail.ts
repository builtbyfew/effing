/**
 * Trim the tail of an annie: the repeated frames at its end, but not those of a
 * pause halfway. FFS holds an annie's last frame until its layer ends, so an
 * effie looks the same without that tail.
 *
 * Frames are compared by their bytes, as an encoder makes the same bytes from
 * the same pixels. Copies are held back, and follow after all once the picture
 * changes again.
 *
 * When a stream is cancelled while the frames stay the same, the drawing goes
 * on until the picture changes again or the animation ends.
 *
 * @param frames Async iterator yielding PNG, JPEG or QOI frame buffers
 * @returns The frames up to and including the last one that differs from the
 * one before it
 *
 * @example
 * ```ts
 * yield* trimTail(tween(90, async ({ upper }) => renderFrame(upper)));
 * ```
 */
export async function* trimTail(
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
    // A copy, as an animation may draw its next frame into the same buffer
    last = Buffer.from(frame);
    yield frame;
  }
}
