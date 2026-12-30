import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  ARABIC,
  BOLD,
  HEBREW,
  JAPANESE,
  REGULAR,
  ROUND,
  fontData,
} from "../chrome-suite/fonts.ts";
import type { FontFace } from "../chrome-suite/fonts.ts";
import { createCanvas, loadFonts, loadImage } from "./index.ts";
import type { CSSProperties, FontSource, Fonts } from "./index.ts";

const MISSING = Symbol.for("effing.canvas.missing");
const listeners = globalThis as Record<symbol, unknown>;

/** What is fetched, by the file's name. */
let fetched: string[];
let isDown: boolean;
beforeEach(() => {
  fetched = [];
  isDown = false;
  vi.stubGlobal("fetch", async (url: string) => {
    const name = new URL(url).pathname.slice(1);
    fetched.push(name);
    if (isDown) return new Response(null, { status: 503 });
    const face = [REGULAR, BOLD, ROUND, HEBREW, ARABIC, JAPANESE].find(
      ({ file }) => file.endsWith(name),
    );
    return new Response(new Uint8Array(fontData(face!)));
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
  delete listeners[MISSING];
});

const nameOf = ({ file }: FontFace) => file.split("/").at(-1)!;

function source(face: FontFace, unicodeRange?: string): FontSource {
  const { family, weight, style } = face;
  const src = `https://fonts.test/${nameOf(face)}`;
  return { family, weight, style, src, unicodeRange };
}

const latin = source(ROUND);
const hebrew = source(HEBREW, "U+590-5FF");
const arabic = source(ARABIC, "U+600-6FF");
const japanese = source(JAPANESE, "U+3000-9FFF");

async function draw(fonts: Fonts, text: string, style: CSSProperties = {}) {
  const canvas = createCanvas(300, 100, { fonts });
  const ctx = canvas.getContext("2d");
  await ctx.renderJsx(<div style={{ fontSize: 30, ...style }}>{text}</div>);
  return canvas.encode("qoi");
}

describe("a font with a unicodeRange", () => {
  it("is only fetched for JSX that needs it, and once", async () => {
    const fonts = await loadFonts([latin, hebrew, arabic]);
    await draw(fonts, "Hello");
    expect(fetched).toEqual([nameOf(ROUND)]);

    await Promise.all([draw(fonts, "שלום"), draw(fonts, "Hi שלום")]);
    await draw(fonts, "שלום");
    expect(fetched).toEqual([nameOf(ROUND), nameOf(HEBREW)]);
  });

  it("draws as it does when it was there from the start", async () => {
    const bytes = [ROUND, HEBREW].map((face, i) => ({
      ...[latin, hebrew][i]!,
      src: fontData(face),
    }));
    const text = "Hi שלום";
    expect(await draw(await loadFonts([latin, hebrew]), text)).toEqual(
      await draw(await loadFonts(bytes), text),
    );
  });

  it("is fetched in the weight that the text has", async () => {
    const all = "U+0-FFFF";
    const fonts = await loadFonts([
      latin,
      source(REGULAR, all),
      source(BOLD, all),
    ]);
    const { family: fontFamily } = REGULAR;
    await draw(fonts, "Hi", { fontFamily, fontWeight: 700 });
    expect(fetched).toEqual([nameOf(ROUND), nameOf(BOLD)]);
  });

  it("leaves a character that it lacks after all to the next", async () => {
    const fonts = await loadFonts([
      latin,
      { ...hebrew, unicodeRange: "U+0-FFFF" },
      { ...arabic, unicodeRange: "U+0-FFFF" },
    ]);
    const heard = vi.fn();
    listeners[MISSING] = () => heard;
    await draw(fonts, "سلام");
    expect(fetched.slice(1)).toEqual([nameOf(HEBREW), nameOf(ARABIC)]);
    expect(heard).not.toHaveBeenCalled();
  });

  it("changes nothing about texts that others are for", async () => {
    // The first two each have what the other does, and the space sets the line height.
    const sources = [
      source(ARABIC),
      source(REGULAR, "U+20-7F"),
      { ...latin, unicodeRange: "U+41-FF" },
      hebrew,
      japanese,
    ];
    const texts = ["Hé", "שלום", "日本", "Hi 日本", "é"];
    const family = [ROUND, JAPANESE, REGULAR].map((face) => face.family);
    const styles = family.map((name) => ({ fontFamily: `"${name}"` }));
    const drawAll = async (fonts: Fonts, order: string[]) => {
      const drawn = new Map<string, Buffer>();
      for (const text of order) {
        for (const style of styles) {
          const key = `${text} in ${style.fontFamily}`;
          drawn.set(key, await draw(fonts, text, style));
        }
      }
      return drawn;
    };
    const forward = await drawAll(await loadFonts(sources), texts);
    const backward = await drawAll(
      await loadFonts(sources),
      texts.toReversed(),
    );
    for (const [key, picture] of forward) {
      expect(picture.equals(backward.get(key)!), key).toBe(true);
    }
  });

  it("is tried again after a download that failed", async () => {
    const fonts = await loadFonts([latin, hebrew]);
    isDown = true;
    await expect(draw(fonts, "שלום")).rejects.toThrow("503");
    isDown = false;
    await draw(fonts, "שלום");
    expect(fetched.filter((name) => name === nameOf(HEBREW))).toHaveLength(2);
  });

  it("is there already when its src is bytes", async () => {
    const src = fontData(ROUND);
    const fonts = await loadFonts([
      source(HEBREW),
      { ...latin, src, unicodeRange: "U+0-FF" },
    ]);
    const heard = vi.fn();
    listeners[MISSING] = () => heard;
    createCanvas(100, 100, { fonts }).getContext("2d").fillText("Hi", 0, 50);
    expect(heard).not.toHaveBeenCalled();
  });
});

describe("fonts.load", () => {
  const text = "שלום";
  const measure = (fonts: Fonts) => {
    const ctx = createCanvas(300, 100, { fonts }).getContext("2d");
    ctx.font = "30px sans-serif";
    return ctx.measureText(text).width;
  };

  it("fetches what a text needs that can't wait for it", async () => {
    const fonts = await loadFonts([latin, hebrew, arabic]);
    const canvas = createCanvas(300, 100, { fonts });
    const ctx = canvas.getContext("2d");
    ctx.font = "30px sans-serif";
    const boxes = ctx.measureText(text).width;

    await fonts.load(text);
    expect(fetched).toEqual([nameOf(ROUND), nameOf(HEBREW)]);
    // Also on a canvas from before.
    expect(ctx.measureText(text).width).not.toBe(boxes);
    expect(measure(fonts)).toBe(
      measure(await loadFonts([latin, { ...hebrew, unicodeRange: undefined }])),
    );
  });

  it("fetches what the text needs in the other case too", async () => {
    const capitals = source(ROUND, "U+41-5A");
    const fonts = await loadFonts([source(REGULAR), capitals]);
    const sizeOf = (fonts: Fonts) => {
      const style: CSSProperties = {
        fontFamily: capitals.family,
        textTransform: "uppercase",
      };
      return fonts.fitText("hello", { style, maxWidth: 200, maxHeight: 99 });
    };
    await fonts.load("hello");
    expect(sizeOf(fonts)).toBe(
      sizeOf(await loadFonts([source(REGULAR), source(ROUND)])),
    );
  });

  it("measures the same whichever fonts were there", async () => {
    const heights = async (...texts: string[]) => {
      const fonts = await loadFonts([
        { ...hebrew, unicodeRange: "U+590-5FF" },
        { ...latin, unicodeRange: "U+0-FF" },
      ]);
      for (const text of texts) await fonts.load(text);
      const ctx = createCanvas(300, 100, { fonts }).getContext("2d");
      const { fontBoundingBoxAscent, fontBoundingBoxDescent } =
        ctx.measureText(text);
      return [fontBoundingBoxAscent, fontBoundingBoxDescent];
    };
    expect(await heights(text)).toEqual(await heights("Hi", text));
  });

  it("is what is missing where the font isn't there yet", async () => {
    const fonts = await loadFonts([latin, hebrew]);
    const svg = await loadImage(
      Buffer.from(
        `<svg xmlns="http://www.w3.org/2000/svg" width="50" height="50"><text y="30">ש</text></svg>`,
      ),
    );
    const heard: unknown[] = [];
    listeners[MISSING] = () => (found: string[], _: unknown, why?: string) =>
      heard.push([found.join(""), why]);
    const ctx = createCanvas(300, 100, { fonts }).getContext("2d");
    const useAll = () => {
      ctx.fillText("Hi ש", 0, 50);
      ctx.measureText("ש");
      ctx.drawImage(svg, 0, 0);
      const size = { maxWidth: 99, maxHeight: 9, maxFontSize: 1 };
      fonts.fitText("ש", size);
    };
    useAll();
    expect(heard).toEqual(Array(4).fill(["ש", "unloaded"]));

    heard.length = 0;
    await fonts.load("ש");
    useAll();
    expect(heard).toEqual([]);
  });

  it("says so too when only the font of the space isn't there", async () => {
    const src = fontData(HEBREW);
    const fonts = await loadFonts([
      { ...hebrew, src },
      { ...latin, unicodeRange: "U+0-FF" },
    ]);
    const heard = vi.fn();
    listeners[MISSING] = () => heard;
    createCanvas(100, 100, { fonts }).getContext("2d").measureText("ש");
    expect(heard).toHaveBeenCalledWith([" "], expect.anything(), "unloaded");
  });

  it("says so of a space that it is there for, but not of a tab", async () => {
    const wide = source(JAPANESE, "U+9-D, U+3000-9FFF");
    const fonts = await loadFonts([latin, wide]);
    const heard = vi.fn();
    listeners[MISSING] = () => heard;
    const ctx = createCanvas(100, 100, { fonts }).getContext("2d");
    // The first font makes one of its own.
    ctx.measureText("a\u3000b");
    ctx.font = `30px "${wide.family}"`;
    ctx.measureText("a\tb\nc");
    expect(heard).not.toHaveBeenCalled();
    ctx.measureText("a\u3000b");
    expect(heard).toHaveBeenCalledWith(
      ["\u3000"],
      expect.anything(),
      "unloaded",
    );
  });
});
