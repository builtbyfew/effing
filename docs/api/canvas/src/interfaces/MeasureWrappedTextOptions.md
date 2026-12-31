[**Effing API Reference**](../../../README.md)

***

[Effing API Reference](../../../README.md) / [canvas/src](../README.md) / MeasureWrappedTextOptions

# Interface: MeasureWrappedTextOptions

Defined in: [canvas/src/jsx/fit-text.ts:83](https://github.com/builtbyfew/effing/blob/main/packages/canvas/src/jsx/fit-text.ts#L83)

## Properties

### maxWidth

> **maxWidth**: `number`

Defined in: [canvas/src/jsx/fit-text.ts:92](https://github.com/builtbyfew/effing/blob/main/packages/canvas/src/jsx/fit-text.ts#L92)

How wide a line can be, in pixels.

***

### style?

> `optional` **style?**: [`CSSProperties`](CSSProperties.md)

Defined in: [canvas/src/jsx/fit-text.ts:90](https://github.com/builtbyfew/effing/blob/main/packages/canvas/src/jsx/fit-text.ts#L90)

What the text looks like: `fontFamily`, `fontSize`, `fontWeight`,
`lineHeight`, `letterSpacing`, `textWrap` and so on. It can also have styles
of the box around it, such as `padding`: those don't count. Don't use `vw`
and `vh`, as only `ctx.renderJsx` knows how large the canvas is.
