# Migrating to the canvas of 0.52

`@effing/canvas` 0.52 is a new canvas. It draws JSX and CSS as Chrome does, where the one before had rules of its own, close to those of Satori. So most of the work is to write what the old canvas assumed. This guide is for doing that in an existing project, by hand or with a coding agent.

Everything else in Effing works as before: fns, annies, effies and their URLs.

## 0. Keep pictures of how it was

Do this before you upgrade. Render every image and annie with the old version, and keep the files to compare with:

```bash
mkdir before
npx --no effing render image my-cover -o before/my-cover.png
npx --no effing render annie my-title -o before/my-title.tar
```

Then upgrade all `@effing/*` packages together, and `effing-cloud` to at least 0.9.3 if you deploy with it. The type checker finds most of steps 1 and 2.

## 1. Give fonts to the canvas

Fonts were an option of `renderReactElement` or registered for the whole process, and text could fall back to a font of the machine. Now a canvas has the fonts it is given and no others:

```tsx
// Before
import type { FontData } from "@effing/canvas";
const font: FontData = {
  name: "Inter",
  data: await (await fetch(url)).arrayBuffer(),
  weight: 700,
  style: "normal",
};
const canvas = createCanvas(width, height);
await renderReactElement(ctx, <Card />, { fonts: [font] });

// After
import { loadFonts } from "@effing/canvas";
const fonts = await loadFonts([{ family: "Inter", src: url, weight: 700 }]);
const canvas = createCanvas(width, height, { fonts });
await ctx.renderJsx(<Card />);
```

