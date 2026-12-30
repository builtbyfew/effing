---
"@effing/canvas": minor
---

Fetch a font with a `unicodeRange` only once a text needs it, as a browser does

A project can list fonts for Chinese, Arabic or symbols without downloading them for every picture:

```ts
const fonts = await loadFonts([
  { family: "Inter", src: inter },
  { family: "Noto Sans SC", src: notoSansSC, unicodeRange: "U+2E80-9FFF" },
]);
```

`ctx.renderJsx` waits for the fonts that it needs. `ctx.measureText`, `ctx.fillText`, `fonts.fitText` and `ctx.drawImage` with an SVG can't wait: do `await fonts.load(text)` first for a text that can have any character, such as a title from data. The first font is always fetched, and fonts given as bytes are used right away. A font that is fetched later and has no `weight` or `style` counts as a normal one of weight 400.

Where the first font has no space, for instance as its `unicodeRange` leaves it out, the height of a line now comes from the first font that has one.
