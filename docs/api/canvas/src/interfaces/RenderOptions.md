[**Effing API Reference**](../../../README.md)

***

[Effing API Reference](../../../README.md) / [canvas/src](../README.md) / RenderOptions

# Interface: RenderOptions

Defined in: [canvas/src/jsx/render.ts:8](https://github.com/builtbyfew/effing/blob/main/packages/canvas/src/jsx/render.ts#L8)

## Extends

- `Omit`\<`SceneOptions`, `"width"` \| `"height"`\>

## Properties

### emoji?

> `optional` **emoji?**: `"none"` \| [`EmojiStyle`](../type-aliases/EmojiStyle.md)

Defined in: [canvas/src/jsx/scene.ts:22](https://github.com/builtbyfew/effing/blob/main/packages/canvas/src/jsx/scene.ts#L22)

Where the pictures of emoji come from that no font has; `twemoji` when it
is left out. With `"none"` a font may draw ❤️ as the symbol ❤, and an emoji
that no font has at all is an empty box, as any other character is.

#### Inherited from

`Omit.emoji`

***

### height?

> `optional` **height?**: `number`

Defined in: [canvas/src/jsx/render.ts:12](https://github.com/builtbyfew/effing/blob/main/packages/canvas/src/jsx/render.ts#L12)

The same for the height. To draw at another scale, there is `ctx.scale`.

***

### imageCache?

> `optional` **imageCache?**: [`ImageCache`](../type-aliases/ImageCache.md)

Defined in: [canvas/src/jsx/scene.ts:27](https://github.com/builtbyfew/effing/blob/main/packages/canvas/src/jsx/scene.ts#L27)

Keeps the images of `<img>` and `url()`, by URL. Give the frames of an
animation the same `new Map()`, and they load each image once.

#### Inherited from

`Omit.imageCache`

***

### userAgent?

> `optional` **userAgent?**: `string`

Defined in: [canvas/src/jsx/scene.ts:29](https://github.com/builtbyfew/effing/blob/main/packages/canvas/src/jsx/scene.ts#L29)

The User-Agent to ask servers for images with.

#### Inherited from

`Omit.userAgent`

***

### width?

> `optional` **width?**: `number`

Defined in: [canvas/src/jsx/render.ts:10](https://github.com/builtbyfew/effing/blob/main/packages/canvas/src/jsx/render.ts#L10)

What to lay out in, in pixels: the width of the canvas when it is left out.
