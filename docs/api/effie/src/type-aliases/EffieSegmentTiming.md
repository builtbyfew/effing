[**Effing API Reference**](../../../README.md)

***

[Effing API Reference](../../../README.md) / [effie/src](../README.md) / EffieSegmentTiming

# Type Alias: EffieSegmentTiming

> **EffieSegmentTiming** = `object`

Defined in: [effie/src/timeline.ts:19](https://github.com/builtbyfew/effing/blob/main/packages/effie/src/timeline.ts#L19)

When a timeline's segment plays, as its `layers` function gets it.

## Properties

### duration

> **duration**: `number`

Defined in: [effie/src/timeline.ts:26](https://github.com/builtbyfew/effing/blob/main/packages/effie/src/timeline.ts#L26)

How long the segment lasts, in seconds, including its transition.

***

### frameCount

> **frameCount**: `number`

Defined in: [effie/src/timeline.ts:28](https://github.com/builtbyfew/effing/blob/main/packages/effie/src/timeline.ts#L28)

How many frames the segment lasts, including its transition.

***

### start

> **start**: `number`

Defined in: [effie/src/timeline.ts:24](https://github.com/builtbyfew/effing/blob/main/packages/effie/src/timeline.ts#L24)

When the segment starts in the video, in seconds. Its transition starts
here too, before the segment before it has ended.
