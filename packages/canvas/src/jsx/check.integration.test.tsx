import type { CheckedText } from "@effing/canvas-native";
import type { CSSProperties, ReactElement } from "react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import {
  ARABIC,
  REGULAR,
  SANS_FACES,
  THAI,
  fontData,
} from "../../chrome-suite/fonts.ts";
import type { FontFace } from "../../chrome-suite/fonts.ts";
import { createCanvas, loadFonts, loadImage } from "../index.ts";
import type { CanvasRenderingContext2D as Context, Fonts } from "../index.ts";

const listeners = globalThis as Record<symbol, unknown>;
const LISTENER = Symbol.for("effing.canvas.check");
const MISSING = Symbol.for("effing.canvas.missing");
afterEach(() => {
  delete listeners[LISTENER];
  delete listeners[MISSING];
  vi.unstubAllGlobals();
});

const load = (faces: FontFace[]) =>
  loadFonts(faces.map((face) => ({ ...face, src: fontData(face) })));

let fonts: Fonts;
let scripts: Fonts;
beforeAll(async () => {
  fonts = await load(SANS_FACES);
  scripts = await load([REGULAR, ARABIC, THAI]);
});

/** Of 300 by 100 pixels, drawn `scale` times as large. */
async function check(
  children: ReactElement | ReactElement[],
  options: { style?: CSSProperties; scale?: number; fonts?: Fonts } = {},
): Promise<CheckedText[]> {
  const texts: CheckedText[] = [];
  listeners[LISTENER] = () => (found: CheckedText[]) => texts.push(...found);
  const { style = {}, scale = 1 } = options;
  const canvas = createCanvas(300 * scale, 100 * scale, { fonts, ...options });
  const ctx = canvas.getContext("2d");
  ctx.scale(scale, scale);
  await ctx.renderJsx(
    <div style={{ width: 300, height: 100, fontSize: 20, ...style }}>
      {children}
    </div>,
    { width: 300, height: 100 },
  );
  return texts;
}

/** What is wrong with the only text there is, in short. */
async function problemOf(...args: Parameters<typeof check>) {
  const texts = await check(...args);
  expect(texts).toHaveLength(1);
  const [{ status, problems }] = texts as [CheckedText];
  expect(problems).toHaveLength(status === "clean" ? 0 : 1);
  const problem = problems.map(({ kind, edge }) => `${kind} ${edge}`);
  return [status, ...problem].join(" ");
}

function widthOf(text: string, letterSpacing = 0) {
  const ctx = createCanvas(1, 1, { fonts }).getContext("2d");
  ctx.font = `20px ${SANS_FACES[0]!.family}`;
  ctx.letterSpacing = `${letterSpacing}px`;
  return ctx.measureText(text).width;
}

const NOWRAP = { whiteSpace: "nowrap" } as const;
const HIDDEN = { overflow: "hidden" } as const;

describe("who listens to how texts are placed", () => {
  it("hears which canvas they are on", async () => {
    const heard: unknown[] = [];
    listeners[LISTENER] = () => (_: CheckedText[], canvas: object) =>
      heard.push(canvas);
    const canvas = createCanvas(300, 100, { fonts });
    await canvas.getContext("2d").renderJsx(<div>Hi</div>);
    expect(heard).toEqual([canvas]);
  });

  it("hears of the texts in an average as on the canvas it goes on", async () => {
    const heard: unknown[] = [];
    listeners[LISTENER] = () => (_: CheckedText[], canvas: object) =>
      heard.push(canvas);
    const canvas = createCanvas(300, 100, { fonts });
    await canvas.getContext("2d").renderAverage(2, async (ctx) => {
      await ctx.renderJsx(<div>Hi</div>);
      await ctx.renderAverage(1, (ctx) => ctx.renderJsx(<div>Hi</div>));
    });
    expect(heard).toEqual([canvas, canvas, canvas, canvas]);
  });

  it("can have nothing to listen to", async () => {
    listeners[LISTENER] = () => undefined;
    const canvas = createCanvas(300, 100, { fonts });
    await canvas.getContext("2d").renderJsx(<div>Hi</div>);
  });

  it("hears of a text without an element around it", async () => {
    const texts: CheckedText[] = [];
    listeners[LISTENER] = () => (found: CheckedText[]) => texts.push(...found);
    const canvas = createCanvas(300, 100, { fonts });
    await canvas.getContext("2d").renderJsx(<>Hi</>);
    expect(texts).toMatchObject([{ text: "Hi", status: "clean" }]);
  });
});

