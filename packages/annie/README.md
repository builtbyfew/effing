# @effing/annie

**Generate and read TAR archives of PNG, JPEG or QOI frames for animated layers.**

> Part of the [**Effing**](../../README.md) family — programmatic video creation with TypeScript.

Annie is a simple animation format: a TAR archive containing sequentially-named PNG, JPEG or [QOI](https://qoiformat.org) frames. Generate frames server-side, stream them to the browser or FFmpeg, and read them back with the same package.

## Installation

```bash
npm install @effing/annie
```

## Concepts

### Annie Format

An Annie is a TAR archive where each entry is a PNG, JPEG or QOI frame:

```
frame_00000
frame_00001
frame_00002
...
```

Frames may vary in pixel format, channels (with or without alpha) and size, but all frames of an annie must be one format: all PNG, all JPEG or all QOI. FFS and FFmpeg decode an annie with the decoder for its first frame.

This format is:

- **Streamable** — frames can be written as they're generated
- **Universal** — TAR is supported everywhere
- **FFmpeg-compatible** — can be piped directly to FFmpeg as image input

### Generation Patterns

Annie supports two generation patterns:

**Buffer** — Collect all frames, return complete archive:

```typescript
const archive = await annieBuffer(frames);
```

**Stream** — Yield chunks as frames are generated:

```typescript
const stream = annieStream(frames);
```

### Ending When Nothing Moves

A layer often lasts longer than the move in it. [FFS](../ffs) holds an annie's last frame until its layer ends, so copies of that frame only make the annie larger and slower to render. `trimTail()` leaves out that tail of repeated frames, and keeps a pause halfway:

```typescript
import { trimTail } from "@effing/annie";
import { tween } from "@effing/tween";

async function* generateFrames() {
  // Up to 90 frames, fewer if the picture comes to rest earlier
  yield* trimTail(tween(90, async ({ upper }) => renderFrame(upper)));
}
```

It compares the frames themselves, so there's no need to work out when a move comes to rest on the pixel. With several tweens, put it around the last one only, or around the generator that yields them all: around an earlier one, it would cut the pause before the next one short.

## Quick Start

This draws the frames with `@effing/canvas` and `@effing/tween`, so install those too. It has JSX, so it goes in a `.tsx` file, and `tsconfig.json` needs `"jsx": "react-jsx"` and `"jsxImportSource": "@effing/canvas"` in its `compilerOptions`.

```tsx
import { annieStream } from "@effing/annie";
import { createCanvas, loadFonts } from "@effing/canvas";
import { tween, easeOutQuad } from "@effing/tween";

const fonts = await loadFonts([{ family: "Inter", src: "./fonts/Inter.ttf" }]);

// Define a frame generator
async function* generateFrames() {
  yield* tween(90, async ({ lower: progress }) => {
    const scale = 1 + 0.3 * easeOutQuad(progress);
    const canvas = createCanvas(1080, 1920, { fonts });
    const ctx = canvas.getContext("2d");
    await ctx.renderJsx(
      <div
        style={{
          width: 1080,
          height: 1920,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          fontSize: 72,
          transform: `scale(${scale})`,
        }}
      >
        Hello World!
      </div>,
    );
    return canvas.encode("png");
  });
}

// Stream it as the response to a request
export function handleRequest(request: Request) {
  const stream = annieStream(generateFrames(), { signal: request.signal });
  return new Response(stream, {
    headers: { "Content-Type": "application/x-tar" },
  });
}
```

## API Overview

### Functions

#### `annieStream(frames, options?)`

Create a `ReadableStream` that produces TAR chunks as frames are generated.

```typescript
function annieStream(
  frames: AsyncIterable<Buffer>,
  options?: AnnieStreamOptions,
): ReadableStream<Buffer>;
```

**Options:**

- `signal` — AbortSignal for cancellation

#### `annieBuffer(frames)`

Collect all frames and return a complete TAR buffer.

```typescript
function annieBuffer(frames: AsyncIterable<Buffer>): Promise<Buffer>;
```

#### `trimTail(frames)`

Trim the tail of an annie: the repeated frames at its end, but not those of a pause halfway. Frames are compared by their bytes. Copies are held back, and go out after all once the picture changes again.

```typescript
function trimTail(frames: AsyncIterable<Buffer>): AsyncGenerator<Buffer>;
```

The copies are still drawn before they're left out. When you know when the last move ends, generate no frames after it. And only leave them out for a renderer that holds the last frame, as FFS does: anywhere else, the animation gets shorter.

When a stream is cancelled while the frames stay the same, the drawing goes on until the picture changes again or the animation ends.

#### `annieFrames(source)`

Async-iterate the frames of an existing Annie, in ascending index order.

```typescript
function annieFrames(source: AnnieSource): AsyncGenerator<AnnieFrame>;
```

The source can be a `Uint8Array`/`ArrayBuffer`, an (async) iterable of byte chunks (such as a Node.js `Readable`), or a Web `ReadableStream`. Each frame carries its `index`, entry `name`, raw `data` bytes, and a `contentType` sniffed from the frame's magic bytes (the archive itself does not record the image format): `"image/png"`, `"image/jpeg"`, `"image/qoi"`, or `"application/octet-stream"` for anything else.

#### `sniffImageContentType(bytes)`

Detect a PNG, JPEG or QOI image from its leading bytes, the same way `annieFrames` does: the full 8-byte PNG signature, `FF D8 FF` for JPEG, or `qoif` for QOI (with 3 or 4 channels and colorspace 0 or 1 when the 14-byte header is there). Returns `"image/png"`, `"image/jpeg"`, `"image/qoi"` or `undefined`.

```typescript
function sniffImageContentType(bytes: Uint8Array): ImageContentType | undefined;
```

## Examples

### With Express/Node.js

```typescript
import { Readable } from "stream";
import { annieStream } from "@effing/annie";

app.get("/animation.tar", async (req, res) => {
  const stream = annieStream(generateFrames());
  res.setHeader("Content-Type", "application/x-tar");
  Readable.fromWeb(stream).pipe(res);
});
```

### With React Router / Remix

```typescript
import { annieStream } from "@effing/annie";

export async function loader({ request }: LoaderFunctionArgs) {
  const stream = annieStream(generateFrames(), { signal: request.signal });
  return new Response(stream, {
    headers: { "Content-Type": "application/x-tar" },
  });
}
```

### Saving to File

```typescript
import { writeFile } from "fs/promises";
import { annieBuffer } from "@effing/annie";

const buffer = await annieBuffer(generateFrames());
await writeFile("animation.tar", buffer);
```

### Reading an Annie

```typescript
import { readFile } from "fs/promises";
import { annieFrames } from "@effing/annie";

for await (const frame of annieFrames(await readFile("animation.tar"))) {
  console.log(frame.name, frame.contentType, frame.data.length);
}
```

### FFmpeg Integration

Note that Annie TAR archives can be piped directly to FFmpeg. Extract the frames with `tar -xO` and pipe to FFmpeg's image2pipe input. This works when every frame has the same format; QOI frames need FFmpeg 5.1 or newer.

```bash
# Create animated PNG (loops forever)
tar -xO < animation.tar | ffmpeg -f image2pipe -framerate 30 -i - -plays 0 -c:v apng -f apng output.png

# Create MP4 video
tar -xO < animation.tar | ffmpeg -f image2pipe -framerate 30 -i - -c:v libx264 -pix_fmt yuv420p output.mp4

# Create GIF
tar -xO < animation.tar | ffmpeg -f image2pipe -framerate 30 -i - output.gif
```

## Related Packages

- [`@effing/tween`](../tween) — Step iteration and easing functions for frame generation
- [`@effing/canvas`](../canvas) — Render JSX to a PNG, JPEG or QOI image for each frame
- [`@effing/annie-player`](../annie-player) — Play Annies in the browser
- [`@effing/effie`](../effie) — Use Annies as layers in video compositions
