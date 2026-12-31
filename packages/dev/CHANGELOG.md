# @effing/dev

## 0.54.0

### Minor Changes

- 279f4ce: Add `ctx.renderAverage`, for motion blur, depth of field and soft shadows

  `await ctx.renderAverage(32, (ctx, i) => drawScene(ctx, i))` draws a scene many times, each time a little different, and puts the average on the canvas. It takes a fraction of the time that averaging in JavaScript does. `effing manual` has an example of a 3D scene with it.

- a7d2e99: Add `effieTimeline`, to cut a video to its music

  `effieTimeline({ fps, bpm, firstBeat })` makes a timeline that knows when each beat falls. Its `effieData` returns a normal effie, but its segments say when they end in the video (`until: film.beatAt(8)`) instead of how long they last. The timeline works out the durations, including the overlap of transitions, and rounds the cuts themselves to whole frames, so they don't drift away from the music.

  A segment's `layers` can also be a function there. It gets the segment's `start`, `duration` and `frameCount`, for example to make an annie that lasts as long as its segment.

  `effing manual` mentions it too.

### Patch Changes

- 7bd35eb: Add `trimTail` to leave out the repeated frames at the end of an annie

  `yield* trimTail(tween(...))` ends an annie at the last frame that changes the picture, and leaves out the copies of that frame that follow. FFS holds an annie's last frame until its layer ends, so an effie looks the same without them. A pause halfway keeps its length. `effing manual` and the warning of `effing render` about such copies point to `trimTail`.

- d4063b1: Add `fonts.measureWrappedText`, for a box that fits closely around wrapped text

  `fonts.measureWrappedText(text, { style, maxWidth })` tells how wide and high a text is that wraps. A box with a `maxWidth` stays that wide once its text wraps, in Chrome as on the canvas, which leaves empty space beside a caption. Give it the measured `width` instead. `effing manual` explains how.

- d4063b1: Darken the photos behind the text of the starter's slideshow

  Its white text was hard to read on the light parts of a photo. `effing manual` now says to put something behind text on a photo.

- 7bd35eb: Add `phase` and `clamp` to time the moves of an animation

  `phase(t, start, duration)` says how far a move has got: 0 until it starts, 1 once it's over, and evenly from 0 to 1 in between. Its result goes straight into an easing function, as in `easeOutCubic(phase(t, 0.2, 0.5))`, and the three arguments can be in seconds, frames or any other unit. `clamp(x, min, max)` keeps a value within bounds, which are 0 and 1 by default. `effing manual` points to both.

- Updated dependencies [a7d2e99]
  - @effing/effie@0.54.0
  - @effing/annie-player@0.54.0
  - @effing/fn@0.54.0
  - @effing/effie-preview@0.54.0
  - @effing/serde@0.54.0

## 0.53.1

### Patch Changes

- @effing/effie-preview@0.53.1
- @effing/effie@0.53.1
- @effing/fn@0.53.1
- @effing/serde@0.53.1
- @effing/annie-player@0.53.1

## 0.53.0

### Minor Changes

- 3cd14c5: Say in `effing manual` that JSX has 3D transforms
- 519f77c: Write `effing manual` for JSX without React

  Its examples draw with `ctx.renderJsx`, which replaces `renderReactElement` of `@effing/canvas`. It also says that this isn't React: there are no hooks, and the types for children and styles are `JSXNode` and `CSSProperties` from `@effing/canvas`, and which lines `tsconfig.json` needs.

- 465b885: Report text in `effing render` that is measured or drawn before its font is loaded, and what to do about it

  `effing manual` says how to have fonts fetched only when a text needs them, and how to fit a text in a box with `fonts.fitText`.

### Patch Changes

- cc91619: Show why a render failed in the effie preview, instead of "Rendering..." forever

  `EffieVideoPreview` and `EffieCoverPreview` call the new `onError` with a message when their video can't be loaded or breaks off, and `useVideoStream` returns that message as `error`.

- Updated dependencies [cc91619]
  - @effing/effie-preview@0.53.0
  - @effing/effie@0.53.0
  - @effing/fn@0.53.0
  - @effing/serde@0.53.0
  - @effing/annie-player@0.53.0

## 0.52.2

### Patch Changes

- @effing/effie@0.52.2
- @effing/fn@0.52.2
- @effing/serde@0.52.2
- @effing/annie-player@0.52.2
- @effing/effie-preview@0.52.2

## 0.52.1

### Patch Changes