describe("who listens to which characters no font has", () => {
  const svg = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="50" height="50"><text y="40">a屋</text></svg>')}`;

  it.each<[string, string[], (ctx: Context) => unknown]>([
    ["fillText", ["🏡", "屋"], (ctx) => ctx.fillText("Hi 屋屋 🏡", 0, 50)],
    ["strokeText", ["✔"], (ctx) => ctx.strokeText("✔ Hi", 0, 50)],
    ["JSX", ["屋", "✔"], (ctx) => ctx.renderJsx(<p>Hi 屋 ✔</p>)],
    [
      "JSX without pictures for emoji",
      ["🏡", "屋"],
      (ctx) => ctx.renderJsx(<p>屋 🏡</p>, { emoji: "none" }),
    ],
    ["an SVG in JSX", ["屋"], (ctx) => ctx.renderJsx(<img src={svg} />)],
    [
      "an SVG",
      ["屋"],
      async (ctx) => ctx.drawImage(await loadImage(svg), 0, 0),
    ],
  ])("hears of those in %s", async (_, characters, draw) => {
    const heard: unknown[] = [];
    listeners[MISSING] = () => (found: string[], canvas: object) =>
      heard.push([found, canvas]);
    const canvas = createCanvas(300, 100, { fonts });
    const ctx = canvas.getContext("2d");
    await draw(ctx);
    expect(heard).toEqual([[characters, canvas]]);
  });

  it("hears of an emoji that no set has a picture of", async () => {
    const heard: string[][] = [];
    listeners[MISSING] = () => (found: string[]) => heard.push(found);
    vi.stubGlobal("fetch", async () => new Response(null, { status: 404 }));
    const ctx = createCanvas(300, 100, { fonts }).getContext("2d");
    await ctx.renderJsx(<p>Hi 🐱🏽</p>, { emoji: "noto" });
    expect(heard).toEqual([["🐱🏽"]]);
  });

  it("hears nothing when there are none, or when a text is only measured", async () => {
    const heard: unknown[] = [];
    listeners[MISSING] = () => (found: string[]) => heard.push(found);
    const ctx = createCanvas(300, 100, { fonts }).getContext("2d");
    ctx.fillText("Hi", 0, 50);
    ctx.measureText("屋");
    await ctx.renderJsx(<p>Hi</p>);
    expect(heard).toEqual([]);
  });

  it("leaves out a letter that a font draws in two parts", async () => {
    const src = fontData(SANS_FACES[0]!);
    const heard: string[][] = [];
    listeners[MISSING] = () => (found: string[]) => heard.push(found);
    const draw = async (...ranges: string[]) => {
      const faces = ranges.map((unicodeRange, i) => {
        return { family: `Part ${i}`, src, unicodeRange };
      });
      const fonts = await loadFonts(faces);
      const ctx = createCanvas(100, 100, { fonts }).getContext("2d");
      ctx.fillText("m\u0323 \u1e69", 0, 50);
    };
    await draw("U+0-7F, U+300-36F");
    expect(heard).toEqual([]);
    await draw("U+0-7F", "U+300-36F");
    expect(heard).toEqual([["\u1e43", "\u1e69"]]);
  });
});

