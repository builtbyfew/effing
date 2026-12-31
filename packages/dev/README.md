# @effing/dev

**Dev server and build tooling for Effing projects.**

> Part of the [**Effing**](../../README.md) family — programmatic video creation with TypeScript.

Reduces an Effing project to just the function modules and a config file. `effing dev` boots a preview app for browsing your images, annies, and effies during development; `effing build` bundles a simple HTTP server that can serve them in production.

## Installation

```bash
npm install -D @effing/dev
```

Or scaffold a starter project with everything wired up:

```bash
npm create @effing my-app
```

## Configuration

Create an `effing.config.ts` at the root of your project:

```typescript
import { defineConfig } from "@effing/dev";

export default defineConfig({
  project: "my-app",
  images: "app/images/*.fn.tsx",
  annies: "app/annies/*.fn.tsx",
  effies: "app/effies/*.fn.tsx",
});
```

Glob patterns can be strings or arrays. Each matched file should export a function module (see [`@effing/fn`](../fn)). The file's basename — without `.fn.tsx` — becomes the module's ID, so `app/images/social-card.fn.tsx` registers as `social-card`.

### Options

| Option    | Type                                        | Description                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| --------- | ------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `project` | `string`                                    | Project name. Required.                                                                                                                                                                                                                                                                                                                                                                                                                      |
| `images`  | `string \| string[]`                        | Glob(s) for image function modules.                                                                                                                                                                                                                                                                                                                                                                                                          |
| `annies`  | `string \| string[]`                        | Glob(s) for annie function modules.                                                                                                                                                                                                                                                                                                                                                                                                          |
| `effies`  | `string \| string[]`                        | Glob(s) for effie function modules.                                                                                                                                                                                                                                                                                                                                                                                                          |
| `dev`     | `{ host, port, ffs, resolutions, workers }` | Dev server settings. Each `resolutions` entry is `{ width, height, label }` (all required). `workers` caps the worker threads that serve requests (see [Parallel rendering](#parallel-rendering)). Defaults: host `127.0.0.1`, port `3839`, `ffs: true` (auto-sidecar), `resolutions` 1080×1080 `"1:1"` / 1080×1350 `"4:5"` / 1080×1920 `"9:16"` in the preview size picker, `workers` one per core less one, at most 8 (`0` below 3 cores). |

### Environment

The dev server reads `.env`, `.env.local`, `.env.development`, `.env.development.local` from the project root and merges them into `process.env` (existing values take precedence).

| Variable       | Required | Description                                                                                                                                                                                                                 |
| -------------- | -------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `BASE_URL`     | no       | Public base URL used to construct signed fn URLs. Defaults to the dev server's own address, following whatever port it bound. The built production server requires it (see `effing build`).                                 |
| `SECRET_KEY`   | no       | Secret used to sign fn segment URLs. Keep it private; rotate to invalidate. When unset, `effing dev` and `effing render` generate a throwaway key per run; `effing url` and the built production server require a real one. |
| `FFS_BASE_URL` | no       | URL of an [`@effing/ffs`](../ffs) server. Auto-set to the local sidecar's address when one is spawned; set explicitly to use a remote FFS.                                                                                  |
| `FFS_API_KEY`  | no       | API key for the FFS server.                                                                                                                                                                                                 |

## CLI

### `effing dev`

Starts the dev server.

```bash
npx --no effing dev
```

| Option              | Description                                                                                                                   |
| ------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| `-c, --config <p>`  | Path to `effing.config.ts` (default: auto-discover).                                                                          |
| `-p, --port <n>`    | Port (default: from config or `3839`). Explicit ports are strict; the default auto-walks to a free port when `3839` is taken. |
| `-h, --host <host>` | Host (default: from config or `127.0.0.1`).                                                                                   |
| `--no-ffs`          | Don't auto-start the FFS sidecar.                                                                                             |

The dev server gives you:

- **Overview page** listing every image, annie, and effie in the project.
- **Preview pages** per module, with selectable resolutions and auto-reload when fn files change.
- **Raw artifact URLs** (`.bytes`, `.tar`, `.json`) for piping output into other tools.
- **Signed-segment endpoints** matching what the production server serves, so URLs built via `fnUrl` work identically in dev and prod.

If `@effing/ffs` is installed and `ffs` is enabled, an FFS sidecar is auto-spawned at startup.

### Running multiple projects

Running several dev servers side by side works out of the box: when the default port (`3839`) is taken, `effing dev` walks up to the next free port and prints the URL it actually bound.

If you'd rather a project always sit on the same, bookmarkable port, give it its own `dev.port` in `effing.config.ts`:

```typescript
export default defineConfig({
  project: "my-app",
  // ...
  dev: { port: 4001 },
});
```

Explicitly chosen ports (`--port` or `dev.port`) are strict — a collision there usually means another instance of the same project is already running, so the server fails fast instead of silently moving.

Either way, everything else follows the chosen port automatically:

- `BASE_URL` defaults to the dev server's own address when not set, so signed fn URLs always point at the right instance. If a `.env` pins a localhost `BASE_URL` whose port doesn't match, the server warns about it at startup.
- Each instance's FFS sidecar gets its own free port (starting at `2000`), and `FFS_BASE_URL` is auto-set to match — two projects never share a sidecar by accident.

### Parallel rendering

FFS fetches all the annies and images in an effie at once. Fns draw synchronously, so on one thread those requests would take turns; the dev server (in `effing dev` and `effing render`) serves them on worker threads instead. Workers start on demand, up to `dev.workers` (default: one per core less one, at most 8; below 3 cores, `0`, since a lone worker wouldn't render anything in parallel). A request goes to an idle worker, or to the least busy one once they've all started.

Each worker evaluates the fns it serves on its own, so module-level state (a cache, a counter) isn't shared between requests served by different workers. Edits reach every worker, as they would a single thread. An uncaught error in an fn stops only its worker, failing the requests it was serving; the next request gets a new one.

Each busy worker holds its own copy of the app, the fn modules and their canvas and font state, and workers keep running once started; that memory is the main reason to lower `dev.workers`. Set it to `0` to serve everything on the main thread, e.g. to step through an fn in a debugger.

### `effing render`

Renders a fn straight to a file — no running dev server and no env setup required (a throwaway `SECRET_KEY` is generated when the var is unset). Internally it spins up an ephemeral dev server on a free loopback port for the duration of the render.

```bash
npx --no effing render effie my-video -o out.mp4
```

Images write PNG, JPEG or QOI (the extension follows the fn's encoding), annies a TAR of frames, and effies an MP4 — the latter requires `@effing/ffs` to be installed, since the render delegates to the project-local `ffs` bin.

It also reports what's wrong with what it renders, like a linter: an effie before FFS starts on it, and images and annies (rendered on their own, or shown by an effie) once they're drawn. One fn can serve several layers or backgrounds of an effie, so a finding that holds for only some of them starts with those (as does every finding when a layer failed to render).

```
wrote promo.mp4
annie 'title' at 1080×1920:
  error    segments[2].layers[1]: text runs 34px past the bottom edge of the frame (last frame): "Adjustable architect desk lamp"
  warning  frames are PNG, which takes several times longer to encode than QOI; encode them as "qoi" (or "jpeg" for photos) to render faster
```

**Images and annies.** Text that spills out of the elements it's in, is cut off by `overflow: hidden`, runs past the edge of the frame, or is never in view at all. This reads where `@effing/canvas` lays text out (in layout pixels), not the pixels drawn.

Characters that no font of the canvas has are reported too, on whichever frame they're drawn, as they show as empty boxes: load a font that has them, or leave them out of the text. So are characters whose font has a `unicodeRange` and isn't loaded yet when `ctx.fillText`, `ctx.measureText`, `fonts.fitText`, `fonts.measureWrappedText` or an SVG for `ctx.drawImage` needs it: do `await fonts.load(text)` first. JSX waits for its fonts by itself.

- Text must fit inside the content box (inside the padding) of every element it's in. An element moved out of its place on purpose (positioned absolutely, offset with `top`, `right`, `bottom` or `left`, pulled by a negative margin, or transformed) may stick out of its parent, as a badge on a card's corner does; its text must then stay inside it, and inside the frame.
- Vertically, a text is measured by its font's ascent and descent, not its letters, and never past its line boxes. So a `line-height` tighter than the font isn't reported, but a box shorter than the lines is, even when the letters fit. Set the `line-height` the design means, or trim the lines to the letters with `textBox: "trim-both cap alphabetic"`, rather than shorten the box. Letters that reach outside the line boxes (descenders below a trimmed baseline) aren't checked.
- Text shortened or cut off on purpose is fine: shortened with `text-overflow: ellipsis` or `line-clamp`, or cut off by `overflow: hidden` or the edge of the frame when it, or an element it's in, is styled `text-overflow: clip` (a word bleeding off the frame; a ticker in an `overflow: hidden` box, items that never show included). It's still reported when it spills out of an element it's in on a side where it isn't cut off. Set `clip` on the text or on the box that cuts it rather than on a root, where it excuses every cut below.
- An annie often moves text in or out of view on purpose, so its texts are only judged on its last frame, which FFS holds until the layer ends, and quoted as they're drawn there; what a text does before isn't judged, so one that rests cut off for a while and then moves away isn't reported. Out of view on the last frame, a text is only reported if it's never in view at all. An annie's other text findings are marked `(last frame)`. The last frame is everything rendered in the work of the last `@effing/tween` frame that renders anything (on any canvas, tweens it runs included; this needs the `@effing/tween` of the same release). Tween frames are taken to be the annie's frames: a sprite rendered once, before or in an earlier frame, and copied onto the frames isn't judged; when tweens run side by side, the one whose last frame starts last counts; an annie that loops over its frames itself and runs a tween in each is judged on the last frame of the last such tween; and a tween stopped early is judged on the last frame it started. An annie whose last render isn't in a tween frame's work is judged on what's drawn onto the canvas of that render, as an annie draws each frame on a canvas of its own; when it has fewer canvases than frames, on that canvas's last renders, as many as it makes per frame (rounded down). Texts are told apart by where they are in the element tree of their render, not by what they say, so a counter or a typewriter is one text, and texts in the same place in two renders' trees count as one. A text moves in the tree when an element before it, or before an element it's in, mounts or unmounts, and counts as another text from then on: if it isn't in view again, it's reported as never in view. Keep such an element mounted and hide it with `visibility: hidden`, and with `position: absolute` if it shouldn't take space; `display: none` is as if it weren't there.
- The spaces and tabs a line keeps at its end (under `white-space: pre` and `pre-wrap`) count only where a decoration draws along them. The letter spacing after a line's last letter counts only where it draws (negative spacing, or a decoration along it), and negative spacing only against clips and the frame, not the box the text was laid out to fit. Measured in whole layout pixels, a pixel or less is rounding, a text of which a pixel or less shows is out of view, and one drawn no bigger than that (scaled to nothing), faded to nothing, on a back that `backface-visibility: hidden` hides or behind the viewer in 3D isn't checked.
- An image fn that renders more than once has each render checked on its own: a clean render doesn't excuse another.
- Frames that mix PNG, JPEG and QOI in one annie are an error, since FFS needs every frame of an annie in one format. PNG frames get a warning: QOI encodes them much faster.
- An annie's last frames that are copies of the one before them get a warning, since FFS holds an annie's last frame until its layer ends: make fewer frames, or have [`trimTail`](../annie/README.md#trimtailframes) leave the copies out. So does an annie whose frames are all the same, which an image fn would draw once.
- In an effie, an annie layer that ends before its annie's last new frame gets a warning once FFS is done: the frames after it are never seen. When several layers play one annie, the one that plays it furthest counts. Only the end is checked: frames that play before a layer shows (from its `from`) aren't flagged.

**Effies.** Compositions FFS can't render or likely renders wrong, checked before FFS starts so a broken one fails in a moment rather than after the render.

- Errors: an invalid effie, a negative `delay`, a `delay` at or past the segment's end, a layer that's never visible (including one whose fade-in starts on, after or within half a frame of its last frame, or whose fade-out is over before it shows), a fade or scroll without a duration, a fade time FFmpeg can't read (negative, or written like `1e-7`).
- Warnings: a width or height that isn't even, a transition on the first segment, a transition shorter than a frame (FFS cuts instead), a segment squeezed between two transitions, a layer that only shows during a transition, an entry effect or motion that plays entirely under the incoming transition, an effect or motion that's cut off, never plays or is over before the layer shows, a slide that leaves a frame-sized layer off the frame (sliding in, it hasn't come onto the frame by the layer's last frame; sliding out, it's off it before the layer shows), a saturation or motion without a duration (it doesn't animate), a saturation, scroll or motion with a negative duration, a scroll that ends before its layer does (it keeps going), segment audio that never plays, audio fades longer than the audio plays, and unused sources.

An effie with errors isn't rendered (`--skip-validation` renders it anyway). Any other error makes the command exit with code 1 once the file is written; warnings don't.

| Option                     | Description                                                                             |
| -------------------------- | --------------------------------------------------------------------------------------- |
| `-c, --config <p>`         | Path to `effing.config.ts`.                                                             |
| `-o, --output <p>`         | Output file (default: `<id>` plus a kind-based extension).                              |
| `-p, --props <json>`       | Props as a JSON object (default: the fn's `previewProps`).                              |
| `--variant <name>`         | Render one of the fn's `previewVariants` (default output: `<id>-<name>`, name slugged). |
| `-w, --width <n>`          | Width in pixels (default: first entry in `dev.resolutions`).                            |
| `--height <n>`             | Height in pixels (default: first entry in `dev.resolutions`).                           |
| `-r, --resolution <label>` | Pick bounds from a `dev.resolutions` preset by label (e.g. `"9:16"`).                   |
| `--scale <n>`              | Output scale factor, effie only (default: 1).                                           |
| `--skip-validation`        | Skip the effie check and FFS's schema validation, effie only.                           |
| `--allow-local-files`      | Allow `file://` sources in the composition, effie only.                                 |

### `effing url`

Prints a signed fn URL for the given props — handy for agents or `curl` fetching a specific propped variant without going through the HTML preview pages.

```bash
npx --no effing url <kind> <id> --props '{"text":"Hello"}' --width 1080 --height 1080
```

| Option                     | Description                                                           |
| -------------------------- | --------------------------------------------------------------------- |
| `-c, --config <p>`         | Path to `effing.config.ts`.                                           |
| `-p, --props <json>`       | Props as a JSON object (default: `{}`).                               |
| `-w, --width <n>`          | Width in pixels (default: first entry in `dev.resolutions`).          |
| `--height <n>`             | Height in pixels (default: first entry in `dev.resolutions`).         |
| `-r, --resolution <label>` | Pick bounds from a `dev.resolutions` preset by label (e.g. `"9:16"`). |

Reads `SECRET_KEY` (required) and `BASE_URL` from `.env` files in the project root; `BASE_URL` defaults to the dev server address from the config (`http://{dev.host}:{dev.port}`).

### `effing manual`

Prints a tool-level reference for the CLI and fn module shape — designed to be piped into an agent's context so it knows how to drive the project.

```bash
npx --no effing manual
```

| Option             | Description                 |
| ------------------ | --------------------------- |
| `-c, --config <p>` | Path to `effing.config.ts`. |

The output is resolved against your config: it picks up your project's glob directories, dev resolutions, and the right package-manager invocation form (`pnpm exec`, `yarn`, `npx --no`, or a direct `./node_modules/.bin/effing` path).

### `effing build`

Bundles a production HTTP server to `dist/server.js`.

```bash
npx --no effing build
```

| Option             | Description                              |
| ------------------ | ---------------------------------------- |
| `-c, --config <p>` | Path to `effing.config.ts`.              |
| `-o, --out <p>`    | Output path (default: `dist/server.js`). |

The bundle statically imports every fn module matched by your config and wires them into an HTTP listener via [`@effing/fn/server`](../fn). Run with:

```bash
BASE_URL=https://your.app SECRET_KEY=... node dist/server.js
```

`@effing/canvas` isn't in the bundle, as it draws with a native addon: where the server runs, install your project's dependencies too, for that platform.

## Project Structure

A typical Effing project looks like this:

```
my-app/
├── effing.config.ts
├── app/
│   ├── images/
│   │   └── social-card.fn.tsx
│   ├── annies/
│   │   └── intro.fn.tsx
│   └── effies/
│       └── promo.fn.tsx
└── package.json
```

Each `*.fn.tsx` file exports a function module (`runner`, `propsSchema`, `previewProps`, and optionally `previewVariants`, which the preview pages list in a props picker after `default`, the `previewProps`). See [`@effing/fn`](../fn) for the module shape.

## API

### `defineConfig(config)`

Identity helper for `effing.config.ts` with full TypeScript inference.

```typescript
import { defineConfig } from "@effing/dev";

export default defineConfig({
  project: "my-app",
  images: "app/images/*.fn.tsx",
});
```

## Related Packages

- [`@effing/fn`](../fn) — Function module runtime (used by both dev and build)
- [`@effing/ffs`](../ffs) — FFmpeg renderer for effie compositions
- [`@effing/effie-preview`](../effie-preview) — Preview components used by the dev UI
- [`@effing/create`](../create) — Scaffold a new Effing project
