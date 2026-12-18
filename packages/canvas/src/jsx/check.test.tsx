import { afterEach, describe, expect, it } from "vitest";
import type { CSSProperties, ReactNode } from "react";

import { BUNDLED_SANS, loadFonts } from "../../comparison/_helpers/fonts.ts";
import { Paragraph } from "@effing/skia/extensions";

import { createCanvas, renderReactElement } from "../index.ts";
import type { CheckedText } from "./check.ts";

const LISTENER = Symbol.for("effing.canvas.check");

afterEach(() => {
  delete (globalThis as Record<symbol, unknown>)[LISTENER];
});

async function check(
  element: ReactNode,
  { width = 300, height = 100, scale = 1 } = {},
): Promise<CheckedText[]> {
  const found: CheckedText[] = [];
  (globalThis as Record<symbol, unknown>)[LISTENER] =
    () => (texts: CheckedText[]) =>
      found.push(...texts);
  const canvas = createCanvas(width * scale, height * scale);
  const ctx = canvas.getContext("2d");
  ctx.scale(scale, scale);
  await renderReactElement(ctx, element, {
    fonts: await loadFonts(BUNDLED_SANS),
    width,
    height,
  });
  return found;
}

const text = { fontFamily: BUNDLED_SANS, fontSize: 20 } as const;

