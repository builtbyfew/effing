[**Effing API Reference**](../../../README.md)

***

[Effing API Reference](../../../README.md) / [canvas/src](../README.md) / renderElement

# Function: renderElement()

> **renderElement**(`ctx`, `element`, `options?`): `Promise`\<`void`\>

Defined in: [canvas/src/jsx/render.ts:31](https://github.com/builtbyfew/effing/blob/main/packages/canvas/src/jsx/render.ts#L31)

Draws JSX on a canvas, laid out and painted as Chrome does.

It starts at the origin of `ctx`, and goes under everything that is set
there: its matrix, which can turn it in 3D, clip, alpha, filter and shadow.
Nothing is drawn when something in it can't be: a style that doesn't exist,
a font that isn't there, an image that doesn't load. A character that no
font has is drawn as an empty box, which `effing render` reports.

## Parameters

### ctx

[`CanvasRenderingContext2D`](../interfaces/CanvasRenderingContext2D.md)

### element

[`JSXNode`](../type-aliases/JSXNode.md)

### options?

[`RenderOptions`](../interfaces/RenderOptions.md) = `{}`

## Returns

`Promise`\<`void`\>

## Example

```tsx
const canvas = createCanvas(1080, 1080, { fonts });
await renderElement(canvas.getContext("2d"), <Card />);
const png = await canvas.encode("png");
```
