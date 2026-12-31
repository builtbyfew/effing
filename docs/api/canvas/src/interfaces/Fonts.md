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

Defined in: [canvas/native/index.d.ts:164](https://github.com/builtbyfew/effing/blob/main/packages/canvas/native/index.d.ts#L164)

The names of the fonts, in the order they were given.

##### Returns

`string`[]

#### Inherited from

`native.Fonts.families`

## Methods

### fitText()

> **fitText**(`text`, `options`): `number`

Defined in: [canvas/src/fonts.ts:86](https://github.com/builtbyfew/effing/blob/main/packages/canvas/src/fonts.ts#L86)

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

Defined in: [canvas/src/fonts.ts:67](https://github.com/builtbyfew/effing/blob/main/packages/canvas/src/fonts.ts#L67)

Fetches the fonts, of every weight and style, with a `unicodeRange` that has
a character of `text`, in upper or lower case, or the space, which sets the
height of a line.

`ctx.renderJsx` fetches what it draws with by itself. `fitText`,
`measureText`, `ctx.fillText`, `ctx.measureText` and `ctx.drawImage` with an
SVG can't wait, so do it before those for a text that can have any character. It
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

***

### measureText()

> **measureText**(`text`, `options?`): `object`

Defined in: [canvas/src/fonts.ts:113](https://github.com/builtbyfew/effing/blob/main/packages/canvas/src/fonts.ts#L113)

How wide and high a text is that wraps at `maxWidth`, in whole pixels. A box
of that width fits closely around the lines, and they wrap the same in it. In
CSS alone it stays as wide as it may be once its text wraps. When a word is
wider than `maxWidth`, the text wraps at the width of that word.

#### Parameters

##### text

`string`

##### options?

[`MeasureTextOptions`](MeasureTextOptions.md)

#### Returns

`object`

##### height

> **height**: `number`

##### width

> **width**: `number`

#### Example

```tsx
await fonts.load(caption);
const style: CSSProperties = {
  fontFamily: "Inter",
  fontSize: 64,
  textAlign: "center",
  textWrap: "balance",
};
const { width } = fonts.measureText(caption, { style, maxWidth: 800 });
await ctx.renderJsx(
  <div style={{ ...style, width, padding: 24, background: "white" }}>
    {caption}
  </div>,
);
```
