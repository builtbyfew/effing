# @effing/effie

**Declarative video composition format for programmatic video creation.**

> Part of the [**Effing**](../../README.md) family — programmatic video creation with TypeScript.

Define video compositions with typed segments, layers, transitions, effects, and motion — then render with `@effing/ffs`.

## Installation

```bash
npm install @effing/effie
```

## Concepts

### EffieData

The root structure describing a complete video composition:

```typescript
type EffieData = {
  width: number; // Frame width in pixels (positive)
  height: number; // Frame height in pixels (positive)
  fps: number; // Frames per second (positive)
  cover: EffieWebUrl; // Cover image URL (PNG or JPEG) — direct URL only, NOT a #ref
  sources?: EffieSources; // Named source references (for reuse)
  background: EffieBackground; // All-encompassing background
  audio?: EffieAudio; // Global soundtrack
  segments: EffieSegment[]; // Consecutive video segments (rendered in order)
};
```

All required fields above must be present. `cover` is a direct URL — unlike other source-bearing fields, it does **not** accept `#ref`. Make the cover a PNG or JPEG: it is meant to be shown in pages and players, and browsers can't display QOI.

### Backgrounds

`EffieBackground` is a discriminated union with three variants:

| `type`  | Required fields  | Optional fields            |
| ------- | ---------------- | -------------------------- |
| `image` | `source`         | —                          |
| `video` | `source`         | `seek` (seconds into clip) |
| `color` | `color` (string) | —                          |

```typescript
type EffieBackground =
  | { type: "image"; source: EffieSource }
  | { type: "video"; source: EffieSource; seek?: number }
  | { type: "color"; color: string };
```

`color` accepts a color name that FFmpeg knows (most of those of CSS, but not all: `grey`, `lightgray` and `transparent` fail, for instance) or a hex string (`#RRGGBB` or `0xRRGGBB`, optionally with `AA` alpha), and either can end in an alpha from 0 to 1, as in `black@0.5`. The schema rejects other formats, such as `#fff` or `rgb(0, 0, 0)`, but doesn't check that a name exists.

An `image` background, like an image layer, can be a PNG, JPEG or QOI image. A segment-level `background` overrides the top-level background for that segment only.

### Audio

```typescript
type EffieAudio = {
  source: EffieSource;
  volume?: number; // [0, 1] — runtime-enforced
  fadeIn?: number; // fade-in duration in seconds
  fadeOut?: number; // fade-out duration in seconds
  seek?: number; // seek to this position in seconds
};
```

Audio can appear at the top level (global soundtrack across all segments) and/or per-segment (mixed on top of the global track for that segment). `volume` is the only audio field validated at runtime — it must be in `[0, 1]`.

### Segments & Layers

Videos are composed of **segments** (consecutive time blocks) containing **layers** (stacked visual elements):

```typescript
type EffieSegment = {
  duration: number; // Duration in seconds (positive)
  layers: EffieLayer[]; // Visual layers, stacked bottom → top
  background?: EffieBackground; // Override global background for this segment
  audio?: EffieAudio; // Segment-specific audio
  transition?: EffieTransition; // Transition INTO this segment — ignored on segment 0
};

type EffieLayer = {
  type: "image" | "animation"; // PNG, JPEG or QOI image, or Annie TAR
  source: EffieSource; // URL or #reference
  delay?: number; // Defer when the layer's content starts playing (non-negative; defaults to 0)
  from?: number; // Hide the layer until this segment time; its content keeps playing from t=0 regardless (defaults to `delay`)
  until?: number; // Visible until this segment time (seconds; defaults to `segment.duration`)
  effects?: EffieEffect[]; // Visual effects (see below)
  motion?: EffieMotion; // Motion animation (see below)
};
```

Layers in a segment are stacked **bottom to top**: `layers[0]` is drawn first, later entries paint over it. A segment's `transition` describes how that segment enters from the previous one and overlaps both segments (see [Transitions](#transitions) for the timing); the very first segment's transition is silently ignored.

