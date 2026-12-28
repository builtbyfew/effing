[**Effing API Reference**](../../../README.md)

***

[Effing API Reference](../../../README.md) / [canvas/src](../README.md) / FitTextOptions

# Interface: FitTextOptions

Defined in: [canvas/src/jsx/fit-text.ts:7](https://github.com/builtbyfew/effing/blob/main/packages/canvas/src/jsx/fit-text.ts#L7)

## Properties

### fonts

> **fonts**: [`Fonts`](Fonts.md)

Defined in: [canvas/src/jsx/fit-text.ts:9](https://github.com/builtbyfew/effing/blob/main/packages/canvas/src/jsx/fit-text.ts#L9)

***

### maxFontSize?

> `optional` **maxFontSize?**: `number`

Defined in: [canvas/src/jsx/fit-text.ts:21](https://github.com/builtbyfew/effing/blob/main/packages/canvas/src/jsx/fit-text.ts#L21)

1000 when it is left out.

***

### maxHeight

> **maxHeight**: `number`

Defined in: [canvas/src/jsx/fit-text.ts:17](https://github.com/builtbyfew/effing/blob/main/packages/canvas/src/jsx/fit-text.ts#L17)

***

### maxWidth

> **maxWidth**: `number`

Defined in: [canvas/src/jsx/fit-text.ts:16](https://github.com/builtbyfew/effing/blob/main/packages/canvas/src/jsx/fit-text.ts#L16)

***

### minFontSize?

> `optional` **minFontSize?**: `number`

Defined in: [canvas/src/jsx/fit-text.ts:19](https://github.com/builtbyfew/effing/blob/main/packages/canvas/src/jsx/fit-text.ts#L19)

1 when it is left out.

***

### style?

> `optional` **style?**: `Omit`\<`CSSProperties`, `"fontSize"`\>

Defined in: [canvas/src/jsx/fit-text.ts:15](https://github.com/builtbyfew/effing/blob/main/packages/canvas/src/jsx/fit-text.ts#L15)

What the text looks like, but for its size: `fontFamily`, `fontWeight`,
`lineHeight`, `letterSpacing` and so on. With a `whiteSpace` of `nowrap`
it has to fit on one line.

***

### text

> **text**: `string`

Defined in: [canvas/src/jsx/fit-text.ts:8](https://github.com/builtbyfew/effing/blob/main/packages/canvas/src/jsx/fit-text.ts#L8)
