[**Effing API Reference**](../../../README.md)

***

[Effing API Reference](../../../README.md) / [tween/src](../README.md) / tweenToArray

# Function: tweenToArray()

> **tweenToArray**\<`T`\>(`count`, `fn`, `options?`): `Promise`\<`T`[]\>

Defined in: [tween/src/tween.ts:116](https://github.com/builtbyfew/effing/blob/main/packages/tween/src/tween.ts#L116)

Tween frames with concurrency control, returning an array

## Type Parameters

### T

`T`

## Parameters

### count

`number`

Number of frames to generate

### fn

(`interval`, `index`) => `Promise`\<`T`\>

Function that takes a tween interval and index, returns a promise

### options?

Configuration options; `concurrency` defaults to the number
of available cores capped at 8 (concurrency overlaps async work such as
rasterising and encoding, not the synchronous layout and draw recording)

#### concurrency?

`number`

## Returns

`Promise`\<`T`[]\>

Promise resolving to array of resulting frames
