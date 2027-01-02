import { Average, drawAverage } from "@effing/canvas-native";
import { PNG } from "pngjs";
import type { ReactElement, ReactNode, SVGProps } from "react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { decodeQoi } from "../../annie-player/src/qoi.ts";
import { SANS_FACES, fontData } from "../chrome-suite/fonts.ts";
import {
  DOMMatrix,
  ImageData,
  Path2D,
  createCanvas,
  findLargestUsableFontSize,
  loadFonts,
  loadImage,
  renderReactElement,
} from "./index.ts";
import type { CSSProperties, Fonts, MatrixInit } from "./index.ts";
import { layOut } from "./jsx/scene.ts";

const SQUARE = `data:image/svg+xml,${encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><rect width="10" height="10" fill="#00f"/></svg>`,
)}`;

const svgFile = (content: string) =>
  `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="50" height="50">${content}</svg>`,
  )}`;

/** A PNG of which only the start is there. */
const BROKEN_IMAGE = `data:image/png;base64,${PNG.sync
  .write(new PNG({ width: 50, height: 50 }))
  .subarray(0, 30)
  .toString("base64")}`;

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

  it("draws an empty box for a character that no font has", async () => {
    const [ctx, jsx] = [newContext(), newContext()];
    ctx.font = `50px "${SANS}"`;
    ctx.fillText("屋", 0, 50);
    const { width, ...ink } = ctx.measureText("屋");
    const [left, right] = [-ink.actualBoundingBoxLeft, width - 5];
    const middle = 50 - ink.actualBoundingBoxAscent / 2;
    expect(colorAt(ctx, left + 1, middle)[3]).toBeGreaterThan(200);
    expect(colorAt(ctx, width / 2, middle)[3]).toBe(0);
    expect(colorAt(ctx, right, middle)[3]).toBeGreaterThan(200);

    const style = { font: ctx.font, width: "fit-content" };
    await jsx.renderJsx(<div style={style}>屋</div>);
    expect(isBlank(jsx)).toBe(false);
  });

  it("draws nothing for a character that only takes space", () => {
    const ctx = newContext();
    ctx.fillText("\u2009\u200b\u2060\u3000\u202f\ufe0f", 0, 50);
    expect(isBlank(ctx)).toBe(true);
  });

  it("draws a letter and an accent after it as the one that a font has", async () => {
    const src = fontData(SANS_FACES[0]!);
    const fonts = await loadFonts([
      { family: "Letters", src, unicodeRange: "U+0-7F" },
      { family: "Accents", src, unicodeRange: "U+80-FF" },
    ]);
    const draw = async (text: string) => {
      const ctx = createCanvas(200, 100, { fonts }).getContext("2d");
      ctx.font = "20px Letters";
      ctx.fillText(text, 0, 50);
      await ctx.renderJsx(<p style={{ font: ctx.font }}>{text}</p>);
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100">
        <text y="50">${text}</text>
      </svg>`;
      ctx.drawImage(await loadImage(Buffer.from(svg)), 100, 0);
      return ctx.getImageData(0, 0, 200, 100).data;
    };
    expect(await draw("cafe\u0301")).toEqual(await draw("caf\u00e9"));
    expect(await draw("q\u0301")).not.toEqual(await draw("q"));
  });

  it("measures an emoji that no font has as the picture that JSX has for it", async () => {
    const svg = await fetch(SQUARE).then((response) => response.text());
    vi.stubGlobal("fetch", async () => new Response(svg));
    const ctx = newContext(200);
    ctx.font = `50px "${SANS}"`;
    const { width, actualBoundingBoxRight: right } = ctx.measureText("Hi 🏰");
    expect(width - ctx.measureText("Hi ").width).toBeCloseTo(1.15 * 50);

    const style = { font: ctx.font };
    await ctx.renderJsx(<div style={style}>Hi 🏰</div>);
    expect(colorAt(ctx, right - 3, 30)).toEqual([0, 0, 255, 255]);
    expect(colorAt(ctx, right + 1, 30)[3]).toBe(0);
  });

  it("fails on text without any fonts", () => {
    const ctx = createCanvas(100, 100).getContext("2d");
    expect(() => ctx.fillText("Hi", 0, 50)).toThrow("There is no font");
  });

  it("knows how high its first font is, whatever text it measures", () => {
    const ctx = newContext();
    ctx.font = "100px sans-serif";
    const { width, fontBoundingBoxAscent, emHeightAscent } =
      ctx.measureText("");
    expect(width).toBe(0);
    expect(fontBoundingBoxAscent).toBeGreaterThan(80);
    expect(ctx.measureText("Hi")).toMatchObject({
      fontBoundingBoxAscent,
      emHeightAscent,
    });
  });

  it.each([
    [{ weight: "heavy" }, "weight"],
    [{ weight: 0 }, "weight"],
    [{ style: "slanted" }, "style"],
    [{ unicodeRange: "U+110000" }, "unicodeRange"],
    [{ unicodeRange: "U+0-1000000" }, "unicodeRange"],
  ])("fails on %o, naming the font", async (descriptor, name) => {
    const src = fontData(SANS_FACES[0]!);
    const loading = loadFonts([{ family: "House", src, ...descriptor }]);
    await expect(loading).rejects.toThrow(name);
    await expect(loading).rejects.toThrow("House");
  });

  it("fails on a file that isn't a font, or only a part of one", async () => {
    const src = fontData(SANS_FACES[0]!);
    for (const bad of [new Uint8Array(100), src.subarray(0, 3000)]) {
      const loading = loadFonts([{ family: "Bad", src: bad }]);
      await expect(loading).rejects.toThrow('the file of the font "Bad"');
    }
  });

  it("only takes text styles that say all there is to know", () => {
    const ctx = newContext();
    ctx.font = "20px sans-serif";
    const fonts = ["inherit", "20px var(--x)", "2em A", "20px A !important"];
    for (const font of fonts) {
      expect(() => (ctx.font = font)).toThrow("font of a context");
    }
    expect(() => (ctx.letterSpacing = "10%")).toThrow("letterSpacing");
    expect(() => (ctx.direction = "RTL" as "rtl")).toThrow("ltr, rtl");
    expect(ctx.font).toBe("20px sans-serif");
  });

  it("has the caps of the font until they are set by themselves", () => {
    const ctx = newContext();
    ctx.font = "20px sans-serif";
    const { width } = ctx.measureText("Abc");
    ctx.font = "small-caps 20px sans-serif";
    expect(ctx.fontVariantCaps).toBe("small-caps");
    expect(ctx.measureText("Abc").width).not.toBe(width);
    ctx.fontVariantCaps = "normal";
    expect(ctx.measureText("Abc").width).toBe(width);
  });
});

describe("images", () => {
  it("names the image that it can't read", async () => {
    await expect(loadImage("./nowhere.png")).rejects.toThrow(
      "Can't get ./nowhere.png: ENOENT",
    );
    const text = "data:text/plain,hello";
    await expect(loadImage(text)).rejects.toThrow(`Can't read ${text}`);
  });

  it("leaves the canvas as it is under what a file lacks", async () => {
    const photo = newContext();
    photo.fillRect(0, 0, 100, 100);
    const file = await photo.canvas.encode("jpeg");
    const ctx = newContext();
    ctx.fillStyle = "#f00";
    ctx.fillRect(0, 0, 100, 100);
    ctx.drawImage(await loadImage(file.subarray(0, -8)), 0, 0);
    expect(colorAt(ctx, 50, 5)).toEqual([0, 0, 0, 255]);
    expect(colorAt(ctx, 50, 95)).toEqual([255, 0, 0, 255]);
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
    await ctx.renderJsx(image, { imageCache });
    await newContext().renderJsx(image, { imageCache });
    expect(fetchSquare).toHaveBeenCalledTimes(1);
    expect(colorAt(ctx, 5, 5)).toEqual([0, 0, 255, 255]);
  });

  it("tries again after an image that didn't load", async () => {
    const svg = await fetch(SQUARE).then((response) => response.text());
    const fetchSquare = vi
      .fn(async () => new Response(svg))
      .mockResolvedValueOnce(new Response(null, { status: 500 }));
    vi.stubGlobal("fetch", fetchSquare);
    const imageCache = new Map();
    const image = <img src="https://example.com/square.svg" />;

    const ctx = newContext();
    const drawing = ctx.renderJsx(image, { imageCache });
    await expect(drawing).rejects.toThrow("500");
    await ctx.renderJsx(image, { imageCache });
    expect(colorAt(ctx, 5, 5)).toEqual([0, 0, 255, 255]);
  });

  it("draws a character in an SVG that no font has as an empty box", async () => {
    const image = svgFile('<text y="40" font-size="40">屋</text>');
    const [ctx, jsx] = [newContext(), newContext()];
    ctx.drawImage(await loadImage(image), 0, 0);
    expect(isBlank(ctx)).toBe(false);
    await jsx.renderJsx(<img src={image} style={{ width: 50 }} />);
    expect(isBlank(jsx)).toBe(false);
  });

  it("fails on text in an SVG in a font that isn't there", async () => {
    const image = svgFile('<text y="40" font-family="Helvetica">H</text>');
    const ctx = newContext();
    const loaded = await loadImage(image);
    expect(() => ctx.drawImage(loaded, 0, 0)).toThrow("Helvetica");
    const drawing = ctx.renderJsx(<img src={image} />);
    await expect(drawing).rejects.toThrow("Helvetica");
    expect(isBlank(ctx)).toBe(true);
  });
});

