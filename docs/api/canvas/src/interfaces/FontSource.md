[**Effing API Reference**](../../../README.md)

***

[Effing API Reference](../../../README.md) / [canvas/src](../README.md) / FontSource

# Interface: FontSource

Defined in: [canvas/src/fonts.ts:11](https://github.com/builtbyfew/effing/blob/main/packages/canvas/src/fonts.ts#L11)

What an `@font-face` rule says of a font file.

## Properties

### family

> **family**: `string`

Defined in: [canvas/src/fonts.ts:13](https://github.com/builtbyfew/effing/blob/main/packages/canvas/src/fonts.ts#L13)

The name that `font-family` and `ctx.font` know it by.

***

### src

> **src**: [`FileSource`](../type-aliases/FileSource.md)

Defined in: [canvas/src/fonts.ts:15](https://github.com/builtbyfew/effing/blob/main/packages/canvas/src/fonts.ts#L15)

A TTF, OTF, WOFF or WOFF2 file.

***

### style?

> `optional` **style?**: `string`

Defined in: [canvas/src/fonts.ts:22](https://github.com/builtbyfew/effing/blob/main/packages/canvas/src/fonts.ts#L22)

`italic`, say. The style that the file has when it is left out.

***

### unicodeRange?

> `optional` **unicodeRange?**: `string`

Defined in: [canvas/src/fonts.ts:29](https://github.com/builtbyfew/effing/blob/main/packages/canvas/src/fonts.ts#L29)

The characters to use it for, as `U+0-FF, U+131`. All when left out. As in
a browser, a font with a range is only fetched once a text needs it, and
is a normal one of weight 400 unless it says otherwise. The first font is
always fetched, and bytes are there already.

***

### weight?

> `optional` **weight?**: `string` \| `number`

Defined in: [canvas/src/fonts.ts:20](https://github.com/builtbyfew/effing/blob/main/packages/canvas/src/fonts.ts#L20)

The weight it is for, or two for a range: `"100 900"`. The weights that
the file has when it is left out.
