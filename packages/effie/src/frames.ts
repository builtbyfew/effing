import type { EffieData, EffieSources } from "./types";

/**
 * Snaps segment and transition durations to whole frames, the way renderers
 * treat them: like layer times, each stands for its nearest whole number of
 * frames. A transition that rounds to no frames is left out, making a cut. A
 * segment that rounds to no frames keeps its duration, for validation to
 * reject. The first segment's transition is ignored by renderers and left as
 * is, and data whose `fps` isn't a positive number is returned unchanged.
 *
 * FFS renders the snapped composition; use this to compute timings that agree
 * with it, such as where a segment starts.
 */
export function snapEffieDataToFrames<
  S extends EffieSources<U>,
  U extends string,
>(effieData: EffieData<S, U>): EffieData<S, U> {
  const { fps, segments } = effieData;
  if (!(fps > 0) || !Number.isFinite(fps) || !Array.isArray(segments)) {
    return effieData;
  }
  return {
    ...effieData,
    segments: segments.map((segment, i) => {
      const frames = Math.round(segment.duration * fps);
      const { transition, ...rest } = segment;
      const snapped = {
        ...rest,
        duration: frames >= 1 ? frames / fps : segment.duration,
      };
      if (!transition) return snapped;
      if (i === 0) return { ...snapped, transition };
      const transitionFrames = Math.round(transition.duration * fps);
      if (!(transitionFrames >= 1)) return snapped;
      return {
        ...snapped,
        transition: { ...transition, duration: transitionFrames / fps },
      };
    }),
  };
}
