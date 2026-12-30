[**Effing API Reference**](../../../README.md)

***

[Effing API Reference](../../../README.md) / [effie/src](../README.md) / EffieTimeline

# Type Alias: EffieTimeline

> **EffieTimeline** = `object`

Defined in: [effie/src/timeline.ts:63](https://github.com/builtbyfew/effing/blob/main/packages/effie/src/timeline.ts#L63)

## Properties

### beatAt

> **beatAt**: (`n`) => `number`

Defined in: [effie/src/timeline.ts:68](https://github.com/builtbyfew/effing/blob/main/packages/effie/src/timeline.ts#L68)

When beat `n` falls in the video, in seconds, on the nearest whole frame.
Beats count from 0, and `n` can be a fraction.

#### Parameters

##### n

`number`

#### Returns

`number`

***

### beats

> **beats**: (`count`) => `number`

Defined in: [effie/src/timeline.ts:70](https://github.com/builtbyfew/effing/blob/main/packages/effie/src/timeline.ts#L70)

How long `count` beats last, in seconds.

#### Parameters

##### count

`number`

#### Returns

`number`

***

### effieData

> **effieData**: \<`S`\>(`data`) => `Promise`\<[`EffieData`](EffieData.md)\<`S`\>\>

Defined in: [effie/src/timeline.ts:75](https://github.com/builtbyfew/effing/blob/main/packages/effie/src/timeline.ts#L75)

Makes an `EffieData` whose segments end when their `until` says. Their
`layers` functions are all called at once.

#### Type Parameters

##### S

`S` *extends* [`EffieSources`](EffieSources.md)

#### Parameters

##### data

[`EffieTimelineData`](EffieTimelineData.md)\<`S`\>

#### Returns

`Promise`\<[`EffieData`](EffieData.md)\<`S`\>\>
