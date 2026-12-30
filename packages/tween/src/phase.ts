/**
 * Keep a value between two others, 0 and 1 unless you say otherwise
 * @param x Any number
 * @param min Lowest result, 0 by default
 * @param max Highest result, 1 by default (so give it too for a higher `min`)
 * @returns `x`, or the nearest of `min` and `max` when it's outside of them;
 * `min` if that's the higher of the two, as in CSS
 */
export function clamp(x: number, min = 0, max = 1): number {
  return Math.max(min, Math.min(max, x));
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
  return progress > 1 - 1e-9 ? 1 : clamp(progress);
}