- e63f004: Correct the examples and advice in `effing manual` for the new canvas
  - @effing/effie@0.52.1
  - @effing/fn@0.52.1
  - @effing/serde@0.52.1
  - @effing/annie-player@0.52.1
  - @effing/effie-preview@0.52.1

## 0.52.0

### Minor Changes

- b0f9107: Move the manual, `effing render` and the starter to the new canvas

  `effing manual` and the starter use the fonts, defaults and errors of the new `@effing/canvas`. What `effing render` says of text that doesn't fit is the same as before, and it now comes from the layout of the new canvas. It also reports characters that no font has.

### Patch Changes

- @effing/effie@0.52.0
- @effing/fn@0.52.0
- @effing/serde@0.52.0
- @effing/annie-player@0.52.0
- @effing/effie-preview@0.52.0

## 0.51.0

### Minor Changes

- 2bcab93: Add named preview variants to fn modules

  Fn modules can export `previewVariants`: named overrides of `previewProps` for edge cases such as a long name or a missing optional field. Each variant sets only the props it changes (a shallow merge; a prop set to `undefined` is left out). The dev preview pages get a props picker (`default`, then each variant) and `?variant=<name>`, as do the raw preview endpoints, and `effing render --variant <name>` renders one. The merged props are checked against `propsSchema` when a variant is previewed or rendered, and a mismatch names the variant.

- 6a93472: `effing render` reports layout and composition mistakes

  `effing render` now reports what's wrong with what it renders, like a linter:

  - **Images and annies**, rendered on their own or as the layers of an effie: text that spills out of the elements it's in, is cut off by `overflow: hidden`, runs past the edge of the frame or is drawn entirely out of view, judged by where `@effing/canvas` lays the text out. In an annie, a text is judged on the last frame (which FFS holds), not while it moves into or out of view. Text styled `text-overflow: clip` (on it or an element it's in) may be cut off or hidden by `overflow: hidden` or the frame.
  - **Annies**: frames that mix PNG, JPEG and QOI (FFS needs one format per annie); PNG frames, which take 8–20× longer to encode than QOI; last frames that copy the one before them, which FFS would hold anyway; frames that never change, which an image fn would draw once; and, in an effie, frames its layer never shows.
  - **Effies**, before FFS starts: compositions FFS can't render or likely renders wrong, such as a layer that never shows, an effect cut off at its layer's end, or an entry effect hidden under a transition. An effie with errors isn't rendered (`--skip-validation` renders it anyway).

  In an effie, a finding that holds for only some of the layers or backgrounds showing a fn starts with those. Errors in images and annies make the command exit with code 1 once the file is written; warnings don't.

### Patch Changes

- 36db19b: Require Vite 7.3.8 or later, which fixes a remote code execution advisory for network-exposed Vite dev servers (GHSA-p4f5-76q4-ffq7). `effing dev` runs Vite in middleware mode without serving Vite's own HTTP or WebSocket endpoints, and its own server binds to 127.0.0.1 by default, so it was not exposed in its default setup, but the fixed version is now the minimum.
- 4de6717: Point to JSX for text and show textBox for pills and buttons

  The `effing manual` now points to JSX for high-level things like labels and badges, keeping the Canvas API for low-level custom graphics, and shows `textBox: "trim-both cap alphabetic"` for text in pills and buttons. The `@effing/canvas` README shows it too.

- Updated dependencies [2bcab93]
- Updated dependencies [3b37f49]
  - @effing/fn@0.51.0
  - @effing/effie@0.51.0
  - @effing/effie-preview@0.51.0
  - @effing/serde@0.51.0
  - @effing/annie-player@0.51.0

## 0.50.1

### Patch Changes

- @effing/effie-preview@0.50.1
- @effing/effie@0.50.1
- @effing/fn@0.50.1
- @effing/serde@0.50.1
- @effing/annie-player@0.50.1

## 0.50.0

### Patch Changes

- 9020430: Upgrade `react-router` and `@react-router/*` to 7.18.7, which fixes prototype pollution in the turbo-stream deserializer and an unauthenticated denial of service during SSR in the dev server. An fn that fails mid-stream is now logged by React Router itself, with the error but without the request URL.
  - @effing/effie@0.50.0
  - @effing/fn@0.50.0
  - @effing/serde@0.50.0
  - @effing/annie-player@0.50.0
  - @effing/effie-preview@0.50.0

## 0.49.0

### Patch Changes

