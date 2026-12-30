import { describe, test, expect } from "vitest";
import type { Brief } from "./brief.ts";
import type { Rendered } from "./check.ts";
import { judgePrompt, readVerdict } from "./judge.ts";

const size = { width: 100, height: 100 };
const brief: Brief = {
  id: "shapes",
  kind: "image",
  prompt: "Make shapes.",
  cases: [
    { name: "circle", ...size, expect: ["It is round.", "It is red."] },
    { name: "square", ...size, expect: ["It has four corners."] },
  ],
};
const picture = (name: string): Rendered => ({
  ...size,
  name,
  picture: `${name}.png`,
  at: [0],
  columns: 1,
});
const both = [picture("circle"), picture("square")];

/** The statements that the judge is asked about, by their numbers. */
const asked = (rendered: Rendered[]) =>
  [...judgePrompt(brief, rendered).matchAll(/^(\d+)\. (.*)$/gm)].map(
    ([, number, statement]) => ({ number: number!, statement: statement! }),
  );

/** An answer that finds all true but the statements with these numbers. */
const answer = (rendered: Rendered[], wrong: string[] = []) =>
  Object.fromEntries(
    asked(rendered).map(({ number }) => [
      number,
      { why: `because of ${number}`, true: !wrong.includes(number) },
    ]),
  );
const read = (rendered: Rendered[], verdicts: object) =>
  readVerdict(brief, rendered, JSON.stringify(verdicts));

describe("readVerdict", () => {
  test("gives each verdict to the statement with that number in the prompt", () => {
    for (const { number, statement } of asked(both)) {
      const failed = read(both, answer(both, [number])).filter(
        ({ passed }) => !passed,
      );
      expect(failed).toHaveLength(1);
      expect(failed[0]).toMatchObject({
        name: statement,
        why: `because of ${number}`,
        judged: true,
      });
    }
  });

  test("still does if a case before it wasn't rendered", () => {
    const rendered = [picture("square")];
    const { number } = asked(rendered).find(
      ({ statement }) => statement === "It has four corners.",
    )!;
    const checks = read(rendered, answer(rendered, [number]));
    expect(checks.filter((check) => check.case === "square")).toMatchObject([
      { name: "It has four corners.", passed: false },
      { passed: true },
      { passed: true },
    ]);
  });

  test("finds a case that wasn't rendered wrong, and so the whole", () => {
    // Also if the judge says something of what it wasn't asked about
    const checks = read([picture("square")], answer(both));
    const passed = (name?: string) =>
      checks.filter((check) => check.case === name).map((c) => c.passed);
    expect(passed("circle")).toEqual([false, false, false, false]);
    expect(passed("square")).toEqual([true, true, true]);
    expect(passed(undefined)).toEqual([false]);
  });

  test("needs no verdicts if nothing was rendered", () => {
    const checks = readVerdict(brief, [], "{}");
    expect(checks).toHaveLength(read(both, answer(both)).length);
    expect(checks.every(({ passed }) => !passed)).toBe(true);
  });

  test("reads an answer in a fence with talk around it", () => {
    const json = JSON.stringify(answer(both, ["2"]), null, 2);
    const said = `I looked at both pictures.\n\n\`\`\`json\n${json}\n\`\`\`\n\nThe circle is orange.`;
    expect(readVerdict(brief, both, said)).toEqual(
      read(both, answer(both, ["2"])),
    );
  });

  test("throws if there is no verdict on a statement", () => {
    const { 3: _, ...others } = answer(both);
    expect(() => read(both, others)).toThrowError("no verdict on 3");
  });

  test("throws if there are more verdicts than statements", () => {
    const answer = JSON.stringify(
      Object.fromEntries(
        Array.from({ length: 100 }, (_, i) => [i + 1, { why: "", true: true }]),
      ),
    );
    expect(() => readVerdict(brief, both, answer)).toThrow("too many");
  });

  test("throws if a verdict isn't true or false", () => {
    const verdicts = { ...answer(both), 3: { why: "Partly.", true: "false" } };
    expect(() => read(both, verdicts)).toThrowError("no verdict on 3");
  });

  test("throws if the answer has no verdicts", () => {
    expect(() =>
      readVerdict(brief, both, "I can't open the pictures."),
    ).toThrowError();
  });
});