describe("JSX", () => {
  it.each([
    ["a style that doesn't exist", { colour: "red" }, "colour"],
    ["a value that isn't one", { color: "reddish" }, "reddish"],
    ["a filter that isn't there", { filter: "url(#blur)" }, "#blur"],
    ["a font that isn't there", { fontFamily: "Helvetica" }, "Helvetica"],
    ["a prefixed one too", { WebkitUserMode: "none" }, "WebkitUserMode"],
    ["a number that isn't one", { width: NaN }, "width: NaN"],
  ])("fails on %s", async (_, style, message) => {
    const ctx = newContext();
    const text = <p style={style as object}>Hi</p>;
    await expect(ctx.renderJsx(text)).rejects.toThrow(message);
    expect(isBlank(ctx)).toBe(true);
  });

  it("goes under what is set on the context", async () => {
    const ctx = newContext();
    ctx.translate(50, 0);
    ctx.globalAlpha = 0.5;
    const box = <div style={{ height: 10, background: "#f00" }} />;
    await ctx.renderJsx(box);
    expect(colorAt(ctx, 40, 5)).toEqual([0, 0, 0, 0]);
    expect(colorAt(ctx, 60, 5)).toEqual([255, 0, 0, 128]);
  });

  it("doesn't cut what a filter is on", async () => {
    const accents = `Z${"\u0301".repeat(20)}g${"\u0323".repeat(20)}`;
    const style = { position: "absolute", left: 40, top: 140 } as const;
    const rows = async (filter?: string) => {
      const ctx = newContext(100, 300);
      const text = <p style={{ ...style, filter }}>{accents}</p>;
      await ctx.renderJsx(text);
      const { data } = ctx.getImageData(0, 0, 100, 300);
      const inked = Array.from({ length: 300 }, (_, y) =>
        data.subarray(400 * y, 400 * (y + 1)).some((level) => level > 0),
      );
      return [inked.indexOf(true), inked.lastIndexOf(true)];
    };
    const [top, bottom] = await rows();
    expect(bottom! - top!).toBeGreaterThan(80);
    expect(await rows("invert(1)")).toEqual([top, bottom]);
  });

  it("filters an SVG as far as it draws outside its own box", async () => {
    const ctx = newContext();
    const src = `data:image/svg+xml,${encodeURIComponent(
      `<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><rect x="-20" width="50" height="10"/></svg>`,
    )}`;
    const style = { width: 100, height: 20, borderRadius: 4 } as const;
    await ctx.renderJsx(
      <div style={{ filter: "invert(1)" }}>
        <img src={src} style={{ ...style, objectFit: "contain" }} />
      </div>,
    );
    expect(colorAt(ctx, 10, 10)).toEqual([255, 255, 255, 255]);
  });

  it("filters a filtered backdrop as far as it reaches", async () => {
    const ctx = newContext();
    const at = { position: "absolute", left: 0, top: 0 } as const;
    await ctx.renderJsx(
      <div style={{ filter: "invert(1)" }}>
        <div style={{ ...at, width: 20, height: 20, background: "#0ff" }} />
        <div
          style={{ ...at, width: 80, height: 80, backdropFilter: "blur(8px)" }}
        />
      </div>,
    );
    expect(colorAt(ctx, 26, 10)[3]).toBeGreaterThan(20);
  });

  it("draws photos that are in the elements themselves", async () => {
    const pixels = Uint8ClampedArray.from({ length: 40_000 }, (_, i) =>
      i % 4 === 3 ? 255 : (i * i) % 251,
    );
    const photo = newContext();
    photo.putImageData(new ImageData(pixels, 100, 100), 0, 0);
    const url = `data:image/png;base64,${(await photo.canvas.encode("png")).toString("base64")}`;
    const size = { width: 100, height: 100 };
    const elements = {
      image: <img src={url} style={size} />,
      backgroundImage: (
        <div style={{ ...size, backgroundImage: `url("${url}")` }} />
      ),
      backgrounds: (
        <div style={{ ...size, background: `url(${url}), url(${url})` }} />
      ),
      svg: (
        <svg {...size}>
          <image href={url} {...size} />
        </svg>
      ),
      svgImage: (
        <img
          src={`data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' width='100' height='100'><image href='${url}' width='100' height='100'/></svg>`}
        />
      ),
      wrapped: <img src={url.replaceAll(/.{76}/g, "$&\n")} style={size} />,
    };
    for (const [name, element] of Object.entries(elements)) {
      const ctx = newContext();
      await ctx.renderJsx(element);
      const { data } = ctx.getImageData(0, 0, 100, 100);
      expect(Buffer.from(data).equals(Buffer.from(pixels)), name).toBe(true);
    }
  });

  it("lays out in the size it is given", async () => {
    const ctx = newContext();
    const half = (
      <div style={{ width: "50%", height: 9, background: "#f00" }} />
    );
    await ctx.renderJsx(half, { width: 40 });
    expect(colorAt(ctx, 19, 5)).toEqual([255, 0, 0, 255]);
    expect(colorAt(ctx, 20, 5)).toEqual([0, 0, 0, 0]);
  });

  it("fails on a clip path of an SVG in the style of a box", async () => {
    const style = { clipPath: "url(#star)" };
    for (const Box of ["div", "svg"] as const) {
      const drawing = newContext().renderJsx(<Box style={style} />);
      await expect(drawing).rejects.toThrow("#star");
    }
  });

  it("fails on a clip path of a kind that it doesn't have", async () => {
    for (const clipPath of ["xywh(0 0 5px 5px)", "border-box"]) {
      const drawing = newContext().renderJsx(<div style={{ clipPath }} />);
      await expect(drawing).rejects.toThrow(clipPath);
    }
  });

  it("fails on a size that isn't one", async () => {
    for (const width of [NaN, 0, Infinity]) {
      const drawing = newContext().renderJsx(<p />, { width });
      await expect(drawing).rejects.toThrow(`${width} by 100`);
    }
  });

  it("draws an emoji that no font has as a picture", async () => {
    const svg = await fetch(SQUARE).then((response) => response.text());
    const fetchEmoji = vi.fn(async (_: string) => new Response(svg));
    vi.stubGlobal("fetch", fetchEmoji);
    const ctx = newContext();
    await ctx.renderJsx(<div style={{ fontSize: 50 }}>🏡</div>);
    expect(fetchEmoji.mock.calls[0]![0]).toContain("twemoji");
    expect(colorAt(ctx, 25, 30)).toEqual([0, 0, 255, 255]);
  });

  it("draws a symbol that its font has as an emoji only when it asks for one", async () => {
    const svg = await fetch(SQUARE).then((response) => response.text());
    const fetchEmoji = vi.fn(async (_: string) => new Response(svg));
    vi.stubGlobal("fetch", fetchEmoji);
    const draw = (text: string, emoji?: "none") =>
      newContext().renderJsx(<p>{text}</p>, { emoji });

    await draw("© ©\u{FE0E}");
    await draw("©\u{FE0F}", "none");
    expect(fetchEmoji).not.toHaveBeenCalled();
    await draw("©\u{FE0F}");
    expect(fetchEmoji.mock.calls[0]![0]).toContain("a9.svg");
    await draw("1\u{20E3}");
    expect(fetchEmoji.mock.calls[1]![0]).toContain("31-20e3.svg");
  });

  it("draws the first person of a family that is cut after the joiner", async () => {
    const svg = await fetch(SQUARE).then((response) => response.text());
    const fetchEmoji = vi.fn(async (_: string) => new Response(svg));
    vi.stubGlobal("fetch", fetchEmoji);
    const cut = "👨‍👩‍👧".slice(0, 3);
    await newContext().renderJsx(<p>{cut}</p>);
    expect(fetchEmoji.mock.calls[0]![0]).toContain("/1f468.svg");
  });

  it("takes no letter for a keycap", async () => {
    const fetchEmoji = vi.fn();
    vi.stubGlobal("fetch", fetchEmoji);
    await newContext().renderJsx(<p>{"A\u{20E3}"}</p>);
    expect(fetchEmoji).not.toHaveBeenCalled();
  });

  it("blurs what is behind a box as much as the box is far away", async () => {
    const draw = async (matrix: DOMMatrix) => {
      const ctx = newContext();
      for (let x = 0; x < 100; x += 10) ctx.fillRect(x, 0, 5, 100);
      ctx.transform(matrix.rotate(20));
      const style = { height: 80, backdropFilter: "blur(4px)" };
      await ctx.renderJsx(<div style={style} />);
      return ctx.getImageData(0, 0, 100, 100).data;
    };
    const far = new DOMMatrix();
    far.m44 = 2;
    expect(await draw(far)).toEqual(await draw(new DOMMatrix().scale(0.5)));
  });

  it.each([
    ["", {}],
    [
      " and all is filtered",
      { transform: "rotate(5deg)", filter: "blur(0.01px)" },
    ],
  ])(
    "leaves no seam in a box that others in its space cut%s",
    async (_, style) => {
      const box = { position: "absolute", width: 80, height: 80 } as const;
      const cutters = [
        "rotate3d(1, 4, 0, 60deg)",
        "rotate3d(3, 1, 0, 50deg)",
        "rotate3d(-2, 1, 0, 40deg)",
        "rotate3d(1, 1, 0, 70deg)",
      ];
      const draw = async (cutters: string[]) => {
        const ctx = newContext();
        await ctx.renderJsx(
          <div style={style}>
            <div style={{ transformStyle: "preserve-3d", height: 100 }}>
              {cutters.map((transform) => (
                <div key={transform} style={{ ...box, transform }}>
                  <div
                    style={{ height: 80, background: "rgba(0, 0, 0, 0.002)" }}
                  />
                </div>
              ))}
              <div
                style={{
                  ...box,
                  background: "rgba(255, 0, 0, 0.5)",
                  transform: "translateZ(0)",
                }}
              />
            </div>
          </div>,
        );
        return ctx.getImageData(12, 12, 60, 60).data;
      };
      const whole = await draw([]);
      const cut = await draw(cutters);
      // The others can be seen a little.
      expect(
        Math.max(...cut.map((it, i) => Math.abs(it - whole[i]!))),
      ).toBeLessThan(9);
    },
  );

  it("draws an empty box for an emoji when it may not be a picture", async () => {
    const fetchEmoji = vi.fn();
    vi.stubGlobal("fetch", fetchEmoji);
    const ctx = newContext();
    await ctx.renderJsx(<p>🏡</p>, { emoji: "none" });
    expect(fetchEmoji).not.toHaveBeenCalled();
    expect(isBlank(ctx)).toBe(false);
  });

  it("says so when elements are nested too deep", async () => {
    const nested = (depth: number): ReactElement =>
      depth === 0 ? <b>Hi</b> : <div>{nested(depth - 1)}</div>;
    const ctx = newContext();
    await ctx.renderJsx(nested(50));
    expect(isBlank(ctx)).toBe(false);
    await expect(ctx.renderJsx(nested(1000))).rejects.toThrow("deep");
  });

  it.each([
    ["that isn't all there", BROKEN_IMAGE],
    ["that it would have to load", "https://example.com/a.png"],
  ])("fails on an image in an SVG %s", async (_, href) => {
    const size = { width: 50, height: 50 };
    const inline = (
      <svg {...size}>
        <image href={href} {...size} />
      </svg>
    );
    const file = svgFile(`<image href="${href}" width="50" height="50"/>`);
    const filter = svgFile(
      `<filter id="f"><feImage xlink:href="${href}"/></filter>`,
    );
    const message = `Can't read an image in an SVG`;
    for (const svg of [
      inline,
      <img key="1" src={file} />,
      <img key="2" src={filter} />,
    ]) {
      const ctx = newContext();
      await expect(ctx.renderJsx(svg)).rejects.toThrow(message);
      expect(isBlank(ctx)).toBe(true);
    }
    const nested = svgFile(`<image href="${file}"/>`);
    await expect(loadImage(nested)).rejects.toThrow(message);
  });

  it("takes an option that is undefined for one that is left out", async () => {
    const ctx = newContext();
    const full = (
      <div style={{ width: "100%", height: 9, background: "red" }} />
    );
    await ctx.renderJsx(full, { width: undefined, emoji: undefined });
    expect(colorAt(ctx, 99, 5)).toEqual([255, 0, 0, 255]);
  });

  it("comes after what is drawn before it is awaited", async () => {
    const ctx = newContext();
    const drawing = ctx.renderJsx(
      <div style={{ height: 9, background: "red" }} />,
    );
    ctx.fillRect(0, 0, 100, 100);
    await drawing;
    expect(colorAt(ctx, 50, 5)).toEqual([255, 0, 0, 255]);
  });

  it("is still drawn by the function that it was", async () => {
    const [ctx, before] = [newContext(), newContext()];
    const element = <p style={{ width: "100%" }}>Hi</p>;
    await ctx.renderJsx(element, { width: 50 });
    await renderReactElement(before, element, { width: 50 });
    const [picture, same] = [ctx, before].map(({ canvas }) =>
      canvas.encode("qoi"),
    );
    expect(await same).toEqual(await picture);
    expect(isBlank(ctx)).toBe(false);
  });
});