- @effing/annie-player@0.49.0
- @effing/effie-preview@0.49.0
- @effing/effie@0.49.0
- @effing/fn@0.49.0
- @effing/serde@0.49.0

## 0.48.2

### Patch Changes

- @effing/annie-player@0.48.2
- @effing/effie-preview@0.48.2
- @effing/effie@0.48.2
- @effing/fn@0.48.2
- @effing/serde@0.48.2

## 0.48.1

### Patch Changes

- @effing/effie@0.48.1
- @effing/fn@0.48.1
- @effing/serde@0.48.1
- @effing/annie-player@0.48.1
- @effing/effie-preview@0.48.1

## 0.48.0

### Minor Changes

- 91470ee: Upgrade to zod 4

  - The zod peer dependency of `@effing/effie` and `@effing/fn` is now `^4.5.0`
    (was `^3.0.0`). The exported Effie schemas are zod 4 schemas,
    and `propsSchema` in a fn module is typed as a zod 4 `z.ZodType`. Projects
    that still use zod 3 need to upgrade to zod 4 too (see the
    [zod 4 migration guide](https://zod.dev/v4/changelog)).
  - `@effing/annie` no longer declares zod as an (unused) optional peer
    dependency.
  - Validation error messages follow zod 4's wording, e.g.
    `Invalid input: expected number, received string` and
    `Unrecognized key: "extra"`. This shows in the `issues` that FFS returns for
    an invalid Effie. Union mismatches (a transition, effect, motion or
    background) report as before: an unrecognized key on the matching branch is
    reported as such, other mismatches as `Invalid input` at the union's path.
    The one change is that a value that partially matches several branches (e.g.
    a `fade` transition with both `easing` and `through`) now yields
    `Invalid input` instead of an unrecognized-key issue. The peer range starts
    at 4.5.0 because older zod 4 releases report less detail for these
    mismatches.
  - `z.number()` in zod 4 no longer accepts `Infinity`, so an Effie with an
    infinite number (which JSON cannot express anyway) is now rejected.
  - `resolutions` in the dev config is still required to be non-empty, but its
    inferred type is now a plain array rather than a non-empty tuple.
  - The starter template, demos and docs now use `z.url()` instead of the
    deprecated `z.string().url()`.

### Patch Changes

- Updated dependencies [91470ee]
  - @effing/effie@0.48.0
  - @effing/fn@0.48.0
  - @effing/effie-preview@0.48.0
  - @effing/annie-player@0.48.0
  - @effing/serde@0.48.0

## 0.47.3

### Patch Changes

- @effing/effie-preview@0.47.3
- @effing/effie@0.47.3
- @effing/fn@0.47.3
- @effing/serde@0.47.3
- @effing/annie-player@0.47.3

## 0.47.2

### Patch Changes

- @effing/effie-preview@0.47.2
- @effing/effie@0.47.2
- @effing/fn@0.47.2
- @effing/serde@0.47.2
- @effing/annie-player@0.47.2

## 0.47.1

### Patch Changes

- Updated dependencies [174d3f5]
  - @effing/effie@0.47.1
  - @effing/effie-preview@0.47.1
  - @effing/fn@0.47.1
  - @effing/serde@0.47.1
  - @effing/annie-player@0.47.1

## 0.47.0

### Patch Changes

- dc8b5c4: `effing render` stops an app worker once it has been idle for half a second, so the memory it used to render a layer goes back before FFmpeg's encode needs it
- 5ef0c08: `effing render effie` starts half the app workers and loads the fns in them while FFS starts up, instead of when FFS first asks for the effie and its layers. It imports every fn in the project, so module-level code of fns the render doesn't use now runs too
  - @effing/effie-preview@0.47.0
  - @effing/effie@0.47.0
  - @effing/fn@0.47.0
  - @effing/serde@0.47.0
  - @effing/annie-player@0.47.0

## 0.46.2

### Patch Changes

- 5b0b448: Require Vite 7.3.7 or later, which fixes several dev server security advisories
  - @effing/effie-preview@0.46.2
  - @effing/effie@0.46.2
  - @effing/fn@0.46.2
  - @effing/serde@0.46.2
  - @effing/annie-player@0.46.2

## 0.46.1

### Patch Changes

- @effing/effie@0.46.1
- @effing/fn@0.46.1
- @effing/serde@0.46.1
- @effing/annie-player@0.46.1
- @effing/effie-preview@0.46.1

## 0.46.0

### Minor Changes

- 711f9bb: Show QOI images and annies in the dev previews

  The image preview shows an image fn's QOI output, through `QoiAwareImg` from `@effing/annie-player`, and the annie and effie previews play QOI annies and show QOI images. The annie preview's APNG recipe works for QOI annies as is.

- e3525d7: Write QOI images from `effing render`, and advise on frame formats

  `effing render image <id>` now names its output `<id>.qoi` when the fn serves a QOI image (`image/qoi`). The agent manual (`effing manual`) lists QOI next to PNG and JPEG, and says when to pick which: QOI for text, shapes and transparency in annies, where it encodes many times faster than PNG at about 1.5 to 3 times PNG's size for such frames, more for mostly transparent ones; JPEG for photo-heavy frames; and PNG or JPEG for anything a browser shows, such as an effie's cover.

### Patch Changes

- Updated dependencies [711f9bb]
- Updated dependencies [711f9bb]
- Updated dependencies [e3525d7]
- Updated dependencies [f87422e]
- Updated dependencies [9519ba3]
- Updated dependencies [e3525d7]
  - @effing/annie-player@0.46.0
  - @effing/effie-preview@0.46.0
  - @effing/effie@0.46.0
  - @effing/fn@0.46.0
  - @effing/serde@0.46.0

## 0.45.1

### Patch Changes

- f6996b8: Pass `--skip-validation` and `--allow-local-files` through `effing render`

  `effing render effie` now forwards both flags to the `ffs render` it spawns, so a composition that doesn't pass schema validation, or one with `file://` sources, can be rendered from a fn id without calling `ffs render` by hand. Like `--scale`, they apply to effies only and are an error for images and annies.
  - @effing/effie-preview@0.45.1
  - @effing/effie@0.45.1
  - @effing/fn@0.45.1
  - @effing/serde@0.45.1
  - @effing/annie-player@0.45.1

## 0.45.0

### Minor Changes

- 2852572: Serve the dev app on worker threads, so the annies of an effie render in parallel

  FFS fetches all the annies in an effie at once, but the dev server drew them in turns on its one thread. `effing dev` and `effing render` now serve requests on worker threads, started on demand up to the new `dev.workers` option (default: one per core less one, at most 8, and `0` below 3 cores; `0` serves everything on the main thread as before). Each worker evaluates fns on its own, so module-level state isn't shared between requests served by different workers, and each busy worker holds its own copy of the app, the fns and their canvas and font state, so lower `dev.workers` to save memory.

### Patch Changes

- 412e6df: Stop the dev server from leaking listeners while it looks for a free port

  Each port that turned out to be taken left a `listening` callback on the server, so walking past more than ten of them printed a `MaxListenersExceededWarning`, and all of those callbacks fired once a port was free.

- e74f68d: Keep the dev server running when an fn fails after its response has started

  An annie that threw after its first frame left an unhandled rejection behind: it stopped `effing dev` with `dev.workers: 0`, and otherwise stopped the app worker, failing every other request that worker was serving (such as the other annies of the same effie). The error is now logged with the request URL and the response aborted, so the client sees it failed.

- 67d53d1: Render previews with the props the fn's schema parses `previewProps` into

  The preview endpoints and the effie preview page checked `previewProps` against the `propsSchema` but then passed the fn the unparsed object, so a schema's transforms and defaults didn't apply and a preview could differ from what a signed URL, and so the final video, renders.

- Updated dependencies [e74f68d]
  - @effing/fn@0.45.0
  - @effing/effie-preview@0.45.0
  - @effing/effie@0.45.0
  - @effing/serde@0.45.0
  - @effing/annie-player@0.45.0

## 0.44.0

### Patch Changes

- @effing/effie@0.44.0
- @effing/fn@0.44.0
- @effing/serde@0.44.0
- @effing/annie-player@0.44.0
- @effing/effie-preview@0.44.0

## 0.43.0

### Patch Changes

- @effing/effie@0.43.0
- @effing/fn@0.43.0
- @effing/serde@0.43.0
- @effing/annie-player@0.43.0
- @effing/effie-preview@0.43.0

## 0.42.0

### Patch Changes

- 61e382f: Render with `@effing/skia` instead of `@napi-rs/canvas`, and install it as a
  regular dependency instead of a peer.

  `@effing/skia` is Effing's fork of `@napi-rs/canvas`: the same API, plus the
  primitives the other changes in this release build on (unsnapped text, native
  paragraphs, compositing groups). Code that imports from `@effing/canvas` needs
  no change.

  The backend is no longer a peer dependency: `@effing/canvas` depends on
  `@effing/skia` at exactly `1.0.10-effing.2`, so it is installed with
  `@effing/canvas` and no project has to list it. A project that lists
  `@napi-rs/canvas` only to satisfy the old peer dependency can drop it.

  `@effing/skia` ships prebuilt binaries for Linux x64 and arm64 (glibc and musl),
  macOS x64 and arm64, and Windows x64. `@napi-rs/canvas`'s other targets (Linux
  armv7 and riscv64, Android, Windows ARM64) are no longer supported.

  `createCanvas().encode()` resolves with the backend's buffer as it is. It used
  to be copied to the JavaScript heap, a guard against lifetime bugs in
  `@napi-rs/canvas`'s asynchronous encode that `@effing/skia` does not have.

  `effing build` now leaves `@effing/canvas` out of the bundle instead of its
  backend, so the bundle loads the backend through `@effing/canvas`. A pnpm
  project used to have to list the backend itself for its bundle to start; it no
  longer does. The build also fails, naming the package, when the bundle imports
  one that Node would not find from where the bundle sits.
  - @effing/effie@0.42.0
  - @effing/fn@0.42.0
  - @effing/serde@0.42.0
  - @effing/annie-player@0.42.0
  - @effing/effie-preview@0.42.0

## 0.41.1

### Patch Changes

- @effing/effie@0.41.1
- @effing/fn@0.41.1
- @effing/serde@0.41.1
- @effing/annie-player@0.41.1
- @effing/effie-preview@0.41.1

## 0.41.0

### Patch Changes

- Updated dependencies [ce15abd]
  - @effing/effie@0.41.0
  - @effing/effie-preview@0.41.0
  - @effing/fn@0.41.0
  - @effing/serde@0.41.0
  - @effing/annie-player@0.41.0

## 0.40.2

### Patch Changes

- @effing/effie-preview@0.40.2
- @effing/effie@0.40.2
- @effing/fn@0.40.2
- @effing/serde@0.40.2
- @effing/annie-player@0.40.2

## 0.40.1

### Patch Changes

- 9c9b28a: Security dependency upgrades: vite 7.3.6, react-router 7.18.2, esbuild 0.28.2

  Resolves all 16 audit advisories reachable through @effing/dev, including the
  Vite dev server arbitrary file read (GHSA-p9ff-h696-f583) and `server.fs.deny`
  bypasses, the React Router RSC CSRF bypass (GHSA-qwww-vcr4-c8h2) and route
  matching DoS, and transitive fixes for picomatch, valibot, and @babel/core.
  - @effing/effie-preview@0.40.1
  - @effing/effie@0.40.1
  - @effing/fn@0.40.1
  - @effing/serde@0.40.1
  - @effing/annie-player@0.40.1

## 0.40.0

### Minor Changes

- 971e10f: Add `effing render <kind> <id>` — render an image, annie, or effie fn straight to a file without a running dev server. The command spins up an ephemeral dev server on a free loopback port, resolves the fn (its `previewProps` by default, or `--props`), and writes the artifact: PNG/JPEG for images, a TAR of frames for annies, or an MP4 for effies (delegating to the project-local `ffs render`, so effies need `@effing/ffs` installed). A missing `SECRET_KEY` is replaced by a throwaway key for the render, so no env setup is required. `effing dev` now does the same — signed URLs just don't survive a restart — leaving `effing url` and the built production server as the only places that still require a configured `SECRET_KEY`. Both `effing render` and `effing url` also accept `--resolution <label>` to pick bounds from a `dev.resolutions` preset by label, as an alternative to spelling out `--width`/`--height`.

### Patch Changes

- Updated dependencies [c0ffebf]
- Updated dependencies [fd0e0bd]
  - @effing/fn@0.40.0
  - @effing/annie-player@0.40.0
  - @effing/effie-preview@0.40.0
  - @effing/effie@0.40.0
  - @effing/serde@0.40.0

## 0.39.0

### Patch Changes

- Updated dependencies [4b2b523]
- Updated dependencies [3d4fb42]
- Updated dependencies [1b5e0fe]
- Updated dependencies [d125693]
  - @effing/fn@0.39.0
  - @effing/effie@0.39.0
  - @effing/serde@0.39.0
  - @effing/effie-preview@0.39.0
  - @effing/annie-player@0.39.0

## 0.38.4

### Patch Changes

- @effing/effie-preview@0.38.4
- @effing/effie@0.38.4
- @effing/fn@0.38.4
- @effing/serde@0.38.4
- @effing/annie-player@0.38.4

## 0.38.3

### Patch Changes

- 4c4eae6: Reload the dev preview when a non-fn helper module changes

  The dev server only nudged the browser on edits to `*.fn.tsx` files: the
  watcher's change handler returned early for anything else. Editing a shared
  helper that an fn imports — fonts, geometry utils, data modules — invalidated
  the SSR module graph but never reloaded the page, so the preview sat stale
  until a manual refresh. The change handler now also reloads when the edited
  file is a module some rendered fn imports (directly or transitively), detected
  via Vite's SSR module graph. Edits to files no render depends on (config,
  tests, unused modules) still don't trigger a reload.
  - @effing/effie@0.38.3
  - @effing/fn@0.38.3
  - @effing/serde@0.38.3
  - @effing/annie-player@0.38.3
  - @effing/effie-preview@0.38.3