- `renderReactElement(ctx, element, options)` is `ctx.renderJsx(element, options)` since 0.53. The old one still works. The new one doesn't take the `ReactNode` of React 19, which can be a promise: use `JSXNode` from `@effing/canvas` in its place.
- `findLargestUsableFontSize({ text, fonts, … })` is `fonts.fitText(text, { … })` since 0.53. The old one still works.
- Since 0.53 JSX needs no React: the [README](./README.md#jsx) says how to switch. A project that keeps React works as before.
- `name` is now `family`, and `data` is `src`: a URL, a path or bytes.
- Leave out `weight` and `style` to go by the file. A variable font then has all of its weights. A font that is only fetched when a text needs it can't go by the file: give it its `weight`, such as `"100 900"` for a variable one.
- Load fonts once, outside of the frames of an annie, and give the same ones to every canvas.
- The first font is for text that names no family.
- `registerFont`, `registerFontFromPath`, `registeredFamilies` and `GlobalFonts` are gone.

## 2. Replace what is gone

| Before                                                                                                                | Now                                                                                                                                           |
| --------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| `findLargestUsableFontSize({ font, lineHeight, … })`                                                                  | `fonts.fitText(text, { style: { fontFamily, fontWeight, fontStyle, lineHeight, whiteSpace }, … })`, with the fonts of `loadFonts`             |
| `canvas.encodeSync(format)`                                                                                           | `await canvas.encode(format)`                                                                                                                 |
| `canvas.toBuffer("image/png")`                                                                                        | `await canvas.encode("png")`                                                                                                                  |
| `canvas.toDataURL()`                                                                                                  | `` `data:image/png;base64,${(await canvas.encode("png")).toString("base64")}` ``                                                              |
| `encode("webp")`, `encode("avif")`, `encode("gif")`                                                                   | Encode a PNG and convert it, with [sharp](https://sharp.pixelplumbing.com) for instance                                                       |
| Loading GIF or AVIF images                                                                                            | Convert them to PNG, JPEG or WebP first                                                                                                       |
| `canvas.width = …`                                                                                                    | Create another canvas                                                                                                                         |
| `new Canvas(width, height)`                                                                                           | `createCanvas(width, height)`                                                                                                                 |
| `new Image()` with a `src`                                                                                            | `await loadImage(source)`                                                                                                                     |
| `loadLottie`, `renderLottieFrame`, `LottieAnimation`                                                                  | Draw it with [`@napi-rs/canvas`](https://github.com/Brooooooklyn/canvas#lottie-animation), and put it on this canvas with `loadImage(png)`    |
| `Path2D` with `op`, `simplify`, `toSVGString`, `trim` …, and their `PathOp`, `FillType`, `StrokeCap` and `StrokeJoin` | `ctx.clip()` and `ctx.globalCompositeOperation` for most of what `op` did, or work the combined path out once and write that down as one path |
| `DOMRect`                                                                                                             | An object with `x`, `y`, `width` and `height`                                                                                                 |
| `debug: true` in `renderReactElement`                                                                                 | `effing render`, which says which text doesn't fit                                                                                            |
| The types `SKRSContext2D`, `RenderReactElementOptions`                                                                | `CanvasRenderingContext2D`, `RenderOptions`                                                                                                   |
| The types `FontData` and `FontFaceDescriptors`, `FindLargestUsableFontSizeOptions`, `LoadImageSource`                 | `FontSource` to load and `Fonts` once loaded, `FitTextOptions`, `FileSource`                                                                  |
| macOS on Intel, Windows                                                                                               | There is no build for them: use Linux (in Docker or WSL) or a Mac with Apple silicon                                                          |

## 3. Write the CSS that was assumed

The old canvas gave every element the styles below. Now an element has those of Chrome, so what relied on them has to say so.

| Every element had        | Now, as in Chrome                         | What to look for                                                                                                                                                            |
| ------------------------ | ----------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `display: flex`          | `<div>` is a block, `<span>` is in a line | Elements with `flexDirection`, `justifyContent`, `alignItems`, `gap` or `flexWrap`, or with children that were side by side, but without a `display`: add `display: "flex"` |
| `box-sizing: border-box` | `content-box`                             | Elements with a `padding` or a border and also a `width`, `height`, `minWidth` or the like: add `boxSizing: "border-box"`                                                   |
| `position: relative`     | `static`                                  | Parents of an element with `position: "absolute"`: add `position: "relative"`. Also siblings that come after such an element and have to be in front of it                  |
| `flex-shrink: 0`         | `1`                                       | Boxes with a `width` or `height` beside a long text, as an icon or a photo, get smaller when their flex box is full: add `flexShrink: 0`                                    |
| No margins               | `<p>`, `<h1>`, `<ul>` … have margins      | Use a `<div>`, or add `margin: 0`. Headings are also larger and bold                                                                                                        |

Children of a block, and what is directly on the canvas, are as wide as the block and as high as what is in them, where they used to be as high as the parent and as wide as what is in them. For something as high as the canvas, add `height: "100%"`.

These are rarer:

- `textBox: "trim-both …"` does nothing on a flex box. Put it on the element that has the text itself, or take `display: "flex"` off a pill that only has text.
- `textAlign: "center"` does nothing for a short text directly in a flex row. Take `display: "flex"` off, or add `justifyContent: "center"`.
- A border needs a style: `borderWidth` and `borderColor` alone, or `border: "2px red"`, draw nothing. Add `borderStyle: "solid"`, or write `"2px solid red"`.
- A `lineHeight` that is a number is always times the font size, where one above 5 was in pixels. For pixels, write `"48px"`.
- A `borderRadius` in percent goes by both the width and the height, so `"50%"` is an ellipse on a box that isn't square. For a pill, use `999`.
- A `radial-gradient()` has the shape, size and position that it says, and reaches the corners when it says nothing. It was always a circle in the middle, up to the farthest side: for that, start it with `circle farthest-side`.
- A `linear-gradient()` to a corner goes by the proportions of the box, where it didn't before. For the same picture, write an angle: `135deg` instead of `to bottom right`.
- `backgroundSize: "cover"` starts at the top left. For the middle, add `backgroundPosition: "center"`.
- `WebkitTextStroke` is painted over the letters. For a stroke around them, add `paintOrder: "stroke fill"`. Its corners are sharp: for round ones, as before, add `strokeLinejoin: "round"`.
- An `<svg>`, or an SVG image, keeps its proportions when its box has others. To stretch it, add `preserveAspectRatio="none"` to the `<svg>`. What sticks out of an `<svg>` is cut off, unless it has `overflow: "visible"`.
- An `<img>` with a `height` and a `maxWidth` keeps that height when the width is capped, which squeezes the image. To keep its proportions, add `objectFit: "contain"`.
- An `<img>` with only a `width` in a row, or only a `height` in a column, is stretched to the other size of its flex box. Add `alignSelf: "flex-start"`, or an `alignItems` to the box.
- An `<img>` without a size is as large as its file, where it was as wide as its parent: add `width: "100%"`. An `<svg>` without a size is no longer as large as its `viewBox`: give it a `width` and a `height`.
- An absolutely positioned `<img>` has its own size, whatever its `top`, `right`, `bottom` and `left` are. Add `width: "100%"` and `height: "100%"`.
- `textOverflow: "ellipsis"` only does something with `overflow: "hidden"`, on the element that has the text itself, and that can't be a flex box. It used to be passed on to the elements inside, and `whiteSpace: "nowrap"` was enough. When that element is in a flex box, which is in another one, add `minWidth: 0` to the boxes around it, or they stay as wide as the whole text.
- `lineClamp` does nothing on a flex box either. Put it on the element that has the text itself.
- A `<span>` in a line has no `width`, `height`, `transform` or margin above and below. To use it as a box, add `display: "inline-block"`, or make it a `<div>`. In a flex box it is one already.
- The lines of a flex box with `flexWrap: "wrap"` and a height spread over that height. To keep them together, add `alignContent: "flex-start"`.
- `alignItems: "baseline"` lines up the baselines, where it used to line up the bottoms.
- What the old canvas skipped without a word does what it says, such as `perspective` and `rotateY()` (since 0.53), `inset`, `zIndex`, `aspectRatio`, `backgroundPosition`, `borderStyle: "dashed"`, `mixBlendMode` or `backgroundClip: "text"`. If the picture was right without it, take it out.
- A character that no font has is an empty box, where the old canvas could find it in a font of the machine. `effing render` reports it: add a font that has it to `loadFonts`, with a `unicodeRange` to only fetch it for a text that needs it, or draw it as an SVG. A symbol such as ❤ is only drawn as an emoji with U+FE0F after it (❤️), or when it is one by itself, as 🎉 is. When it reports `�` (U+FFFD), an emoji was cut in half, by a `slice` that types text for instance. Cut between characters: `Array.from(new Intl.Segmenter().segment(text), ({ segment }) => segment)`.
- `ctx.fillText` has no pictures for emoji, only such a box. Draw text with emoji as JSX: `ctx.measureText` counts those that no font has as large as they are there.
- An image in a line of text or in a block has some room below it, as a letter has. Add `display: "block"` to it.
- Text can be a fraction of a pixel wider or narrower, and then a crowded line breaks elsewhere. Add `whiteSpace: "nowrap"` to what has to stay on one line.

## 4. Fix what is an error now

What was skipped or guessed before is now an error that says what is wrong, and nothing is drawn. `effing render` shows it.

| Error                                                      | What to do                                                                                                                                                                                    |
| ---------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `There is no font: give createCanvas one`                  | Step 1. This is also about `ctx.fillText`                                                                                                                                                     |
| `There is no font "Arial": give it to createCanvas`        | Load that font, or take the name out. A generic name such as `sans-serif` is the first font                                                                                                   |
| `Can't read the value of the style fontFamily: "Source …"` | Put quotes around a name with a word in it that starts with a digit: `fontFamily: '"Source Sans 3"'`                                                                                          |
| `Can't read the value of the style clipPath: "shape(…)"`   | Write it as `path()`, `polygon()`, `inset()`, `circle()` or `ellipse()`. There is no `shape()`, `rect()` or `xywh()`, nor a box such as `padding-box`, and `url(#…)` only works in an `<svg>` |
| `Can't read the value of the style padding: "10 20"`       | Add the units that lengths in a string need: `"10px 20px"`. The old canvas took them for pixels, also in a `transform` or a `boxShadow`                                                       |
| `Can't read the value of the style …`                      | It isn't valid CSS, such as `transform: "10px"`, or something the canvas doesn't have. The old canvas skipped it: correct it or take it out                                                   |
| `There is no style …`                                      | The same for the name of a style. `willChange`, for instance, did nothing, and can go                                                                                                         |
| `Can't draw with an object as src: …`                      | The `src` of an `<img>` is bytes. Give it a URL or a path: `` `data:image/png;base64,${buffer.toString("base64")}` ``                                                                         |
| `Can't get …`                                              | The image or the font didn't load. Where that may happen to an image, leave it out when it has no URL, or catch the error and draw without it                                                 |

## 5. Compare

Render everything again and compare it with the pictures of step 0. An annie is a TAR of frames, often QOI: `ffmpeg -i <frame> frame.png` turns one into a PNG to look at. For a layout that is off, look at step 3 first: nearly always, an element was a flex box, had its padding inside its width, or was what an absolute position was relative to.

Small differences are to be expected: letters are up to a pixel from where they were, and blurs and shadows are Chrome's. When in doubt whether the new picture is right, open the same markup in Chrome. If that looks different, it is a bug, and we would like to [hear of it](https://github.com/builtbyfew/effing/issues).
