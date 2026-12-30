[**Effing API Reference**](../../../README.md)

***

[Effing API Reference](../../../README.md) / [effie/src](../README.md) / EffieTimelineData

# Type Alias: EffieTimelineData\<S\>

> **EffieTimelineData**\<`S`\> = `Omit`\<[`EffieData`](EffieData.md)\<`S`\>, `"fps"` \| `"segments"`\> & `object`

Defined in: [effie/src/timeline.ts:56](https://github.com/builtbyfew/effing/blob/main/packages/effie/src/timeline.ts#L56)

`EffieData` without `fps`, and with the segments of a timeline.

## Type Parameters

### S

`S` *extends* [`EffieSources`](EffieSources.md) = [`EffieSources`](EffieSources.md)

## Type Declaration

### segments

> **segments**: [`EffieTimelineSegment`](EffieTimelineSegment.md)\<`S`\>[]