## 0.38.2

### Patch Changes

- @effing/effie-preview@0.38.2
- @effing/effie@0.38.2
- @effing/fn@0.38.2
- @effing/serde@0.38.2
- @effing/annie-player@0.38.2

## 0.38.1

### Patch Changes

- @effing/effie-preview@0.38.1
- @effing/effie@0.38.1
- @effing/fn@0.38.1
- @effing/serde@0.38.1
- @effing/annie-player@0.38.1

## 0.38.0

### Patch Changes

- d199dbc: Add `options.imageCache` to `renderReactElement` for persistent image caching

  By default each `renderReactElement` call creates a fresh image cache, so
  every `<img>` / `background-image: url(...)` source is re-fetched and
  re-decoded per call — a silent performance cliff when rendering per frame.
  Callers can now pass a persistent cache (`new Map()`, exported type
  `ImageCache`) so each source is loaded once, on first use. Sharing one cache
  across concurrent calls is safe: entries are load promises, so concurrent
  renders share a single in-flight fetch. `cachedLoadImage` now also evicts
  failed loads instead of caching the rejection, so a transient network error
  no longer poisons a long-lived cache. The manual's "Creating Annies" section
  documents the option as the simplest fix for per-frame image fetching.

- d199dbc: Document that renderReactElement re-fetches image sources on every call

  `renderReactElement` creates a fresh internal image cache per call, so `<img>`
  and `background-image: url(...)` sources in a per-frame tree are re-fetched and
  re-decoded on every frame — a silent ~24× slowdown in a measured case. The
  manual's "Creating Annies" section now warns about this and shows the
  load-once pattern (pre-load with `loadImage()`, draw with `ctx.drawImage`,
  keep the per-frame React tree to text and vectors); the `@effing/canvas`
  README carries the same warning next to `renderReactElement`.
  - @effing/effie-preview@0.38.0
  - @effing/effie@0.38.0
  - @effing/fn@0.38.0
  - @effing/serde@0.38.0
  - @effing/annie-player@0.38.0