All three timing fields are in seconds of segment time (where `t = 0` is when the segment begins). `delay` and `from` both make a layer appear later in a segment, but they treat the content differently:

- `from: t` is a visibility gate — the layer is hidden until segment time `t`, but its content has been playing since `t = 0`, so an animation would skip its first `t` seconds. Effect and motion `start` values are measured from segment `t = 0`.
- `delay: t` defers when the content itself starts — an animation begins from its first frame, just `t` seconds later. Effect and motion `start` values are measured from when the content begins (segment time `delay`).

For static image layers the two are visually equivalent. `from` defaults to `delay` so an unset `from` doesn't show an empty layer during the deferred span. `until` defaults to `segment.duration`. Set `from` or `until` explicitly only when you want a tighter visibility window.

An animation that ends before its layer does shows its last frame until the layer ends. Effects play over that held frame as they would over copies of it (a scroll keeps moving it until the layer ends), so an animation needs no trailing frames that repeat its last one, even under a fade-out.

Renderers work in whole frames, so each of the three times stands for its nearest frame (at 30 fps, `2.933`, `2.9333` and `88/30` all mean frame 88). A layer shows on every frame from its `from` frame to its `until` frame, both included, so a layer that ends at frame 88 hands over cleanly to one that starts at frame 88 or 89.

### Effects vs Motion

**Effects** and **Motion** serve different purposes:

| Aspect           | Effects                                    | Motion                                      |
| ---------------- | ------------------------------------------ | ------------------------------------------- |
| **What it does** | Transforms the layer's visual appearance   | Animates the layer's position on screen     |
| **Examples**     | Fade in/out, saturation, scrolling content | Bounce, shake, slide into view              |
| **Technically**  | Pixel filters applied to the layer source  | X/Y coordinate animation during compositing |

A layer can have **multiple effects** (applied in sequence) but only **one motion** — you can fade in and saturate simultaneously, but a layer can only move in one way at a time.

### Source References

To avoid duplicating long URLs, define sources once in the top-level `sources` map and reference them as `#name` from any `source: EffieSource` field — segment/global backgrounds, segment/global audio, and any layer:

```typescript
const video = effieData({
  sources: {
    bg: "https://example.com/background.mp4",
    music: "https://example.com/audio.mp3",
  },
  background: { type: "video", source: "#bg" },
  audio: { source: "#music", volume: 0.8 },
  // ...
});
```

The top-level `cover` field is the one exception: it must be a direct `EffieWebUrl` and does **not** accept `#ref`. Every `#name` used elsewhere must resolve to a key in `sources` — this is enforced at runtime by the schema.

## Quick Start

```typescript
import { effieData, effieSegment, effieLayer } from "@effing/effie";

const video = effieData({
  width: 1080,
  height: 1920,
  fps: 30,
  cover: "https://example.com/cover.png",
  background: { type: "color", color: "#1a1a2e" },
  segments: [
    effieSegment({
      duration: 5,
      layers: [
        effieLayer({
          type: "animation",
          source: "https://example.com/intro.tar",
          effects: [{ type: "fade-in", start: 0, duration: 1 }],
        }),
      ],
    }),
    effieSegment({
      duration: 4,
      transition: { type: "slide", direction: "left", duration: 0.5 },
      layers: [
        effieLayer({ type: "image", source: "https://example.com/slide.png" }),
      ],
    }),
  ],
});
```

## Timeline

In a video cut to music, you know when each segment has to end rather than how long it lasts. `effieTimeline()` lets you say it that way:

