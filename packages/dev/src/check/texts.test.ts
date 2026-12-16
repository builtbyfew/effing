import { describe, expect, it } from "vitest";
import { textFindings } from "./texts";
import type { CheckedText } from "./texts";

type Problem = CheckedText["problems"][number];

/** Where a problem's text is drawn, unless a test says: in the same place. */
const still = { x: 0, y: 0, width: 50, height: 20 };

function drawn(
  status: CheckedText["status"],
  problems: (Omit<Problem, "at"> & { at?: Problem["at"] })[] = [],
  text = "Hello",
  path = "div[0]>text[0]",
): CheckedText {
  return {
    path,
    text,
    status,
    problems: problems.map((p) => ({ at: still, ...p })),
  };
}

/** Findings for an annie whose frames draw these texts (null: none). */
function annie(...texts: (CheckedText | null)[]) {
  return textFindings(
    texts.filter((text) => text !== null),
    true,
  );
}

const offRight = (px: number, x = 0) =>
  ({
    kind: "off-frame",
    edge: "right",
    px,
    at: { ...still, x },
  }) as const;

// Cut off at the top of its slot by `cut` px, its full size drawn.
const cutTop = (cut: number) =>
  ({
    kind: "clipped",
    edge: "top",
    px: cut,
    at: { x: 0, y: -cut, width: 50, height: 20 },
  }) as const;