describe("renderAverage", () => {
  const fill = (ctx: Context, color: string, ...rect: number[]) => {
    ctx.fillStyle = color;
    ctx.fillRect(...(rect as [number, number, number, number]));
  };

  it("draws the average, without dark edges around what is transparent", async () => {
    const ctx = newContext();
    await ctx.renderAverage(4, (ctx, i) => {
      fill(ctx, "#f80", 20 * i, 0, 40, 100);
    });
    const colors = [10, 30, 50, 90].map((x) => colorAt(ctx, x, 50));
    for (const [i, n] of [1, 2, 2, 1].entries()) {
      expect(Math.abs(colors[i]![3]! - (n / 4) * 255)).toBeLessThan(1);
    }
    for (const [red, green, blue] of colors) {
      expect(red).toBe(255);
      expect(Math.abs(green! - 136)).toBeLessThan(4);
      expect(blue).toBe(0);
    }
  });

  it("gives each drawing its number, and a clean canvas with only the matrix", async () => {
    const ctx = newContext();
    ctx.scale(2, 2);
    ctx.globalAlpha = 0.5;
    ctx.fillStyle = "red";
    fill(ctx, "red", 0, 0, 50, 50);
    const seen: unknown[] = [];
    await ctx.renderAverage(3, async (layer, i) => {
      await Promise.resolve();
      expect(layer).not.toBe(ctx);
      expect(isBlank(layer)).toBe(true);
      const { a, d } = layer.getTransform();
      seen.push([i, a, d, layer.globalAlpha, layer.fillStyle]);
      layer.save();
      layer.rotate(1);
      layer.globalAlpha = 0.1;
      layer.beginPath();
      layer.rect(0, 0, 1, 1);
      layer.clip();
      fill(layer, "blue", 0, 0, 50, 50);
    });
    expect(seen).toEqual([0, 1, 2].map((i) => [i, 2, 2, 1, "#000000"]));
    expect([ctx.globalAlpha, ctx.fillStyle]).toEqual([0.5, "#ff0000"]);
    expect(ctx.getTransform().a).toBe(2);
  });

  it("goes on the canvas once, under what is set there", async () => {
    const draw = (ctx: Context) => {
      fill(ctx, "#fff", 0, 0, 100, 100);
      ctx.beginPath();
      ctx.rect(0, 0, 80, 100);
      ctx.clip();
      ctx.translate(30, 0);
      ctx.globalAlpha = 0.5;
      ctx.globalCompositeOperation = "multiply";
      ctx.shadowColor = "#0f0";
      ctx.shadowOffsetY = 40;
    };
    const [average, image] = [newContext(), newContext()];
    draw(average);
    await average.renderAverage(5, (ctx) => fill(ctx, "#f00", 0, 0, 100, 50));

    const layer = newContext();
    fill(layer, "#f00", 30, 0, 100, 50);
    draw(image);
    image.translate(-30, 0);
    image.drawImage(layer.canvas, 0, 0);
    const pixels = (ctx: Context) => ctx.getImageData(0, 0, 100, 100).data;
    expect(pixels(average)).toEqual(pixels(image));
  });

  it("keeps what is the same in every drawing exactly as it is", async () => {
    const draw = async (ctx: Context) => {
      const background = "linear-gradient(45deg, #123, rgb(250 200 90 / 0.3))";
      const style = { width: 100, height: 100, fontSize: 30, background };
      await ctx.renderJsx(<div style={style}>House</div>);
    };
    const [average, plain] = [newContext(), newContext()];
    await average.renderAverage(7, draw);
    await draw(plain);
    const pixels = (ctx: Context) => ctx.getImageData(0, 0, 100, 100).data;
    expect(pixels(average)).toEqual(pixels(plain));
  });

  it("has no bands in a soft gradient, and is the same every time", async () => {
    const draw = async () => {
      const ctx = newContext();
      // A level apart, so the average is 100 and a quarter.
      await ctx.renderAverage(4, (ctx, i) => {
        const level = i === 0 ? 101 : 100;
        fill(ctx, `rgb(${level} ${level} ${level})`, 0, 0, 100, 100);
      });
      return ctx.getImageData(0, 0, 100, 100).data;
    };
    const pixels = await draw();
    const reds = pixels.filter((_, i) => i % 4 === 0);
    expect(new Set(reds)).toEqual(new Set([100, 101]));
    // Everywhere, not only on the whole.
    for (let x = 0; x < 100; x += 10) {
      let sum = 0;
      for (let i = 0; i < 100; i++) {
        sum += reds[100 * (i % 10) + x + Math.floor(i / 10)]! - 100;
      }
      expect(Math.abs(sum - 25)).toBeLessThan(5);
    }
    // No pixel gets a tint.
    expect(pixels.every((n, i) => i % 4 === 3 || n === reds[i >> 2])).toBe(
      true,
    );
    expect(await draw()).toEqual(pixels);
  });

  it("adds up any number of drawings", async () => {
    const ctx = newContext(2, 2);
    await ctx.renderAverage(70_000, (ctx) => fill(ctx, "#fff", 0, 0, 2, 2));
    expect(colorAt(ctx, 1, 1)).toEqual([255, 255, 255, 255]);
  });

  it("can have an average in every drawing", async () => {
    const ctx = newContext();
    ctx.translate(10, 0);
    await ctx.renderAverage(2, async (ctx, i) => {
      await ctx.renderAverage(2, (ctx, j) => {
        fill(ctx, "#00f", 20 * (2 * i + j), 0, 20, 100);
      });
    });
    const alphas = [5, 20, 40, 60, 80, 95].map((x) => colorAt(ctx, x, 50)[3]);
    expect(alphas[0]).toBe(0);
    for (const alpha of alphas.slice(1, 5)) {
      expect(Math.abs(alpha! - 255 / 4)).toBeLessThan(1);
    }
    expect(alphas[5]).toBe(0);
  });

  // What is drawn is only noted down, until something asks for the pixels. From then on it goes on
  // the canvas right away.
  const drawnAtOnce = (ctx: Context) => ctx.getImageData(0, 0, 1, 1);
  const pixels = (ctx: Context) => ctx.getImageData(0, 0, 100, 100).data;

  /** A card with round corners, and a hole. */
  const card = newContext(200, 120);
  card.fillStyle = "teal";
  card.beginPath();
  card.roundRect(0, 0, 200, 120, 30);
  card.fill();
  card.clearRect(120, 50, 10, 10);
  // So that it isn't new to the drawings below, which don't look through what is.
  newContext().drawImage(card.canvas, 0, 0);

  const stripes = newContext(140, 64);
  for (let x = 0; x < 140; x++)
    fill(stripes, x % 2 ? "#fff" : "#000", x, 0, 1, 64);

  const inPerspective = (ctx: Context, turn: number) => {
    const camera = new DOMMatrix();
    camera.m34 = -1 / 200;
    ctx.translate(50, 50);
    ctx.transform(camera);
    ctx.transform(new DOMMatrix().rotate(20, turn));
  };
  const drawings: Record<string, (ctx: Context, i: number) => unknown> = {
    "pictures over each other, in perspective": (ctx, i) => {
      fill(ctx, "#fff", 0, 0, 100, 100);
      for (let n = 0; n < 4; n++) {
        ctx.save();
        inPerspective(ctx, 10 * n + i);
        ctx.drawImage(card.canvas, -90, -60 + 5 * n);
        ctx.restore();
      }
    },
    "something under a clip over all": (ctx, i) => {
      fill(ctx, "red", 0, 0, 100, 100);
      ctx.save();
      ctx.beginPath();
      ctx.arc(50, 50, 40 + i, 0, 2 * Math.PI);
      ctx.clip();
      fill(ctx, "blue", 0, 0, 100, 100);
      ctx.restore();
      ctx.beginPath();
      ctx.rect(10.5, 20, 60, 70);
      ctx.clip();
      fill(ctx, "lime", 0, 0, 100, 100);
    },
    "under a clip that is hidden all around": (ctx, i) => {
      fill(ctx, "red", 0, 0, 100, 100);
      ctx.save();
      ctx.beginPath();
      ctx.rect(32, 32, 32, 32);
      ctx.clip();
      fill(ctx, "blue", 0, 0, 100, 100);
      fill(ctx, `rgb(255 255 0 / ${0.1 * i})`, 0, 0, 100, 100);
      ctx.restore();
      fill(ctx, "lime", 0, 0, 96, 32);
      fill(ctx, "lime", 0, 32, 32, 32);
      fill(ctx, "lime", 64, 32, 32, 32);
      fill(ctx, "lime", 0, 64, 96, 32);
    },
    "pictures at another size, behind something": (ctx, i) => {
      fill(ctx, "#fff", 0, 0, 100, 100);
      ctx.drawImage(stripes.canvas, 1.3, 2.7, 97, 45);
      ctx.fillStyle = ctx.createPattern(stripes.canvas, "repeat");
      ctx.setTransform(0.7, 0, 0, 0.7, 1.3, 50);
      ctx.fillRect(0, 0, 130, 60);
      ctx.resetTransform();
      const matrix = new DOMMatrix();
      matrix.m44 = 2;
      ctx.setTransform(matrix);
      ctx.drawImage(stripes.canvas, 3, 150, 190, 100);
      ctx.resetTransform();
      fill(ctx, "red", 30.5, 0, 35, 100 + i);
    },
    "something under a larger picture that is smoothed well": (ctx, i) => {
      fill(ctx, "green", 0, 0, 100, 100);
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(stripes.canvas, i, 0, 182, 101);
    },
    "nothing, now and then": (ctx, i) => {
      if (i % 2) fill(ctx, "red", 0, 0, 50, 50);
    },
    "what shines through": (ctx, i) => {
      fill(ctx, "red", 0, 0, 100, 100);
      ctx.globalAlpha = 0.5;
      fill(ctx, "blue", i, 0, 100, 100);
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = "multiply";
      fill(ctx, "yellow", 0, i, 100, 50);
      ctx.globalCompositeOperation = "destination-in";
      fill(ctx, "#000", 20, 0, 50, 100);
    },
    "a filter that reads what is hidden later": async (ctx, i) => {
      fill(ctx, "red", 0, 0, 50, 100);
      fill(ctx, "blue", 50, 0, 50, 100);
      const style = { width: 100, height: 100, backdropFilter: "blur(9px)" };
      await ctx.renderJsx(<div style={style} />);
      fill(ctx, "lime", 0, 0, 40, 100);
      ctx.filter = "blur(4px)";
      fill(ctx, "#000", 60 + i, 20, 90, 30);
    },
    "JSX on layers": (ctx, i) =>
      ctx.renderJsx(
        <div style={{ width: 100, height: 100, background: "#135" }}>
          <div style={{ opacity: 0.5, translate: `${i}px 9px` }}>
            <div style={{ width: 60, height: 60, background: "#fff" }}>Ab</div>
          </div>
        </div>,
      ),
    "a canvas that is drawn anew each time": (() => {
      const other = newContext(60, 60);
      return (ctx: Context, i: number) => {
        for (const color of ["red", "blue"]) {
          other.reset();
          fill(other, color, 5 * i, 0, 30, 60);
          ctx.drawImage(other.canvas, color === "red" ? 0 : 30, 0);
        }
      };
    })(),
    "itself, and states that stay open": (ctx, i) => {
      ctx.translate(i, 0);
      ctx.save();
      fill(ctx, "red", 0, 0, 20, 20);
      ctx.scale(0.5, 0.5);
      ctx.drawImage(ctx.canvas, 60, 60);
      fill(ctx, "blue", 0, 100, 50, 50);
      ctx.restore();
      fill(ctx, "lime", 80, 80, 10, 10);
    },
  };

  it.each(Object.entries(drawings))(
    "draws %s as it would without the average",
    async (_, draw) => {
      const [average, plain] = [newContext(), newContext()];
      await average.renderAverage(5, draw);
      await plain.renderAverage(5, async (ctx, i) => {
        drawnAtOnce(ctx);
        await draw(ctx, i);
      });
      expect(pixels(average)).toEqual(pixels(plain));
      expect(isBlank(average)).toBe(false);
    },
  );

  it("can make several at once", async () => {
    const draw = drawings["JSX on layers"]!;
    const alone = newContext();
    await alone.renderAverage(20, draw);
    const all = await Promise.all(
      Array.from({ length: 12 }, async () => {
        const ctx = newContext();
        await ctx.renderAverage(20, draw);
        return pixels(ctx);
      }),
    );
    for (const each of all) expect(each).toEqual(pixels(alone));
  });

  it("doesn't keep everything that a drawing draws in memory", async () => {
    const [ctx, other] = [newContext(), newContext(1000, 1000)];
    const before = process.memoryUsage.rss();
    let most = 0;
    await ctx.renderAverage(2, (ctx) => {
      // Each of these pictures takes 4 MB once the other canvas changes.
      for (let i = 0; i < 100; i++) {
        fill(other, `hsl(${i} 50% 50%)`, 0, 0, 1000, 1000);
        ctx.drawImage(other.canvas, 0, 0, 100, 100);
      }
      most = Math.max(most, process.memoryUsage.rss());
    });
    expect(most - before).toBeLessThan(200e6);
    expect(colorAt(ctx, 50, 50)[3]).toBe(255);
  });

  it("works with an older JavaScript half too", async () => {
    const [ctx, layer] = [newContext(), newContext()];
    const average = new Average(100, 100);
    for (let i = 0; i < 2; i++) {
      layer.reset();
      fill(layer, "#fff", 0, 0, 50 + 50 * i, 100);
      average.add(layer);
    }
    drawAverage(ctx, average);
    expect(colorAt(ctx, 20, 20)).toEqual([255, 255, 255, 255]);
    expect(Math.abs(colorAt(ctx, 80, 20)[3]! - 127.5)).toBeLessThan(1);
  });

  it("fails on an average of nothing, also in the addon itself", () => {
    const average = new Average(100, 100);
    expect(() => drawAverage(newContext(), average)).toThrow("0 canvases");
  });

  it("draws nothing when a drawing fails", async () => {
    const ctx = newContext();
    const failing = ctx.renderAverage(3, async (ctx, i) => {
      fill(ctx, "#f00", 0, 0, 100, 100);
      if (i === 2) await ctx.renderJsx(<img src="./nowhere.png" />);
    });
    await expect(failing).rejects.toThrow("nowhere.png");
    expect(isBlank(ctx)).toBe(true);
  });

  it.each([0, -1, 2.5, 2 ** 24 + 1, NaN, Infinity, "8", undefined])(
    "fails on %o samples",
    async (samples) => {
      const rendering = newContext().renderAverage(samples as number, () => {});
      await expect(rendering).rejects.toThrow("number of samples");
    },
  );
});