```typescript
import { effieTimeline } from "@effing/effie";

const film = effieTimeline({ fps: 30, bpm: 120, firstBeat: 0.12 });

const video = await film.effieData({
  width: 1080,
  height: 1920,
  cover: "https://example.com/cover.png",
  background: { type: "color", color: "#1a1a2e" },
  audio: { source: "https://example.com/music.mp3" },
  segments: [
    {
      until: film.beatAt(8),
      layers: [{ type: "image", source: "https://example.com/one.png" }],
    },
    {
      until: film.beatAt(16),
      transition: { type: "fade", duration: film.beats(1) },
      layers: async ({ start, frameCount }) => [
        { type: "animation", source: await zoomUrl(frameCount) },
        {
          type: "image",
          source: "https://example.com/price.png",
          delay: film.beatAt(12) - start,
        },
      ],
    },
  ],
});
```

`film.effieData()` takes what `effieData()` takes, with three differences:

- **`fps`** comes from the timeline.
- **`until`** replaces a segment's `duration`. It's when the segment ends, in seconds from the start of the video. If the next segment has a transition, that's when the transition completes: above, the second segment is fully in on beat 8. The timeline works out the durations, including the overlap of the transitions.
- **`layers`** can be a function, for layers that depend on when the segment plays, like an animation (`zoomUrl` above) that has to last as long as the segment. It gets the segment's `start` in the video, its `duration` and its `frameCount`, all including the segment's transition. Times inside a layer count from the start of the segment, as always, so subtract `start` from a time in the video.

It returns a promise of a normal `EffieData`. If you make segments outside the call, give them the type `EffieTimelineSegment<typeof sources>`, with `sources` declared `as const`, or just `EffieTimelineSegment` if the effie has no `sources`.

| Method            | Returns                                                                          |
| ----------------- | -------------------------------------------------------------------------------- |
| `beatAt(n)`       | When beat `n` falls in the video, on the nearest whole frame. Beats count from 0 |
| `beats(count)`    | How long `count` beats last                                                      |
| `effieData(data)` | The `EffieData`, as a promise                                                    |

`firstBeat` is when beat 0 falls in the video, in seconds (default 0). To start the music further in, seek a whole number of beats, such as `seek: film.beats(8)`: `firstBeat` then stays the same.

The cuts are rounded to whole frames, not the durations. Durations that are each rounded on their own drift away from the music: at 128 bpm and 30 fps, eight segments of four beats end two frames early.

Only `beatAt()` and `beats()` need a `bpm`. `until` takes any time in seconds, so it can also follow a list of times you measured. For a video in which each segment lasts as long as its own content, such as a voice-over, `effieData()` with a `duration` per segment is simpler.

## Validation

`@effing/effie` ships two complementary checking layers:

- **Type checking** — `effieData()`, `effieSegment()`, `effieLayer()`, and `effieBackground()` are **identity functions at runtime**; they exist purely to give TypeScript better inference (especially for `#ref` literal types). Calling them does **not** perform any structural validation.
- **Runtime validation** — import the zod schemas from `@effing/effie` (zod is an optional peer dependency) and call `safeParse`:

```typescript
import { effieDataSchema } from "@effing/effie";

const result = effieDataSchema.safeParse(unknownInput);
if (!result.success) {
  console.error(result.error.issues);
} else {
  const data = result.data; // typed EffieData
}
```

Schemas are also exported per shape (`effieSegmentSchema`, `effieLayerSchema`, `effieBackgroundSchema`, `effieAudioSchema`, `effieTransitionSchema`, `effieEffectSchema`, `effieMotionSchema`) and as factories (`createEffieDataSchema(urlSchema)`) when you need to extend the URL universe — `effieDataWithFilesSchema` is one such variant that also accepts `file:` URLs for trusted operations.

## API Overview

### Type Helpers

| Export              | Description                                 |
| ------------------- | ------------------------------------------- |
| `effieData()`       | Create typed EffieData                      |
| `effieSegment()`    | Create typed EffieSegment                   |
| `effieLayer()`      | Create typed EffieLayer                     |
| `effieBackground()` | Create typed EffieBackground                |
| `effieWebUrl()`     | Validate and cast `http`/`data` URL strings |
| `effieFileUrl()`    | Validate and cast `file:` URL strings       |

### Timeline

