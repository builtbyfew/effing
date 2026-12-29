---
"@effing/canvas": minor
---

Draw JSX and CSS as Chrome does

`@effing/canvas` is a new canvas, with a small Rust addon of its own on top of [Takumi](https://github.com/kane50613/takumi), for layout, and [Skia](https://skia.org), for painting. **Fns that were written for the one before need some changes: [MIGRATING.md](https://github.com/builtbyfew/effing/blob/main/packages/canvas/MIGRATING.md) lists them, for you or your coding agent.**

- **CSS as in Chrome.** Layout, text and painting are tested against pictures that Chrome made. Block and inline layout, grid, tables, floats, `calc()`, gradients in every form, masks, blend modes and much more now work. Elements also have the default styles of a browser: a `<div>` is no longer a flex box, for one.
- **The same picture on every machine.** A canvas only has the fonts that you give it: `createCanvas(width, height, { fonts: await loadFonts([…]) })`.
- **Errors instead of guesses.** A style that doesn't exist, a missing font and an image that doesn't load are errors that name it. A character that no font has is drawn as an empty box, and `effing render` reports it.
- **3D for all drawing.** `ctx.setTransform` and `ctx.transform` take a 4x4 matrix.
- **Lighter.** Frames take less processor time and less than half the memory.

Lottie, WebP, AVIF and GIF output, GIF and AVIF input, `encodeSync`, `toDataURL` and the registry of fonts are gone, and so are the builds for Windows and for Macs with an Intel processor.
