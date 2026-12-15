import { describe, expect, it } from "vitest";
import { textFindings } from "./texts";
import type { CheckedText } from "./texts";

function drawn(
  status: CheckedText["status"],
  problems: CheckedText["problems"] = [],
  text = "Hello",
  path = "div[0]>text[0]",
): CheckedText {
  return { path, text, status, problems };
}

const offRight = (px: number) =>
  ({ kind: "off-frame", edge: "right", px }) as const;

describe("textFindings", () => {
  it("reports each kind of problem once, at its worst", () => {
    expect(
      textFindings([
        drawn("problem", [offRight(10)]),
        drawn("problem", [
          offRight(30),
          { kind: "clipped", edge: "top", px: 4 },
        ]),
      ]),
    ).toEqual([
      {
        severity: "error",
        message: 'text runs 30px past the right edge of the frame: "Hello"',
      },
      {
        severity: "error",
        message: 'text is cut off 4px at the top by overflow: hidden: "Hello"',
      },
    ]);
  });

  it("doesn't flag a text that some frame draws cleanly", () => {
    // An animation that slides text in from off the frame.
    expect(
      textFindings([
        drawn("hidden"),
        drawn("problem", [offRight(30)]),
        drawn("clean"),
      ]),
    ).toEqual([]);
  });

  it("doesn't let a clean text excuse another one in the same place", () => {
    // An annie that renders a background and an overlay per frame, whose
    // first texts sit at the same path.
    expect(
      textFindings([
        drawn("clean", [], "Hello"),
        drawn("problem", [offRight(30)], "Overflowing"),
      ]),
    ).toEqual([
      {
        severity: "error",
        message:
          'text runs 30px past the right edge of the frame: "Overflowing"',
      },
    ]);
  });

  it("tells texts apart by where they are", () => {
    expect(
      textFindings([
        drawn("clean"),
        drawn(
          "problem",
          [{ kind: "overflow", edge: "bottom", px: 12 }],
          "Bye",
          "div[0]>text[1]",
        ),
      ]),
    ).toEqual([
      {
        severity: "error",
        message: 'text overflows its box by 12px at the bottom: "Bye"',
      },
    ]);
  });

  it("reports text that changes per frame once, quoting its longest", () => {
    // A typewriter: each frame draws a longer prefix, all past the edge.
    expect(
      textFindings([
        drawn("problem", [offRight(5)], "Hel"),
        drawn("problem", [offRight(20)], "Hello, world"),
        drawn("problem", [offRight(9)], "Hello"),
      ]),
    ).toEqual([
      {
        severity: "error",
        message:
          'text runs 20px past the right edge of the frame: "Hello, world"',
      },
    ]);
  });

  it("doesn't let a shorter clean text excuse a longer one", () => {
    // A typewriter whose first letters fit but whose full line never does.
    expect(
      textFindings([
        drawn("clean", [], "Hel"),
        drawn("problem", [offRight(20)], "Hello, world"),
        drawn("clean", [], "Hello"),
      ]),
    ).toEqual([
      {
        severity: "error",
        message:
          'text runs 20px past the right edge of the frame: "Hello, world"',
      },
    ]);
  });

  it("reports text that is never visible at all", () => {
    expect(
      textFindings([
        drawn("hidden", [{ kind: "off-frame", edge: "bottom", px: 40 }]),
      ]),
    ).toEqual([
      {
        severity: "error",
        message:
          'text is drawn entirely past the bottom edge of the frame: "Hello"',
      },
    ]);
  });

  it("shortens long texts", () => {
    const [finding] = textFindings([
      drawn("problem", [offRight(5)], `${"word ".repeat(30)}\n end`),
    ]);
    expect(finding!.message).toMatch(/: "(word ){11}word…"$/);
  });
});
