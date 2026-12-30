import { describe, test, expect, expectTypeOf } from "vitest";
import { snapEffieDataToFrames } from "./frames";
import { effieDataSchema } from "./schema";
import { effieTimeline } from "./timeline";
import type { EffieSegmentTiming } from "./timeline";

const base = {
  width: 100,
  height: 100,
  cover: "https://example.com/cover.png",
  background: { type: "color", color: "black" },
} as const;

const fade = (duration: number) => ({ type: "fade" as const, duration });

/** The frame each segment ends at, as a renderer adds up the durations. */
function cutFrames(
  segments: { duration: number; transition?: { duration: number } }[],
  fps: number,
) {
  let frame = 0;
  return segments.map(({ duration, transition }, i) => {
    const overlap = i > 0 ? (transition?.duration ?? 0) : 0;
    frame += Math.round(duration * fps) - Math.round(overlap * fps);
    return frame;
  });
}

describe("beatAt and beats", () => {
  test("beatAt is on the nearest frame, beats is exact", () => {
    const film = effieTimeline({ fps: 30, bpm: 128, firstBeat: 0.12 });
    expect(film.beatAt(0)).toBe(4 / 30);
    expect(film.beatAt(4)).toBe(60 / 30); // 0.12 + 1.875 = 1.995s
    expect(film.beatAt(0.5)).toBe(11 / 30); // 0.12 + 0.234375 = 0.354375s
    expect(film.beats(4)).toBe(1.875);
  });

  test("beat 0 is at the start by default", () => {
    expect(effieTimeline({ fps: 30, bpm: 120 }).beatAt(0)).toBe(0);
  });

  test("both need a bpm", () => {
    const film = effieTimeline({ fps: 30 });
    expect(() => film.beatAt(1)).toThrow("needs a bpm");
    expect(() => film.beats(1)).toThrow("needs a bpm");
  });

  test.each([0, -1, NaN, Infinity])("rejects %s as fps or bpm", (value) => {
    expect(() => effieTimeline({ fps: value })).toThrow("fps must be");
    expect(() => effieTimeline({ fps: 30, bpm: value })).toThrow("bpm must be");
  });

  test("rejects a firstBeat that isn't a number", () => {
    expect(() => effieTimeline({ fps: 30, bpm: 120, firstBeat: NaN })).toThrow(
      "firstBeat must be",
    );
  });
});

