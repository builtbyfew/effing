[**Effing API Reference**](../../../README.md)

***

[Effing API Reference](../../../README.md) / [tween/src](../README.md) / clamp

# Function: clamp()

> **clamp**(`x`, `min?`, `max?`): `number`

Defined in: [tween/src/phase.ts:9](https://github.com/builtbyfew/effing/blob/main/packages/tween/src/phase.ts#L9)

Keep a value between two others, 0 and 1 unless you say otherwise

## Parameters

### x

`number`

Any number

### min?

`number` = `0`

Lowest result, 0 by default

### max?

`number` = `1`

Highest result, 1 by default (so give it too for a higher `min`)

## Returns

`number`

`x`, or the nearest of `min` and `max` when it's outside of them;
`min` if that's the higher of the two, as in CSS
