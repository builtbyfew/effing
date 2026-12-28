[**Effing API Reference**](../../../README.md)

***

[Effing API Reference](../../../README.md) / [canvas/src](../README.md) / findLargestUsableFontSize

# Function: findLargestUsableFontSize()

> **findLargestUsableFontSize**(`options`): `number`

Defined in: [canvas/src/jsx/fit-text.ts:29](https://github.com/builtbyfew/effing/blob/main/packages/canvas/src/jsx/fit-text.ts#L29)

The largest font size, in whole pixels, at which a text fits in a box. Gives
the smallest one allowed when it doesn't fit at that size either. It loads no
pictures, so every character has to be in the fonts, emoji too.

## Parameters

### options

[`FitTextOptions`](../interfaces/FitTextOptions.md)

## Returns

`number`
