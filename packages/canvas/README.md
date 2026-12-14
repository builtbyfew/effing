# @effing/canvas

**Server-side canvas with JSX, SVG, and Lottie support.**

> Part of the [**Effing**](../../README.md) family — programmatic video creation with TypeScript.

A canvas that can render JSX elements and Lottie animations, powered by Skia (via [@effing/skia](https://github.com/builtbyfew/effing-skia), Effing's fork of [@napi-rs/canvas](https://github.com/Brooooooklyn/canvas)) and Yoga flexbox layout. Supports emoji, font management, and CSS properties including transforms, gradients, and text effects.

## Installation

```bash
npm install @effing/canvas
```

The Skia backend, `@effing/skia`, is installed along with it. It ships prebuilt binaries for Linux x64 and arm64 (glibc and musl), macOS x64 and arm64, and Windows x64.

## Quick Start

```typescript
import { createCanvas, renderReactElement, type FontData } from "@effing/canvas";
import fs from "node:fs";

const font: FontData = {
  name: "Inter",
  data: await fs.readFile("./fonts/Inter-Regular.ttf"),
  weight: 400,
  style: "normal",
};

const canvas = createCanvas(1080, 1080);
const ctx = canvas.getContext("2d");

await renderReactElement(
  ctx,
  <div
    style={{
      width: 1080,
      height: 1080,
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: "#1a1a2e",
      color: "white",
      fontSize: 64,
    }}
  >
    Hello World!
  </div>,
  { fonts: [font] },
);

const png = await canvas.encode("png");
await fs.writeFile("output.png", png);
```

## Font Loading

Fonts must be registered before rendering text. You can pass them via the `fonts` option (registered automatically), or register them manually:

```typescript
import {
  registerFont,
  registerFontFromPath,
  registeredFamilies,
} from "@effing/canvas";

// From a buffer
registerFont({ name: "Inter", data: fontBuffer, weight: 400, style: "normal" });

// From a file path, with its weight and style
registerFontFromPath("./fonts/Inter-Bold.ttf", "Inter", { weight: 700 });

// Check what's registered
console.log(registeredFamilies()); // ["Inter", ...]
```

A family's faces are matched by their weight and style, as `@font-face` rules are in a browser. `registerFont` passes the `FontData`'s (a variable font claims its whole weight axis instead, so it draws every weight when registered once; it falls back to the `FontData`'s weight if skia rejects the range or the axis can't be read, as for a font collection, a WOFF2 font declaring more than 64 MiB decompressed, or a file that doesn't parse); give `registerFontFromPath` the file's own as its third argument (`{ weight, style }`), since a face registered without them counts as a normal one: in a family registered one file per style without them, the file registered last draws every weight and style.

## Emoji Support

Emoji characters are automatically rendered as images from CDNs. Supported styles:

| Style        | Source                         |
| ------------ | ------------------------------ |
| `twemoji`    | Twitter Emoji (default)        |
| `openmoji`   | OpenMoji                       |
| `blobmoji`   | Google Blob Emoji              |
| `noto`       | Google Noto Emoji              |
| `fluent`     | Microsoft Fluent Emoji (color) |
| `fluentFlat` | Microsoft Fluent Emoji (flat)  |

An emoji is an emoji character ([UTS #51](https://www.unicode.org/reports/tr51/)), with or without U+FE0F (`🌍`, `❤`, `❤️`, `🕵`), a keycap (`1️⃣`), a flag (`🇧🇪`, `🏴󠁧󠁢󠁥󠁮󠁧󠁿`), a skin-tone sequence (`👍🏽`) or a ZWJ sequence of emoji (`👨‍👩‍👧`). Emoji characters are drawn as images even when Unicode presents them as text by default, except `©`, `®` and `™`, which stay text unless U+FE0F follows them, and digits, `#` and `*`, which stay text unless a keycap follows them, as browsers draw them; U+FE0E keeps any emoji character text. For text-default emoji in the Basic Multilingual Plane, such as `❤` or `☎`, this differs from browsers, which draw them as monochrome text through the system's fallback fonts: canvas draws them as images, which look the same on every machine, rather than through whichever fallback font the machine has. Text-default emoji outside it, such as `🕵` or `🏳`, are colour emoji in browsers too. Characters with no emoji form, such as `✓` or `●`, are text. Each emoji takes an inline box of 1em on its line, with its bottom 0.1em below the baseline, about where browsers draw an emoji glyph. Lines break around it as browsers break them around an emoji, so it stays with the punctuation next to it (`🎉!`, `(🎉)`). Pass `emoji: "none"` to disable emoji image rendering. An emoji drawn without an image — with `emoji: "none"`, one the style has no image for (the Fluent styles have no flags), or one whose image failed to load — is drawn as text: by a font among the text's font families that covers it (every font given to `renderReactElement` is one), or else, as browsers do, by an installed font that does, so it depends on the machine's fonts. The same goes for text symbols and any other character the given fonts lack.

## Fit Text

Find the largest font size that keeps text within a bounding box, using binary search over the built-in text layout engine:

```typescript
import { findLargestUsableFontSize } from "@effing/canvas";

const fontSize = findLargestUsableFontSize({
  text: "Hello World",
  font,
  maxWidth: 500,
  maxHeight: 100,
});
```

By default the text wraps to `maxWidth` and is fit into the `maxWidth` × `maxHeight` box. Pass `whiteSpace: "nowrap"` to fit the text on one line instead (or `"pre"` for one line per newline-separated paragraph), where `maxWidth` constrains the full line width:

```typescript
const fontSize = findLargestUsableFontSize({
  text: "Hello World",
  font,
  maxWidth: 500,
  maxHeight: 100,
  whiteSpace: "nowrap",
});
```

Supports optional `lineHeight` (`"normal"` or a numeric multiplier), `whiteSpace` (`"normal"` by default; `"nowrap"` for one line, `"pre"` for one line per paragraph), `minFontSize` (default 1), and `maxFontSize` (default 1000).

## Inline SVG

Use SVG markup directly in JSX — no need to convert icons to data URLs or `backgroundImage`. The `<svg>` element is sized from its `width`/`height` props (or derived from `viewBox` if only one is given), and its children render in SVG coordinate space rather than flex layout.

```typescript
await renderReactElement(
  ctx,
  <div
    style={{ display: "flex", alignItems: "center", gap: 8, color: "#ffffff" }}
  >
    <svg
      width={24}
      height={24}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M22 17v-3h-20" />
      <path d="M2 8v9" />
      <circle cx="7" cy="17" r="2" />
      <circle cx="17" cy="17" r="2" />
    </svg>
    <span>Truck</span>
  </div>,
  { fonts },
);
```

Supported elements: `<path>`, `<circle>`, `<rect>`, `<line>`, `<ellipse>`, `<polygon>`, `<polyline>`, `<g>`, `<defs>`, `<clipPath>`, `<mask>`, `<filter>`, `<linearGradient>`, `<radialGradient>`.

Supported presentation props: `fill`, `stroke`, `strokeWidth`, `strokeLinecap`, `strokeLinejoin`, `strokeOpacity`, `fillOpacity`, `opacity`, `transform`, `clipPath`, `mask`, `filter`. `currentColor` resolves to the inherited CSS `color`, so SVG icons recolor with their surrounding text.

## Lottie Animations

Render individual frames of Lottie animations to a canvas:

```typescript
import { createCanvas, loadLottie, renderLottieFrame } from "@effing/canvas";

const anim = loadLottie(fs.readFileSync("animation.json", "utf-8"));

const canvas = createCanvas(1080, 1080);
const ctx = canvas.getContext("2d");

renderLottieFrame(ctx, anim, 0); // render frame 0
const png = canvas.encodeSync("png");
```

## Supported CSS Properties

### Layout

| Property                         | Values / Notes                                      |
| -------------------------------- | --------------------------------------------------- |
| `display`                        | `flex`, `none`                                      |
| `position`                       | `relative`, `absolute`                              |
| `top`, `right`, `bottom`, `left` | Length, percentage                                  |
| `overflow`                       | `visible`, `hidden` (also `overflowX`, `overflowY`) |

### Flexbox

| Property              | Values / Notes                                                                      |
| --------------------- | ----------------------------------------------------------------------------------- |
| `flexDirection`       | `row`, `column`, `row-reverse`, `column-reverse`                                    |
| `flexWrap`            | `nowrap`, `wrap`, `wrap-reverse`                                                    |
| `justifyContent`      | `flex-start`, `flex-end`, `center`, `space-between`, `space-around`, `space-evenly` |
| `alignItems`          | `flex-start`, `flex-end`, `center`, `stretch`, `baseline`¹                          |
| `alignSelf`           | `auto`, `flex-start`, `flex-end`, `center`, `stretch`, `baseline`¹                  |
| `alignContent`        | `flex-start`, `flex-end`, `center`, `stretch`, `space-between`, `space-around`      |
| `flex`                | Shorthand for `flexGrow`, `flexShrink`, `flexBasis`                                 |
| `flexGrow`            | Number                                                                              |
| `flexShrink`          | Number                                                                              |
| `flexBasis`           | Length, percentage                                                                  |
| `gap`                 | Shorthand for `rowGap`, `columnGap`                                                 |
| `rowGap`, `columnGap` | Number                                                                              |

> ¹ `baseline` aligns children to the line-box **bottom** (the same result as
> `flex-end`), **not** the typographic baseline. Rows mixing different font
> sizes will not share a text baseline. This is a limitation of the bundled
> Yoga layout engine, whose JS binding exposes no baseline function; the same
> caveat applies to Satori.

### Dimensions

| Property                | Values / Notes     |
| ----------------------- | ------------------ |
| `width`, `height`       | Length, percentage |
| `minWidth`, `minHeight` | Length, percentage |
| `maxWidth`, `maxHeight` | Length, percentage |

### Spacing

| Property                                                     | Values / Notes                          |
| ------------------------------------------------------------ | --------------------------------------- |
| `margin`                                                     | Shorthand (1–4 values), supports `auto` |
| `marginTop`, `marginRight`, `marginBottom`, `marginLeft`     | Length, percentage, `auto`              |
| `padding`                                                    | Shorthand (1–4 values)                  |
| `paddingTop`, `paddingRight`, `paddingBottom`, `paddingLeft` | Length, percentage                      |

### Border

| Property                                                 | Values / Notes                      |
| -------------------------------------------------------- | ----------------------------------- |
| `border`                                                 | Shorthand, e.g. `"1px solid black"` |
| `borderTop`, `borderRight`, `borderBottom`, `borderLeft` | Per-side shorthand                  |
| `borderWidth`, `borderColor`, `borderStyle`              | Shorthand (1–4 values)              |
| `border{Top,Right,Bottom,Left}{Width,Color,Style}`       | Per-side longhands                  |
| `borderRadius`                                           | Shorthand (1–4 values)              |
| `border{TopLeft,TopRight,BottomRight,BottomLeft}Radius`  | Per-corner longhands                |

### Color & Background

| Property           | Values / Notes                                                                                         |
| ------------------ | ------------------------------------------------------------------------------------------------------ |
| `color`            | Any CSS color (inherited)                                                                              |
| `backgroundColor`  | Any CSS color                                                                                          |
| `opacity`          | Number (0–1)                                                                                           |
| `background`       | Shorthand → decomposed into `backgroundColor`, `backgroundImage`, `backgroundRepeat`, `backgroundSize` |
| `backgroundImage`  | `linear-gradient()`, `radial-gradient()`, `url()`                                                      |
| `backgroundSize`   | `cover`, `contain`, length, percentage                                                                 |
| `backgroundRepeat` | `repeat` (default), `no-repeat`, `repeat-x`, `repeat-y`                                                |

### Typography

| Property                | Values / Notes                                                 |
| ----------------------- | -------------------------------------------------------------- |
| `fontFamily`            | Font name (inherited)                                          |
| `fontSize`              | Number or CSS length (inherited)                               |
| `fontWeight`            | Numeric weight (inherited)                                     |
| `fontStyle`             | `normal`, `italic` (inherited)                                 |
| `textAlign`             | `left`, `center`, `right`, `justify` (inherited)               |
| `textDecoration`        | String (inherited)                                             |
| `textTransform`         | `none`, `uppercase`, `lowercase`, `capitalize` (inherited)     |
| `lineHeight`            | Number or string (inherited)⁴                                  |
| `letterSpacing`         | Number or CSS length (inherited)                               |
| `whiteSpace`            | `normal`, `nowrap`, `pre`, `pre-wrap`, `pre-line` (inherited)¹ |
| `wordBreak`             | `normal`, `break-all`, `keep-all`, `break-word`² (inherited)   |
| `overflowWrap`          | `normal`, `break-word`, `anywhere`² (inherited)                |
| `textOverflow`          | `clip`, `ellipsis` (inherited)                                 |
| `lineClamp`             | Number — max visible lines (adds ellipsis)³                    |
| `textBox`               | Shorthand for `textBoxTrim` and `textBoxEdge`⁵                 |
| `textBoxTrim`           | `none`, `trim-start`, `trim-end`, `trim-both` (inherited)      |
| `textBoxEdge`           | e.g. `"cap alphabetic"` (inherited)                            |
| `WebkitTextStroke`      | Shorthand, e.g. `"2px red"` (inherited)                        |
| `WebkitTextStrokeWidth` | CSS length (inherited)                                         |
| `WebkitTextStrokeColor` | Any CSS color (inherited)                                      |

¹ White space is processed as in CSS: under `normal`, `nowrap` and `pre-line`, a run of spaces and tabs collapses to one space, the spaces at the start and end of the text and around a newline are removed, and a newline becomes a space (`pre-line` keeps it as a line break). Adjacent strings, as `Hello {name}` gives, are one run of text, and each run of text between elements is laid out as a flex item of its own, as browsers lay out text in a flex container: a run of nothing but white space, such as `{" "}` between two elements, isn't rendered, and an element whose only text is empty or white space has no line box. Fragments, arrays and function components are unwrapped first, as the DOM has no trace of them. A `<br />` is a forced line break in the run of text around it, under every `whiteSpace` (`nowrap` included), as in browsers: the text either side of it is one item, in a row as in a column, and the spaces before and after it are removed where spaces collapse. A `<br />` between two elements is an item of one empty line. A line or paragraph separator (U+2028, U+2029) is a space with a break opportunity after it, as in browsers, `letterSpacing` included. `pre` and `pre-wrap` keep the spaces before a line break in the line's width and alignment, as browsers do; a tab is one space wide. A CRLF counts as one newline. Under `pre` and `pre-wrap`, a lone CR is drawn as nothing and doesn't break the line, as in browsers, but the letters either side of it don't kern or join; elsewhere it's a space.

² A word wider than its line overflows it, as in CSS, unless `overflowWrap` is `break-word` or `anywhere` (or `wordBreak` the deprecated `break-word`): the word then starts a line of its own and is broken between grapheme clusters where that line is full. `anywhere` breaks as `break-word` does.

³ The last line shown is its own text with an ellipsis after it, cut to fit, as in browsers. Canvas aligns the clamped line with its ellipsis, where browsers align its text alone and let the ellipsis overflow (hidden by `overflow: hidden`): right-aligned, `"ab\ncd"` clamped to one line is "ab…" at the right edge, where browsers show "ab" there.

⁴ `normal` line boxes are sized as in Chrome on macOS: the font's hhea ascent, descent and line gap, each rounded to whole pixels, with the baseline at the rounded ascent plus half the line gap. They follow the first available font in `fontFamily` alone, where browsers also grow a line for a fallback font that draws some of its text.

⁵ Use `textBox: "trim-both cap alphabetic"` for text in a pill, badge or button: it trims the line box to the cap height and the baseline, so the padding is measured from the letters rather than from the font's full line height, and capitals and figures sit centred (descenders hang into the bottom padding). The trim is inherited, so set it on the pill itself rather than on a layout root:

```tsx
<div
  style={{
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    textBox: "trim-both cap alphabetic",
    borderRadius: 999,
    padding: "16px 24px",
    backgroundColor: "white",
    fontSize: 32,
  }}
>
  House 02
</div>
```

### Effects

| Property          | Values / Notes                                   |
| ----------------- | ------------------------------------------------ |
| `boxShadow`       | CSS box-shadow list¹                             |
| `textShadow`      | CSS text-shadow list¹ (inherited)                |
| `transform`       | `translate`, `scale`, `rotate`, `skewX`, `skewY` |
| `transformOrigin` | CSS transform-origin string                      |
| `filter`          | CSS filter string                                |
| `backdropFilter`  | CSS filter string applied to the backdrop        |
| `clipPath`        | Basic shapes, `shape()`, geometry boxes, `none`  |

¹ As in CSS: a comma-separated list of shadows, the first painted on top. A box shadow is `inset`, two to four lengths (x and y offsets, blur radius, spread) and a colour, in either order; a text shadow is two or three lengths (no spread or `inset`) and a colour. A shadow without a colour is cast in `currentColor`. A spread grows the shadow's shape (or, negative, shrinks it), and its corner radii with it; an `inset` shadow is cast inside the padding box, clipped to its rounded corners. Lengths are in px or any unit canvas resolves (`em`, `rem`, `vw`, `pt`, …; a bare number is read as px). An invalid value casts no shadow, as CSS ignores it.

### Image

| Property    | Values / Notes                                   |
| ----------- | ------------------------------------------------ |
| `objectFit` | `contain`, `cover`, `fill`, `none`, `scale-down` |

### Opacity and filters

`opacity` and `filter` apply to an element and its descendants as one group,
as in CSS: overlapping children fade together instead of showing through each
other, and a `drop-shadow()` is cast once by the whole group.

A filter covers the element as painted, so `blur()` softens its edge too,
rounded corners included. To keep the edge sharp, clip after the filter: give
the element a `clipPath` (for example `inset(0px round 8px)`), or wrap it in an
element with `overflow: hidden`.

### Clip paths

`clipPath` clips the element's entire rendering — background, borders,
box-shadow and children — to a shape in the element's own coordinate space
(so it follows `transform`). Supported values:

- Basic shapes: `inset()` (with `round`), `circle()`, `ellipse()` (with
  `at <position>`, `closest-side` / `farthest-side`), `polygon()`, `path()`,
  `rect()` and `xywh()`.
- `shape()` with `from`, `move`, `line`, `hline`, `vline`, `curve`, `smooth`,
  `arc` and `close` commands (`to` and `by` forms, `with` control points).
- A geometry box — `border-box` (default), `padding-box`, `content-box`,
  `margin-box` — on its own or combined with a shape as its reference box.
- `none`.

Percentages resolve against the reference box; other lengths accept the usual
units. `url(#id)` references and `calc()` are not supported; an unrecognised
value leaves the element unclipped.

```tsx
<div
  style={{
    width: 200,
    height: 200,
    background: "#3B82F6",
    clipPath: "shape(from 50% 0, line to 100% 100%, line to 0 100%, close)",
  }}
/>
```

### Backdrop filters

`backdropFilter` filters whatever has already been painted behind the
element's border box (following `borderRadius`) and paints the result back
before the element's own background, so a translucent background on top gives
the usual frosted-glass look:

```tsx
<div
  style={{
    padding: 24,
    borderRadius: 16,
    backdropFilter: "blur(12px) saturate(1.4)",
    backgroundColor: "rgba(255, 255, 255, 0.25)",
  }}
>
  Frosted glass
</div>
```

The backdrop is everything drawn on the canvas before the element — ancestors
and earlier siblings, but also anything you drew on the context before calling
`renderReactElement`. Elements painted later are not affected. Any filter
function the `filter` property accepts works here too. Filter lengths are CSS
pixels of the element and follow its `transform`, including non-uniform
scales and skews. At the canvas edge the backdrop is extended outward, like a
browser clamps it at the viewport edge, so a blur stays uniform there.

As in browsers, an ancestor with `opacity` below 1 or a `filter` is a backdrop
root: an element inside it sees only what that ancestor has painted so far,
not what lies behind the ancestor.

### Units

`px`, `em`, `rem`, `%`, `vw`, `vh`, `vmin`, `vmax`, `pt`, `pc`, `in`, `cm`, `mm`

## API Overview

### `createCanvas(width, height)`

Create a new canvas. Re-exported from `@effing/skia`.

```typescript
function createCanvas(width: number, height: number): Canvas;
```

Encode the result with `canvas.encode(format)` (or `encodeSync`). For effing images and annie frames, use one of the formats the rest of effing reads:

| Format   | Call                    | Notes                                                                                                                                                                                                                                                                 |
| -------- | ----------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| PNG      | `encode("png")`         | Lossless, with alpha. Slowest to encode.                                                                                                                                                                                                                              |
| JPEG     | `encode("jpeg", 0–100)` | Lossy, no alpha. As fast as QOI, and by far the smallest for photos.                                                                                                                                                                                                  |
| [QOI][1] | `encode("qoi")`         | Lossless, with alpha. 8–20 times faster to encode than PNG, but about 1.5 to 3 times as large for text and graphics (more for mostly transparent frames), and many times larger than JPEG for photos. Browsers can't display it as an `<img>`. Not in `encodeStream`. |

See [Choosing a Frame Format](../../docs/fundamentals.md#choosing-a-frame-format) for measurements. `encode` also takes `"webp"`, `"avif"` and `"gif"`, but effing supports only the three above for images and annie frames (`imageResponse` from `@effing/fn` rejects anything else). `toBuffer` and `toDataURL` take the same formats as MIME types (`"image/qoi"` and so on).

[1]: https://qoiformat.org

### `renderReactElement(ctx, element, options)`

Render a React element tree to a canvas context.

```typescript
async function renderReactElement(
  ctx: SKRSContext2D,
  element: ReactNode,
  options: RenderReactElementOptions,
): Promise<void>;
```

> **Image sources are not cached between calls by default.** Each call
> creates a fresh internal image cache, so every `<img>` and
> `background-image: url(...)` source in the tree is fetched and decoded
> anew. That's fine for one-shot renders, but when calling per frame in a
> loop (e.g. inside `@effing/tween`'s `tween(...)`), pass a persistent
> `options.imageCache` (`new Map()`, created outside the loop) so each
> source is loaded once, on first use. Sharing one cache across concurrent
> calls is safe — entries are load promises, so concurrent renders share a
> single in-flight fetch — and failed loads are evicted and retried.
> Alternatively, load images once up front with
> [`loadImage()`](#loadimagesource-options) and draw them with
> `ctx.drawImage(...)`, keeping the per-frame React tree to text and
> vectors — that also skips per-frame layout of the image nodes. Fonts and
> anything else fetched should likewise be resolved once, outside the loop.

```tsx
const imageCache: ImageCache = new Map();
for (let frame = 0; frame < frameCount; frame++) {
  await renderReactElement(ctx, <Frame n={frame} />, { fonts, imageCache });
}
```

### `loadImage(source, options?)`

Load an image from a path, Buffer, data URI, or remote URL. Remote `http`/`https` URLs are fetched via the global `fetch()` — the same path `<img>` sources take in `renderReactElement` — so a global dispatcher / proxy (e.g. undici's `setGlobalDispatcher`) and the `userAgent` option are honored. All other sources delegate to `@effing/skia`'s native loader.

```typescript
function loadImage(
  source: string | URL | Buffer | ArrayBufferLike | Uint8Array | Image,
  options?: LoadImageOptions, // { userAgent?: string }
): Promise<Image>;
```

```typescript
import { loadImage } from "@effing/canvas";

const image = await loadImage("https://example.com/pic.png", {
  userAgent: "my-renderer/1.0",
});
```

### `loadLottie(data, options?)`

Load a Lottie animation from a JSON string or Buffer.

```typescript
function loadLottie(
  data: string | Buffer,
  options?: { resourcePath?: string },
): LottieAnimation;
```

### `renderLottieFrame(ctx, animation, frame)`

Render a specific frame of a Lottie animation to a canvas context.

```typescript
function renderLottieFrame(
  ctx: SKRSContext2D,
  animation: LottieAnimation,
  frame: number,
): void;
```

### `findLargestUsableFontSize(options)`

Find the largest integer font size that keeps text within the given bounds. Uses binary search with the built-in text layout engine — no external dependencies needed.

```typescript
function findLargestUsableFontSize(
  options: FindLargestUsableFontSizeOptions,
): number;
```

```typescript
import { findLargestUsableFontSize } from "@effing/canvas";

const fontSize = findLargestUsableFontSize({
  text: "Hello World",
  font,
  maxWidth: 500,
  maxHeight: 100,
  lineHeight: "normal", // optional (default: "normal")
  minFontSize: 1, // optional (default: 1)
  maxFontSize: 200, // optional (default: 1000)
});
```

### Font Helpers

- `registerFont(font)` — Register a font from a `FontData` buffer (idempotent)
- `registerFontFromPath(path, nameAlias?, descriptors?)` — Register a font from a file path, with its `@font-face` descriptors (`weight`, `style`, `stretch`)
- `registeredFamilies()` — Get registered font family names

### Options

| Option       | Type                   | Required | Description                                                          |
| ------------ | ---------------------- | -------- | -------------------------------------------------------------------- |
| `fonts`      | `FontData[]`           | No       | Font data for text rendering (default: `[]`, system fonts)           |
| `width`      | `number`               | No       | Layout width override (default: `ctx.canvas.width`)                  |
| `height`     | `number`               | No       | Layout height override (default: `ctx.canvas.height`)                |
| `debug`      | `boolean`              | No       | Draw layout bounding boxes for debugging                             |
| `emoji`      | `EmojiStyle \| "none"` | No       | Emoji style (default: `"twemoji"`)                                   |
| `userAgent`  | `string`               | No       | User-Agent header for remote image fetches                           |
| `imageCache` | `ImageCache`           | No       | Persistent image cache shared across calls (default: fresh per call) |

### Types

```typescript
type FontData = {
  name: string;
  data: Buffer | ArrayBuffer;
  weight: 100 | 200 | 300 | 400 | 500 | 600 | 700 | 800 | 900;
  style: "normal" | "italic";
};

// Keyed by source string; values are load promises, so concurrent
// renders of the same source share one in-flight fetch.
type ImageCache = Map<string, Promise<Image>>;

type EmojiStyle =
  "twemoji" | "openmoji" | "blobmoji" | "noto" | "fluent" | "fluentFlat";
```

### Canvas Primitives

The building blocks you need alongside a context are re-exported from `@effing/skia`, so you never need to import (or declare a dependency on) `@effing/skia` directly: `Canvas`, `SKRSContext2D`, `GlobalFonts`, `FontFaceDescriptors` (a type), `Image`, `ImageData`, `Path2D`, `DOMMatrix`, `DOMPoint`, `DOMRect`, `PathOp`, `FillType`, `StrokeJoin`, `StrokeCap`, and `LottieAnimation`. (`loadImage` is wrapped — see above — not re-exported directly.)

```typescript
import { createCanvas, Path2D } from "@effing/canvas";

const canvas = createCanvas(200, 200);
const ctx = canvas.getContext("2d");

const star = new Path2D(
  "M100 10 L123 80 L195 80 L137 125 L160 195 L100 150 L40 195 L63 125 L5 80 L77 80 Z",
);
ctx.fillStyle = "gold";
ctx.fill(star);
```

## Examples

### Animation Frames with Tween

```typescript
import { createCanvas, renderReactElement } from "@effing/canvas";
import { tween, easeOutQuad } from "@effing/tween";
import { annieStream } from "@effing/annie";

async function* generateFrames() {
  yield* tween(90, async ({ lower: progress }) => {
    const scale = 1 + 0.3 * easeOutQuad(progress);

    const canvas = createCanvas(1080, 1920);
    const ctx = canvas.getContext("2d");

    await renderReactElement(
      ctx,
      <div
        style={{
          width: 1080,
          height: 1920,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          transform: `scale(${scale})`,
          fontSize: 72,
          color: "white",
          backgroundColor: "#1a1a2e",
        }}
      >
        Animated!
      </div>,
      { fonts },
    );

    return canvas.encode("png");
  });
}

const stream = annieStream(generateFrames());
```

### Lottie Animation to Frames

```typescript
import { createCanvas, loadLottie, renderLottieFrame } from "@effing/canvas";

const anim = loadLottie(fs.readFileSync("confetti.json", "utf-8"));
const totalFrames = 60;

for (let i = 0; i < totalFrames; i++) {
  const canvas = createCanvas(1080, 1080);
  const ctx = canvas.getContext("2d");

  renderLottieFrame(ctx, anim, i);

  const png = canvas.encodeSync("png");
  fs.writeFileSync(`frame-${String(i).padStart(3, "0")}.png`, png);
}
```

### Debug Mode

Pass `debug: true` to visualize layout bounding boxes:

```typescript
await renderReactElement(ctx, <MyComponent />, {
  fonts,
  debug: true,
});
```

## Related Packages

- [`@effing/tween`](../tween) — Step iteration and easing for frame generation
- [`@effing/annie`](../annie) — Package rendered frames into animations
