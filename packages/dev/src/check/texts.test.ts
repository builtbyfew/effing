import { describe, expect, it } from "vitest";
import { missingFindings, textFindings } from "./texts";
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
  return textFindings([{ texts }], 1);
}

/** Findings for an annie whose frames draw these texts (null: none). */
function annie(...frames: (CheckedText | null)[]) {
  return textFindings(
    frames.map((text) => ({ texts: text ? [text] : [], canvas: {} })),
    frames.length,
  );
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

  it("reports a text never in view in an image, though the same words show", () => {
    expect(
      textFindings(
        [
          {
            texts: [
              drawn("clean", [], "€9.99", "div[0]>text[0]"),
              drawn("hidden", [offRight(40)], "€9.99", "div[1]>text[0]"),
            ],
          },
        ],
        1,
      ),
    ).toHaveLength(1);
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
          message:
            'text runs 12px past the right edge of the frame (last frame): "Hello"',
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
            'text runs 20px past the right edge of the frame (last frame): "Hello, world"',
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

    it("takes the renders for the last frame tween drew as its last", () => {
      // The last frame's work finished first, on a canvas used again later.
      expect(
        textFindings(
          [
            { texts: [drawn("problem", [offRight(5)])], canvas: 1, frame: 1 },
            { texts: [drawn("problem", [offRight(20)])], canvas: 1, frame: 0 },
          ],
          2,
        ),
      ).toEqual([
        {
          severity: "error",
          message:
            'text runs 5px past the right edge of the frame (last frame): "Hello"',
        },
      ]);
    });

    it("takes every render onto the last frame's canvas as its last", () => {
      // A background with a problem, then an overlay, on each frame's
      // canvas, drawn side by side: the last frame's background is drawn
      // before the frame before's overlay.
      const canvases = [{}, {}];
      const background = (i: number, px: number) => ({
        texts: [drawn("problem", [offRight(px)])],
        canvas: canvases[i],
      });
      const overlay = (i: number, px: number) => ({
        texts: [
          px > 0
            ? drawn("problem", [cutTop(px)], "Overlay", "x")
            : drawn("clean", [], "Overlay", "x"),
        ],
        canvas: canvases[i],
      });
      expect(
        textFindings(
          [background(0, 20), background(1, 5), overlay(0, 9), overlay(1, 0)],
          2,
        ),
      ).toEqual([
        {
          severity: "error",
          message:
            'text runs 5px past the right edge of the frame (last frame): "Hello"',
        },
      ]);
    });

    it("doesn't judge texts drawn on another canvas", () => {
      // A sprite drawn once, before the frames, and copied onto them.
      const frame = {};
      expect(
        textFindings(
          [
            {
              texts: [drawn("problem", [offRight(9)], "Sprite", "x")],
              canvas: {},
            },
            { texts: [drawn("clean")], canvas: {} },
            { texts: [drawn("problem", [cutTop(6)])], canvas: frame },
          ],
          2,
        ),
      ).toEqual([
        {
          severity: "error",
          message:
            'text is cut off 6px at the top by overflow: hidden (last frame): "Hello"',
        },
      ]);
    });

    it("takes the last renders as the last frame when one canvas draws all", () => {
      // A background and an overlay on every frame.
      const canvas = {};
      const frame = (px: number) => [
        { texts: [drawn("problem", [offRight(px)])], canvas },
        { texts: [drawn("clean", [], "Overlay", "x")], canvas },
      ];
      expect(textFindings([34, 20, 5].flatMap(frame), 3)).toEqual([
        {
          severity: "error",
          message:
            'text runs 5px past the right edge of the frame (last frame): "Hello"',
        },
      ]);
      expect(textFindings([34, 20].flatMap(frame), 2)).toEqual([
        {
          severity: "error",
          message:
            'text runs 20px past the right edge of the frame (last frame): "Hello"',
        },
      ]);
    });

    it("judges nothing in an annie without frames", () => {
      expect(
        textFindings([{ texts: [drawn("problem", [offRight(9)])] }], 0),
      ).toEqual([]);
    });

    it("quotes a text as it's drawn on the last frame", () => {
      // Rolls up into its slot, resting cut off.
      expect(
        annie(
          drawn("problem", [{ kind: "clipped", edge: "bottom", px: 16 }]),
          drawn("problem", [{ kind: "clipped", edge: "bottom", px: 6 }]),
        ),
      ).toEqual([
        {
          severity: "error",
          message:
            'text is cut off 6px at the bottom by overflow: hidden (last frame): "Hello"',
        },
      ]);
    });

    it("reports a text out of view on the last frame only if never in view", () => {
      // A strip item that never comes into view.
      expect(
        annie(drawn("hidden", [cutTop(20)]), drawn("hidden", [cutTop(40)])),
      ).toHaveLength(1);
      // A title that flies off.
      expect(annie(drawn("clean"), drawn("hidden", [offRight(40)]))).toEqual(
        [],
      );
      // A text waiting out of view, unmounted by the last frame.
      expect(annie(drawn("hidden", [offRight(40)]), null)).toEqual([]);
      // A title that flies off as an element before it unmounts: it's
      // somewhere else in the tree by then, so it's another text.
      expect(
        annie(
          drawn("clean", [], "Bye", "div[0]>div[1]>text[0]"),
          drawn("hidden", [offRight(40)], "Bye", "div[0]>div[0]>text[0]"),
        ),
      ).toHaveLength(1);
      // The same words showing elsewhere don't excuse a text never in view.
      const dash = (path: string, status: CheckedText["status"]) =>
        drawn(status, status === "hidden" ? [offRight(40)] : [], "–", path);
      const frame = () => ({
        texts: [
          dash("div[0]>text[0]", "clean"),
          dash("div[1]>text[0]", "hidden"),
        ],
        canvas: {},
      });
      expect(textFindings([frame(), frame()], 2)).toHaveLength(1);
    });
  });
});

describe("missingFindings", () => {
  const messageOf = (...characters: string[]) => {
    const missing = { characters, families: ["Inter", "Roboto"] };
    const [finding, ...others] = missingFindings([missing, missing]);
    expect(others).toEqual([]);
    expect(finding!.severity).toBe("error");
    return finding!.message;
  };

  it("names a character, its code point and the fonts there are", () => {
    expect(messageOf("✔")).toBe(
      'no font of the canvas (Inter, Roboto) has the character "✔" (U+2714), which is drawn as an empty box',
    );
  });

  it("names several at once, and an emoji without its code points", () => {
    expect(messageOf("👨‍👩‍👧", "中")).toBe(
      'no font of the canvas (Inter, Roboto) has the characters "👨‍👩‍👧" and "中" (U+4E2D), which are drawn as empty boxes',
    );
  });

  it("only names the first of many", () => {
    expect(messageOf(..."abcde")).toMatch(/"d" \(U\+0064\) and "e"/);
    expect(messageOf(..."abcdef")).toMatch(/"d" \(U\+0064\) and 2 more, which/);
  });

  it("finds nothing when every character is there", () => {
    expect(missingFindings([])).toEqual([]);
  });

  it("says what to do about a font that isn't loaded yet", () => {
    const families = ["Inter", "Noto Sans SC"];
    const missing = { characters: ["中"], families, why: "unloaded" as const };
    expect(missingFindings([missing, missing])).toEqual([
      {
        severity: "error",
        message:
          'the font isn\'t loaded yet for the character "中" (U+4E2D), which is drawn as an empty box: before you measure or draw text on the context, `await fonts.load(text)`',
      },
    ]);
  });
});
