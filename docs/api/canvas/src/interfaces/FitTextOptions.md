[**Effing API Reference**](../../../README.md)

***

[Effing API Reference](../../../README.md) / [canvas/src](../README.md) / FitTextOptions

# Interface: FitTextOptions

Defined in: [canvas/src/jsx/fit-text.ts:12](https://github.com/builtbyfew/effing/blob/main/packages/canvas/src/jsx/fit-text.ts#L12)

## Properties

### fonts

> **fonts**: [`Fonts`](Fonts.md)

Defined in: [canvas/src/jsx/fit-text.ts:14](https://github.com/builtbyfew/effing/blob/main/packages/canvas/src/jsx/fit-text.ts#L14)

***

### maxFontSize?

> `optional` **maxFontSize?**: `number`

Defined in: [canvas/src/jsx/fit-text.ts:26](https://github.com/builtbyfew/effing/blob/main/packages/canvas/src/jsx/fit-text.ts#L26)

1000 when it is left out.

***

### maxHeight

> **maxHeight**: `number`

Defined in: [canvas/src/jsx/fit-text.ts:22](https://github.com/builtbyfew/effing/blob/main/packages/canvas/src/jsx/fit-text.ts#L22)

***

### maxWidth

> **maxWidth**: `number`

Defined in: [canvas/src/jsx/fit-text.ts:21](https://github.com/builtbyfew/effing/blob/main/packages/canvas/src/jsx/fit-text.ts#L21)

***

### minFontSize?

> `optional` **minFontSize?**: `number`

Defined in: [canvas/src/jsx/fit-text.ts:24](https://github.com/builtbyfew/effing/blob/main/packages/canvas/src/jsx/fit-text.ts#L24)

1 when it is left out.

***

### style?

> `optional` **style?**: `Omit`\<[`CSSProperties`](CSSProperties.md), `"fontSize"`\>

Defined in: [canvas/src/jsx/fit-text.ts:20](https://github.com/builtbyfew/effing/blob/main/packages/canvas/src/jsx/fit-text.ts#L20)

What the text looks like, but for its size: `fontFamily`, `fontWeight`,
`lineHeight`, `letterSpacing` and so on. With a `whiteSpace` of `nowrap`
it has to fit on one line.

***

### text

> **text**: `string`

Defined in: [canvas/src/jsx/fit-text.ts:13](https://github.com/builtbyfew/effing/blob/main/packages/canvas/src/jsx/fit-text.ts#L13)
