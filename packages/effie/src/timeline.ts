import { snapEffieDataToFrames } from "./frames";
import type {
  EffieData,
  EffieLayer,
  EffieSegment,
  EffieSources,
} from "./types";

export type EffieTimelineOptions = {
  /** Frames per second of the video. */
  fps: number;
  /** Tempo of the music, in beats per minute. Only `beat` and `beats` need it. */
  bpm?: number;
  /** When beat 0 falls in the video, in seconds (default 0). */
  firstBeat?: number;
};

/** When a timeline's segment plays, as its `layers` function gets it. */
export type EffieSegmentTiming = {
  /**
   * When the segment starts in the video, in seconds. Its transition starts
   * here too, before the segment before it has ended.
   */
  start: number;
  /** How long the segment lasts, in seconds, including its transition. */
  duration: number;
  /** How many frames the segment lasts, including its transition. */
  frameCount: number;
};

/**
 * An `EffieSegment` that says when it ends in the video (`until`) instead of
 * how long it lasts (`duration`).
 */
export type EffieTimelineSegment<S extends EffieSources = EffieSources> = Omit<
  EffieSegment<S>,
  "duration" | "layers"
> & {
  /**
   * When the segment ends, in seconds from the start of the video. If the
   * next segment has a transition, that's when the transition completes.
   */
  until: number;
  /**
   * The segment's layers, or a function that makes them, for layers that
   * depend on when the segment starts or how long it lasts.
   */
  layers:
    | EffieLayer<S>[]
    | ((
        timing: EffieSegmentTiming,
      ) => EffieLayer<S>[] | Promise<EffieLayer<S>[]>);
};

/** `EffieData` without `fps`, and with the segments of a timeline. */
export type EffieTimelineData<S extends EffieSources = EffieSources> = Omit<
  EffieData<S>,
  "fps" | "segments"
> & {
  segments: EffieTimelineSegment<S>[];
};

export type EffieTimeline = {
  /**
   * When beat `n` falls in the video, in seconds, on the nearest whole frame.
   * Beats count from 0, and `n` can be a fraction.
   */
  beat: (n: number) => number;
  /** How long `count` beats last, in seconds. */
  beats: (count: number) => number;
  /**
   * Makes an `EffieData` whose segments end when their `until` says. Their
   * `layers` functions are all called at once.
   */
  effieData: <S extends EffieSources>(
    data: EffieTimelineData<S>,
  ) => Promise<EffieData<S>>;
};

/**
 * Makes a timeline, to place segments by when they end in the video, such as
 * on a beat of the music, instead of by how long they last.
 *
 * The timeline works out each segment's duration, including the overlap of its
 * transition. It rounds the cuts to whole frames, not the durations, so
 * rounding doesn't add up over the video.
 *
 * @example
 * ```ts
 * const film = effieTimeline({ fps: 30, bpm: 120, firstBeat: 0.12 });
 *
 * const video = await film.effieData({
 *   width: 1080,
 *   height: 1920,
 *   cover: "https://example.com/cover.png",
 *   background: { type: "color", color: "black" },
 *   audio: { source: "https://example.com/music.mp3" },
 *   segments: [
 *     {
 *       until: film.beat(8),
 *       layers: [{ type: "image", source: "https://example.com/1.png" }],
 *     },
 *     {
 *       until: film.beat(16),
 *       transition: { type: "fade", duration: film.beats(1) },
 *       layers: [{ type: "image", source: "https://example.com/2.png" }],
 *     },
 *   ],
 * });
 * ```
 */
export function effieTimeline({
  fps,
  bpm,
  firstBeat = 0,
}: EffieTimelineOptions): EffieTimeline {
  if (!(fps > 0) || !Number.isFinite(fps)) {
    throw new Error(`fps must be a positive number, got ${fps}`);
  }
  if (bpm !== undefined && (!(bpm > 0) || !Number.isFinite(bpm))) {
    throw new Error(`bpm must be a positive number, got ${bpm}`);
  }

  const toFrame = (seconds: number) => Math.round(seconds * fps);

  const beats = (count: number) => {
    if (bpm === undefined) {
      throw new Error("effieTimeline needs a bpm to know when beats fall");
    }
    return (count * 60) / bpm;
  };

  return {
    beat: (n) => toFrame(firstBeat + beats(n)) / fps,
    beats,
    async effieData({ segments, ...data }) {
      let cut = 0; // the frame at which the segment before ends
      const timed = segments.map(({ until, layers, ...segment }, i) => {
        const end = toFrame(until);
        if (!Number.isFinite(end) || end <= cut) {
          throw new Error(
            `Segment ${i} must end at least one frame after ${
              i === 0 ? "the video starts" : `segment ${i - 1}`
            }, but its until is ${until}s and that is at ${cut / fps}s`,
          );
        }
        // Renderers ignore a transition into the first segment, and one that
        // rounds to no frames.
        const transition =
          i > 0 && segment.transition
            ? toFrame(segment.transition.duration)
            : 0;
        const overlap = transition >= 1 ? transition : 0;
        const start = cut - overlap;
        const frameCount = end - start;
        cut = end;
        const timing: EffieSegmentTiming = {
          start: start / fps,
          duration: frameCount / fps,
          frameCount,
        };
        return { segment, layers, timing };
      });
      // Snapping leaves the segments as they are, and gives each transition
      // the length that its segment's duration counts on.
      return snapEffieDataToFrames({
        ...data,
        fps,
        segments: await Promise.all(
          timed.map(async ({ segment, layers, timing }) => ({
            ...segment,
            duration: timing.duration,
            layers:
              typeof layers === "function" ? await layers(timing) : layers,
          })),
        ),
      });
    },
  };
}
