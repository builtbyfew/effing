import { createElement } from "react";
import { describe, expect, it } from "vitest";
import type { CanvasUnderTest, KnownDifference } from "./canvases/canvas.ts";
import { failing, motion, page, slugOf } from "./fixture.ts";
import { groups } from "./fixtures/index.ts";
import { judge } from "./judge.ts";
import { hasReference, referencesOf } from "./reference-files.ts";
import type { Reference } from "./reference-files.ts";

const element = createElement("div");
const fixture = page("a page", [10, 10], element);
const reference = {
  picture: { width: 10, height: 10, data: new Uint8ClampedArray(400) },
  layout: {
    boxes: [{ name: "<div> 1", x: 0, y: 0, width: 10, height: 0 }],
    lines: [],
  },
} as unknown as Reference;

/** A canvas that fills `dots` pixels, and puts the one box `y` down. */
function canvas({
  dots = 0,
  y = 0,
  known,
}: {
  dots?: number;
  y?: number;
  known?: KnownDifference;
}): CanvasUnderTest {
  return {
    name: "a canvas",
    known: known && { "group / it": known },
    start: async (width, height) => ({
      ctx: {} as CanvasRenderingContext2D,
      env: {} as never,
      render: async () => {},
      measure: async () => ({
        boxes: [{ name: "", x: 0, y, width: 10, height: 0 }],
        lines: [],
      }),
      pixels: () =>
        new Uint8ClampedArray(width * height * 4).fill(255, 0, dots * 4),
    }),
  };
}
const passes = async (options: Parameters<typeof canvas>[0]) =>
  (await judge(canvas(options), "group / it", fixture, reference)).passed;

describe("judge", () => {
  it("compares pixels and places with Chrome's", async () => {
    expect(await passes({})).toBe(true);
    expect(await passes({ dots: 4 })).toBe(false);
    expect(await passes({ y: 1 })).toBe(false);
  });

  it("wants all the pixels", async () => {
    const empty = canvas({});
    const start = async (...args: Parameters<typeof empty.start>) => ({
      ...(await empty.start(...args)),
      pixels: () => new Uint8ClampedArray(0),
    });
    const { problems } = await judge(
      { ...empty, start },
      "",
      fixture,
      reference,
    );
    expect(problems).toEqual(["throws: gives 0 bytes for 10x10 pixels"]);
  });

  it("allows a known difference up to its limit", async () => {
    // Four dots are a quarter of one of the nine squares.
    const known = { why: "", picture: { worst: 70, share: 12 } };
    expect(await passes({ dots: 4, known })).toBe(true);
    expect(await passes({ dots: 8, known })).toBe(false);
    expect(await passes({ dots: 4, y: 1, known })).toBe(false);
    expect(
      await passes({ dots: 4, y: 1, known: { ...known, layout: true } }),
    ).toBe(true);
  });

  it("fails a known difference that is gone", async () => {
    const known = { why: "", picture: { worst: 70, share: 12 } };
    expect(await passes({ known })).toBe(false);
  });

  it("wants an error, with its message", async () => {
    const broken = {
      ...canvas({}),
      start: () => Promise.reject("No font Foo"),
    };
    const wanted = failing("an error", element, /Foo/);
    expect((await judge(broken, "", wanted)).passed).toBe(true);
    expect((await judge(canvas({}), "", wanted)).passed).toBe(false);
    expect((await judge(broken, "", fixture, reference)).passed).toBe(false);
    expect(
      (
        await judge(
          { ...broken, known: { "group / it": { why: "" } } },
          "group / it",
          fixture,
          reference,
        )
      ).passed,
    ).toBe(true);
  });

  it("wants something that moves to be on its path", async () => {
    const still = motion("still", [10, 10], { x: 0, y: 0 }, () => element);
    const moving = { ...still, step: { x: 0.15, y: 0 } };
    expect((await judge(canvas({ dots: 5 }), "", still)).passed).toBe(true);
    expect((await judge(canvas({ dots: 5 }), "", moving)).problems[0]).toBe(
      "has moved by 0.00,0.00 at frame 2, not 0.30,0.00",
    );
    // Nothing drawn has no centre.
    expect((await judge(canvas({}), "", still)).passed).toBe(false);
  });
});

describe("the fixtures", () => {
  it.each(groups)("of $name have names and references", (group) => {
    const slugs = group.fixtures.map(({ name }) => slugOf(name));
    expect(new Set(slugs).size).toBe(slugs.length);
    const referenceOf = referencesOf(group.name);
    for (const { name, width, height } of group.fixtures.filter(hasReference)) {
      expect(referenceOf(name).picture, name).toMatchObject({ width, height });
    }
  });
});
