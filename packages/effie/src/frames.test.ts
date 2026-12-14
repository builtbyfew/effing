import { describe, test, expect } from "vitest";
import { snapEffieDataToFrames } from "./frames";
import type { EffieData, EffieSources } from "./types";

function effie(
  segments: EffieData<EffieSources>["segments"],
): EffieData<EffieSources> {
  return {
    width: 100,
    height: 100,
    fps: 30,
    cover: "https://example.com/cover.png",
    background: { type: "color", color: "black" },
    segments,
  };
}

describe("snapEffieDataToFrames", () => {
  test("snaps segment and transition durations to the nearest frame", () => {
    const snapped = snapEffieDataToFrames(
      effie([
        { duration: 1.016, layers: [] },
        {
          duration: 1,
          layers: [],
          transition: { type: "fade", duration: 0.017 },
        },
      ]),
    );
    expect(snapped.segments.map((s) => s.duration)).toEqual([1, 1]);
    expect(snapped.segments[1].transition).toEqual({
      type: "fade",
      duration: 1 / 30,
    });
  });

  test("drops a transition that rounds to no frames", () => {
    const snapped = snapEffieDataToFrames(
      effie([
        { duration: 1, layers: [] },
        { duration: 1, layers: [], transition: { type: "fade", duration: 0 } },
      ]),
    );
    expect(snapped.segments[1]).not.toHaveProperty("transition");
  });

  test("leaves the first segment's transition and zero-frame segments alone", () => {
    const first = { type: "fade" as const, duration: 0.01 };
    const snapped = snapEffieDataToFrames(
      effie([{ duration: 0.01, layers: [], transition: first }]),
    );
    expect(snapped.segments[0]).toEqual({
      duration: 0.01,
      layers: [],
      transition: first,
    });
  });

  test("returns an effie with an unusable fps as is", () => {
    const data = { ...effie([{ duration: 1.02, layers: [] }]), fps: 0 };
    expect(snapEffieDataToFrames(data)).toBe(data);
  });
});
