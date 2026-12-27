import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { SANS_FACES, fontData } from "../chrome-suite/fonts.ts";
import {
  DOMMatrix,
  createCanvas,
  findLargestUsableFontSize,
  loadFonts,
  loadImage,
  renderReactElement,
} from "./index.ts";
import type { Fonts } from "./index.ts";

const SQUARE = `data:image/svg+xml,${encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><rect width="10" height="10" fill="#00f"/></svg>`,
)}`;

const SANS = SANS_FACES[0]!.family;

let fonts: Fonts;
beforeAll(async () => {
  const faces = SANS_FACES.map((face) => ({ ...face, src: fontData(face) }));
  fonts = await loadFonts(faces);
});
afterEach(() => vi.unstubAllGlobals());

function newContext(width = 100, height = 100) {
  return createCanvas(width, height, { fonts }).getContext("2d");
}

type Context = ReturnType<typeof newContext>;

function colorAt(ctx: Context, x: number, y: number) {
  return Array.from(ctx.getImageData(x, y, 1, 1).data);
}

function isBlank(ctx: Context) {
  const { width, height } = ctx.canvas;
  return ctx.getImageData(0, 0, width, height).data.every((n) => n === 0);
}

describe("fonts", () => {
  it("fails on a font it wasn't given", () => {
    const ctx = newContext();
    ctx.font = "20px Helvetica";
    expect(() => ctx.fillText("Hi", 0, 50)).toThrow("Helvetica");
  });

  it("passes over a font it wasn't given if the next one is there", () => {
    const [ctx, plain] = [newContext(), newContext()];
    ctx.font = `20px Helvetica, "${SANS}"`;
    plain.font = `20px "${SANS}"`;
    expect(ctx.measureText("Hi")).toEqual(plain.measureText("Hi"));
  });

  it("fails on a character that no font has, before it draws anything", async () => {
    const ctx = newContext();
    expect(() => ctx.fillText("Hi 屋", 0, 50)).toThrow("屋");
    await expect(renderReactElement(ctx, <p>Hi 屋</p>)).rejects.toThrow("屋");
    expect(isBlank(ctx)).toBe(true);
  });

  it("fails on text without any fonts", () => {
    const ctx = createCanvas(100, 100).getContext("2d");
    expect(() => ctx.fillText("Hi", 0, 50)).toThrow(/font/);
  });

  it("fails on a file that isn't a font", async () => {
    const src = new Uint8Array(100);
    await expect(loadFonts([{ family: "Bad", src }])).rejects.toThrow("Bad");
  });
});

describe("images", () => {
  it("names the image that it can't read", async () => {
    await expect(loadImage("./nowhere.png")).rejects.toThrow("nowhere.png");
    const text = "data:text/plain,hello";
    await expect(loadImage(text)).rejects.toThrow(`Can't read ${text}`);
  });

  it("says what the server said", async () => {
    vi.stubGlobal("fetch", async () => new Response(null, { status: 404 }));
    const url = "https://example.com/a.png";
    await expect(loadImage(url)).rejects.toThrow(`Can't get ${url}: 404`);
  });

  it("asks with the User-Agent it is given", async () => {
    const fetch = vi.fn(async () => new Response(null, { status: 404 }));
    vi.stubGlobal("fetch", fetch);
    const loading = loadImage("https://example.com/", { userAgent: "effing" });
    await expect(loading).rejects.toThrow();
    expect(fetch).toHaveBeenCalledWith("https://example.com/", {
      headers: { "User-Agent": "effing" },
    });
  });

  it("loads an image of JSX once for all that share a cache", async () => {
    const svg = await fetch(SQUARE).then((response) => response.text());
    const fetchSquare = vi.fn(async () => new Response(svg));
    vi.stubGlobal("fetch", fetchSquare);
    const imageCache = new Map();
    const image = <img src="https://example.com/square.svg" />;

    const ctx = newContext();
    await renderReactElement(ctx, image, { imageCache });
    await renderReactElement(newContext(), image, { imageCache });
    expect(fetchSquare).toHaveBeenCalledTimes(1);
    expect(colorAt(ctx, 5, 5)).toEqual([0, 0, 255, 255]);
  });

  it("tries again after an image that didn't load", async () => {
    vi.stubGlobal("fetch", async () => new Response(null, { status: 500 }));
    const imageCache = new Map();
    const image = <img src="https://example.com/square.svg" />;
    const drawing = renderReactElement(newContext(), image, { imageCache });
    await expect(drawing).rejects.toThrow("500");
    expect(imageCache.size).toBe(0);
  });
});

