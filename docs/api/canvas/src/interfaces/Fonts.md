[**Effing API Reference**](../../../README.md)

***

[Effing API Reference](../../../README.md) / [canvas/src](../README.md) / Fonts

# Interface: Fonts

Defined in: [canvas/src/fonts.ts:30](https://github.com/builtbyfew/effing/blob/main/packages/canvas/src/fonts.ts#L30)

Fonts to draw with, from `loadFonts`.

## Extends

- `Fonts`

## Accessors

### families

#### Get Signature

> **get** **families**(): `string`[]

Defined in: [canvas/native/index.d.ts:157](https://github.com/builtbyfew/effing/blob/main/packages/canvas/native/index.d.ts#L157)

The names of the fonts, in the order they were given.

##### Returns

`string`[]

#### Inherited from

`native.Fonts.families`

## Methods

### fitText()

> **fitText**(`text`, `options`): `number`

Defined in: [canvas/src/fonts.ts:85](https://github.com/builtbyfew/effing/blob/main/packages/canvas/src/fonts.ts#L85)

The largest font size, in whole pixels, at which a text fits in a box. Gives
the smallest one allowed when it doesn't fit at that size either. An emoji
that no font has counts as the picture that `ctx.renderJsx` draws for it.

#### Parameters

##### text

`string`

##### options

[`FitTextOptions`](FitTextOptions.md)

#### Returns

`number`

#### Example

```ts
await fonts.load(title);
const fontSize = fonts.fitText(title, {
  style: { fontFamily: "Inter", fontWeight: 700 },
  maxWidth: 900,
  maxHeight: 300,
});
```

***

### load()

> **load**(`text`): `Promise`\<`void`\>

Defined in: [canvas/src/fonts.ts:66](https://github.com/builtbyfew/effing/blob/main/packages/canvas/src/fonts.ts#L66)

Fetches the fonts with a `unicodeRange` that has a character of `text`, in
upper or lower case, or the space, which sets the height of a line. It does
so in every weight and style.
`ctx.renderJsx` does so by itself for what it draws. `fitText`,
`ctx.fillText`, `ctx.measureText` and `ctx.drawImage` with an SVG can't
wait, so do it before those for a text that can have any character. It
fetches nothing when there is nothing to fetch.

#### Parameters

##### text

`string`

#### Returns

`Promise`\<`void`\>

#### Example

```ts
await fonts.load(title);
const { width } = ctx.measureText(title);
```
