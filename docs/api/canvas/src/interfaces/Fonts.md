[**Effing API Reference**](../../../README.md)

***

[Effing API Reference](../../../README.md) / [canvas/src](../README.md) / Fonts

# Interface: Fonts

Defined in: [canvas/src/fonts.ts:28](https://github.com/builtbyfew/effing/blob/main/packages/canvas/src/fonts.ts#L28)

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

### load()

> **load**(`text`): `Promise`\<`void`\>

Defined in: [canvas/src/fonts.ts:61](https://github.com/builtbyfew/effing/blob/main/packages/canvas/src/fonts.ts#L61)

Fetches the fonts with a `unicodeRange` that has a character of `text`, or
the space, which sets the height of a line, in every weight and style.
`ctx.renderJsx` does so by itself for what it draws. What can't wait has to have it done before: `fillText`,
`measureText`, `findLargestUsableFontSize`, and `drawImage` for an SVG.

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