describe("JSX", () => {
  it.each([
    ["a style that doesn't exist", { colour: "red" }, "colour"],
    ["a value that isn't one", { color: "reddish" }, "reddish"],
    ["a filter that isn't there", { filter: "url(#blur)" }, "#blur"],
    ["a font that isn't there", { fontFamily: "Helvetica" }, "Helvetica"],
  ])("fails on %s", async (_, style, message) => {
    const ctx = newContext();
    const text = <p style={style as object}>Hi</p>;
    await expect(renderReactElement(ctx, text)).rejects.toThrow(message);
    expect(isBlank(ctx)).toBe(true);
  });

  it("goes under what is set on the context", async () => {
    const ctx = newContext();
    ctx.translate(50, 0);
    ctx.globalAlpha = 0.5;
    const box = <div style={{ height: 10, background: "#f00" }} />;
    await renderReactElement(ctx, box);
    expect(colorAt(ctx, 40, 5)).toEqual([0, 0, 0, 0]);
    expect(colorAt(ctx, 60, 5)).toEqual([255, 0, 0, 128]);
  });

  it("lays out in the size it is given", async () => {
    const ctx = newContext();
    const half = (
      <div style={{ width: "50%", height: 9, background: "#f00" }} />
    );
    await renderReactElement(ctx, half, { width: 40 });
    expect(colorAt(ctx, 19, 5)).toEqual([255, 0, 0, 255]);
    expect(colorAt(ctx, 20, 5)).toEqual([0, 0, 0, 0]);
  });

  it("draws an emoji that no font has as a picture", async () => {
    const svg = await fetch(SQUARE).then((response) => response.text());
    const fetchEmoji = vi.fn(async (_: string) => new Response(svg));
    vi.stubGlobal("fetch", fetchEmoji);
    const ctx = newContext();
    await renderReactElement(ctx, <div style={{ fontSize: 50 }}>🏡</div>);
    expect(fetchEmoji.mock.calls[0]![0]).toContain("twemoji");
    expect(colorAt(ctx, 25, 30)).toEqual([0, 0, 255, 255]);
  });

  it("fails on an emoji when it may not draw it as a picture", async () => {
    const drawing = renderReactElement(newContext(), <p>🏡</p>, {
      emoji: "none",
    });
    await expect(drawing).rejects.toThrow("🏡");
  });
});

describe("the context", () => {
  it("fails on a value that isn't one, and keeps the one it had", () => {
    const ctx = newContext();
    ctx.fillStyle = "#f00";
    expect(() => (ctx.fillStyle = "reddish")).toThrow("reddish");
    expect(ctx.fillStyle).toBe("#ff0000");
    expect(() => (ctx.filter = "blurry(2px)")).toThrow("blurry");
    expect(ctx.filter).toBe("none");
  });

  it("gives its matrix, and takes one that turns it in 3D", () => {
    const ctx = newContext();
    ctx.translate(10, 20);
    expect(ctx.getTransform()).toEqual(new DOMMatrix([1, 0, 0, 1, 10, 20]));
    const turned = new DOMMatrix().rotate(0, 60);
    ctx.setTransform(turned);
    ctx.fillRect(0, 0, 100, 100);
    expect(colorAt(ctx, 45, 50)[3]).toBe(255);
    expect(colorAt(ctx, 55, 50)[3]).toBe(0);
  });

  it("puts back what it was", () => {
    const ctx = newContext();
    ctx.save();
    ctx.lineWidth = 5;
    ctx.restore();
    expect(ctx.lineWidth).toBe(1);
    ctx.lineWidth = 5;
    ctx.fillRect(0, 0, 10, 10);
    ctx.reset();
    expect(ctx.lineWidth).toBe(1);
    expect(isBlank(ctx)).toBe(true);
  });

  it("draws another canvas as it is at that moment", () => {
    const [from, to] = [newContext(), newContext()];
    from.fillRect(0, 0, 100, 100);
    to.drawImage(from.canvas, 0, 0);
    from.reset();
    expect(colorAt(to, 50, 50)).toEqual([0, 0, 0, 255]);
  });
});

describe("encode", () => {
  it("makes files with the colours that were drawn", async () => {
    const ctx = newContext(20, 10);
    ctx.fillStyle = "#4080c0";
    ctx.fillRect(0, 0, 20, 10);

    for (const format of ["png", "jpeg"] as const) {
      const image = await loadImage(await ctx.canvas.encode(format));
      expect([image.width, image.height]).toEqual([20, 10]);
      const copy = newContext(20, 10);
      copy.drawImage(image, 0, 0);
      colorAt(copy, 10, 5).forEach((level, i) =>
        expect(Math.abs(level - [64, 128, 192, 255][i]!)).toBeLessThan(3),
      );
    }
    const qoi = await ctx.canvas.encode("qoi");
    expect(qoi.toString("latin1", 0, 4)).toBe("qoif");
    expect([qoi.readUInt32BE(4), qoi.readUInt32BE(8)]).toEqual([20, 10]);
  });

  it("has the canvas as it was when it was called", async () => {
    const ctx = newContext();
    ctx.fillRect(0, 0, 100, 100);
    const before = await ctx.canvas.encode("png");
    const encoding = ctx.canvas.encode("png");
    ctx.reset();
    expect(await encoding).toEqual(before);
  });
});

describe("findLargestUsableFontSize", () => {
  const box = { text: "A house by the sea", maxWidth: 300, maxHeight: 100 };

  it("fits text over several lines, or on one", async () => {
    const wrapped = findLargestUsableFontSize({ ...box, fonts });
    const style = { whiteSpace: "nowrap" };
    const single = findLargestUsableFontSize({ ...box, fonts, style });
    expect(wrapped).toBeGreaterThan(single);

    const ctx = newContext();
    ctx.font = `${single}px "${SANS}"`;
    expect(ctx.measureText(box.text).width).toBeLessThanOrEqual(300);
    ctx.font = `${single + 1}px "${SANS}"`;
    expect(ctx.measureText(box.text).width).toBeGreaterThan(300);
  });

  it("stays between the sizes it is given", () => {
    const small = { ...box, fonts, maxWidth: 5, minFontSize: 8 };
    expect(findLargestUsableFontSize(small)).toBe(8);
    const large = { ...box, fonts, maxFontSize: 12 };
    expect(findLargestUsableFontSize(large)).toBe(12);
  });
});
