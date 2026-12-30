# @effing/tween

**Easing functions, timing and step iteration for frame-based animations.**

> Part of the [**Effing**](../../README.md) family — programmatic video creation with TypeScript.

Generate animation frames with precise timing control. Iterate over steps with progress values, apply easing functions for smooth motion.

## Installation

```bash
npm install @effing/tween
```

## Quick Start

This draws the frames with `@effing/canvas`, so install that too. It has JSX, so it goes in a `.tsx` file, and `tsconfig.json` needs `"jsx": "react-jsx"` and `"jsxImportSource": "@effing/canvas"` in its `compilerOptions`.

```tsx
import { tween, easeOutQuad } from "@effing/tween";
import { createCanvas, loadFonts } from "@effing/canvas";

const fonts = await loadFonts([{ family: "Inter", src: "./fonts/Inter.ttf" }]);

async function* generateFrames() {
  yield* tween(90, async ({ lower: progress }) => {
    // Apply easing to progress
    const easedProgress = easeOutQuad(progress);

    // Use eased progress for animation
    const scale = 1 + 0.5 * easedProgress;
    const opacity = easedProgress;

    const canvas = createCanvas(1080, 1920, { fonts });
    const ctx = canvas.getContext("2d");
    await ctx.renderJsx(
      <div
        style={{
          height: 1920,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          fontSize: 72,
          transform: `scale(${scale})`,
          opacity,
        }}
      >
        Animated!
      </div>,
    );
    return canvas.encode("png");
  });
}
```

## Concepts

### Tweening

The `tween()` async generator iterates over animation frames with concurrency control. Each frame receives a `TweenInterval` with `lower` and `upper` bounds representing its position in the animation (0→1):

```typescript
import { tween } from "@effing/tween";

// Generate 60 frames with concurrent processing
yield *
  tween(60, async ({ lower, upper }, index) => {
    // lower: 0/60, 1/60, 2/60, ... 59/60
    // upper: 1/60, 2/60, 3/60, ... 60/60
    // index: 0, 1, 2, ... 59
    return renderFrame(lower);
  });
```

Frames are processed concurrently (defaulting to CPU count, up to 8) but yielded in order, so one can be encoded while the next is drawn.

### Easing Functions

Transform linear progress into curved motion. All easing functions take a value in `[0, 1]` and return one in `[0, 1]`, except that the Back and Elastic ones go a bit past that on the way:

```typescript
import { easeOutQuad, easeInOutCubic } from "@effing/tween";

const progress = 0.5;
easeOutQuad(progress); // 0.75 — starts fast, ends slow
easeInOutCubic(progress); // 0.5  — slow start and end
```

### Timing Moves

An animation often has several moves that start at different moments. `phase()` says how far each one has got: 0 until it starts, 1 once it's over. Its result goes straight into an easing function:

```typescript
import { tween, phase, easeOutBack, easeOutCubic } from "@effing/tween";

const seconds = 3;

yield *
  tween(seconds * 30, async ({ lower }) => {
    const t = lower * seconds;

    // The title fades in from 0.2 s and takes 0.5 s, the badge pops in at 0.6 s
    const titleOpacity = easeOutCubic(phase(t, 0.2, 0.5));
    const badgeScale = easeOutBack(phase(t, 0.6, 0.4));

    return renderFrame({ titleOpacity, badgeScale });
  });
```

`lower` never reaches 1, so a move that ends together with the tween stops just short of its end. Take the time from `upper` for such a move.

## API Overview

### Step Iteration

#### `steps(count)`

Returns an array of progress values from 0 to (count-1)/count:

```typescript
function steps(count: number): number[];

steps(4); // [0, 0.25, 0.5, 0.75]
```

#### `tween(count, fn, options?)`

Tween frames, with concurrency control. Yields resulting frames in order.

```typescript
async function* tween<T>(
  count: number,
  fn: (interval: TweenInterval, index: number) => Promise<T>,
  options?: { concurrency?: number }
): AsyncGenerator<T>
```

