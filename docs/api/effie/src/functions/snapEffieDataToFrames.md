[**Effing API Reference**](../../../README.md)

***

[Effing API Reference](../../../README.md) / [effie/src](../README.md) / snapEffieDataToFrames

# Function: snapEffieDataToFrames()

> **snapEffieDataToFrames**\<`S`, `U`\>(`effieData`): [`EffieData`](../type-aliases/EffieData.md)\<`S`, `U`\>

Defined in: [effie/src/frames.ts:14](https://github.com/builtbyfew/effing/blob/main/packages/effie/src/frames.ts#L14)

Snaps segment and transition durations to whole frames, the way renderers
treat them: like layer times, each stands for its nearest whole number of
frames. A transition that rounds to no frames is left out, making a cut. A
segment that rounds to no frames keeps its duration, for validation to
reject. The first segment's transition is ignored by renderers and left as
is, and data whose `fps` isn't a positive number is returned unchanged.

FFS renders the snapped composition; use this to compute timings that agree
with it, such as where a segment starts.

## Type Parameters

### S

`S` *extends* [`EffieSources`](../type-aliases/EffieSources.md)\<`U`\>

### U

`U` *extends* `string`

## Parameters

### effieData

[`EffieData`](../type-aliases/EffieData.md)\<`S`, `U`\>

## Returns

[`EffieData`](../type-aliases/EffieData.md)\<`S`, `U`\>
