# @effing/annie

## 0.54.0

### Minor Changes

- 7bd35eb: Add `trimTail` to leave out the repeated frames at the end of an annie

  `yield* trimTail(tween(...))` ends an annie at the last frame that changes the picture, and leaves out the copies of that frame that follow. FFS holds an annie's last frame until its layer ends, so an effie looks the same without them. A pause halfway keeps its length. `effing manual` and the warning of `effing render` about such copies point to `trimTail`.

## 0.53.1

## 0.53.0

## 0.52.2

## 0.52.1

## 0.52.0

## 0.51.0

## 0.50.1

## 0.50.0

## 0.49.0

## 0.48.2

## 0.48.1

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

## 0.47.3

## 0.47.2

## 0.47.1

## 0.47.0

## 0.46.2

## 0.46.1

## 0.46.0

### Minor Changes

- e3525d7: Recognise QOI annie frames, and export `sniffImageContentType`

  `annieFrames` now reports frames that start with the [QOI](https://qoiformat.org) magic (`qoif`) as `"image/qoi"`, a new member of `AnnieFrameContentType`; they used to come back as `"application/octet-stream"`. An annie's frames may vary in pixel format, channels and size, but must all be one format (PNG, JPEG or QOI): `annieFrames` reads a mix, but FFS can't render one.

  The new `sniffImageContentType(bytes)` detects a PNG, JPEG or QOI image from its leading bytes, the way `annieFrames` does, and returns `undefined` for anything else. It checks the full 8-byte PNG signature and `FF D8 FF` for JPEG, where `annieFrames` used to check only the first 2 bytes: a frame that starts with `89 50` or `FF D8` but has no full PNG signature or `FF D8 FF` is now reported as `"application/octet-stream"`. Valid PNG and JPEG images always have them.

## 0.45.1

## 0.45.0

## 0.44.0

## 0.43.0

## 0.42.0

## 0.41.1

## 0.41.0

## 0.40.2

## 0.40.1

## 0.40.0

### Minor Changes

- fd0e0bd: Add `annieFrames`, a canonical reader that async-iterates the frames of an Annie. It accepts bytes, (async) iterables of byte chunks (including Node.js `Readable` streams), or Web `ReadableStream`s, yields frames in ascending index order, and sniffs each frame's content type (PNG/JPEG) from its magic bytes. The format contract — frame naming, zero-padding, format detection — now lives in the package that owns the format. Malformed archives (truncation, corrupt checksums, no frames, or entries claiming more than 64 MiB) are rejected with clear errors.

## 0.39.0

## 0.38.4

## 0.38.3

## 0.38.2

## 0.38.1

## 0.38.0

## 0.37.1

## 0.37.0

## 0.36.2

## 0.36.1

## 0.36.0

## 0.35.3

## 0.35.2

## 0.35.1

## 0.35.0

## 0.34.0

## 0.33.1

## 0.33.0

## 0.32.0

## 0.31.4

## 0.31.3

## 0.31.2

## 0.31.1

## 0.31.0

## 0.30.2

## 0.30.1

## 0.30.0

## 0.29.1

### Patch Changes

- 8825191: Drop unused `@effing/serde` dependency

  `@effing/annie` no longer imports anything from `@effing/serde`, so the
  runtime dependency has been removed. No public API change.

## 0.29.0

### Patch Changes

- Updated dependencies [01e4e6a]
  - @effing/serde@0.29.0

## 0.28.0

### Minor Changes

- 9d773d6: Move response helpers to @effing/fn and restructure starter template using @effing/fn

  `annieResponse` and `AnnieResponseOptions` have moved from `@effing/annie` to `@effing/fn`.
  `effieResponse` and `EffieResponseOptions` have moved from `@effing/effie` to `@effing/fn`.
  A new `imageResponse` helper is available in `@effing/fn` for serving single images.

  The starter template now uses `@effing/fn` for pluggable module loading (`fnModule`),
  URL building (`fnUrl`), and response helpers. Modules use `.fn.tsx` extension and export
  `runner` instead of `renderer`. A new "image" function kind is supported alongside
  annies and effies.

### Patch Changes

- @effing/serde@0.28.0

## 0.27.0

### Patch Changes

- @effing/serde@0.27.0

## 0.26.1

### Patch Changes

- 64c9b1f: Change license from O'Saasy to MIT
- Updated dependencies [64c9b1f]
  - @effing/serde@0.26.1

## 0.26.0

### Patch Changes

- @effing/serde@0.26.0

## 0.25.1

### Patch Changes

- @effing/serde@0.25.1

## 0.25.0

### Patch Changes

- @effing/serde@0.25.0

## 0.24.8

### Patch Changes

- @effing/serde@0.24.8

## 0.24.7

### Patch Changes

- @effing/serde@0.24.7

## 0.24.6

### Patch Changes

- @effing/serde@0.24.6

## 0.24.5

### Patch Changes

- @effing/serde@0.24.5

## 0.24.4

### Patch Changes

- @effing/serde@0.24.4

## 0.24.3

### Patch Changes

- @effing/serde@0.24.3

## 0.24.2

### Patch Changes

- @effing/serde@0.24.2

## 0.24.1

### Patch Changes

- @effing/serde@0.24.1

## 0.24.0

### Patch Changes

- @effing/serde@0.24.0

## 0.23.2

### Patch Changes

- dbe77e2: Remove `@effing/satori` package and update all references to use `@effing/canvas`

  The satori package has been fully replaced by the canvas package's built-in JSX
  rendering. All documentation, code examples, and cross-references now point to
  `@effing/canvas` instead. The comparison test in canvas inlines emoji loading
  rather than importing from the removed satori package.
  - @effing/serde@0.23.2

## 0.23.1

### Patch Changes

- @effing/serde@0.23.1

## 0.23.0

### Patch Changes

- @effing/serde@0.23.0

## 0.22.3

### Patch Changes

- @effing/serde@0.22.3

## 0.22.2

### Patch Changes

- @effing/serde@0.22.2

## 0.22.1

### Patch Changes

- @effing/serde@0.22.1

## 0.22.0

### Patch Changes

- @effing/serde@0.22.0

## 0.21.1

### Patch Changes

- @effing/serde@0.21.1

## 0.21.0

### Patch Changes

- @effing/serde@0.21.0

## 0.20.1

### Patch Changes

- @effing/serde@0.20.1

## 0.20.0

### Patch Changes

- @effing/serde@0.20.0

## 0.19.3

### Patch Changes

- @effing/serde@0.19.3

## 0.19.2

### Patch Changes

- @effing/serde@0.19.2

## 0.19.1

### Patch Changes

- @effing/serde@0.19.1

## 0.19.0

### Patch Changes

- @effing/serde@0.19.0

## 0.18.6

### Patch Changes

- @effing/serde@0.18.6

## 0.18.5

### Patch Changes

- @effing/serde@0.18.5

## 0.18.4

### Patch Changes

- @effing/serde@0.18.4

## 0.18.3

### Patch Changes

- @effing/serde@0.18.3

## 0.18.2

### Patch Changes

- @effing/serde@0.18.2

## 0.18.1

### Patch Changes

- @effing/serde@0.18.1

## 0.18.0

### Patch Changes

- @effing/serde@0.18.0

## 0.17.1

### Patch Changes

- @effing/serde@0.17.1

## 0.17.0

### Patch Changes

- @effing/serde@0.17.0

## 0.16.0

### Patch Changes

- @effing/serde@0.16.0

## 0.15.1

### Patch Changes

- @effing/serde@0.15.1

## 0.15.0

### Patch Changes

- @effing/serde@0.15.0

## 0.14.1

### Patch Changes

- @effing/serde@0.14.1

## 0.14.0

### Patch Changes

- @effing/serde@0.14.0

## 0.13.1

### Patch Changes

- @effing/serde@0.13.1

## 0.13.0

### Patch Changes

- @effing/serde@0.13.0

## 0.12.0

### Patch Changes

- @effing/serde@0.12.0

## 0.11.2

### Patch Changes

- @effing/serde@0.11.2

## 0.11.1

### Patch Changes

- @effing/serde@0.11.1

## 0.11.0

### Patch Changes

- @effing/serde@0.11.0

## 0.10.5

### Patch Changes

- @effing/serde@0.10.5

## 0.10.4

### Patch Changes

- @effing/serde@0.10.4

## 0.10.3

### Patch Changes

- @effing/serde@0.10.3

## 0.10.2

### Patch Changes

- @effing/serde@0.10.2

## 0.10.1

### Patch Changes

- @effing/serde@0.10.1

## 0.10.0

### Patch Changes

- @effing/serde@0.10.0

## 0.9.0

### Patch Changes

- @effing/serde@0.9.0

## 0.8.0

### Patch Changes

- @effing/serde@0.8.0

## 0.7.3

### Patch Changes

- @effing/serde@0.7.3

## 0.7.2

### Patch Changes

- @effing/serde@0.7.2

## 0.7.1

### Patch Changes

- @effing/serde@0.7.1

## 0.7.0

### Patch Changes

- @effing/serde@0.7.0

## 0.6.1

### Patch Changes

- @effing/serde@0.6.1

## 0.6.0

### Patch Changes

- @effing/serde@0.6.0

## 0.5.0

### Patch Changes

- @effing/serde@0.5.0

## 0.4.1

### Patch Changes

- @effing/serde@0.4.1

## 0.4.0

### Patch Changes

- @effing/serde@0.4.0

## 0.3.0

### Patch Changes

- @effing/serde@0.3.0

## 0.2.0

### Patch Changes

- @effing/serde@0.2.0

## 0.1.2

### Patch Changes

- @effing/serde@0.1.2

## 0.1.1

### Patch Changes

- @effing/serde@0.1.1
