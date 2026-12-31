[**Effing API Reference**](../../../README.md)

***

[Effing API Reference](../../../README.md) / [canvas/src](../README.md) / RenderOptions

# Interface: RenderOptions

Defined in: [canvas/src/jsx/render.ts:5](https://github.com/builtbyfew/effing/blob/main/packages/canvas/src/jsx/render.ts#L5)

## Extends

- `Omit`\<`SceneOptions`, `"width"` \| `"height"`\>

## Properties

### emoji?

> `optional` **emoji?**: `"none"` \| [`EmojiStyle`](../type-aliases/EmojiStyle.md)

Defined in: [canvas/src/jsx/scene.ts:25](https://github.com/builtbyfew/effing/blob/main/packages/canvas/src/jsx/scene.ts#L25)

Where the pictures of emoji come from that no font has; `twemoji` when it
is left out, and also for the emoji that another set lacks. One that isn't
there either is an empty box, as any other character that no font has. With
`"none"` they all are, and a font may draw ❤️ as the symbol ❤.

#### Inherited from

`Omit.emoji`

***

### height?

> `optional` **height?**: `number`

Defined in: [canvas/src/jsx/render.ts:9](https://github.com/builtbyfew/effing/blob/main/packages/canvas/src/jsx/render.ts#L9)

The same for the height. To draw at another scale, there is `ctx.scale`.

***

### imageCache?

> `optional` **imageCache?**: [`ImageCache`](../type-aliases/ImageCache.md)

Defined in: [canvas/src/jsx/scene.ts:30](https://github.com/builtbyfew/effing/blob/main/packages/canvas/src/jsx/scene.ts#L30)

Keeps the images of `<img>` and `url()`, by URL. Give the frames of an
animation the same `new Map()`, and they load each image once.

#### Inherited from

`Omit.imageCache`

***

### userAgent?

> `optional` **userAgent?**: `string`

Defined in: [canvas/src/jsx/scene.ts:32](https://github.com/builtbyfew/effing/blob/main/packages/canvas/src/jsx/scene.ts#L32)

The User-Agent to ask servers for images with.

#### Inherited from

`Omit.userAgent`

***

### width?

> `optional` **width?**: `number`

Defined in: [canvas/src/jsx/render.ts:7](https://github.com/builtbyfew/effing/blob/main/packages/canvas/src/jsx/render.ts#L7)

What to lay out in, in pixels: the width of the canvas when it is left out.
