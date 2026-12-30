[**Effing API Reference**](../../../README.md)

***

[Effing API Reference](../../../README.md) / [effie/src](../README.md) / effieTimeline

# Function: effieTimeline()

> **effieTimeline**(`__namedParameters`): [`EffieTimeline`](../type-aliases/EffieTimeline.md)

Defined in: [effie/src/timeline.ts:112](https://github.com/builtbyfew/effing/blob/main/packages/effie/src/timeline.ts#L112)

Makes a timeline, to place segments by when they end in the video, such as
on a beat of the music, instead of by how long they last.

The timeline works out each segment's duration, including the overlap of its
transition. It rounds the cuts to whole frames, not the durations, so
rounding doesn't add up over the video.

## Parameters

### \_\_namedParameters

[`EffieTimelineOptions`](../type-aliases/EffieTimelineOptions.md)

## Returns

[`EffieTimeline`](../type-aliases/EffieTimeline.md)

## Example

```ts
const film = effieTimeline({ fps: 30, bpm: 120, firstBeat: 0.12 });

const video = await film.effieData({
  width: 1080,
  height: 1920,
  cover: "https://example.com/cover.png",
  background: { type: "color", color: "black" },
  audio: { source: "https://example.com/music.mp3" },
  segments: [
    {
      until: film.beatAt(8),
      layers: [{ type: "image", source: "https://example.com/1.png" }],
    },
    {
      until: film.beatAt(16),
      transition: { type: "fade", duration: film.beats(1) },
      layers: [{ type: "image", source: "https://example.com/2.png" }],
    },
  ],
});
```
