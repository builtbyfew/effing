[**Effing API Reference**](../../../README.md)

***

[Effing API Reference](../../../README.md) / [canvas/src](../README.md) / Canvas

# Interface: Canvas

Defined in: [canvas/src/canvas.ts:16](https://github.com/builtbyfew/effing/blob/main/packages/canvas/src/canvas.ts#L16)

A picture in memory to draw on.

## Properties

### fonts

> `readonly` **fonts**: [`Fonts`](Fonts.md)

Defined in: [canvas/src/canvas.ts:17](https://github.com/builtbyfew/effing/blob/main/packages/canvas/src/canvas.ts#L17)

***

### height

> `readonly` **height**: `number`

Defined in: [canvas/src/canvas.ts:22](https://github.com/builtbyfew/effing/blob/main/packages/canvas/src/canvas.ts#L22)

***

### width

> `readonly` **width**: `number`

Defined in: [canvas/src/canvas.ts:21](https://github.com/builtbyfew/effing/blob/main/packages/canvas/src/canvas.ts#L21)

## Methods

### encode()

> **encode**(`format`, `quality?`): `Promise`\<`Buffer`\<`ArrayBufferLike`\>\>

Defined in: [canvas/src/canvas.ts:42](https://github.com/builtbyfew/effing/blob/main/packages/canvas/src/canvas.ts#L42)

The picture as a file, as it is now: later drawing doesn't change it.
QOI is the fastest to make, and what suits an annie.

#### Parameters

##### format

[`ImageFormat`](../type-aliases/ImageFormat.md)

##### quality?

`number` = `92`

From 0 to 100, for JPEG

#### Returns

`Promise`\<`Buffer`\<`ArrayBufferLike`\>\>

***

### getContext()

> **getContext**(`type`): [`CanvasRenderingContext2D`](CanvasRenderingContext2D.md)

Defined in: [canvas/src/canvas.ts:31](https://github.com/builtbyfew/effing/blob/main/packages/canvas/src/canvas.ts#L31)

The context to draw with: the same one every time.

#### Parameters

##### type

`"2d"`

#### Returns

[`CanvasRenderingContext2D`](CanvasRenderingContext2D.md)