describe("speed", () => {
  // Without a clip, which would keep any layer small.
  const shape = (props: SVGProps<SVGRectElement>) => (
    <svg width={30} height={30} style={{ overflow: "visible" }}>
      <filter id="blur">
        <feGaussianBlur stdDeviation={2} />
      </filter>
      <mask id="half">
        <rect width={30} height={15} fill="#fff" />
      </mask>
      <rect width={20} height={20} fill="#f00" {...props} />
    </svg>
  );
  const box = (style: CSSProperties, children?: ReactNode) => (
    <div style={{ width: 30, height: 30, ...style }}>{children}</div>
  );
  const gradient = "linear-gradient(#f00, #00f)";

  // A layer that is as large as the canvas takes far longer than the little that is drawn on it.
  it.each([
    ["opacity in an SVG", shape({ opacity: 0.5 })],
    ["a blend mode in an SVG", shape({ style: { mixBlendMode: "screen" } })],
    ["isolation in an SVG", shape({ style: { isolation: "isolate" } })],
    ["a mask in an SVG", shape({ mask: "url(#half)" })],
    ["a filter in an SVG", shape({ filter: "url(#blur)" })],
    ["opacity", box({ opacity: 0.5, background: "#f00" })],
    ["opacity around an SVG", box({ opacity: 0.5 }, shape({}))],
    [
      "opacity around a filter",
      box({ opacity: 0.5 }, box({ filter: "blur(2px)", background: "#f00" })),
    ],
    [
      "opacity around what is cut off",
      box(
        { opacity: 0.5, overflow: "hidden" },
        <div style={{ width: 5000, height: 5000, background: "#f00" }} />,
      ),
    ],
    ["a mask", box({ background: "#f00", maskImage: gradient })],
    [
      "a mask and a filter",
      box({ background: "#f00", maskImage: gradient, filter: "blur(2px)" }),
    ],
    ["a filter for what is below", box({ backdropFilter: "blur(2px)" })],
    [
      "a background with a blend mode",
      box({
        background: `${gradient}, #0f0`,
        backgroundBlendMode: "multiply",
      }),
    ],
    [
      "a background in the shape of the text",
      box(
        { background: gradient, backgroundClip: "text", color: "transparent" },
        "Text",
      ),
    ],
  ])("doesn't go by the size of the canvas for %s", async (_, element) => {
    const copies = Array.from({ length: 40 }, (_, i) => (
      <div key={i} style={{ position: "absolute", left: 5 * i, top: 5 * i }}>
        {element}
      </div>
    ));

    async function timeOn(size: number) {
      const ctx = newContext(size, size);
      const times = [];
      for (let i = 0; i < 4; i++) {
        const start = performance.now();
        await ctx.renderJsx(<div>{copies}</div>);
        times.push(performance.now() - start);
      }
      return Math.min(...times);
    }
    expect(await timeOn(3000)).toBeLessThan(5 * (await timeOn(300)));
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
    ctx.rect(0, 0, 5, 5);
    ctx.clip();
    ctx.reset();
    expect(ctx.lineWidth).toBe(1);
    expect(isBlank(ctx)).toBe(true);
    ctx.fillRect(0, 0, 100, 100);
    expect(colorAt(ctx, 50, 50)[3]).toBe(255);
  });

  it("draws another canvas as it is at that moment", () => {
    const [from, to] = [newContext(), newContext()];
    from.fillRect(0, 0, 100, 100);
    to.drawImage(from.canvas, 0, 0);
    from.reset();
    expect(colorAt(to, 50, 50)).toEqual([0, 0, 0, 255]);
  });

  it("draws and repeats a canvas on itself", () => {
    const ctx = newContext();
    ctx.fillRect(0, 0, 10, 10);
    ctx.drawImage(ctx.canvas, 50, 0);
    expect(colorAt(ctx, 55, 5)).toEqual([0, 0, 0, 255]);
    ctx.fillStyle = ctx.createPattern(ctx.canvas, "repeat");
    ctx.translate(0, 50);
    ctx.fillRect(0, 0, 100, 50);
    expect(colorAt(ctx, 5, 55)).toEqual([0, 0, 0, 255]);
    expect(colorAt(ctx, 20, 55)).toEqual([0, 0, 0, 0]);
  });

  it("takes a path or what was drawn last", () => {
    const ctx = newContext();
    const path = new Path2D("M 0 0 H 10 V 10 H 0 Z");
    ctx.rect(50, 0, 10, 10);
    expect(ctx.isPointInPath(path, 5, 5)).toBe(true);
    expect(ctx.isPointInPath(5, 5)).toBe(false);
    expect(ctx.isPointInPath(55, 5, "evenodd")).toBe(true);
    ctx.fill(path);
    expect(colorAt(ctx, 55, 5)[3]).toBe(0);
    ctx.fill("evenodd");
    expect(colorAt(ctx, 55, 5)[3]).toBe(255);
  });

  it("takes a matrix by the six names of a flat one", () => {
    const ctx = newContext();
    ctx.setTransform({ a: 2, e: 10 });
    expect(ctx.getTransform()).toEqual(new DOMMatrix([2, 0, 0, 1, 10, 0]));
    const path = new Path2D();
    path.addPath(new Path2D("M 0 0 H 10 V 10 H 0 Z"), { a: 2, e: 10 });
    ctx.resetTransform();
    expect(ctx.isPointInPath(path, 25, 5)).toBe(true);
  });

  it("keeps a path where it is when the canvas turns in 3D", () => {
    const ctx = newContext();
    ctx.rect(20, 20, 60, 60);
    ctx.save();
    ctx.setTransform(new DOMMatrix().rotate(0, 60));
    expect(ctx.isPointInPath(75, 50)).toBe(true);
    ctx.restore();
    ctx.fill();
    expect(colorAt(ctx, 75, 50)[3]).toBe(255);
  });

  it("goes all the way round, also backwards", () => {
    const ctx = newContext();
    ctx.arc(50, 50, 40, 0, 2 * Math.PI, true);
    ctx.fill();
    expect(colorAt(ctx, 50, 50)[3]).toBe(255);
  });

  it("takes a list of numbers for a matrix, and no CSS", () => {
    const ctx = newContext();
    ctx.setTransform([2, 0, 0, 2, 0, 0] as MatrixInit);
    expect(ctx.getTransform().a).toBe(2);
    const css = "scale(2)" as MatrixInit;
    expect(() => ctx.setTransform(css)).toThrow("not of CSS");
  });

  it("leaves the canvas alone when there is nothing to draw", () => {
    const ctx = newContext();
    ctx.fillRect(0, 0, 100, 100);
    ctx.globalCompositeOperation = "copy";
    ctx.fill();
    ctx.fillRect(5, 5, 0, 0);
    ctx.scale(0, 0);
    ctx.fillRect(5, 5, 10, 10);
    expect(colorAt(ctx, 50, 50)).toEqual([0, 0, 0, 255]);
  });

  it("refuses to draw what isn't a picture", () => {
    const pixels = new ImageData(1, 1);
    expect(() => newContext().drawImage(pixels, 0, 0)).toThrow("Only an image");
  });

  it("refuses a size that isn't one", () => {
    expect(() => createCanvas(0, 10)).toThrow("width of a canvas");
    expect(() => createCanvas(10, 1.5)).toThrow("1.5");
    expect(() => createCanvas(2 ** 32 + 10, 1)).toThrow("too large");
    const ctx = newContext();
    expect(() => ctx.createImageData(Infinity, 1)).toThrow("Infinity");
    expect(() => ctx.getImageData(0, 0, NaN, 1)).toThrow("NaN");
  });

  describe("on a plane that goes on behind the viewer", () => {
    // The ground, which fills all below the horizon, half way down. Near y = 6000 it is behind the
    // viewer. All numbers can be multiplied by the same number without a change to where things are.
    const ground = (times: number) => {
      const matrix = new DOMMatrix();
      [matrix.m11, matrix.m12] = [100 * times, 0];
      [matrix.m21, matrix.m22, matrix.m24] = [-50 * times, -50 * times, -times];
      [matrix.m41, matrix.m42] = [
        50 * 6000 * times,
        (50 * 6000 + 9000) * times,
      ];
      matrix.m44 = 6000 * times;
      return matrix;
    };
    const box = [-4000, 1000, 8000, 8000] as const;
    const size = { width: 8000, height: 8000, flexShrink: 0 };

    it.each<[string, (ctx: Context) => void | Promise<void>]>([
      ["fillRect", (ctx) => ctx.fillRect(...box)],
      [
        "drawImage",
        (ctx) => {
          const image = newContext();
          image.fillRect(0, 0, 100, 100);
          ctx.drawImage(image.canvas, ...box);
        },
      ],
      [
        "stroke",
        (ctx) => {
          ctx.lineWidth = 8000;
          ctx.beginPath();
          ctx.moveTo(-4000, 5000);
          ctx.lineTo(4000, 5000);
          ctx.stroke();
        },
      ],
      [
        "clip",
        (ctx) => {
          ctx.rect(...box);
          ctx.clip();
          ctx.resetTransform();
          ctx.fillRect(0, 0, 100, 100);
        },
      ],
      [
        "a shadow",
        (ctx) => {
          ctx.shadowColor = "#000";
          ctx.shadowOffsetX = 1;
          ctx.fillRect(...box);
        },
      ],
      [
        "renderJsx",
        (ctx) => {
          ctx.translate(-4000, 1000);
          const style = { ...size, background: "#000", opacity: 0.99 };
          return ctx.renderJsx(<div style={style} />);
        },
      ],
    ])("draws nothing above the horizon: %s", async (_, draw) => {
      for (const times of [1, 1000, 1 / 6000, 1e-9]) {
        const ctx = newContext();
        ctx.setTransform(ground(times));
        await draw(ctx);
        const heights = [1, 48, 52, 98];
        const opacities = heights.map((y) => colorAt(ctx, 50, y)[3]! > 250);
        expect(opacities, `${times} times`).toEqual([false, false, true, true]);
      }
    });

    it.each(["fillRect", "drawImage"])(
      "draws all of it when it is very large: %s",
      (call) => {
        for (const far of [1e5, 1e7, 1e9]) {
          const ctx = newContext();
          ctx.setTransform(ground(1));
          const all = [-far, -far, 2 * far, 2 * far] as const;
          if (call === "fillRect") ctx.fillRect(...all);
          else {
            const image = newContext();
            image.fillRect(0, 0, 100, 100);
            ctx.drawImage(image.canvas, ...all);
          }
          const opacities = [48, 52, 98].map((y) => colorAt(ctx, 50, y)[3]);
          expect(opacities, `${far}`).toEqual([0, 255, 255]);
        }
      },
    );

    it("shows nothing next to a part of a picture, without smoothing", () => {
      const sheet = newContext();
      sheet.fillStyle = "#f00";
      sheet.fillRect(0, 0, 50, 100);
      sheet.fillStyle = "#00f";
      sheet.fillRect(50, 0, 50, 100);

      const ctx = newContext();
      ctx.imageSmoothingEnabled = false;
      ctx.setTransform(ground(1));
      ctx.drawImage(sheet.canvas, 50, 0, 50, 100, -100, 1000, 4000, 8000);
      const { data } = ctx.getImageData(0, 0, 100, 100);
      expect(colorAt(ctx, 60, 90)).toEqual([0, 0, 255, 255]);
      expect(data.filter((n, i) => i % 4 === 0 && n > 0)).toHaveLength(0);
    });

    it("leaves nothing of a clip that is all behind the viewer", async () => {
      const draw = (ctx: Context) => {
        const matrix = new DOMMatrix();
        matrix.m44 = -1;
        ctx.setTransform(matrix);
        ctx.rect(-80, -80, 50, 50);
        ctx.clip();
        ctx.resetTransform();
        ctx.fillRect(0, 0, 100, 100);
      };
      const [plain, average] = [newContext(), newContext()];
      draw(plain);
      await average.renderAverage(1, draw);
      expect([isBlank(plain), isBlank(average)]).toEqual([true, true]);
    });

    it("leaves the matrix as it is", async () => {
      const ctx = newContext();
      ctx.setTransform(ground(1));
      const before = ctx.getTransform();
      ctx.fillRect(...box);
      await ctx.renderJsx(<div style={{ ...size, background: "#000" }} />);
      expect(ctx.getTransform()).toEqual(before);
    });
  });
});

