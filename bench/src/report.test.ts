import { test, expect } from "vitest";
import { report, reportDifference, valuesOf } from "./report.ts";
import type { Build } from "./report.ts";

/** A build of which only these checks pass. */
const build = (...passing: string[]): Build => ({
  checks: ["is red", "is round"].map((name) => ({
    case: "circle",
    name,
    passed: passing.includes(name),
    why: `${name}?`,
  })),
  spent: { seconds: 60, dollars: 1 },
});

test("report counts in how many builds a check fails, most often first", () => {
  const lines = report({
    shapes: [build("is red"), build(), build("is red", "is round")],
  }).split("\n");
  expect(lines.filter((line) => /^ {2}\S/.test(line))).toEqual([
    "  2/3 circle: is round",
    "  1/3 circle: is red",
  ]);
});

test("report gives no margin if there is none to tell", () => {
  expect(report({ shapes: [build("is red")] })).toMatch(/^score +50\.0%$/m);
});

test("reportDifference lists only the briefs that both runs have", () => {
  const before = { a: [build("is red")], b: [build()] };
  const after = { a: [build("is red", "is round")], c: [build()] };
  const text = reportDifference(valuesOf(before), valuesOf(after));
  expect(text).toMatch(/^score +50\.0%$/m);
  expect(text.split("\n").filter((line) => line.includes("->"))).toEqual([
    "a: 50.0% -> 100.0%",
  ]);
});