#### `tweenToArray(count, fn, options?)`

Tween frames, with concurrency control, returning an array.

```typescript
async function tweenToArray<T>(
  count: number,
  fn: (interval: TweenInterval, index: number) => Promise<T>,
  options?: { concurrency?: number },
): Promise<T[]>;
```

### Timing

#### `phase(t, start, duration)`

Returns how far a move that begins at `start` and takes `duration` has got at time `t`, from 0 to 1. The three share one unit, whichever suits the animation: seconds, frames, or parts of the whole.

```typescript
function phase(t: number, start: number, duration: number): number;

phase(1, 2, 4); // 0    — hasn't started
phase(3, 2, 4); // 0.25
phase(9, 2, 4); // 1    — is over
```

#### `clamp(x, min?, max?)`

Keeps a value between `min` and `max`, which are 0 and 1 unless you say otherwise. That suits an opacity that rises faster than the move it belongs to:

```typescript
function clamp(x: number, min = 0, max = 1): number;

const p = phase(t, 0.6, 0.4);
const opacity = clamp(p * 3); // fully visible after a third of the move
```

### Easing Functions

All easing functions have the signature `(t: number) => number`.

| Category | Functions                                             |
| -------- | ----------------------------------------------------- |
| Linear   | `linear`                                              |
| Sine     | `easeInSine`, `easeOutSine`, `easeInOutSine`          |
| Quad     | `easeInQuad`, `easeOutQuad`, `easeInOutQuad`          |
| Cubic    | `easeInCubic`, `easeOutCubic`, `easeInOutCubic`       |
| Quart    | `easeInQuart`, `easeOutQuart`, `easeInOutQuart`       |
| Quint    | `easeInQuint`, `easeOutQuint`, `easeInOutQuint`       |
| Expo     | `easeInExpo`, `easeOutExpo`, `easeInOutExpo`          |
| Circ     | `easeInCirc`, `easeOutCirc`, `easeInOutCirc`          |
| Back     | `easeInBack`, `easeOutBack`, `easeInOutBack`          |
| Elastic  | `easeInElastic`, `easeOutElastic`, `easeInOutElastic` |
| Bounce   | `easeInBounce`, `easeOutBounce`, `easeInOutBounce`    |

**Naming convention:**

- `easeIn*` — Starts slow, ends fast
- `easeOut*` — Starts fast, ends slow
- `easeInOut*` — Slow at both ends

## Examples

### Zoom Animation

```typescript
import { tween, easeOutQuad } from "@effing/tween";

yield *
  tween(90, async ({ lower: p }) => {
    const zoom = 1 + 0.3 * easeOutQuad(p);
    return renderFrame({ zoom });
  });
```

### Fade In/Out

```typescript
import { tween, easeInOutSine } from "@effing/tween";

yield *
  tween(60, async ({ lower: p }) => {
    // Fade in for first half, fade out for second half
    const opacity = p < 0.5 ? easeInOutSine(p * 2) : easeInOutSine((1 - p) * 2);
    return renderFrame({ opacity });
  });
```

### Bounce Effect

```typescript
import { tween, easeOutBounce } from "@effing/tween";

yield *
  tween(45, async ({ lower: p }) => {
    const y = 100 * (1 - easeOutBounce(p)); // Fall and bounce
    return renderFrame({ translateY: y });
  });
```

### Staggered Items

```typescript
import { tween, phase, easeOutCubic } from "@effing/tween";

// Each item starts 5 frames after the one before it and takes 15 frames
const frameCount = (items.length - 1) * 5 + 15;

yield *
  tween(frameCount, async (_, index) => {
    const t = index + 1; // the frame's end, so that the last item gets there
    const offsets = items.map(
      (item, i) => 40 * (1 - easeOutCubic(phase(t, i * 5, 15))),
    );
    return renderFrame({ offsets });
  });
```

## Related Packages

- [`@effing/annie`](../annie) — Package frames into TAR archives
- [`@effing/canvas`](../canvas) — Render JSX to PNG for each frame
