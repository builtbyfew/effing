# @effing/canvas

**Server-side canvas that draws JSX and CSS as Chrome does.**

> Part of the [**Effing**](../../README.md) family — programmatic video creation with TypeScript.

Draw pictures and frames of video in Node.js: with JSX and CSS, with a canvas's 2D context, or with both on one canvas. Layout is done by [Takumi](https://github.com/kane50613/takumi) and painting by [Skia](https://skia.org), in a small Rust addon.

## Installation

```bash
npm install @effing/canvas
```

The addon is installed along with it, for Linux x64 and arm64 (glibc and musl) and macOS arm64.

Coming from 0.51 or earlier? [MIGRATING.md](./MIGRATING.md) says what to change, for you or your coding agent.

## Quick Start

This has JSX, so it goes in a `.tsx` file, and `tsconfig.json` needs [two lines](#jsx) for it.

```tsx
import { writeFile } from "node:fs/promises";
import { createCanvas, loadFonts } from "@effing/canvas";

const fonts = await loadFonts([
  { family: "Inter", src: "./fonts/Inter.woff2" },
  { family: "Lora", src: "https://example.com/Lora-Italic.ttf" },
]);

const canvas = createCanvas(1080, 1080, { fonts });
const ctx = canvas.getContext("2d");

ctx.fillStyle = "#f4efe6";
ctx.fillRect(0, 0, 1080, 1080);
await ctx.renderJsx(
  <div style={{ padding: 80, fontFamily: "Inter", fontSize: 72 }}>
    A house by the <em style={{ fontFamily: "Lora" }}>sea</em>
  </div>,
);

await writeFile("house.png", await canvas.encode("png"));
```

## What it does

**It draws what Chrome draws.** Layout, text and painting are held to pictures that Chrome made, by the [Chrome suite](./chrome-suite/README.md). What still differs is on a list, [with the reason](./chrome-suite/effing-canvas.ts).

**It fails rather than guess.** A style that doesn't exist, a value that isn't one, a font that wasn't given, an image that doesn't load: each is an error that names it, before anything is drawn. A browser would go on, with something else than was asked for. Only a character that no font has doesn't stop it, as text often comes from elsewhere: it is drawn as an empty box, and `effing render` reports it. So it does with one whose [font isn't loaded yet](#fonts).

## Fonts

A canvas has the fonts that it is given and no others, so a picture is the same on every machine. Load them once with `loadFonts` and give them to every canvas. Each has what an `@font-face` rule has:

- `family`, the name to use in `fontFamily` and `ctx.font`
- `src`, a TTF, OTF, WOFF or WOFF2 file: a URL, a path or bytes. Its letters have to be outlines, so an emoji font made of pictures won't do
- `weight`, `style` and `unicodeRange`, for which the file itself is asked when they are left out

The first is for text that names no font, or only a generic one such as `sans-serif`. A character that a font lacks is looked for in the others, in order. An emoji that none of them has is drawn as a picture, which is downloaded the first time, from the set that is chosen with the `emoji` option of `ctx.renderJsx`: `twemoji` unless it says otherwise, and with `"none"` it is an empty box, as any other character. `ctx.measureText` counts it as that picture, but `ctx.fillText` can't draw it and has a box as wide in its place. What is a text symbol by itself, such as ❤ or ✔, is only an emoji with U+FE0F after it: ❤️. In JSX it is a picture then, also when a font has the symbol, unless `emoji` is `"none"`.

A font with a `unicodeRange` is only fetched once a text has a character in it, as in a browser, so fonts for other scripts cost nothing until there is a text for them. The first font is always fetched. The file can't be asked for what it is before it is there, so without a `weight` or `style` it is a normal one of weight 400. When a font that is left for later can't be fetched, `loadFonts` doesn't fail, but `ctx.renderJsx` and `fonts.load` do for a text that needs it.

```ts
const fonts = await loadFonts([
  { family: "Inter", src: inter },
  {
    family: "Noto Sans SC",
    src: notoSansSC,
    unicodeRange: "U+2E80-303F, U+3300-9FFF, U+F900-FAFF, U+FF00-FFEF",
  },
]);
```

`ctx.renderJsx` waits for the fonts that it needs. `ctx.fillText`, `ctx.measureText`, `fonts.fitText`, `fonts.measureWrappedText` and `ctx.drawImage` with an SVG can't wait, so do `await fonts.load(text)` first for a text that can have any character, such as a title from data. It fetches nothing when the text needs no other font, and all weights and styles of one that it does need. A font whose range has the space (U+20) counts as needed for any text, so leave the space out for another script. A fixed text that has no character in any of those ranges, such as "Sold out" here, doesn't need it.

A character whose font isn't loaded yet is measured and drawn in another font, mostly as an empty box, and `effing render` reports it.

## JSX

`ctx.renderJsx(element, options)` draws elements and function components with inline styles, under everything that is set on `ctx`: its matrix, clip, alpha, filter and shadow. The styles and their values are checked, but not those inside an `<svg>`, nor its attributes. It lays out in the size of the canvas, or in the `width` and `height` of the options.

Await it before you go on with `ctx`, unlike the methods of a browser's context. It may have fonts and images to load, and only draws when it has them all: what you draw or set on `ctx` in the meantime comes first.

Transforms can be in 3D, as in Chrome: `perspective` and `perspectiveOrigin` on the box around, `transformStyle: "preserve-3d"` for boxes that share a space, where the nearer one is in front and one can go through another, and `backfaceVisibility: "hidden"` for the sides of a card:

```tsx
<div style={{ perspective: 1200 }}>
  <div style={{ transform: "rotateY(30deg)" }}>
    <Card />
  </div>
</div>
```

For an animation, give all frames the same `imageCache: new Map()`, and they load each image once.

`fonts.fitText` tells how large a text can be to fit in a box:

```tsx
await fonts.load(title);
const style = { fontFamily: "Inter", fontWeight: 700 };
const fontSize = fonts.fitText(title, { style, maxWidth: 900, maxHeight: 300 });
await ctx.renderJsx(
  <div style={{ ...style, fontSize, width: 900 }}>{title}</div>,
);
```

`fonts.measureWrappedText` tells how wide and high a text is that wraps, for a box that fits closely around it. CSS alone can't make one: a box with a `maxWidth` stays that wide once its text wraps, in Chrome too.

```tsx
import type { CSSProperties } from "@effing/canvas";

await fonts.load(caption);
const style: CSSProperties = {
  fontFamily: "Inter",
  fontSize: 64,
  textAlign: "center",
  textWrap: "balance",
};
const { width } = fonts.measureWrappedText(caption, { style, maxWidth: 800 });
await ctx.renderJsx(
  <div style={{ ...style, width, padding: 24, background: "white" }}>
    {caption}
  </div>,
);
```

The elements are the canvas's own. To have them, say so in `tsconfig.json`:

```json
{
  "compilerOptions": {
    "jsx": "react-jsx",
    "jsxImportSource": "@effing/canvas"
  }
}
```

TypeScript then knows what the canvas draws: `writingMode`, `onClick` or a `<video>` is an error in the editor already. A component is a function that gives elements, and `JSXNode` and `CSSProperties` are the types of its children and styles. There are no hooks, no context and no class components.

The elements of React 18 and 19 are drawn as well, so a project that has those can keep them. To switch it, add the line above and import `Fragment`, `JSXNode` (for `ReactNode`), `JSXElement` (for `ReactElement`) and `CSSProperties` from `@effing/canvas` instead of `react`. In a project that also has React for its pages, put `/** @jsxImportSource @effing/canvas */` at the top of the files that draw instead. A component from elsewhere that is used there can give a `ReactElement` or `null`, but not a `ReactNode`: in React 19 that can be a promise, which can't be drawn.

## The 2D context

It is the one of a browser, and in addition:

- **3D.** `ctx.setTransform` and `ctx.transform` take a 4x4 `DOMMatrix`, for all that is drawn after. It is also for JSX, which has 3D transforms of its own:

  ```tsx
  import { DOMMatrix } from "@effing/canvas";

  const matrix = new DOMMatrix();
  matrix.m34 = -1 / 1200; // seen from 1200 pixels away
  ctx.translate(540, 540);
  ctx.transform(matrix.rotate(0, 30));
  ctx.translate(-540, -540);
  ctx.drawImage(photo, 240, 240, 600, 600);
  ```

- **Motion.** Text is where it is put, also between two pixels, so it moves smoothly.
- **Blur of a camera.** `ctx.renderAverage` draws the average of many drawings, as below.

`loadImage` loads a PNG, JPEG, WebP or SVG image for `ctx.drawImage`.

## Motion blur, depth of field and soft shadows

`ctx.renderAverage(samples, draw)` calls `draw(ctx, index)` as many times as there are samples, and draws the average of what it drew: the accumulation buffer of OpenGL, for a canvas. What differs a little between the drawings is blurred: with another moment in each that is motion blur, with another place of the camera it is depth of field, and with another place of a lamp it gives soft shadows.

```ts
// A ball that moves by 120 pixels while the shutter is open.
await ctx.renderAverage(32, (ctx, i) => {
  ctx.fillStyle = "tomato";
  ctx.beginPath();
  ctx.arc(480 + 120 * (i / 32), 540, 80, 0, 2 * Math.PI);
  ctx.fill();
});
```

Each drawing gets a clean `ctx` to draw on in place of the outer one: transparent, with nothing set but the matrix of the outer one. It is for that drawing only: after that, there is nothing on it. `draw` can be async, to use `ctx.renderJsx`, and is called again once it is done.

The average goes on the canvas once, as `ctx.drawImage` would put it there: under the clip, alpha, blend mode, filter and shadow that are set. So one thing that moves can be blurred over a background that stays sharp. As with `ctx.renderJsx`, await it before you go on with `ctx`.

It is made in more than 8 bits, and rounded up in some pixels and down in others where it falls between two levels, so a soft gradient has no bands. That pattern is the same in every frame, and what all drawings have in common stays exactly as it is.

What `draw` draws is noted down first. Then several drawings are made at once, one on each processor, and what is hidden behind something opaque is left out. So with more processors it takes less time, apart from what your own code takes. At 1080x1920 the average itself takes some 25 ms, and 1 ms for each drawing. A `draw` that reads pixels, with `getImageData` or by drawing `ctx.canvas`, has to wait for them: then that drawing is made right there, one after the other.

A box in 3D (see [JSX](#jsx)) gets depth of field when its `perspectiveOrigin` moves within a small circle: what has no depth then stays sharp. `effing manual` has an example.

## Files

`canvas.encode(format)` makes a `png`, a `jpeg` (with a quality from 0 to 100, 92 by default) or a `qoi`, the fastest to make and the one for the frames of an annie. It has the picture as it was at that moment, and works while the next one is drawn.

## Working on it

```sh
pnpm --filter @effing/canvas-native compile   # the addon, see native/README.md
pnpm --filter @effing/canvas test             # what doesn't need the addon
pnpm --filter @effing/canvas test:integration
pnpm --filter @effing/canvas chrome:score --canvas=chrome-suite/effing-canvas.ts
```

`src/` has the package itself. It is small: what can be done well in [`native/`](./native/README.md) is done there.
