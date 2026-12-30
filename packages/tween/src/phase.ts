/**
 * Keep a value between 0 and 1
 * @param x Any number
 * @returns `x`, or the nearest of 0 and 1 when it's outside of them
 */
export function clamp01(x: number): number {
  return Math.min(1, Math.max(0, x));
}

/**
 * How far a move has got: 0 until it starts, 1 once it's over, and evenly from
 * 0 to 1 in between. Give it to an easing function for a move that isn't linear.
 *
 * The three arguments share one unit, whichever suits the animation: seconds,
 * frames, or parts of the whole.
 * @param t Current time
 * @param start Time at which the move starts
 * @param duration How long the move takes; at 0 or less it goes from 0 to 1 at
 * `start`
 * @returns Progress of the move, in range [0, 1]
 */
export function phase(t: number, start: number, duration: number): number {
  // Dividing by 0 would give NaN at the start itself
  if (duration <= 0) return t < start ? 0 : 1;
  const progress = (t - start) / duration;
  // Rounding can leave a move that is just over a hair short of 1, as at 0.6
  // for one from 0.2 that takes 0.4. When that's the last frame, a text typed
  // with Math.floor would miss its last letter for good.
  return progress > 1 - 1e-9 ? 1 : clamp01(progress);
}