describe("check listener", () => {
  it("hands over the canvas a render drew on", async () => {
    const heard: object[] = [];
    (globalThis as Record<symbol, unknown>)[LISTENER] =
      () => (_texts: CheckedText[], canvas: object) =>
        heard.push(canvas);
    const canvas = createCanvas(300, 100);
    await renderReactElement(canvas.getContext("2d"), <div>Hi</div>, {
      fonts: await loadFonts(BUNDLED_SANS),
    });
    expect(heard).toEqual([canvas]);
  });

  it("reports nothing when the render runs outside a check", async () => {
    let asked = 0;
    (globalThis as Record<symbol, unknown>)[LISTENER] = () => {
      asked++;
      return undefined;
    };
    const canvas = createCanvas(100, 100);
    await renderReactElement(
      canvas.getContext("2d"),
      <div style={text}>Hello</div>,
      { fonts: await loadFonts(BUNDLED_SANS) },
    );
    expect(asked).toBe(1);
    expect((await canvas.encode("png")).length).toBeGreaterThan(0);
  });

  it("reports text that fits as clean, with its path", async () => {
    const texts = await check(
      <div style={{ display: "flex", width: 300, height: 100 }}>
        <div style={text}>Hello</div>
      </div>,
    );
    expect(texts).toEqual([
      {
        path: "div[0]>div[0]>text[0]",
        text: "Hello",
        status: "clean",
        problems: [],
      },
    ]);
  });

  it("reports text past the edge of the canvas", async () => {
    const texts = await check(
      <div style={{ display: "flex", width: 300, height: 100 }}>
        <div style={{ ...text, position: "absolute", left: 250, top: 10 }}>
          Hello world
        </div>
      </div>,
    );
    expect(texts).toHaveLength(1);
    expect(texts[0]!.status).toBe("problem");
    expect(texts[0]!.problems).toEqual([
      {
        kind: "off-frame",
        edge: "right",
        px: expect.any(Number),
      },
    ]);
    expect(texts[0]!.problems[0]!.px).toBeGreaterThan(10);
  });

  it("measures in layout pixels when the context is scaled", async () => {
    const at = async (scale: number) =>
      (
        await check(
          <div style={{ display: "flex", width: 300, height: 100 }}>
            <div style={{ ...text, position: "absolute", left: 250 }}>
              Hello world
            </div>
          </div>,
          { scale },
        )
      )[0]!.problems[0]!.px;
    const once = await at(1);
    expect(Math.abs((await at(2)) - once)).toBeLessThanOrEqual(1);
  });

  it("reports text spilling out of the element it's in", async () => {
    const texts = await check(
      <div style={{ display: "flex", width: 300, height: 100 }}>
        <div style={{ ...text, width: 100 }}>Supercalifragilistic</div>
      </div>,
    );
    expect(texts[0]!.problems).toEqual([
      {
        kind: "overflow",
        edge: "right",
        px: expect.any(Number),
      },
    ]);
  });

  it("reports text spilling out of an ancestor's box", async () => {
    const texts = await check(
      <div style={{ display: "flex", width: 300, height: 100 }}>
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            width: 200,
            height: 60,
          }}
        >
          <div style={{ ...text, flexShrink: 0 }}>Title</div>
          <div style={{ ...text, flexShrink: 0 }}>
            A paragraph that wraps over a few lines in its card
          </div>
        </div>
      </div>,
    );
    expect(texts.map((t) => t.problems)).toEqual([
      [],
      [
        {
          kind: "overflow",
          edge: "bottom",
          px: expect.any(Number),
        },
      ],
    ]);
  });

  it("lets absolutely positioned and transformed elements stick out", async () => {
    const texts = await check(
      <div style={{ display: "flex", width: 300, height: 100 }}>
        <div style={{ display: "flex", width: 100, height: 50 }}>
          <div style={{ ...text, position: "absolute", left: 60, top: 0 }}>
            Badge text
          </div>
          <div style={{ ...text, transform: "translateX(40px)" }}>Moved</div>
        </div>
      </div>,
    );
    expect(texts.map((t) => t.status)).toEqual(["clean", "clean"]);
  });

  it("lets offset and negatively margined elements stick out", async () => {
    const texts = await check(
      <div style={{ display: "flex", width: 300, height: 100, padding: 24 }}>
        <div style={{ ...text, margin: -24, padding: 4 }}>Full bleed</div>
        <div style={{ ...text, position: "relative", top: -20 }}>Nudged</div>
      </div>,
    );
    expect(texts.map((t) => t.status)).toEqual(["clean", "clean"]);
  });

  it("doesn't count a zero or auto inset as moving an element", async () => {
    // Each label is wider than its parent's content box, but fits its own.
    const label = { ...text, width: 700, flexShrink: 0 };
    const texts = await check(
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          width: 300,
          height: 100,
          padding: 24,
        }}
      >
        <div style={{ ...label, top: 0 }}>
          A label that is a lot wider than its parent box
        </div>
        <div style={{ ...label, top: "auto", left: "0%", marginTop: 0 }}>
          A label that is a lot wider than its parent box
        </div>
      </div>,
      { width: 800 },
    );
    expect(texts.map((t) => t.problems[0]?.kind)).toEqual([
      "overflow",
      "overflow",
    ]);
  });

  it("doesn't count a tall line's empty leading as cut off", async () => {
    const texts = await check(
      <div style={{ display: "flex", width: 300, height: 100 }}>
        <div
          style={{
            ...text,
            fontSize: 24,
            lineHeight: 1.6,
            height: 34,
            overflow: "hidden",
          }}
        >
          Pill
        </div>
      </div>,
    );
    expect(texts[0]!.status).toBe("clean");
  });

  it("doesn't count the letter spacing after a line's last letter", async () => {
    // The spacing follows every letter, the last one too, where it draws
    // nothing: a box as wide as the letters fits them.
    const spaced = {
      ...text,
      letterSpacing: 12,
      whiteSpace: "nowrap",
    } as const;
    await check(<div style={spaced}>LABEL</div>);
    const line = new Paragraph("LABEL", {
      fontFamily: BUNDLED_SANS,
      fontSize: 20,
      letterSpacing: 12,
      engine: "shaper",
    }).layout(1000).lines[0]!;
    const inBox = (width: number) =>
      check(
        <div style={{ display: "flex", width: 300, height: 100 }}>
          <div style={{ display: "flex", width }}>
            <div style={{ ...spaced, flexShrink: 0 }}>LABEL</div>
          </div>
        </div>,
      );
    expect((await inBox(line.width - 10))[0]!.status).toBe("clean");
    expect((await inBox(line.width - 16))[0]!.problems).toEqual([
      {
        kind: "overflow",
        edge: "right",
        px: 4,
      },
    ]);
  });

  it("counts the letter spacing a line ends with where it draws", async () => {
    const line = (letterSpacing: number) =>
      new Paragraph("LABEL", {
        fontFamily: BUNDLED_SANS,
        fontSize: 20,
        letterSpacing,
        engine: "shaper",
      }).layout(1000).lines[0]!;
    const inBox = async (style: CSSProperties, width: number) =>
      (
        await check(
          <div style={{ display: "flex", width: 300, height: 100 }}>
            <div style={{ display: "flex", width }}>
              <div
                style={{
                  ...text,
                  whiteSpace: "nowrap",
                  flexShrink: 0,
                  ...style,
                }}
              >
                LABEL
              </div>
            </div>
          </div>,
        )
      )[0]!.problems;
    // Negative, the last letter reaches past the line's width: no overflow
    // from a box sized to that width, but cut off by a clip that size.
    expect(await inBox({ letterSpacing: -8 }, line(-8).width)).toEqual([]);
    const clipped = (
      await check(
        <div style={{ display: "flex", width: 300, height: 100 }}>
          <div
            style={{
              display: "flex",
              width: line(-8).width,
              overflow: "hidden",
            }}
          >
            <div
              style={{
                ...text,
                whiteSpace: "nowrap",
                flexShrink: 0,
                letterSpacing: -8,
              }}
            >
              LABEL
            </div>
          </div>
        </div>,
      )
    )[0]!.problems;
    expect(clipped).toEqual([{ kind: "clipped", edge: "right", px: 8 }]);
    // A decoration is drawn along the spacing after the last letter.
    for (const textDecoration of ["underline", "overline", "line-through"]) {
      expect(
        await inBox({ letterSpacing: 12, textDecoration }, line(12).width - 10),
      ).toEqual([{ kind: "overflow", edge: "right", px: 10 }]);
    }
  });

  it("doesn't record a text scaled down to nothing", async () => {
    expect(
      await check(
        <div style={{ display: "flex", width: 300, height: 100 }}>
          <div style={{ ...text, transform: "scale(0)" }}>Pop</div>
        </div>,
      ),
    ).toEqual([]);
  });

  it("doesn't record a text faded out to nothing", async () => {
    const past = (opacity: number) =>
      check(
        <div style={{ display: "flex", width: 300, height: 100, opacity }}>
          <div style={{ ...text, marginLeft: 280, whiteSpace: "nowrap" }}>
            Gone
          </div>
        </div>,
      );
    expect(await past(Math.cos(Math.PI / 2))).toEqual([]);
    expect(await past(0.01)).toHaveLength(1);
  });

  it("takes a text of which a pixel or less shows as hidden", async () => {
    const line = new Paragraph("LABEL", {
      fontFamily: BUNDLED_SANS,
      fontSize: 20,
      engine: "shaper",
    }).layout(1000).lines[0]!;
    // Moved by a transform to show `shown` pixels at the frame's right edge.
    const status = async (shown: number) =>
      (
        await check(
          <div style={{ display: "flex", width: 300, height: 100 }}>
            <div
              style={{
                ...text,
                position: "absolute",
                left: 0,
                whiteSpace: "nowrap",
                transform: `translateX(${300 - shown}px)`,
              }}
            >
              LABEL
            </div>
          </div>,
        )
      )[0]!;
    expect((await status(1)).status).toBe("hidden");
    expect((await status(1)).problems[0]).toMatchObject({
      kind: "off-frame",
      edge: "right",
      px: Math.round(line.width - 1),
    });
    expect((await status(1.5)).status).toBe("problem");
  });

  it("doesn't report what rounds to a pixel or less", async () => {
    const line = new Paragraph("LABEL", {
      fontFamily: BUNDLED_SANS,
      fontSize: 20,
      engine: "shaper",
    }).layout(1000).lines[0]!;
    // Moved by a transform, which isn't rounded to whole pixels, to run
    // `past` pixels past the frame's right edge.
    const problems = async (past: number) =>
      (
        await check(
          <div style={{ display: "flex", width: 300, height: 100 }}>
            <div
              style={{
                ...text,
                position: "absolute",
                left: 0,
                whiteSpace: "nowrap",
                transform: `translateX(${300 - line.width + past}px)`,
              }}
            >
              LABEL
            </div>
          </div>,
        )
      )[0]!.problems;
    expect(await problems(1.4)).toEqual([]);
    expect(await problems(1.6)).toEqual([
      { kind: "off-frame", edge: "right", px: 2 },
    ]);
  });

  it("reports text cut off by an overflow: hidden ancestor", async () => {
    const texts = await check(
      <div style={{ display: "flex", width: 300, height: 100 }}>
        <div style={{ display: "flex", width: 60, overflow: "hidden" }}>
          <div style={{ ...text, whiteSpace: "nowrap", flexShrink: 0 }}>
            Hello world
          </div>
        </div>
      </div>,
    );
    expect(texts[0]!.problems.map((p) => p.kind)).toContain("clipped");
  });

  it("reports text clipped by an ancestor as clipped only", async () => {
    // The text overflows its stretched box, and runs past the frame, but the
    // clip hides both: what shows is text cut off at the clip.
    const texts = await check(
      <div style={{ display: "flex", width: 300, height: 100 }}>
        <div style={{ display: "flex", height: 40, overflow: "hidden" }}>
          <div style={{ ...text, width: 80 }}>
            A few words that wrap onto several lines
          </div>
        </div>
      </div>,
    );
    expect(texts[0]!.problems).toEqual([
      {
        kind: "clipped",
        edge: "bottom",
        px: expect.any(Number),
      },
    ]);
  });

  it("reports text cut off inside a padded clip once", async () => {
    const texts = await check(
      <div style={{ display: "flex", width: 300, height: 100 }}>
        <div style={{ ...text, width: 100, padding: 8, overflow: "hidden" }}>
          <span style={{ whiteSpace: "nowrap" }}>A label far too long</span>
        </div>
      </div>,
    );
    expect(texts[0]!.problems).toEqual([
      {
        kind: "clipped",
        edge: "right",
        px: expect.any(Number),
      },
    ]);
  });

  it("reports text taller than its box", async () => {
    const texts = await check(
      <div style={{ display: "flex", width: 300, height: 100 }}>
        <div style={{ ...text, width: 80, height: 20 }}>
          A few words that wrap onto several lines
        </div>
      </div>,
      { height: 400 },
    );
    expect(texts[0]!.problems).toEqual([
      {
        kind: "overflow",
        edge: "bottom",
        px: expect.any(Number),
      },
    ]);
  });

  it("doesn't flag text shortened with an ellipsis", async () => {
    const texts = await check(
      <div style={{ display: "flex", width: 300, height: 100 }}>
        <div
          style={{
            ...text,
            width: 80,
            overflow: "hidden",
            whiteSpace: "nowrap",
            textOverflow: "ellipsis",
          }}
        >
          A sentence too long for its box
        </div>
      </div>,
    );
    expect(texts[0]!.status).toBe("clean");
  });

  it("lets text styled text-overflow: clip be cut off, by clips and the frame", async () => {
    const texts = await check(
      <div style={{ display: "flex", width: 300, height: 100 }}>
        <div
          style={{
            display: "flex",
            width: 60,
            overflow: "hidden",
            textOverflow: "clip",
          }}
        >
          <div style={{ ...text, flexShrink: 0 }}>Marquee text</div>
          <div style={{ ...text, flexShrink: 0 }}>Never shown</div>
        </div>
        <div
          style={{
            ...text,
            position: "absolute",
            left: 260,
            textOverflow: "clip",
          }}
        >
          Bleeds
        </div>
      </div>,
    );
    expect(texts.map((t) => [t.text, t.status])).toEqual([
      ["Marquee text", "clean"],
      ["Bleeds", "clean"],
    ]);
  });

  it("lets text styled text-overflow: clip in the flow bleed off the frame", async () => {
    for (const clipped of [false, true]) {
      const texts = await check(
        <div
          style={{
            display: "flex",
            width: 300,
            height: 100,
            padding: 20,
            ...(clipped && { textOverflow: "clip" }),
          }}
        >
          <div
            style={{
              ...text,
              fontSize: 80,
              whiteSpace: "nowrap",
              flexShrink: 0,
            }}
          >
            BLEEDING WORD
          </div>
        </div>,
      );
      expect(texts[0]!.status).toBe(clipped ? "clean" : "problem");
    }
  });

  it("lets text styled text-overflow: clip run through a clip's padding", async () => {
    const texts = await check(
      <div style={{ display: "flex", width: 300, height: 100 }}>
        <div
          style={{
            display: "flex",
            width: 120,
            padding: 10,
            overflow: "hidden",
            textOverflow: "clip",
          }}
        >
          <div style={{ ...text, flexShrink: 0, whiteSpace: "nowrap" }}>
            A ticker running past its mask
          </div>
        </div>
      </div>,
    );
    expect(texts[0]!.status).toBe("clean");
  });

  it("doesn't take text styled text-overflow: clip past a clip by a pixel or less as cut off", async () => {
    const { width } = new Paragraph("Spills out", {
      fontFamily: BUNDLED_SANS,
      fontSize: 20,
      engine: "shaper",
    }).layout(1000).lines[0]!;
    const texts = await check(
      <div style={{ display: "flex", width: 300, height: 100 }}>
        <div
          style={{
            display: "flex",
            width: width - 0.5,
            overflow: "hidden",
            textOverflow: "clip",
          }}
        >
          <div style={{ display: "flex", width: 40 }}>
            <div style={{ ...text, flexShrink: 0, whiteSpace: "nowrap" }}>
              Spills out
            </div>
          </div>
        </div>
      </div>,
    );
    expect(texts[0]).toMatchObject({
      status: "problem",
      problems: [{ kind: "overflow", edge: "right" }],
    });
  });

  it("still reports text styled text-overflow: clip spilling out of its box", async () => {
    const texts = await check(
      <div style={{ display: "flex", width: 300, height: 100 }}>
        <div
          style={{
            display: "flex",
            width: 300,
            overflow: "hidden",
            textOverflow: "clip",
          }}
        >
          <div style={{ ...text, width: 40, whiteSpace: "nowrap" }}>
            Too long for its box
          </div>
        </div>
      </div>,
    );
    expect(texts[0]).toMatchObject({
      status: "problem",
      problems: [{ kind: "overflow", edge: "right" }],
    });
  });

  it("doesn't count the spaces a pre line keeps at its end", async () => {
    for (const whiteSpace of ["pre", "pre-wrap"] as const) {
      const texts = await check(
        <div style={{ display: "flex", width: 300, height: 100 }}>
          <div style={{ display: "flex", width: 52, overflow: "hidden" }}>
            <div style={{ ...text, whiteSpace }}>{"Hello \t  "}</div>
          </div>
        </div>,
      );
      expect(texts[0]!.status).toBe("clean");
    }
  });

  it("counts the spaces before an ellipsis a pre line is cut short with", async () => {
    const texts = await check(
      <div style={{ display: "flex", width: 300, height: 100 }}>
        <div style={{ display: "flex", width: 76, overflow: "hidden" }}>
          <div
            style={{
              ...text,
              width: 85,
              flexShrink: 0,
              whiteSpace: "pre",
              textOverflow: "ellipsis",
            }}
          >
            {"Hello      world"}
          </div>
        </div>
      </div>,
    );
    expect(texts[0]).toMatchObject({
      status: "problem",
      problems: [{ kind: "clipped", edge: "right" }],
    });
  });

  it("counts the spaces before an ellipsis on any line of pre text", async () => {
    const texts = await check(
      <div style={{ display: "flex", width: 300, height: 100 }}>
        <div style={{ display: "flex", width: 76, overflow: "hidden" }}>
          <div
            style={{
              ...text,
              width: 85,
              flexShrink: 0,
              whiteSpace: "pre",
              textOverflow: "ellipsis",
            }}
          >
            {"Hello      world\nok"}
          </div>
        </div>
      </div>,
    );
    expect(texts[0]).toMatchObject({
      status: "problem",
      problems: [{ kind: "clipped", edge: "right" }],
    });
  });

  it("doesn't take a clamped line that ends the text as cut short", async () => {
    const texts = await check(
      <div style={{ display: "flex", width: 300, height: 100 }}>
        <div style={{ display: "flex", width: 52, overflow: "hidden" }}>
          <div
            style={{
              ...text,
              width: 100,
              flexShrink: 0,
              whiteSpace: "pre",
              lineClamp: 1,
            }}
          >
            {"Hello    \n\n"}
          </div>
        </div>
      </div>,
    );
    expect(texts[0]!.status).toBe("clean");
  });

  it("counts the spaces a pre line ends with where a decoration draws along them", async () => {
    const texts = await check(
      <div style={{ display: "flex", width: 300, height: 100 }}>
        <div style={{ display: "flex", width: 52, overflow: "hidden" }}>
          <div
            style={{ ...text, whiteSpace: "pre", textDecoration: "underline" }}
          >
            {"Hello    "}
          </div>
        </div>
      </div>,
    );
    expect(texts[0]).toMatchObject({
      status: "problem",
      problems: [{ kind: "clipped", edge: "right" }],
    });
  });

  it("reports text entirely outside the canvas as hidden", async () => {
    const texts = await check(
      <div style={{ display: "flex", width: 300, height: 100 }}>
        <div style={{ ...text, position: "absolute", left: 400 }}>Later</div>
      </div>,
    );
    expect(texts[0]).toMatchObject({
      status: "hidden",
      problems: [{ kind: "off-frame", edge: "right" }],
    });
  });

  it("follows transforms", async () => {
    const texts = await check(
      <div style={{ display: "flex", width: 300, height: 100 }}>
        <div style={{ ...text, transform: "translateX(260px)" }}>Moved</div>
      </div>,
    );
    expect(texts[0]!.problems[0]).toMatchObject({
      kind: "off-frame",
      edge: "right",
    });
  });

  it("skips text that isn't drawn", async () => {
    const texts = await check(
      <div style={{ display: "flex", width: 300, height: 100 }}>
        <div style={{ ...text, opacity: 0, position: "absolute", left: 280 }}>
          Invisible
        </div>
      </div>,
    );
    expect(texts).toEqual([]);
  });
});
