import { test, expect } from "vitest";
import { findingsOf } from "./check.ts";

test("findingsOf tells errors from warnings, and from what else is said", () => {
  const said = `
bar-chart:
  error    The text “Mon” is cut off
           at the bottom.
  warning  The last 30 frames are copies.
error: 1 problem
Wrote bar-chart.tar`;
  expect(findingsOf(said, "error")).toEqual([
    "  error    The text “Mon” is cut off",
  ]);
  expect(findingsOf(said, "warning")).toEqual([
    "  warning  The last 30 frames are copies.",
  ]);
});
