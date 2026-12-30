[**Effing API Reference**](../../../README.md)

***

[Effing API Reference](../../../README.md) / [canvas/src](../README.md) / CanvasOptions

# Interface: CanvasOptions

Defined in: [canvas/src/canvas.ts:7](https://github.com/builtbyfew/effing/blob/main/packages/canvas/src/canvas.ts#L7)

## Properties

### fonts?

> `optional` **fonts?**: [`Fonts`](Fonts.md)

Defined in: [canvas/src/canvas.ts:13](https://github.com/builtbyfew/effing/blob/main/packages/canvas/src/canvas.ts#L13)

The fonts to draw text in, from `loadFonts`: these and no others, whatever
the machine has installed. The first is for text that names none, and a
character that a font lacks is looked for in all of them, in order.
