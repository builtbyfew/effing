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
 * @param duration How long the move takes; at 0 it goes from 0 to 1 at `start`
 * @returns Progress of the move, in range [0, 1]
 */
export function phase(t: number, start: number, duration: number): number {
  // Dividing by 0 would give NaN at the start itself
  if (duration <= 0) return t < start ? 0 : 1;
  return clamp01((t - start) / duration);
}
