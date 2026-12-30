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
  /** Tempo of the music, in beats per minute. Only `beatAt` and `beats` need it. */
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
  beatAt: (n: number) => number;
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
 *       until: film.beatAt(8),
 *       layers: [{ type: "image", source: "https://example.com/1.png" }],
 *     },
 *     {
 *       until: film.beatAt(16),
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
  if (!Number.isFinite(firstBeat)) {
    throw new Error(`firstBeat must be a number, got ${firstBeat}`);
  }

  const toFrame = (seconds: number) => Math.round(seconds * fps);

  const beats = (count: number) => {
    if (bpm === undefined) {
      throw new Error("effieTimeline needs a bpm to know when beats fall");
    }
    return (count * 60) / bpm;
  };

  return {
    beatAt: (n) => toFrame(firstBeat + beats(n)) / fps,
    beats,
    async effieData({ segments, ...data }) {
      // The frame at which the segment before ends, and how many it lasts.
      let cut = 0;
      let previousFrameCount = 0;
      const timed = segments.map(({ until, layers, ...segment }, i) => {
        if (!Number.isFinite(until)) {
          throw new Error(`Segment ${i} needs a number as until, got ${until}`);
        }
        const end = toFrame(until);
        if (end <= cut) {
          throw new Error(
            i === 0
              ? `Segment 0 must last at least one frame, but its until is ${until}s`
              : `Segment ${i} must end after segment ${i - 1}, but its until (${until}s) is frame ${end} and segment ${i - 1} ends at frame ${cut}`,
          );
        }
        // Renderers ignore a transition into the first segment, and one that
        // rounds to no frames.
        const transition =
          i > 0 && segment.transition
            ? toFrame(segment.transition.duration)
            : 0;
        const overlap = transition >= 1 ? transition : 0;
        if (overlap > previousFrameCount) {
          throw new Error(
            `The transition into segment ${i} (${overlap} frames) is longer than segment ${i - 1} (${previousFrameCount} frames)`,
          );
        }
        const start = cut - overlap;
        const frameCount = end - start;
        cut = end;
        previousFrameCount = frameCount;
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
