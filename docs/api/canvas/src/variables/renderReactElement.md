[**Effing API Reference**](../../../README.md)

***

[Effing API Reference](../../../README.md) / [canvas/src](../README.md) / renderReactElement

# ~~Variable: renderReactElement~~

> `const` **renderReactElement**: (`ctx`, `element`, `options?`) => `Promise`\<`void`\>

Defined in: [canvas/src/jsx/render.ts:49](https://github.com/builtbyfew/effing/blob/main/packages/canvas/src/jsx/render.ts#L49)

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

It is called `renderElement` now, as it doesn't need React. This
one takes React's `ReactNode` too, which can be a promise: that is an error.
