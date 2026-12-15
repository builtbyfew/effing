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

  it("lets a clean text excuse a shorter one in the same place", () => {
    // A counter that slides in: its first value, drawn off the frame, is
    // excused by a later, longer one drawn cleanly.
    expect(
      textFindings([
        drawn("problem", [offRight(30)], "9"),
        drawn("clean", [], "10"),
      ]),
    ).toEqual([]);
    // Which is also why a clean text in one render excuses a bad one in the
    // same place in another render of the same frame.
    expect(
      textFindings([
        drawn("clean", [], "Background"),
        drawn("problem", [offRight(30)], "Overlay"),
      ]),
    ).toEqual([]);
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