## 0.37.1

### Patch Changes

- @effing/effie@0.37.1
- @effing/fn@0.37.1
- @effing/serde@0.37.1
- @effing/annie-player@0.37.1
- @effing/effie-preview@0.37.1

## 0.37.0

### Minor Changes

- b00f33d: Make running multiple dev servers side by side work out of the box

  `effing dev` now handles port collisions instead of crashing with a raw
  EADDRINUSE: when no port was chosen explicitly, it walks up from 3839 to the
  next free port; explicitly chosen ports (`--port` or `dev.port`) stay strict
  and fail fast with a clear message. Everything downstream follows the chosen
  port automatically — `BASE_URL` defaults to the dev server's own address when
  unset (with a startup warning when a stale localhost `BASE_URL` points at a
  different port), each instance's FFS sidecar gets its own free port (starting
  at 2000) with `FFS_BASE_URL` auto-set to match, and `effing url` defaults
  `BASE_URL` to the configured dev address. The preview's FFS flows no longer
  require `FFS_API_KEY` — the auth header is only sent when a key is set,
  matching the sidecar, which doesn't enforce auth without one. Vite's unused
  HMR WebSocket server (a hidden cross-instance collision on port 24678) is now
  disabled. The starter template's `.env.example` and guide reflect the new
  defaults: only `SECRET_KEY` is required in development.

