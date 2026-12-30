import { readdirSync } from "node:fs";
import { describe, test, expect } from "vitest";
import { FPS } from "../src/brief.ts";
import type { Files } from "../src/brief.ts";
import { briefs } from "./index.ts";

const files: Files = {
  photo: (name) => `https://example.com/${name}.jpg`,
  music: () => "https://example.com/music.aac",
};
const all = Object.values(briefs);
const cases = all.flatMap((brief) =>
  brief.cases.map((one) => ({
    ...one,
    title: `${brief.id} ${one.name}`,
  })),
);

test("every file with a brief is listed", () => {
  const names = readdirSync(import.meta.dirname)
    .filter((file) => !/^index\.|\.test\.ts$|measures\.ts$/.test(file))
    .map((file) => file.replace(/\.ts$/, ""));
  expect(Object.keys(briefs).sort()).toEqual(names.sort());
});

test("every brief is listed once", () => {
  expect(new Set(all.map(({ id }) => id)).size).toBe(all.length);
});

describe.each(all)("$id", ({ id, kind, prompt, cases }) => {
  test("asks for the fn that is rendered", () => {
    expect(prompt).toContain(`\`${id}\``);
    expect(prompt).toContain(`${kind} fn`);
  });

  test("has cases with names of their own, which name files", () => {
    const names = cases.map(({ name }) => name);
    expect(new Set(names).size).toBe(names.length);
    for (const name of names) expect(name).toMatch(/^[a-z0-9-]+$/);
  });

  test("has no two checks of a case with one name", () => {
    // The report counts them by their names
    for (const { expect: statements, measure } of cases) {
      const names = [...statements, ...Object.keys(measure ?? {})];
      expect(new Set(names).size).toBe(names.length);
    }
  });

  test("names every prop that a case gives", () => {
    const given = cases.flatMap(({ props }) =>
      Object.keys(props?.(files) ?? {}),
    );
    for (const prop of given) expect(prompt).toContain(`\`${prop}\``);
  });
});

describe.each(cases.filter(({ at }) => at))("the moments of $title", (one) => {
  const at = one.at!;

  test("are in order and each on a frame of its own", () => {
    // As a sheet shows them, or "the first six moments" would be others
    const frames = at.map((seconds) => Math.floor(seconds * FPS + 1e-6));
    expect(frames).toEqual([...new Set(frames)].sort((a, b) => a - b));
  });

  test("have those that the judge is asked about", () => {
    const named = one.expect.flatMap((statement) =>
      [...statement.matchAll(/\bat ((?:[\d.]+(?:, | and | or )?)+) seconds/gi)]
        .flatMap(([, list]) => list!.split(/, | and | or /))
        .map(Number),
    );
    expect(at).toEqual(expect.arrayContaining(named));
  });
});
