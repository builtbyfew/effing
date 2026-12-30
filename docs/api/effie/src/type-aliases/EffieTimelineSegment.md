[**Effing API Reference**](../../../README.md)

***

[Effing API Reference](../../../README.md) / [effie/src](../README.md) / EffieTimelineSegment

# Type Alias: EffieTimelineSegment\<S\>

> **EffieTimelineSegment**\<`S`\> = `Omit`\<[`EffieSegment`](EffieSegment.md)\<`S`\>, `"duration"` \| `"layers"`\> & `object`

Defined in: [effie/src/timeline.ts:35](https://github.com/builtbyfew/effing/blob/main/packages/effie/src/timeline.ts#L35)

An `EffieSegment` that says when it ends in the video (`until`) instead of
how long it lasts (`duration`).

## Type Parameters

### S

`S` *extends* [`EffieSources`](EffieSources.md) = [`EffieSources`](EffieSources.md)

## Type Declaration

### layers

> **layers**: [`EffieLayer`](EffieLayer.md)\<`S`\>[] \| ((`timing`) => [`EffieLayer`](EffieLayer.md)\<`S`\>[] \| `Promise`\<[`EffieLayer`](EffieLayer.md)\<`S`\>[]\>)

The segment's layers, or a function that makes them, for layers that
depend on when the segment starts or how long it lasts.

### until

> **until**: `number`

When the segment ends, in seconds from the start of the video. If the
next segment has a transition, that's when the transition completes.
