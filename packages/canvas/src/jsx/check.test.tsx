import { afterEach, describe, expect, it } from "vitest";
import type { ReactNode } from "react";

import { BUNDLED_SANS, loadFonts } from "../../comparison/_helpers/fonts.ts";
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

  it("skips encoding while a check runs", async () => {
    const canvas = createCanvas(10, 10);
    let skipped = 0;
    (globalThis as Record<symbol, unknown>)[LISTENER] = () =>
      Object.assign(() => {}, { skippedEncoding: () => skipped++ });
    expect((await canvas.encode("png")).length).toBe(0);
    expect(canvas.encodeSync("png").length).toBe(0);
    expect(canvas.toBuffer("image/png").length).toBe(0);
    expect(skipped).toBe(3);
    // The same canvas encodes for real once the check is over.
    delete (globalThis as Record<symbol, unknown>)[LISTENER];
    expect((await canvas.encode("png")).length).toBeGreaterThan(0);
    expect(canvas.toBuffer("image/png").length).toBeGreaterThan(0);
  });

  it("resolves a skipped encode on a later turn of the event loop", async () => {
    const canvas = createCanvas(10, 10);
    (globalThis as Record<symbol, unknown>)[LISTENER] = () => () => {};
    const order: string[] = [];
    // A real encode resolves only once the event loop has run, so the
    // immediate queued before it runs first. A skipped one does the same.
    setImmediate(() => order.push("event loop"));
    await canvas.encode("png").then(() => order.push("encoded"));
    delete (globalThis as Record<symbol, unknown>)[LISTENER];
    expect(order).toEqual(["event loop", "encoded"]);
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
      { kind: "off-frame", edge: "right", px: expect.any(Number) },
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
      { kind: "overflow", edge: "right", px: expect.any(Number) },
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
      [{ kind: "overflow", edge: "bottom", px: expect.any(Number) }],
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
      { kind: "clipped", edge: "bottom", px: expect.any(Number) },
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
      { kind: "clipped", edge: "right", px: expect.any(Number) },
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
      { kind: "overflow", edge: "bottom", px: expect.any(Number) },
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
