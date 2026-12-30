[**Effing API Reference**](../../../README.md)

***

[Effing API Reference](../../../README.md) / [canvas/src](../README.md) / FitTextOptions

# Interface: FitTextOptions

Defined in: [canvas/src/jsx/fit-text.ts:11](https://github.com/builtbyfew/effing/blob/main/packages/canvas/src/jsx/fit-text.ts#L11)

## Properties

### fonts

> **fonts**: [`Fonts`](Fonts.md)

Defined in: [canvas/src/jsx/fit-text.ts:13](https://github.com/builtbyfew/effing/blob/main/packages/canvas/src/jsx/fit-text.ts#L13)

***

### maxFontSize?

> `optional` **maxFontSize?**: `number`

Defined in: [canvas/src/jsx/fit-text.ts:25](https://github.com/builtbyfew/effing/blob/main/packages/canvas/src/jsx/fit-text.ts#L25)

1000 when it is left out.

***

### maxHeight

> **maxHeight**: `number`

Defined in: [canvas/src/jsx/fit-text.ts:21](https://github.com/builtbyfew/effing/blob/main/packages/canvas/src/jsx/fit-text.ts#L21)

***

### maxWidth

> **maxWidth**: `number`

Defined in: [canvas/src/jsx/fit-text.ts:20](https://github.com/builtbyfew/effing/blob/main/packages/canvas/src/jsx/fit-text.ts#L20)

***

### minFontSize?

> `optional` **minFontSize?**: `number`

Defined in: [canvas/src/jsx/fit-text.ts:23](https://github.com/builtbyfew/effing/blob/main/packages/canvas/src/jsx/fit-text.ts#L23)

1 when it is left out.

***

### style?

> `optional` **style?**: `Omit`\<[`CSSProperties`](CSSProperties.md), `"fontSize"`\>

Defined in: [canvas/src/jsx/fit-text.ts:19](https://github.com/builtbyfew/effing/blob/main/packages/canvas/src/jsx/fit-text.ts#L19)

What the text looks like, but for its size: `fontFamily`, `fontWeight`,
`lineHeight`, `letterSpacing` and so on. With a `whiteSpace` of `nowrap`
it has to fit on one line.

***

### text

> **text**: `string`

Defined in: [canvas/src/jsx/fit-text.ts:12](https://github.com/builtbyfew/effing/blob/main/packages/canvas/src/jsx/fit-text.ts#L12)