describe("a text that is where it should be", () => {
  it("is clean, and goes by where it is among the elements", async () => {
    const texts = await check([
      <div key="a">Hello</div>,
      <div key="b">
        some <b>rich</b> text
        <div>in between</div>
        and more
      </div>,
    ]);
    expect(texts.map(({ text, status }) => [text.trim(), status])).toEqual([
      ["Hello", "clean"],
      ["some rich text", "clean"],
      ["in between", "clean"],
      ["and more", "clean"],
    ]);
    expect(new Set(texts.map(({ path }) => path)).size).toBe(4);
  });

  it("goes by the same path when others aren't drawn", async () => {
    const last = async (style: CSSProperties) =>
      (
        await check([
          <div key="a" style={style}>
            First
          </div>,
          <div key="b">Last</div>,
        ])
      ).at(-1)!;
    const { path } = await last({});
    expect(await last({ opacity: 0 })).toMatchObject({ path, text: "Last" });
  });

  it.each<[string, ReactElement]>([
    [
      "is in a box that is absolutely positioned",
      <div key="" style={{ width: 100 }}>
        <div style={{ position: "absolute", left: 60, ...NOWRAP }}>
          A badge that sticks out
        </div>
      </div>,
    ],
    [
      "is in a box that is transformed",
      <div key="" style={{ width: 60 }}>
        <div style={{ transform: "translateX(40px)" }}>Moved</div>
      </div>,
    ],
    [
      "is far enough away to be in it",
      <div key="" style={{ perspective: 200, perspectiveOrigin: "0 0" }}>
        <div style={{ transform: "translateZ(-200px)" }}>
          <div style={{ position: "absolute", left: 280, ...NOWRAP }}>Far</div>
        </div>
      </div>,
    ],
    [
      "is in a box that is translated",
      <div key="" style={{ width: 60 }}>
        <div style={{ translate: "40px" }}>Moved</div>
      </div>,
    ],
    [
      "is in a box that is offset",
      <div key="" style={{ padding: 24 }}>
        <div style={{ position: "relative", top: -20 }}>Nudged</div>
      </div>,
    ],
    [
      "is in a box with a negative margin",
      <div key="" style={{ padding: 24 }}>
        <div style={{ margin: -24 }}>Full bleed</div>
      </div>,
    ],
    [
      "has a line that is higher than its box",
      <div key="" style={{ lineHeight: 1.6, height: 26, ...HIDDEN }}>
        Pill
      </div>,
    ],
    [
      "has a line that is lower than its letters",
      <div key="" style={{ lineHeight: 0.8 }}>
        Tight
      </div>,
    ],
    [
      "is trimmed to its letters",
      <div key="" style={{ textBox: "trim-both cap alphabetic" }}>
        <div>
          Trimmed <b>Page</b>
        </div>
      </div>,
    ],
    [
      "is trimmed in a box that is as high",
      <div key="" style={{ height: 38, textBox: "trim-both cap alphabetic" }}>
        Two lines
        <br />
        in a high enough page
      </div>,
    ],
    [
      "is cut short with an ellipsis",
      <div
        key=""
        style={{ width: 80, textOverflow: "ellipsis", ...NOWRAP, ...HIDDEN }}
      >
        A sentence too long for its box
      </div>,
    ],
    [
      "is clamped",
      <div
        key=""
        style={{
          width: 80,
          display: "-webkit-box",
          WebkitBoxOrient: "vertical",
          WebkitLineClamp: 2,
          ...HIDDEN,
        }}
      >
        A sentence too long for its two lines
      </div>,
    ],
    [
      "is the marker of a list item, beside it",
      <ul key="" style={{ margin: 0 }}>
        <li />
      </ul>,
    ],
    [
      "has a wavy line under it",
      <div key="" style={{ textDecoration: "underline wavy" }}>
        Wavy
      </div>,
    ],
    [
      "only has spaces outside",
      <div key="" style={{ width: 52, ...HIDDEN }}>
        <div style={{ whiteSpace: "pre" }}>{"Hello \t  "}</div>
      </div>,
    ],
  ])("is clean when it %s", async (_, element) => {
    expect(await problemOf(element)).toBe("clean");
  });
});

