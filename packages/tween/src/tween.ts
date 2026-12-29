import os from "os";
import { steps } from "./steps";

// Default concurrency: available cores, capped at 8. A frame callback's
// synchronous work on the JS main thread (layout and drawing) cannot run in
// parallel; extra concurrency overlaps the async portions, such as
// `canvas.encode()`, which runs on libuv's threads (4 by default). Benchmarks
// showed throughput saturating around 4–8 in-flight frames, while in-order
// yielding retains one completed frame buffer per slot, so peak memory keeps
// growing with each extra slot.
// Pass `options.concurrency` to override.
const MAX_DEFAULT_CONCURRENCY = 8;
const defaultConcurrency = (): number =>
  Math.min(os.availableParallelism(), MAX_DEFAULT_CONCURRENCY);

/**
 * Where `effing render` hears of the frames tween draws: a function on
 * `globalThis` under this symbol that runs a frame's work, so that it can
 * tell what the work draws apart by frame (frames are drawn side by side). A
 * symbol from the global registry, so that every copy of this package uses
 * the same one. A private protocol between `@effing/tween` and `@effing/dev`,
 * not public API.
 */
const FRAME_LISTENER = Symbol.for("effing.tween.frame");

function drawFrame<T>(work: () => Promise<T>): Promise<T> {
  const listener = (globalThis as Record<symbol, unknown>)[FRAME_LISTENER];
  return typeof listener === "function"
    ? (listener as (work: () => Promise<T>) => Promise<T>)(work)
    : work();
}

/**
 * Tween interval representing a frame's position in the animation
 */
export type TweenInterval = {
  /** Lower bound (inclusive), in range [0, 1) */
  lower: number;
  /** Upper bound (exclusive for all but last frame), in range (0, 1] */
  upper: number;
};

/**
 * Tween frames with concurrency control
 * @param count Number of frames to generate
 * @param fn Function that takes a tween interval and index, returns a promise
 * @param options Configuration options; `concurrency` defaults to the number
 * of available cores capped at 8 (concurrency overlaps async work such as
 * encoding, not the synchronous layout and drawing)
 * @yields Resulting frames in order
 */
export async function* tween<T>(
  count: number,
  fn: (interval: TweenInterval, index: number) => Promise<T>,
  options: { concurrency?: number } = {
    concurrency: defaultConcurrency(),
  },
): AsyncGenerator<T> {
  if (count === 0) {
    return;
  }

  const range = steps(count);
  const maxConcurrency = Math.max(
    1,
    options.concurrency ?? defaultConcurrency(),
  );
  const activeTasks = new Map<number, Promise<T>>();

  let nextIndexToStart = 0;
  let nextIndexToYield = 0;

  const startTask = (index: number): void => {
    const lower = range[index];
    const upper = range[index + 1] ?? 1;
    const promise = drawFrame(() => fn({ lower, upper }, index));
    // Frames are awaited in order, so one that fails before its turn has no
    // handler yet, or never gets one when an earlier frame fails too, and Node
    // exits on an unhandled rejection. The loop below still throws its error.
    promise.catch(() => {});
    activeTasks.set(index, promise);
  };

  const fillConcurrencySlots = (): void => {
    while (nextIndexToStart < count && activeTasks.size < maxConcurrency) {
      startTask(nextIndexToStart++);
    }
  };

  fillConcurrencySlots();

  while (nextIndexToYield < count) {
    const taskPromise = activeTasks.get(nextIndexToYield);

    if (!taskPromise) {
      throw new Error(
        `Internal error: task at index ${nextIndexToYield} not found in active tasks`,
      );
    }

    const result = await taskPromise;
    activeTasks.delete(nextIndexToYield);
    yield result;

    fillConcurrencySlots();
    nextIndexToYield++;
  }
}

/**
 * Tween frames with concurrency control, returning an array
 * @param count Number of frames to generate
 * @param fn Function that takes a tween interval and index, returns a promise
 * @param options Configuration options; `concurrency` defaults to the number
 * of available cores capped at 8 (concurrency overlaps async work such as
 * encoding, not the synchronous layout and drawing)
 * @returns Promise resolving to array of resulting frames
 */
export async function tweenToArray<T>(
  count: number,
  fn: (interval: TweenInterval, index: number) => Promise<T>,
  options: { concurrency?: number } = {
    concurrency: defaultConcurrency(),
  },
): Promise<T[]> {
  // A for-await loop, not Array.fromAsync: Array.fromAsync runs later frames
  // outside the caller's AsyncLocalStorage context, which `effing render`
  // needs to hear each frame's texts.
  const frames: T[] = [];
  for await (const frame of tween(count, fn, options)) frames.push(frame);
  return frames;
}
