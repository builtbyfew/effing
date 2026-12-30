import { test, expect } from "vitest";

import { clamp, phase } from "./phase";

test.each([
  [-0.5, 0],
  [0, 0],
  [0.25, 0.25],
  [1, 1],
  [1.5, 1],
])("clamp(%d) is %d", (x, expected) => {
  expect(clamp(x)).toBe(expected);
});

test.each([
  [5, 10, 20, 10],
  [15, 10, 20, 15],
  [25, 10, 20, 20],
  [-5, -1, undefined, -1],
  [5, 20, 10, 20],
])("clamp(%d, %d, %s) is %d", (x, min, max, expected) => {
  expect(clamp(x, min, max)).toBe(expected);
});

test.each([
  ["before the start", 1, 0],
  ["at the start", 2, 0],
  ["on the way", 3, 0.25],
  ["at the end", 6, 1],
  ["after the end", 9, 1],
])("phase %s", (_, t, expected) => {
  expect(phase(t, 2, 4)).toBe(expected);
});

test.each([24, 25, 30, 60])(
  "phase is exactly 1 on the frame a move ends on, at %d fps",
  (fps) => {
    const short: string[] = [];
    for (let start = 0; start <= 20; start++) {
      for (let duration = 1; duration <= 50; duration++) {
        const end = ((start + duration) / 10) * fps;
        if (!Number.isInteger(end)) continue;
        if (phase(end / fps, start / 10, duration / 10) !== 1) {
          short.push(`${start / 10} + ${duration / 10}`);
        }
      }
    }
    expect(short).toEqual([]);
  },
);

test.each([
  ["before", 1.99, 0],
  ["at", 2, 1],
  ["after", 2.01, 1],
])("phase without a duration is over at its start: %s", (_, t, expected) => {
  expect(phase(t, 2, 0)).toBe(expected);
  expect(phase(t, 2, -1)).toBe(expected);
});