describe("pixels", () => {
  it("reads a rectangle in either direction, and past the edges", () => {
    const ctx = newContext(10, 10);
    ctx.fillRect(0, 0, 10, 10);
    const { data, width, height } = ctx.getImageData(5, 5, -10, -5);
    expect([width, height]).toEqual([10, 5]);
    expect(data[3]).toBe(0);
    expect(data.at(-1)).toBe(255);
  });

  it("finds nothing far away", () => {
    const ctx = newContext(10, 10);
    ctx.fillRect(0, 0, 10, 10);
    expect(colorAt(ctx, 2 ** 32, 0)).toEqual([0, 0, 0, 0]);
  });

  it("puts a part of them in place of what is there", () => {
    const ctx = newContext(10, 10);
    ctx.fillRect(0, 0, 10, 10);
    ctx.putImageData(new ImageData(10, 10), 2.9, 0, 0, 0, 3, 10);
    const alphas = [1, 2, 4, 5].map((x) => colorAt(ctx, x, 5)[3]);
    expect(alphas).toEqual([255, 0, 0, 255]);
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
  });

  it.each(["png", "qoi"] as const)(
    "keeps every pixel in %s",
    async (format) => {
      for (const alpha of [1, 0.4]) {
        const ctx = newContext(300, 200);
        const colors = ctx.createLinearGradient(0, 0, 300, 100);
        ["#f00", "#0f08", "#00f0", "#fff"].forEach((color, i) =>
          colors.addColorStop(i / 3, color),
        );
        ctx.fillStyle = "#123";
        ctx.globalAlpha = alpha;
        ctx.fillRect(0, 0, 300, alpha === 1 ? 200 : 150);
        ctx.fillStyle = colors;
        ctx.fillRect(0, 50, 300, 50);
        ctx.font = `90px "${SANS}"`;
        ctx.fillText("Hello", 20, 140);

        const file = await ctx.canvas.encode(format);
        const { width, height, data } =
          format === "png" ? PNG.sync.read(file) : decodeQoi(file);
        expect([width, height]).toEqual([300, 200]);
        const { data: drawn } = ctx.getImageData(0, 0, 300, 200);
        expect(data.every((n, i) => Math.abs(n - drawn[i]!) <= 1)).toBe(true);
      }
    },
  );

  it("has the canvas as it was when it was called", async () => {
    const ctx = newContext();
    ctx.fillRect(0, 0, 100, 100);
    const before = await ctx.canvas.encode("png");
    const encoding = ctx.canvas.encode("png");
    ctx.reset();
    expect(await encoding).toEqual(before);
  });
});