describe("a text that sticks out", () => {
  it.each<[string, string, ReactElement]>([
    [
      "problem overflow right",
      "of the element it is in",
      <div key="" style={{ width: 100 }}>
        Supercalifragilistic
      </div>,
    ],
    [
      "problem overflow bottom",
      "of an element further out",
      <div key="" style={{ height: 40 }}>
        <div>
          <div>A paragraph that wraps over a few lines in its card</div>
        </div>
      </div>,
    ],
    [
      "problem overflow right",
      "of a box, with an inset that does nothing",
      <div key="" style={{ width: 60 }}>
        <div style={{ position: "relative", top: 0, left: "0%", ...NOWRAP }}>
          A label too long
        </div>
      </div>,
    ],
    [
      "problem off-frame right",
      "of the canvas",
      <div key="" style={{ position: "absolute", left: 250, ...NOWRAP }}>
        Hello world
      </div>,
    ],
    [
      "problem off-frame right",
      "of the canvas after a transform",
      <div key="" style={{ transform: "translateX(270px)" }}>
        Moved
      </div>,
    ],
    [
      "problem off-frame right",
      "of the canvas because it comes nearer",
      <div key="" style={{ perspective: 200, perspectiveOrigin: "0 0" }}>
        <div style={{ paddingLeft: 70, transform: "translateZ(150px)" }}>
          Near
        </div>
      </div>,
    ],
    [
      "hidden off-frame right",
      "of the canvas altogether",
      <div key="" style={{ position: "absolute", left: 400 }}>
        Later
      </div>,
    ],
    [
      "problem clipped right",
      "of a box that cuts it off",
      <div key="" style={{ width: 60, ...HIDDEN }}>
        <div style={NOWRAP}>Hello world</div>
      </div>,
    ],
    [
      "problem clipped bottom",
      "of a box that cuts it off, and of others there",
      <div key="" style={{ height: 40, ...HIDDEN }}>
        <div style={{ width: 80, height: 30 }}>
          A few words that wrap onto several lines
        </div>
      </div>,
    ],
    [
      "problem clipped right",
      "of a box with padding that cuts it off",
      <div key="" style={{ width: 80, padding: 8, ...HIDDEN }}>
        <span style={NOWRAP}>A label far too long</span>
      </div>,
    ],
    [
      "hidden clipped bottom",
      "of a box that cuts it off altogether",
      <div key="" style={{ height: 20, ...HIDDEN }}>
        <div style={{ marginTop: 40 }}>Below</div>
      </div>,
    ],
    [
      "problem clipped right",
      "under its underline",
      <div key="" style={{ width: 52, ...HIDDEN }}>
        <div style={{ whiteSpace: "pre", textDecoration: "underline" }}>
          {"Hello    "}
        </div>
      </div>,
    ],
  ])("is a %s when it does so %s", async (problem, _, element) => {
    expect(await problemOf(element)).toBe(problem);
  });

  it("isn't cut off by a box that it isn't in", async () => {
    const problem = await problemOf(
      <div style={{ width: 60, height: 40, ...HIDDEN }}>
        <div style={{ position: "absolute", left: 100 }}>Free</div>
      </div>,
    );
    expect(problem).toBe("clean");
  });

  it("does so by pixels of layout, however large it is drawn", async () => {
    const label = (
      <div style={{ position: "absolute", left: 250, ...NOWRAP }}>
        Hello world
      </div>
    );
    const px = Math.round(250 + widthOf("Hello world") - 300);
    for (const scale of [1, 2]) {
      const [text] = await check(label, { scale });
      expect(text!.problems).toEqual([
        { kind: "off-frame", edge: "right", px },
      ]);
    }
  });

  it("may do so by what rounds to a pixel", async () => {
    const past = (px: number) => {
      const transform = `translateX(${300 - widthOf("LABEL") + px}px)`;
      const style = { position: "absolute", transform, ...NOWRAP } as const;
      return problemOf(<div style={style}>LABEL</div>);
    };
    expect(await past(1.4)).toBe("clean");
    expect(await past(1.6)).toBe("problem off-frame right");
    expect(await past(widthOf("LABEL") - 1.5)).toBe("problem off-frame right");
    expect(await past(widthOf("LABEL") - 1)).toBe("hidden off-frame right");
  });

  it("doesn't do so with the spacing after its last letter", async () => {
    const width = widthOf("LABEL", 12);
    const inBox = (width: number, style?: CSSProperties) =>
      check(
        <div style={{ width }}>
          <div style={{ letterSpacing: 12, ...style }}>LABEL</div>
        </div>,
      );
    expect((await inBox(width - 10))[0]!.status).toBe("clean");
    expect((await inBox(width - 16))[0]!.problems).toEqual([
      { kind: "overflow", edge: "right", px: 4 },
    ]);
    const underlined = { textDecoration: "underline" };
    expect((await inBox(width - 10, underlined))[0]!.problems).toEqual([
      { kind: "overflow", edge: "right", px: 10 },
    ]);
  });

  it("does so with a negative spacing only where it is cut off", async () => {
    const box = { letterSpacing: -8, width: widthOf("LABEL", -8), ...NOWRAP };
    expect(await problemOf(<div style={box}>LABEL</div>)).toBe("clean");
    const [text] = await check(<div style={{ ...box, ...HIDDEN }}>LABEL</div>);
    expect(text!.problems).toEqual([{ kind: "clipped", edge: "right", px: 8 }]);
  });

  it("does so with its letters over each other, or above its first line", async () => {
    const overlapping = <div style={{ letterSpacing: -30 }}>Hi there</div>;
    expect(await problemOf(overlapping)).toBe("problem overflow left");
    const raised = { position: "relative", top: -30 } as const;
    expect(await problemOf(<span style={raised}>Hi</span>)).toBe(
      "hidden off-frame top",
    );
  });
});