describe("effieData", () => {
  test("makes a plain effie, with durations instead of until", async () => {
    const film = effieTimeline({ fps: 30 });
    const layers = [
      { type: "image" as const, source: "https://example.com/a.png" as const },
    ];
    const data = await film.effieData({
      ...base,
      audio: { source: "https://example.com/music.mp3", volume: 0.5 },
      segments: [
        { until: 2, layers },
        {
          until: 5,
          layers,
          transition: fade(0.5),
          background: { type: "color", color: "red" },
        },
      ],
    });
    expect(data).toEqual({
      ...base,
      fps: 30,
      audio: { source: "https://example.com/music.mp3", volume: 0.5 },
      segments: [
        { duration: 2, layers },
        {
          duration: 3.5,
          layers,
          transition: fade(0.5),
          background: { type: "color", color: "red" },
        },
      ],
    });
    expect(effieDataSchema.safeParse(data).error).toBeUndefined();
  });

  test.each([0, 1])(
    "keeps every cut on its beat (transitions of %s beats)",
    async (transitionBeats) => {
      const fps = 30;
      const film = effieTimeline({ fps, bpm: 128 });
      const beats = [4, 8, 12, 16, 20, 24, 28, 32];
      const data = await film.effieData({
        ...base,
        segments: beats.map((beat) => ({
          until: film.beatAt(beat),
          layers: [],
          transition: fade(film.beats(transitionBeats)),
        })),
      });
      const wanted = beats.map((beat) => Math.round(film.beatAt(beat) * fps));
      expect(cutFrames(data.segments, fps)).toEqual(wanted);
      // Durations rounded on their own end two frames early.
      expect(8 * Math.round(film.beats(4) * fps)).toBe(wanted.at(-1)! - 2);
      // Renderers round again, which must not change anything.
      expect(snapEffieDataToFrames(data)).toEqual(data);
      expect(effieDataSchema.safeParse(data).error).toBeUndefined();
    },
  );

  test("tells layers functions when their segment plays", async () => {
    const film = effieTimeline({ fps: 30, bpm: 120 });
    const timings: EffieSegmentTiming[] = [];
    const layers = (timing: EffieSegmentTiming) => {
      timings.push(timing);
      return [];
    };
    await film.effieData({
      ...base,
      segments: [
        { until: film.beatAt(4), layers },
        { until: film.beatAt(8), layers, transition: fade(film.beats(1)) },
        { until: film.beatAt(12), layers },
      ],
    });
    expect(timings).toEqual([
      { start: 0, duration: 2, frameCount: 60 },
      { start: 1.5, duration: 2.5, frameCount: 75 },
      { start: 4, duration: 2, frameCount: 60 },
    ]);
  });

  test("waits for async layers functions, called all at once", async () => {
    const film = effieTimeline({ fps: 10 });
    const calls: string[] = [];
    const layers =
      (name: string) =>
      async ({ frameCount }: EffieSegmentTiming) => {
        calls.push(`${name} called`);
        await Promise.resolve();
        calls.push(`${name} done`);
        return [
          {
            type: "animation" as const,
            source: `https://example.com/${name}/${frameCount}` as const,
          },
        ];
      };
    const data = await film.effieData({
      ...base,
      segments: [
        { until: 1, layers: layers("a") },
        { until: 3, layers: layers("b") },
      ],
    });
    expect(calls).toEqual(["a called", "b called", "a done", "b done"]);
    expect(data.segments.map((s) => s.layers[0]!.source)).toEqual([
      "https://example.com/a/10",
      "https://example.com/b/20",
    ]);
  });

  test("doesn't count a transition that renderers ignore", async () => {
    const film = effieTimeline({ fps: 30 });
    const data = await film.effieData({
      ...base,
      segments: [
        { until: 1, layers: [], transition: fade(0.5) },
        { until: 2, layers: [], transition: fade(0.01) },
      ],
    });
    expect(data.segments.map((s) => s.duration)).toEqual([1, 1]);
  });

  test("rejects a segment that doesn't end after the one before it", async () => {
    const film = effieTimeline({ fps: 30 });
    const run = (...untils: number[]) =>
      film.effieData({
        ...base,
        segments: untils.map((until) => ({ until, layers: [] })),
      });
    await expect(run(0.7, 0.71)).rejects.toThrow(
      "Segment 1 must end after segment 0, but its until (0.71s) is frame 21 and segment 0 ends at frame 21",
    );
    await expect(run(0)).rejects.toThrow(
      "Segment 0 must last at least one frame, but its until is 0s",
    );
    await expect(run(1, NaN)).rejects.toThrow("Segment 1 needs a number");
    await expect(run(Infinity)).rejects.toThrow("Segment 0 needs a number");
  });

  test("rejects a transition longer than the segment before it", async () => {
    const film = effieTimeline({ fps: 30 });
    const run = (duration: number) =>
      film.effieData({
        ...base,
        segments: [
          { until: 1, layers: [] },
          { until: 4, layers: [], transition: fade(duration) },
        ],
      });
    expect((await run(1)).segments[1]!.duration).toBe(4);
    await expect(run(2)).rejects.toThrow(
      "The transition into segment 1 (60 frames) is longer than segment 0 (30 frames)",
    );
  });

  test("checks #refs against the sources, in arrays and functions", () => {
    const film = effieTimeline({ fps: 30 });
    const sources = { logo: "https://example.com/logo.png" } as const;
    // Only typechecked, not run.
    const _good = () =>
      film.effieData({
        ...base,
        sources,
        segments: [
          { until: 1, layers: [{ type: "image", source: "#logo" }] },
          {
            until: 2,
            layers: async ({ start, frameCount }) => {
              expectTypeOf(start).toBeNumber();
              expectTypeOf(frameCount).toBeNumber();
              return [{ type: "image", source: "#logo", delay: 1.5 - start }];
            },
          },
        ],
      });
    const _bad = () =>
      film.effieData({
        ...base,
        sources,
        segments: [
          // @ts-expect-error -- not one of the sources
          { until: 1, layers: [{ type: "image", source: "#lgo" }] },
          // @ts-expect-error -- not one of the sources
          { until: 2, layers: () => [{ type: "image", source: "#lgo" }] },
          // @ts-expect-error -- not one of the sources
          { until: 3, layers: async () => [{ type: "image", source: "#lgo" }] },
          // @ts-expect-error -- a segment of a timeline has no duration
          { until: 4, duration: 1, layers: [] },
        ],
      });
  });
});