describe("encode, given what it can't do", () => {
  it.each([
    ["webp", 92, "webp"],
    ["jpeg", 500, "500"],
  ])("rejects %s at %i", async (format, quality, message) => {
    const encoding = createCanvas(1, 1).encode(format as "jpeg", quality);
    await expect(encoding).rejects.toThrow(message);
  });
});

describe("fonts.measureWrappedText", () => {
  const text = "Welcome back to the show, everybody.";
  const linesAt = async (style: CSSProperties, width: number) => {
    const element = <div style={{ ...style, width }}>{text}</div>;
    const size = { width: 1000, height: 1000 };
    const [, , ...lines] = (await layOut(element, fonts, size)).boxes();
    return lines;
  };

  it.each<CSSProperties>([
    {},
    { textWrap: "balance", textAlign: "center" },
    { textWrap: "pretty", letterSpacing: 2 },
    { textAlign: "justify" },
    { whiteSpace: "pre-wrap" },
    { whiteSpace: "pre-wrap", direction: "rtl" },
    { whiteSpaceCollapse: "preserve" },
    { whiteSpace: "pre-wrap", display: "-webkit-box" },
    { textIndent: 20 },
    { textIndent: 20, textAlign: "right", direction: "rtl" },
  ])("is the width of a box around the lines, with %o", async (look) => {
    const style = { ...look, fontSize: 40 };
    const { width, height } = fonts.measureWrappedText(text, {
      style,
      maxWidth: 500,
    });
    const lines = await linesAt(style, 500);
    const inBox = await linesAt(style, width);

    expect(lines.length).toBeGreaterThan(1);
    const texts = lines.map(({ text }) => text);
    expect(inBox.map(({ text }) => text)).toEqual(texts);
    const narrower = await linesAt(style, width - 2);
    expect(narrower.map(({ text }) => text)).not.toEqual(texts);

    const box = fonts.measureWrappedText(text, { style, maxWidth: width });
    expect(box).toEqual({ width, height });
  });

  it("wraps at a word that is wider than the limit", () => {
    const text = "a b c d e f everybody g h i j k";
    const size = fonts.measureWrappedText(text, { maxWidth: 10 });
    const word = fonts.measureWrappedText("everybody", { maxWidth: 500 });
    expect(size.width).toBe(word.width);
    const { width } = size;
    expect(fonts.measureWrappedText(text, { maxWidth: width })).toEqual(size);
  });

  it.each<CSSProperties>([
    { textIndent: 20 },
    { textIndent: 20, textAlign: "center" },
    { textIndent: 20, direction: "rtl" },
    { textIndent: 20, textAlign: "left", direction: "rtl" },
    { textIndent: 20, lineClamp: 2 },
  ])("has room for a word and its indent, with %o", async (look) => {
    const style = { ...look, fontSize: 40 };
    const { width: word } = fonts.measureWrappedText("Welcome", {
      style: { fontSize: 40 },
      maxWidth: 500,
    });
    // With room to spare, and with less than it needs.
    for (const maxWidth of [500, word + 5]) {
      const box = fonts.measureWrappedText("Welcome", { style, maxWidth });
      expect(box.width).toBeGreaterThanOrEqual(word + 19);
      expect(box.width).toBeLessThanOrEqual(word + 20);
    }
  });

  it.each<CSSProperties>([{}, { textIndent: 20 }, { direction: "rtl" }])(
    "only has room for a space at the end that takes room, with %o",
    (look) => {
      const widthOf = (text: string) => {
        const style = {
          ...look,
          fontSize: 40,
          whiteSpace: "pre-wrap",
        } as const;
        return fonts.measureWrappedText(text, { style, maxWidth: 500 }).width;
      };
      const word = widthOf("Welcome");
      for (const spaces of [" ", "\t", " \t ", "\u3000"]) {
        expect(widthOf(`Welcome${spaces}`)).toBe(word);
      }
      expect(widthOf("Welcome\u00a0")).toBeGreaterThan(word + 5);
    },
  );

  it("has room for a word between tabs, from right to left", () => {
    const style = {
      fontSize: 40,
      whiteSpace: "pre",
      direction: "rtl",
    } as const;
    const size = fonts.measureWrappedText("\tback \t", {
      style,
      maxWidth: 500,
    });
    const before = fonts.measureWrappedText("\tback", { style, maxWidth: 500 });
    expect(size.width).toBeGreaterThanOrEqual(before.width);
  });

  it("is done for an indent that sticks out in any width", () => {
    const style = { textIndent: -20 };
    const box = fonts.measureWrappedText(text, { style, maxWidth: 200 });
    expect(box.width).toBeLessThanOrEqual(200);
  });

  it("doesn't enlarge a font size in vw with the box", () => {
    const measure = (fontSize: CSSProperties["fontSize"], maxWidth: number) =>
      fonts.measureWrappedText("WelcomeWelcomeWelcome", {
        style: { fontSize },
        maxWidth,
      });
    expect(measure("10vw", 400)).toEqual(measure(40, 400));
  });

  it.each<CSSProperties>([
    { padding: 24, border: "4px solid red" },
    { display: "flex", whiteSpace: "pre-wrap" },
    { position: "absolute", left: 100, maxWidth: 300, height: 20 },
    { opacity: 0 },
  ])("measures the text alone, with %o around it", (box) => {
    const measure = (style: CSSProperties) =>
      fonts.measureWrappedText(text, { style, maxWidth: 200 });
    expect(measure(box)).toEqual(measure({}));
  });

  it.each<CSSProperties>([
    { lineClamp: 2 },
    {
      display: "-webkit-box",
      WebkitBoxOrient: "vertical",
      WebkitLineClamp: 2,
      overflow: "hidden",
    },
  ])("gives a text that is cut off no more than the limit, with %o", (look) => {
    const style: CSSProperties = { ...look, fontSize: 40, textAlign: "right" };
    const measure = (text: string) =>
      fonts.measureWrappedText(text, { style, maxWidth: 500 });
    const cutOff = measure(`${text} ${text}`);
    expect(cutOff.width).toBeLessThanOrEqual(500);
    expect(cutOff.height).toBe(measure(text).height);
  });

  it("gives whole pixels, and no more than the limit", () => {
    const { width } = fonts.measureWrappedText("everybody", { maxWidth: 500 });
    const text = "everybody everybody";
    const box = fonts.measureWrappedText(text, { maxWidth: width + 0.5 });
    expect(box.width).toBe(width);
  });

  it("has no width for no text", () => {
    expect(fonts.measureWrappedText("", { maxWidth: 500 }).width).toBe(0);
  });

  it.each([0, -1, NaN, Infinity])("can't wrap at %d", (maxWidth) => {
    const measure = () => fonts.measureWrappedText(text, { maxWidth });
    expect(measure).toThrow(`${maxWidth}`);
  });
});