describe("a text whose letters are from another font than its first", () => {
  const inBox = (text: string, style: CSSProperties) =>
    check(
      <div style={{ ...style, display: "flex" }}>
        <div style={{ width: 280, fontSize: 30 }}>{text}</div>
      </div>,
      { fonts: scripts },
    );

  it.each<[string, string]>([
    ["Arabic", "عبد الرحمن"],
    ["Thai", "กรุงเทพ"],
    ["Thai and Latin", "กรุงเทพ Bangkok"],
  ])("is where it should be in lines of any height, in %s", async (_, text) => {
    for (const lineHeight of [0.8, 1, 1.2, "50px", "normal", 2]) {
      const [checked] = await inBox(text, { lineHeight });
      expect(checked, `line-height: ${lineHeight}`).toMatchObject({
        text,
        status: "clean",
      });
    }
  });

  it("sticks out by as much as its lines do", async () => {
    const past = async (text: string) => {
      const [checked] = await inBox(text, { lineHeight: 1.2, height: 30 });
      return checked!.problems;
    };
    const problems = await past("Bangkok");
    expect(problems).toMatchObject([{ kind: "overflow", edge: "bottom" }]);
    expect(await past("กรุงเทพ")).toEqual(problems);
    expect(await past("عبد")).toEqual(problems);
  });

  it("is quoted in the order that it is read in", async () => {
    const text = "عبد الرحمن (2027) Page بن محمد آل الشيخ";
    const style = { whiteSpace: "nowrap", fontSize: 10 } as const;
    const [checked] = await check(<div style={style}>{text}</div>, {
      fonts: scripts,
    });
    expect(checked!.text).toBe(text);
  });
});

