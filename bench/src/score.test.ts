import { describe, test, expect } from "vitest";
import { difference, scoreOf, timesOff, valueOf } from "./score.ts";
import type { Check, Value } from "./score.ts";

/** A build with this many checks that pass and that fail. */
const build = (passing: number, failing: number): Value =>
  valueOf(
    Array.from({ length: passing + failing }, (_, i) => ({
      case: "one",
      name: `check ${i}`,
      passed: i < passing,
    })),
  );
const good = build(4, 0);
const bad = build(0, 4);
/** As many briefs with these builds as it takes to know a margin. */
const twelve = (...builds: Value[]) =>
  Object.fromEntries(
    Array.from({ length: 12 }, (_, i) => [`brief ${i}`, builds]),
  );

describe("scoreOf", () => {
  test("counts every brief the same, however many checks or builds it has", () => {
    const { score } = scoreOf({
      small: [build(1, 1)],
      large: [build(100, 0), build(100, 0), build(100, 0)],
    });
    expect(score.mean).toBe(0.75);
  });

  describe("faultless and publishable", () => {
    const typecheck: Check = { name: "passes the typecheck", passed: true };
    const seen: Check = {
      case: "one",
      name: "is red",
      passed: true,
      judged: true,
    };
    const opinion: Check = { name: "is fine", passed: true, judged: true };
    const failed = (check: Check): Check => ({ ...check, passed: false });

    test.each([
      ["all passes", [typecheck, seen, opinion], 1, 1],
      ["only the opinion fails", [typecheck, seen, failed(opinion)], 1, 0],
      ["a measured check fails", [failed(typecheck), seen, opinion], 0, 1],
      ["a judged check fails", [typecheck, failed(seen), opinion], 0, 1],
      [
        "only the opinion and a judged check fail",
        [typecheck, failed(seen), failed(opinion)],
        0,
        0,
      ],
    ])("when %s", (_, checks, faultless, publishable) => {
      expect(valueOf(checks)).toMatchObject({ faultless, publishable });
    });
  });

  describe("margin", () => {
    test("comes from how much the builds of a brief differ", () => {
      // Of a build: (0.5² + 0.5²) = 0.5, of the mean of a brief's two builds:
      // 0.25, and of the mean of 12 briefs: 0.25 / 12
      const { score } = scoreOf(twelve(good, bad));
      expect(score.mean).toBe(0.5);
      expect(score.margin).toBeCloseTo(timesOff(12) * Math.sqrt(0.25 / 12));
    });

    test.each([
      [10, 2.228],
      [20, 2.086],
      [60, 2.0],
      [1000, 1.962],
    ])("with %s degrees of freedom, takes the t of %s", (freedom, t) => {
      expect(Math.abs(timesOff(freedom) - t)).toBeLessThan(0.01);
    });

    test("doesn't come from how much the briefs differ", () => {
      const { score } = scoreOf({ ...twelve(good, good), hard: [bad, bad] });
      expect(score).toEqual({ mean: 12 / 13, margin: 0 });
    });

    test("is unknown if few briefs are built twice", () => {
      const { score } = scoreOf({ a: [good, bad], b: [bad] });
      expect(score).toEqual({ mean: 0.25, margin: NaN });
    });
  });
});

describe("difference", () => {
  test("is positive if the second run does better", () => {
    const { score } = difference({ a: [build(1, 3)] }, { a: [build(3, 1)] });
    expect(score.mean).toBe(0.5);
  });

  test("leaves out the briefs that only one of the runs has", () => {
    const both = { a: [good, bad], b: [good, good] };
    const before = { ...both, onlyBefore: [bad, good, bad] };
    const after = { onlyAfter: [bad, bad, good], ...both };
    expect(difference(before, after)).toEqual(difference(both, both));
    expect(difference(before, after).score.mean).toBe(0);
  });

  test("is as uncertain as both runs together", () => {
    const steady = twelve(good, good);
    const shaky = twelve(good, bad);
    const { margin } = scoreOf(shaky).score;
    expect(difference(steady, shaky).score.margin).toBeCloseTo(margin);
    expect(difference(shaky, steady).score.margin).toBeCloseTo(margin);
    expect(difference(shaky, shaky).score.margin).toBeCloseTo(
      margin * Math.SQRT2,
    );
  });

  test("has no known margin if one of the runs built everything once", () => {
    const { score } = difference(twelve(good, bad), twelve(good));
    expect(score).toEqual({ mean: 0.5, margin: NaN });
  });
});