### Patch Changes

- @effing/effie@0.37.0
- @effing/fn@0.37.0
- @effing/serde@0.37.0
- @effing/annie-player@0.37.0
- @effing/effie-preview@0.37.0

## 0.36.2

### Patch Changes

- 9100543: Prefix downloaded effie videos with the project name

  The "Download video" link on the effie preview page now names the file
  `<project>-<effieId>-<width>x<height>.mp4` instead of just
  `<effieId>-<width>x<height>.mp4`, so renders from different projects no longer
  share an indistinguishable filename. The project name is slugified
  (non-alphanumeric runs collapse to `-`, with leading/trailing hyphens trimmed)
  and the prefix is omitted entirely when the project name is empty.

- 054aed5: Point the manual at `ffs render` for full-composition renders

  The `effing manual` now surfaces the `@effing/ffs` render CLI: the
  "Inspecting from an agent" render step and the CLI commands table both show
  `ffs render <effie-json-or-url> <out.mp4>` as the straightforward way to turn an
  effie into an MP4 — point it at a `/preview/effie/:id.json` URL, a signed
  `/effie/:segment` URL, or a saved JSON file — instead of driving the FFS HTTP
  API by hand. Commands stay tailored to the detected package manager.
  - @effing/effie-preview@0.36.2
  - @effing/effie@0.36.2
  - @effing/fn@0.36.2
  - @effing/serde@0.36.2
  - @effing/annie-player@0.36.2

