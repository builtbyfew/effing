import { describe, expect, it } from "vitest";
import { textFindings } from "./texts";
import type { CheckedText } from "./texts";

type Problem = CheckedText["problems"][number];

function drawn(
  status: CheckedText["status"],
  problems: Problem[] = [],
  text = "Hello",
  path = "div[0]>text[0]",
): CheckedText {
  return { path, text, status, problems };
}

/** Findings for an image whose one render draws these texts. */
function image(...texts: CheckedText[]) {
  return textFindings([texts]);
}

/** Findings for an annie whose frames draw these texts (null: none). */
function annie(...frames: (CheckedText | null)[]) {
  return textFindings(frames.map((text) => (text ? [text] : [])));
}

const offRight = (px: number) =>
  ({ kind: "off-frame", edge: "right", px }) as const;
const cutTop = (px: number) => ({ kind: "clipped", edge: "top", px }) as const;

describe("textFindings", () => {
  it("reports each kind of problem once, at its worst", () => {
    expect(
      image(
        drawn("problem", [offRight(10)], "Hi"),
        drawn("problem", [offRight(30)], "Hi"),
      ),
    ).toHaveLength(1);
    expect(image(drawn("problem", [offRight(30), cutTop(4)]))).toEqual([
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

  it("tells texts apart by where they are", () => {
    expect(
      image(
        drawn("clean"),
        drawn(
          "problem",
          [{ kind: "overflow", edge: "bottom", px: 12 }],
          "Bye",
          "div[0]>text[1]",
        ),
      ),
    ).toEqual([
      {
        severity: "error",
        message: `text spills out of the elements it's in by 12px at the bottom: "Bye"`,
      },
    ]);
  });

  it("reports text that is never visible at all", () => {
    expect(
      image(drawn("hidden", [{ kind: "off-frame", edge: "bottom", px: 40 }])),
    ).toEqual([
      {
        severity: "error",
        message:
          'text is drawn entirely past the bottom edge of the frame: "Hello"',
      },
    ]);
    expect(
      annie(drawn("hidden", [cutTop(20)]), drawn("hidden", [cutTop(40)])),
    ).toEqual([
      {
        severity: "error",
        message:
          'text is entirely cut off at the top by overflow: hidden: "Hello"',
      },
    ]);
  });

  it("shortens long texts", () => {
    const [finding] = image(
      drawn("problem", [offRight(5)], `${"word ".repeat(30)}\n end`),
    );
    expect(finding!.message).toMatch(/: "(word ){11}word…"$/);
  });

  describe("in an annie", () => {
    it("reports a problem on the last frame, which FFS holds", () => {
      // An entrance that comes to rest past the edge.
      expect(
        annie(
          drawn("hidden", [offRight(80)]),
          drawn("problem", [offRight(30)]),
          drawn("problem", [offRight(12)]),
        ),
      ).toEqual([
        {
          severity: "error",
          message: 'text runs 12px past the right edge of the frame: "Hello"',
        },
      ]);
      // A typewriter that types past the edge, quoting what it says then.
      expect(
        annie(
          drawn("clean", [], "Hel"),
          drawn("problem", [offRight(5)], "Hello, w"),
          drawn("problem", [offRight(20)], "Hello, world"),
        ),
      ).toEqual([
        {
          severity: "error",
          message:
            'text runs 20px past the right edge of the frame: "Hello, world"',
        },
      ]);
    });

    it("excuses whatever a text does before the last frame", () => {
      // Slides into view.
      expect(
        annie(
          drawn("hidden", [offRight(80)]),
          drawn("problem", [offRight(30)]),
          drawn("clean"),
        ),
      ).toEqual([]);
      // Rolls out of view, drawn there or not drawn at all.
      expect(
        annie(
          drawn("clean"),
          drawn("problem", [cutTop(8)]),
          drawn("hidden", [cutTop(20)]),
        ),
      ).toEqual([]);
      expect(
        annie(drawn("clean"), drawn("problem", [cutTop(8)]), null),
      ).toEqual([]);
      // Pops in, overshooting its slot.
      expect(
        annie(
          drawn("problem", [cutTop(3)]),
          drawn("problem", [cutTop(3)]),
          drawn("clean"),
        ),
      ).toEqual([]);
    });

    it("reports a problem on every frame", () => {
      // Drifting past the edge, out of view on none, drawn whole on none:
      // reported at its worst, though the last frame isn't drawn last.
      const drift = [34, 20, 5].map((px) => [drawn("problem", [offRight(px)])]);
      expect(
        textFindings([...drift, [drawn("clean", [], "Other", "x")]]),
      ).toEqual([
        {
          severity: "error",
          message: 'text runs 34px past the right edge of the frame: "Hello"',
        },
      ]);
      // Not when it's drawn on some frames only, even with a problem.
      expect(
        textFindings([
          [drawn("problem", [cutTop(8)]), drawn("clean", [], "Other", "x")],
          [drawn("clean", [], "Other", "x")],
          [drawn("clean", [], "Other", "x")],
        ]),
      ).toEqual([]);
    });

    it("reports the last frame when it's the last render drawn", () => {
      // A background rendered once, ahead of the frames.
      expect(
        textFindings([
          [drawn("clean", [], "Backdrop", "x")],
          [drawn("clean")],
          [drawn("problem", [cutTop(6)])],
        ]),
      ).toEqual([
        {
          severity: "error",
          message:
            'text is cut off 6px at the top by overflow: hidden: "Hello"',
        },
      ]);
    });
  });
});