describe("fonts.fitText", () => {
  const text = "A house by the sea";
  const box = { maxWidth: 300, maxHeight: 100 };

  it("fits text over several lines, or on one", async () => {
    const wrapped = fonts.fitText(text, box);
    const style = { whiteSpace: "nowrap" };
    const single = fonts.fitText(text, { ...box, style });
    expect(wrapped).toBeGreaterThan(single);

    const ctx = newContext();
    ctx.font = `${single}px "${SANS}"`;
    expect(ctx.measureText(text).width).toBeLessThanOrEqual(300);
    ctx.font = `${single + 1}px "${SANS}"`;
    expect(ctx.measureText(text).width).toBeGreaterThan(300);
  });

  it("counts an emoji that no font has as the picture it will be", () => {
    const sizeOf = (text: string) => {
      const style = { whiteSpace: "nowrap" };
      return fonts.fitText(text, { ...box, style });
    };
    expect(sizeOf("By the sea 🌊")).toBeLessThan(sizeOf("By the sea"));
  });

  it("stays between the sizes it is given", () => {
    const small = { ...box, maxWidth: 5, minFontSize: 8 };
    expect(fonts.fitText(text, small)).toBe(8);
    const none = { ...box, minFontSize: NaN };
    expect(() => fonts.fitText(text, none)).toThrow("NaN");
    const between = { ...box, minFontSize: 8.2, maxFontSize: 8.8 };
    expect(() => fonts.fitText(text, between)).toThrow("8.2 to 8.8");
    const endless = { ...box, maxFontSize: Infinity };
    expect(() => fonts.fitText(text, endless)).toThrow("Infinity");
    const large = { ...box, maxFontSize: 12.5 };
    expect(fonts.fitText(text, large)).toBe(12);
  });

  it("fails on a missing font, also with one size", () => {
    const one = { ...box, minFontSize: 24, maxFontSize: 24 };
    expect(fonts.fitText(text, one)).toBe(24);
    const style = { fontFamily: "Helvetica" };
    expect(() => fonts.fitText(text, { ...one, style })).toThrow("Helvetica");
  });

  it("is what findLargestUsableFontSize still gives", () => {
    const options = { ...box, style: { whiteSpace: "nowrap" } };
    expect(findLargestUsableFontSize({ text, fonts, ...options })).toBe(
      fonts.fitText(text, options),
    );
  });
});