## 0.36.1

### Patch Changes

- 6201b3a: Guide agents to inspect effie JSON and layer sources before full renders

  The `effing manual` "Inspecting from an agent" section now lays out a
  cheapest-first debugging ladder — read the effie JSON, drill into individual
  layer sources (resolving `#ref`s and fetching signed/CDN source URLs directly),
  and render the full MP4 only for whole-timeline questions like timing,
  transitions, and audio sync. The effie section cross-references it.
  - @effing/effie@0.36.1
  - @effing/fn@0.36.1
  - @effing/serde@0.36.1
  - @effing/annie-player@0.36.1
  - @effing/effie-preview@0.36.1

## 0.36.0

### Patch Changes

- @effing/effie@0.36.0
- @effing/fn@0.36.0
- @effing/serde@0.36.0
- @effing/annie-player@0.36.0
- @effing/effie-preview@0.36.0

## 0.35.3

### Patch Changes

- 02dde82: Inline workspace deps in effing build to avoid ERR_UNKNOWN_FILE_EXTENSION

  `effing build` previously used esbuild's `packages: "external"`, which kept
  every dependency unbundled — including pnpm workspace packages. Workspace
  packages whose `main` points at raw TypeScript (e.g. `"main": "src/index.ts"`)
  then crashed `node dist/server.js` with `ERR_UNKNOWN_FILE_EXTENSION ".ts"`.
  Replaced with an explicit external list (`node:*`, `@napi-rs/canvas`); only
  node built-ins and the native `.node` binding stay external, everything else
  is inlined.

- f48abe6: Reset effie preview render state when switching resolution, and vertically center the download-video button label
  - @effing/effie@0.35.3
  - @effing/fn@0.35.3
  - @effing/serde@0.35.3
  - @effing/annie-player@0.35.3
  - @effing/effie-preview@0.35.3

## 0.35.2

### Patch Changes

- Updated dependencies [9143bdd]
  - @effing/effie@0.35.2
  - @effing/effie-preview@0.35.2
  - @effing/fn@0.35.2
  - @effing/serde@0.35.2
  - @effing/annie-player@0.35.2

## 0.35.1

### Patch Changes

- @effing/effie@0.35.1
- @effing/fn@0.35.1
- @effing/serde@0.35.1
- @effing/annie-player@0.35.1
- @effing/effie-preview@0.35.1

## 0.35.0

### Patch Changes

- a24519c: Default the Effie preview render scale to 100%
- Updated dependencies [4602b17]
  - @effing/annie-player@0.35.0
  - @effing/effie-preview@0.35.0
  - @effing/effie@0.35.0
  - @effing/fn@0.35.0
  - @effing/serde@0.35.0

## 0.34.0

### Minor Changes

- b4ad6b3: Pre-build dev preview app and drop staging-dir + hoisted-symlinks workaround

  `effing dev` now ships a pre-built React Router preview app and loads user fn
  files via Vite's `createServerModuleRunner`. The dev server no longer creates
  a `.effing-preview/` staging directory in the user's project or symlinks
  framework dependencies into their `node_modules`. Browser reload on fn edits
  uses an SSE channel (`/__effing/reload`) instead of Vite HMR. The unused
  `@effing/dev/vite` subpath export has been removed.

  **Breaking config change:** the preview-resolutions array has moved from the
  top level of `effing.config.ts` to `dev.resolutions`, since it only affects
  the dev preview's resolution picker. Projects that set `resolutions: [...]`
  at the top level should move it under `dev: { resolutions: [...] }`. The
  starter template now spells out every `dev.*` key with its default value as
  an illustrative reference.