describe("a text of emoji or in a gradient", () => {
  it.each<[string, CSSProperties]>([
    ["a small line height", { lineHeight: 1 }],
    ["trimmed lines", { textBox: "trim-both cap alphabetic" }],
  ])("isn't too high when it is an emoji, with %s", async (_, style) => {
    const text = <div style={{ fontSize: 60, ...style }}>Day 🎉</div>;
    expect(await problemOf(text)).toBe("clean");
  });

  it("is checked when a gradient fills it", async () => {
    const filled = {
      backgroundImage: "linear-gradient(red, blue)",
      backgroundClip: "text",
      color: "transparent",
    };
    const text = (
      <div style={{ width: 40, ...NOWRAP, ...filled }}>Too long</div>
    );
    expect(await problemOf(text)).toBe("problem overflow right");
  });
});

describe("a text that isn't there", () => {
  it.each<[string, CSSProperties]>([
    ["scaled to nothing", { transform: "scale(0)" }],
    ["faded to nothing", { opacity: Math.cos(Math.PI / 2) }],
    ["not displayed", { display: "none" }],
    ["not visible", { visibility: "hidden" }],
    [
      "seen from behind",
      { transform: "rotateY(180deg)", backfaceVisibility: "hidden" },
    ],
  ])("isn't checked when it is %s", async (_, style) => {
    const past = { position: "absolute", left: 280, ...NOWRAP } as const;
    const text = (style?: CSSProperties) =>
      check(
        <div style={style}>
          <div style={past}>Gone</div>
        </div>,
      );
    expect(await text({ opacity: 0.01 })).toHaveLength(1);
    expect(await text(style)).toEqual([]);
  });
});

describe("text-overflow: clip", () => {
  const CLIP = { textOverflow: "clip" } as const;

  it("lets a box cut off what is in it, or all of it", async () => {
    const texts = await check(
      <div style={{ display: "flex", width: 60, ...HIDDEN, ...CLIP }}>
        <div style={{ flexShrink: 0 }}>Marquee text</div>
        <div style={{ flexShrink: 0 }}>Never shown</div>
      </div>,
    );
    expect(texts.map(({ text, status }) => [text, status])).toEqual([
      ["Marquee text", "clean"],
    ]);
  });

  it("lets a text go through the padding of the box that cuts it off", async () => {
    const box = { width: 120, padding: 10, ...HIDDEN, ...CLIP, ...NOWRAP };
    const problem = await problemOf(
      <div style={box}>
        <div>A ticker running past its mask</div>
      </div>,
    );
    expect(problem).toBe("clean");
  });

  it("lets the canvas cut a text off, that it has to be said of", async () => {
    const word = (style?: CSSProperties) =>
      problemOf(
        <div style={{ padding: 20, ...style }}>
          <div style={{ fontSize: 60, ...NOWRAP }}>BLEEDING WORD</div>
        </div>,
      );
    expect(await word(CLIP)).toBe("clean");
    expect(await word()).toBe("problem overflow right");
    expect(await word({ textOverflow: "ellipsis" })).toBe(
      "problem overflow right",
    );
  });

  it("can be taken back further in", async () => {
    const problem = await problemOf(
      <div style={{ width: 60, ...HIDDEN, ...CLIP }}>
        <div style={{ textOverflow: "ellipsis", ...NOWRAP }}>Hello world</div>
      </div>,
    );
    expect(problem).toBe("problem clipped right");
  });

  it("lets no text stick out where nothing cuts it off", async () => {
    const inBox = (width: number) =>
      problemOf(
        <div style={{ width, ...HIDDEN, ...CLIP }}>
          <div style={{ width: 40, ...NOWRAP }}>Spills out</div>
        </div>,
      );
    expect(await inBox(300)).toBe("problem overflow right");
    // Cut off by half a pixel is not at all.
    expect(await inBox(widthOf("Spills out") - 0.5)).toBe(
      "problem overflow right",
    );
  });
});
