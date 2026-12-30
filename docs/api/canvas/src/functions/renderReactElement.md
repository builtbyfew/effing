[**Effing API Reference**](../../../README.md)

***

[Effing API Reference](../../../README.md) / [canvas/src](../README.md) / renderReactElement

# ~~Function: renderReactElement()~~

> **renderReactElement**(`ctx`, `element`, `options?`): `Promise`\<`void`\>

Defined in: [canvas/src/jsx/render.ts:16](https://github.com/builtbyfew/effing/blob/main/packages/canvas/src/jsx/render.ts#L16)

## Parameters

### ctx

[`CanvasRenderingContext2D`](../interfaces/CanvasRenderingContext2D.md)

### element

`unknown`

### options?

[`RenderOptions`](../interfaces/RenderOptions.md)

## Returns

`Promise`\<`void`\>

## Deprecated

Use `ctx.renderJsx(element, options)`, which draws the same. This
one takes React's `ReactNode` too, which can be a promise: that is an error.