| Export            | Description                                                                    |
| ----------------- | ------------------------------------------------------------------------------ |
| `effieTimeline()` | Place segments by when they end, such as on a beat (see [Timeline](#timeline)) |

### Partitioning Helpers

For distributed rendering, split compositions into segments and join them back:

| Export                  | Description                                         |
| ----------------------- | --------------------------------------------------- |
| `effieDataForSegment()` | Extract minimal data for rendering a single segment |
| `effieDataForJoin()`    | Create data for joining pre-rendered segments       |

```typescript
import { effieDataForSegment, effieDataForJoin } from "@effing/effie";

// Split: get minimal effie data for each segment
const segmentEffie = effieDataForSegment(effieData, segmentIndex);

// After rendering segments, join them:
const joinEffie = effieDataForJoin(effieData, [
  "https://example.com/seg0.mp4",
  "https://example.com/seg1.mp4",
]);
```

### Frame Helpers

| Export                    | Description                                                                                         |
| ------------------------- | --------------------------------------------------------------------------------------------------- |
| `snapEffieDataToFrames()` | Snap segment and transition durations to whole frames, as renderers do, to compute matching timings |

### Types

| Type              | Description                            |
| ----------------- | -------------------------------------- |
| `EffieData`       | Root video composition                 |
| `EffieSegment`    | A time segment with layers             |
| `EffieLayer`      | An image or animation layer            |
| `EffieBackground` | Color, image, or video background      |
| `EffieTransition` | Transition between segments            |
| `EffieEffect`     | Layer effects (fade, saturate, scroll) |
| `EffieMotion`     | Layer motion (bounce, shake, slide)    |
| `EffieAudio`      | Audio configuration                    |
| `EffieSources`    | Named source map                       |
| `EffieSource`     | URL or #reference                      |

## Transitions

A transition straddles the boundary between two segments: the new segment starts `transition.duration` seconds _before_ the boundary (overlapping the end of the previous segment) and the transition completes _at_ the boundary. The new segment's clock — and therefore its layer timing (`delay`, `from`, effect/motion `start`) — is measured from that earlier start, not from the boundary, so a layer with `delay: 0` is already on-screen while the transition is animating.

Like layer times, segment and transition durations stand for their nearest whole number of frames, so a video runs exactly as long as its frames and its audio. A transition that rounds to no frames is a cut.

Available transition types:

| Type       | Properties             | Description        |
| ---------- | ---------------------- | ------------------ |
| `fade`     | `easing?` or `through` | Crossfade variants |
| `barn`     | `orientation`, `mode`  | Barn door wipes    |
| `circle`   | `mode`                 | Circle wipes       |
| `wipe`     | `direction`            | Wipe               |
| `slide`    | `direction`            | Slide              |
| `smooth`   | `direction`            | Smooth wipe        |
| `slice`    | `direction`            | Slice              |
| `zoom`     |                        | Zoom               |
| `dissolve` |                        | Dissolve           |
| `pixelize` |                        | Pixelate           |
| `radial`   |                        | Radial wipe        |

### Fade options

- `easing`: `"linear"` (default), `"ease-in"`, or `"ease-out"` — for direct crossfades
- `through`: `"black"`, `"white"`, or `"grays"` — fade through a color

### Circle options

- `mode`: `"open"` (default), `"close"`, or `"crop"`

### Barn door options

- `orientation`: `"horizontal"` (default) or `"vertical"`
- `mode`: `"open"` (default) or `"close"`

### Directional options (wipe, slide, smooth, slice)

- `direction`: `"left"` (default), `"right"`, `"up"`, or `"down"`

## Effects

| Type           | Properties                          | Description    |
| -------------- | ----------------------------------- | -------------- |
| `fade-in`      | `start`, `duration`                 | Fade in        |
| `fade-out`     | `start`, `duration`                 | Fade out       |
| `saturate-in`  | `start`, `duration`                 | Saturation in  |
| `saturate-out` | `start`, `duration`                 | Saturation out |
| `scroll`       | `direction`, `distance`, `duration` | Scroll layer   |

### Scroll options

- `direction`: which way the content moves — `"left"`, `"right"`, `"up"`, or `"down"`
- `distance`: how far to scroll, expressed in frame widths (`left`/`right`) or frame heights (`up`/`down`)
- `duration`: scroll duration in seconds

The layer's source must be `(1 + distance)` times the frame dimension along the scroll axis. Example: a 1080-wide frame with `direction: "left"`, `distance: 1` requires a source 2160 px wide so the scroll covers exactly one frame width without revealing empty edges. Fractional values follow the same rule — `distance: 0.5` needs a source 1.5× the frame size and produces a half-frame drift.

## Motion

All motion variants share optional `start` and `duration`, in seconds. `start` is measured from when the layer's content begins (segment time `delay`) and defaults to 0; `duration` defaults to 1. Like `delay`, `start` stands for its nearest frame. Variant-specific fields:

| Type     | Required    | Optional                        | Description                           |
| -------- | ----------- | ------------------------------- | ------------------------------------- |
| `bounce` | —           | `amplitude`                     | Bouncing motion                       |
| `shake`  | —           | `intensity`, `frequency`        | Circles the layer around its position |
| `slide`  | `direction` | `distance`, `reverse`, `easing` | Slide animation                       |

`direction` is required for `slide` only; `bounce` and `shake` need no required fields beyond `type`.

A shake moves the layer in a circle around its position. Its `intensity` is the circle's radius: the maximum offset along each axis, in pixels of the full-size frame (default 10). A scaled render scales it with the frame, so the shake looks the same relative to the frame at any scale. Its `frequency` is its speed in half-turns per second, not in Hz: the layer completes one circle every 2/frequency seconds (default 4, i.e. two circles per second). The circle starts straight below the layer's position, and the layer is at rest before `start` and after `start + duration`, so it jumps onto the circle when the shake begins and back to its position when it ends.

## Runtime Constraints

### Enforced by `effieDataSchema`

The schema rejects the following at parse time:

- **Volume** — `audio.volume` must be in `[0, 1]`.
- **Source references** — every `#name` in a `source` field must resolve to a key in the top-level `sources` map.
- **Transition fits both segments** — for any segment _i_ ≥ 1 with a `transition`, both `segments[i].duration` and `segments[i - 1].duration` must be ≥ `transition.duration`.
- **Positive dimensions/fps** — `width`, `height` and `fps` must be positive.
- **Segments last at least one frame** — there must be at least one segment, and each `duration` must round to at least one frame (at 30 fps, at least `1/60`).
- **URL shape** — sources must be HTTP/HTTPS or `data:` URLs (plus `file:` if you use `effieDataWithFilesSchema`); the cover must be a web URL.
- **Color format** — a `color` must be written as [above](#backgrounds).
- **Strict objects** — unknown keys are rejected on every shape.

### NOT enforced — write defensively

The format does not currently validate these. Producers should ensure them themselves; renderers may misbehave or silently truncate otherwise:

- **Non-negative `delay`** — layer `delay` should be `≥ 0`.
- **Layer visibility window** — `from < until`, both within `[0, segment.duration]`.
- **Effect timing inside the content window** — `effect.start` is measured from when the layer's source content begins playing (segment time `delay`), so `effect.start` and `effect.start + effect.duration` should fit within `[0, segment.duration - delay]`.
- **Motion timing** — `motion.start` is measured the same way as `effect.start`; same fit constraint.
- **Transition duration on segment 0** — accepted by the schema but ignored at render time.
- **Color names** — any word is accepted as a color name; a render fails if FFmpeg doesn't know it.

If something is uncertain, assert it in your producer or extend the schema — the format does not catch these for you.

## Related Packages

- [`@effing/ffs`](../ffs) — Render Effie compositions to video
- [`@effing/effie-preview`](../effie-preview) — Preview compositions in the browser
- [`@effing/annie`](../annie) — Generate animations for layers