describe("textFindings", () => {
  it("reports each kind of problem once, at its worst", () => {
    expect(
      textFindings([
        drawn("problem", [offRight(10)], "Hi", "div[0]>text[0]"),
        drawn("problem", [offRight(30)], "Hi", "div[0]>text[0]"),
      ]),
    ).toHaveLength(1);
    expect(
      textFindings([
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
        message: `text spills out of the elements it's in by 12px at the bottom: "Bye"`,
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

  describe("in an annie", () => {
    it("excuses a text that slides into view", () => {
      expect(
        annie(
          drawn("hidden", [offRight(80, 90)]),
          drawn("problem", [offRight(30, 40)]),
          drawn("clean"),
          drawn("clean"),
        ),
      ).toEqual([]);
    });

    it("excuses a text that eases into view, creeping at the end", () => {
      expect(
        annie(
          drawn("problem", [offRight(6, 6)]),
          drawn("problem", [offRight(3, 3)]),
          drawn("problem", [offRight(2, 2.4)]),
          drawn("problem", [offRight(2, 1.9)]),
          drawn("clean"),
        ),
      ).toEqual([]);
    });

    it("lets a clean text excuse a shorter one changing in the same place", () => {
      // A counter that slides in: its first value, drawn off the frame, is
      // excused by a later, longer one drawn cleanly.
      expect(
        annie(
          drawn("problem", [offRight(30, 30)], "9"),
          drawn("clean", [], "10"),
        ),
      ).toEqual([]);
    });

    it("doesn't let a shorter clean text excuse a longer one", () => {
      // A typewriter whose first letters fit but whose full line doesn't,
      // until it's erased again.
      expect(
        annie(
          drawn("clean", [], "Hel"),
          drawn("problem", [offRight(20)], "Hello, world"),
          drawn("clean", [], "Hello"),
        ),
      ).toEqual([
        {
          severity: "error",
          message:
            'text runs 20px past the right edge of the frame: "Hello, world"',
        },
      ]);
    });

    it("reports a text that holds still past the edge, quoting its longest", () => {
      // A typewriter that types past the edge and stays there.
      const typed = (width: number) =>
        ({
          kind: "overflow",
          edge: "right",
          px: width - 40,
          at: { x: 0, y: 0, width, height: 20 },
        }) as const;
      expect(
        annie(
          drawn("problem", [typed(45)], "Hello, w"),
          drawn("problem", [typed(52)], "Hello, wor"),
          drawn("problem", [typed(60)], "Hello, world"),
          drawn("problem", [typed(60)], "Hello, world"),
          drawn("clean", [], "Hello"),
        ),
      ).toEqual([
        {
          severity: "error",
          message: `text spills out of the elements it's in by 20px at the right: "Hello, world"`,
        },
      ]);
    });

    it("excuses a text that rolls out of view", () => {
      expect(
        annie(
          drawn("problem", [cutTop(4)]),
          drawn("problem", [cutTop(12)]),
          drawn("problem", [cutTop(18)]),
          null,
        ),
      ).toEqual([]);
      // Drawn out of view once it's out.
      expect(
        annie(
          drawn("problem", [cutTop(8)]),
          drawn("problem", [cutTop(16)]),
          drawn("hidden", [cutTop(20)]),
          drawn("hidden", [cutTop(20)]),
        ),
      ).toEqual([]);
    });

    it("reports a text that comes to rest cut off, at its rest", () => {
      expect(
        annie(
          drawn("problem", [cutTop(16)]),
          drawn("problem", [cutTop(8)]),
          drawn("problem", [cutTop(5)]),
          drawn("problem", [cutTop(5)]),
          null,
        ),
      ).toEqual([
        {
          severity: "error",
          message:
            'text is cut off 5px at the top by overflow: hidden: "Hello"',
        },
      ]);
    });

    it("reports a text that rests cut off between moving in and out", () => {
      expect(
        annie(
          drawn("hidden", [cutTop(20)]),
          drawn("problem", [cutTop(12)]),
          drawn("problem", [cutTop(7)]),
          drawn("problem", [cutTop(7)]),
          drawn("problem", [cutTop(12)]),
          drawn("hidden", [cutTop(20)]),
        ),
      ).toEqual([
        {
          severity: "error",
          message:
            'text is cut off 7px at the top by overflow: hidden: "Hello"',
        },
      ]);
    });

    it("reports a text that rests past the edge after a clean frame", () => {
      // A pop-in that overshoots into a size too big for its box.
      expect(
        annie(
          drawn("clean"),
          drawn("problem", [offRight(20, 10)]),
          drawn("problem", [offRight(20, 10)]),
          null,
        ),
      ).toEqual([
        {
          severity: "error",
          message: 'text runs 20px past the right edge of the frame: "Hello"',
        },
      ]);
    });

    it("reports a text that drifts but never gets near clear of the edge", () => {
      expect(
        annie(
          ...[0, 2, 4, 6, 8, 10].map((x) =>
            drawn("problem", [offRight(300 - x, x)]),
          ),
          null,
        ),
      ).toEqual([
        {
          severity: "error",
          message: 'text runs 300px past the right edge of the frame: "Hello"',
        },
      ]);
    });

    it("reports a text that only moves along the edge it runs past", () => {
      const sliding = (x: number) =>
        ({ ...cutTop(5), at: { ...cutTop(5).at, x } }) as const;
      expect(
        annie(
          drawn("problem", [sliding(0)]),
          drawn("problem", [sliding(30)]),
          drawn("problem", [sliding(60)]),
          null,
        ),
      ).toEqual([
        {
          severity: "error",
          message:
            'text is cut off 5px at the top by overflow: hidden: "Hello"',
        },
      ]);
    });
    it("excuses a text that moves out the way it moved in", () => {
      // The same places on the way in and out, far apart.
      const way = [20, 12, 7, 3];
      expect(
        annie(
          ...way.map((cut) => drawn("problem", [cutTop(cut)])),
          ...Array.from({ length: 8 }, () => drawn("clean")),
          ...way.reverse().map((cut) => drawn("problem", [cutTop(cut)])),
        ),
      ).toEqual([]);
    });

    it("reports a text that holds still, its frames drawn out of order", () => {
      expect(
        annie(
          drawn("problem", [cutTop(12)]),
          drawn("problem", [cutTop(5)]),
          drawn("problem", [cutTop(8)]),
          drawn("problem", [cutTop(5)]),
          drawn("problem", [cutTop(5)]),
          drawn("clean"),
        ),
      ).toEqual([
        {
          severity: "error",
          message:
            'text is cut off 5px at the top by overflow: hidden: "Hello"',
        },
      ]);
    });
    it("excuses a text that starts to move slowly", () => {
      // An ease-in from a cut place: nearly, but not, the same place.
      expect(
        annie(
          drawn("problem", [cutTop(8)]),
          drawn("problem", [
            { ...cutTop(8), at: { ...cutTop(8).at, y: -8 + 1e-4 } },
          ]),
          drawn("problem", [cutTop(7)]),
          drawn("problem", [cutTop(4)]),
          drawn("clean"),
        ),
      ).toEqual([]);
    });

    it("excuses a text that rolls through its slot in one frame", () => {
      // A digit strip that spins fast: each digit shows once, cut off at the
      // bottom, then is out of view above.
      const cutBottom = {
        kind: "clipped",
        edge: "bottom",
        px: 12,
        at: { x: 0, y: 12, width: 50, height: 20 },
      } as const;
      expect(
        annie(
          drawn("hidden", [
            { ...cutBottom, px: 20, at: { ...cutBottom.at, y: 30 } },
          ]),
          drawn("problem", [cutBottom]),
          drawn("hidden", [cutTop(40)]),
        ),
      ).toEqual([]);
    });

    it("excuses a text a wipe reveals, and reports one it leaves cut", () => {
      // A clip that grows from the left: the text stays put, less and less
      // of it cut off.
      const wiped = (px: number) =>
        ({
          kind: "clipped",
          edge: "right",
          px,
          at: { x: 0, y: 0, width: 50, height: 20 },
        }) as const;
      expect(
        annie(
          drawn("problem", [wiped(40)]),
          drawn("problem", [wiped(25)]),
          drawn("problem", [wiped(10)]),
          drawn("clean"),
          drawn("clean"),
        ),
      ).toEqual([]);
      expect(
        annie(
          drawn("problem", [wiped(40)]),
          drawn("problem", [wiped(25)]),
          drawn("problem", [wiped(10)]),
          drawn("problem", [wiped(10)]),
        ),
      ).toEqual([
        {
          severity: "error",
          message:
            'text is cut off 40px at the right by overflow: hidden: "Hello"',
        },
      ]);
    });
  });
});
