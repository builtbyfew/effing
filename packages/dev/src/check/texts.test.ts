import { describe, expect, it } from "vitest";
import { textFindings } from "./texts";
import type { CheckedText } from "./texts";

function drawn(
  status: CheckedText["status"],
  problems: CheckedText["problems"] = [],
  text = "Hello",
): CheckedText {
  return { path: "div[0]>text[0]", text, status, problems };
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
        message:
          'text is cut off 4px at the top by an overflow: hidden parent: "Hello"',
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

  it("tells texts apart by what they say", () => {
    expect(
      textFindings([
        drawn("clean"),
        drawn("problem", [{ kind: "overflow", edge: "bottom", px: 12 }], "Bye"),
      ]),
    ).toEqual([
      {
        severity: "error",
        message: 'text overflows its box by 12px at the bottom: "Bye"',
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
