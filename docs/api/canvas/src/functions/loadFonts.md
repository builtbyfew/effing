[**Effing API Reference**](../../../README.md)

***

[Effing API Reference](../../../README.md) / [canvas/src](../README.md) / loadFonts

# Function: loadFonts()

> **loadFonts**(`sources`): `Promise`\<[`Fonts`](../interfaces/Fonts.md)\>

Defined in: [canvas/src/fonts.ts:105](https://github.com/builtbyfew/effing/blob/main/packages/canvas/src/fonts.ts#L105)

Loads fonts to give to `createCanvas`. Load them once, and use them for
every canvas: they remember the text that was laid out in them.

One with a `unicodeRange` is only fetched once a text needs it, unless it is
the first.

## Parameters

### sources

[`FontSource`](../interfaces/FontSource.md)[]

## Returns

`Promise`\<[`Fonts`](../interfaces/Fonts.md)\>

## Example

```ts
const fonts = await loadFonts([
  { family: "Inter", src: "https://example.com/inter.woff2" },
  { family: "Inter", src: "./inter-bold.ttf", weight: 700 },
  {
    family: "Noto Sans Arabic",
    src: "https://example.com/noto-sans-arabic.woff2",
    unicodeRange: "U+600-6FF",
  },
]);
const canvas = createCanvas(1080, 1080, { fonts });
```