- 3f03f6e: Redesign dev server UI with sticky breadcrumb header

  Adds a Nunito Sans typeface and the salad/coal/tomato design system. The
  sticky header carries a breadcrumb — effing logo / project / kind / fn id /
  resolution dropdown — that replaces the per-page title block, with the
  resolution picker and render-scale dropdown sharing a reusable Select. The
  overview moves to /preview (with / redirecting), and the project name from
  effing.config.ts is plumbed through to the UI.

- e1e6e5e: Add `@effing/dev` — a CLI (`effing dev`, `effing build`) and Vite-based dev server for Effing projects. Reads a new `effing.config.ts` schema. The starter now contains only fn files, fonts, and config; the dev server owns the preview UI and signed-URL endpoints.

  The preview app uses React Router 7 internally, but its deps (`react-router`, `@react-router/dev`, `@react-router/node`, `isbot`, `react-dom`, `@effing/annie-player`, `@effing/effie-preview`, `tiny-invariant`) are kept off the user's `package.json` — at dev start the server symlink-hoists them from `@effing/dev`'s own tree into the user's `node_modules`, and cleans them up on shutdown. The user's deps stay minimal: just the `@effing/*` packages their fns import plus `react`, `tiny-invariant`, and `zod`.

  `effing build` produces a self-contained Node server at `dist/server.js` that exposes the three signed-segment routes via `@effing/fn/server`'s `createFnHttpListener` — no preview UI, no React Router, no Vite at runtime. Run with `node dist/server.js`.

  Also adds a new `@effing/fn/server` subpath export with shared primitives — `signFnSegment`, `verifyFnSegment`, `validateBounds`, `createUrlBuilder`, `createFlatUrlBuilder`, `pipeWebResponse`, `createFnHttpListener` — usable by both the self-host server and Effing Cloud's fn runner. Signed-segment wire format is `{ id, props, bounds: { width, height } }` (nested bounds).

- a5dea3a: Add `effing manual` command

  The new `effing manual` CLI prints a tool-level reference for the `effing` CLI and the fn module shape, tailored to the project's configured globs, default resolution, and detected package manager. Commands in the manual use each PM's local-only invocation form — `pnpm exec` / `yarn` / `npx --no` for the three recognized ones, and `./node_modules/.bin/effing` as a safe fallback for bun and anything else — so a copy-pasted command never falls back to fetching the unrelated `effing` package from the npm registry. The starter's `AGENTS.md` now directs agents to run it before touching any fn, and `GUIDE.md` is trimmed to project-specific conventions (path alias, font helpers, package.json scripts, deploying) — removing the staleness risk of the previously-static manual scaffolded once at project creation.

- 18656b8: Add `effing url` command for minting signed fn URLs

  The new `effing url <kind> <id>` CLI prints a signed fn URL for the given props, reading `BASE_URL` and `SECRET_KEY` from the project's `.env`. Useful for agents or `curl` fetching a specific propped variant from the dev or production server without going through the HTML preview pages. Width and height default to the first entry in `dev.resolutions`. The starter template wires it up as `npm run url`.

### Patch Changes

- eb52e70: Bundle the dev-server favicon with `@effing/dev` and drop user-public-dir support

  The favicon shown in the local dev-server browser tab is now shipped as
  branding inside `@effing/dev` rather than something each project has to
  carry. The previously unused user `public/` directory branch in the dev
  server has been removed, and the starter template no longer includes a
  `public/` directory (production servers built by `effing build` never
  served those files).

- a59bd41: Reload preview pages when fn file contents change

  The chokidar watcher only handled `add` and `unlink` events, so editing an existing `*.fn.tsx` left the SSR module cache stale and the browser showing the old render. Add a `change` handler that invalidates the file's entries in Vite's `moduleGraph` (via `getModulesByFile`) and broadcasts `full-reload`.

- Updated dependencies [e1e6e5e]
  - @effing/fn@0.34.0
  - @effing/effie@0.34.0
  - @effing/serde@0.34.0
  - @effing/annie-player@0.34.0
  - @effing/effie-preview@0.34.0
