# @effing/fn

## 0.54.0

### Patch Changes

- Updated dependencies [7bd35eb]
- Updated dependencies [a7d2e99]
  - @effing/annie@0.54.0
  - @effing/effie@0.54.0
  - @effing/serde@0.54.0

## 0.53.1

### Patch Changes

- @effing/annie@0.53.1
- @effing/effie@0.53.1
- @effing/serde@0.53.1

## 0.53.0

### Patch Changes

- @effing/annie@0.53.0
- @effing/effie@0.53.0
- @effing/serde@0.53.0

## 0.52.2

### Patch Changes

- @effing/annie@0.52.2
- @effing/effie@0.52.2
- @effing/serde@0.52.2

## 0.52.1

### Patch Changes

- @effing/annie@0.52.1
- @effing/effie@0.52.1
- @effing/serde@0.52.1

## 0.52.0

### Patch Changes

- @effing/annie@0.52.0
- @effing/effie@0.52.0
- @effing/serde@0.52.0

## 0.51.0

### Minor Changes

- 2bcab93: Add named preview variants to fn modules

  Fn modules can export `previewVariants`: named overrides of `previewProps` for edge cases such as a long name or a missing optional field. Each variant sets only the props it changes (a shallow merge; a prop set to `undefined` is left out). The dev preview pages get a props picker (`default`, then each variant) and `?variant=<name>`, as do the raw preview endpoints, and `effing render --variant <name>` renders one. The merged props are checked against `propsSchema` when a variant is previewed or rendered, and a mismatch names the variant.

### Patch Changes

- Updated dependencies [3b37f49]
  - @effing/effie@0.51.0
  - @effing/annie@0.51.0
  - @effing/serde@0.51.0

## 0.50.1

### Patch Changes

- @effing/annie@0.50.1
- @effing/effie@0.50.1
- @effing/serde@0.50.1

## 0.50.0

### Patch Changes

- @effing/annie@0.50.0
- @effing/effie@0.50.0
- @effing/serde@0.50.0

## 0.49.0

### Patch Changes

- @effing/annie@0.49.0
- @effing/effie@0.49.0
- @effing/serde@0.49.0

## 0.48.2

### Patch Changes

- @effing/annie@0.48.2
- @effing/effie@0.48.2
- @effing/serde@0.48.2

## 0.48.1

### Patch Changes

- @effing/annie@0.48.1
- @effing/effie@0.48.1
- @effing/serde@0.48.1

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
  - @effing/annie@0.48.0
  - @effing/serde@0.48.0

## 0.47.3

### Patch Changes

- @effing/annie@0.47.3
- @effing/effie@0.47.3
- @effing/serde@0.47.3

## 0.47.2

### Patch Changes

- @effing/annie@0.47.2
- @effing/effie@0.47.2
- @effing/serde@0.47.2

## 0.47.1

### Patch Changes

- Updated dependencies [174d3f5]
  - @effing/effie@0.47.1
  - @effing/annie@0.47.1
  - @effing/serde@0.47.1

## 0.47.0

### Patch Changes

- @effing/annie@0.47.0
- @effing/effie@0.47.0
- @effing/serde@0.47.0

## 0.46.2

### Patch Changes

- @effing/annie@0.46.2
- @effing/effie@0.46.2
- @effing/serde@0.46.2

## 0.46.1

### Patch Changes

- @effing/annie@0.46.1
- @effing/effie@0.46.1
- @effing/serde@0.46.1

## 0.46.0

### Minor Changes

- e3525d7: Serve QOI images from image fns

  `imageResponse` now accepts [QOI](https://qoiformat.org) bytes (`canvas.encode("qoi")`) and serves them as `image/qoi`. It used to throw for them. Like `annieFrames`, it now requires the full 8-byte PNG signature or `FF D8 FF` for JPEG, where it used to check the first 2 bytes; valid PNG and JPEG images always pass. Other formats still throw, with the message `Unsupported image format: expected PNG, JPEG or QOI`.

### Patch Changes

- Updated dependencies [e3525d7]
- Updated dependencies [e3525d7]
- Updated dependencies [f87422e]
- Updated dependencies [9519ba3]
  - @effing/annie@0.46.0
  - @effing/effie@0.46.0
  - @effing/serde@0.46.0

## 0.45.1

### Patch Changes

- @effing/annie@0.45.1
- @effing/effie@0.45.1
- @effing/serde@0.45.1

## 0.45.0

### Patch Changes

- e74f68d: Abort the response of an fn that fails mid-stream in the fn server

  When an annie threw after its first frame, the fn server ended the response cleanly, so clients got a complete-looking but truncated TAR, and FFS rendered the annie with fewer frames instead of failing. The response is now aborted.
  - @effing/annie@0.45.0
  - @effing/effie@0.45.0
  - @effing/serde@0.45.0

## 0.44.0

### Patch Changes

- @effing/annie@0.44.0
- @effing/effie@0.44.0
- @effing/serde@0.44.0

## 0.43.0

### Patch Changes

- @effing/annie@0.43.0
- @effing/effie@0.43.0
- @effing/serde@0.43.0

## 0.42.0

### Patch Changes

- @effing/annie@0.42.0
- @effing/effie@0.42.0
- @effing/serde@0.42.0

## 0.41.1

### Patch Changes

- @effing/annie@0.41.1
- @effing/effie@0.41.1
- @effing/serde@0.41.1

## 0.41.0

### Patch Changes

- Updated dependencies [ce15abd]
  - @effing/effie@0.41.0
  - @effing/annie@0.41.0
  - @effing/serde@0.41.0

## 0.40.2

### Patch Changes

- @effing/annie@0.40.2
- @effing/effie@0.40.2
- @effing/serde@0.40.2

## 0.40.1

### Patch Changes

- @effing/annie@0.40.1
- @effing/effie@0.40.1
- @effing/serde@0.40.1

## 0.40.0

### Minor Changes

- c0ffebf: Add createFnRuntime for explicit, instance-scoped fn runtimes

  The module loader and URL builder previously lived only in module-global state
  set by initFnRuntime, so a single process could hold just one fn runtime
  configuration. createFnRuntime returns an FnRuntime handle that captures its
  loader and builder in a closure, letting independent runtimes coexist (e.g. in
  parallel tests or multi-tenant servers). The existing initFnRuntime, fnModule,
  fnUrl, fnModuleIds and fnModuleExists exports are unchanged and now delegate to
  a global FnRuntime under the hood.

### Patch Changes

- Updated dependencies [fd0e0bd]
  - @effing/annie@0.40.0
  - @effing/effie@0.40.0
  - @effing/serde@0.40.0

## 0.39.0

### Patch Changes

- 4b2b523: Fix `imageResponse` serving the entire backing buffer instead of the view window, which corrupted images backed by offset views (e.g. pooled Buffers) and leaked adjacent buffer bytes
- Updated dependencies [3d4fb42]
- Updated dependencies [1b5e0fe]
- Updated dependencies [d125693]
  - @effing/effie@0.39.0
  - @effing/serde@0.39.0
  - @effing/annie@0.39.0

## 0.38.4

### Patch Changes

- @effing/annie@0.38.4
- @effing/effie@0.38.4
- @effing/serde@0.38.4

## 0.38.3

### Patch Changes

- @effing/annie@0.38.3
- @effing/effie@0.38.3
- @effing/serde@0.38.3

## 0.38.2

### Patch Changes

- @effing/annie@0.38.2
- @effing/effie@0.38.2
- @effing/serde@0.38.2

## 0.38.1

### Patch Changes

- @effing/annie@0.38.1
- @effing/effie@0.38.1
- @effing/serde@0.38.1

## 0.38.0

### Patch Changes

- @effing/annie@0.38.0
- @effing/effie@0.38.0
- @effing/serde@0.38.0

## 0.37.1

### Patch Changes

- @effing/annie@0.37.1
- @effing/effie@0.37.1
- @effing/serde@0.37.1

## 0.37.0

### Patch Changes

- @effing/annie@0.37.0
- @effing/effie@0.37.0
- @effing/serde@0.37.0

## 0.36.2

### Patch Changes

- @effing/annie@0.36.2
- @effing/effie@0.36.2
- @effing/serde@0.36.2

## 0.36.1

### Patch Changes

- @effing/annie@0.36.1
- @effing/effie@0.36.1
- @effing/serde@0.36.1

## 0.36.0

### Patch Changes

- @effing/annie@0.36.0
- @effing/effie@0.36.0
- @effing/serde@0.36.0

## 0.35.3

### Patch Changes

- @effing/annie@0.35.3
- @effing/effie@0.35.3
- @effing/serde@0.35.3

## 0.35.2

### Patch Changes

- Updated dependencies [9143bdd]
  - @effing/effie@0.35.2
  - @effing/annie@0.35.2
  - @effing/serde@0.35.2

## 0.35.1

### Patch Changes

- @effing/annie@0.35.1
- @effing/effie@0.35.1
- @effing/serde@0.35.1

## 0.35.0

### Patch Changes

- @effing/annie@0.35.0
- @effing/effie@0.35.0
- @effing/serde@0.35.0

## 0.34.0

### Minor Changes

- e1e6e5e: Add `@effing/dev` — a CLI (`effing dev`, `effing build`) and Vite-based dev server for Effing projects. Reads a new `effing.config.ts` schema. The starter now contains only fn files, fonts, and config; the dev server owns the preview UI and signed-URL endpoints.

  The preview app uses React Router 7 internally, but its deps (`react-router`, `@react-router/dev`, `@react-router/node`, `isbot`, `react-dom`, `@effing/annie-player`, `@effing/effie-preview`, `tiny-invariant`) are kept off the user's `package.json` — at dev start the server symlink-hoists them from `@effing/dev`'s own tree into the user's `node_modules`, and cleans them up on shutdown. The user's deps stay minimal: just the `@effing/*` packages their fns import plus `react`, `tiny-invariant`, and `zod`.

  `effing build` produces a self-contained Node server at `dist/server.js` that exposes the three signed-segment routes via `@effing/fn/server`'s `createFnHttpListener` — no preview UI, no React Router, no Vite at runtime. Run with `node dist/server.js`.

  Also adds a new `@effing/fn/server` subpath export with shared primitives — `signFnSegment`, `verifyFnSegment`, `validateBounds`, `createUrlBuilder`, `createFlatUrlBuilder`, `pipeWebResponse`, `createFnHttpListener` — usable by both the self-host server and Effing Cloud's fn runner. Signed-segment wire format is `{ id, props, bounds: { width, height } }` (nested bounds).

### Patch Changes

- @effing/annie@0.34.0
- @effing/effie@0.34.0
- @effing/serde@0.34.0

## 0.33.1

### Patch Changes

- @effing/annie@0.33.1

## 0.33.0

### Patch Changes

- @effing/annie@0.33.0

## 0.32.0

### Patch Changes

- @effing/annie@0.32.0

## 0.31.4

### Patch Changes

- @effing/annie@0.31.4

## 0.31.3

### Patch Changes

- @effing/annie@0.31.3

## 0.31.2

### Patch Changes

- @effing/annie@0.31.2

## 0.31.1

### Patch Changes

- @effing/annie@0.31.1

## 0.31.0

### Patch Changes

- @effing/annie@0.31.0

## 0.30.2

### Patch Changes

- @effing/annie@0.30.2

## 0.30.1

### Patch Changes

- @effing/annie@0.30.1

## 0.30.0

### Patch Changes

- @effing/annie@0.30.0

## 0.29.1

### Patch Changes

- Updated dependencies [8825191]
  - @effing/annie@0.29.1

## 0.29.0

### Patch Changes

- @effing/annie@0.29.0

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

- f40d92a: Accept Uint8Array in imageResponse and avoid redundant copy

  The `imageResponse` helper now accepts `Uint8Array` instead of `Buffer`, widening
  compatibility beyond Node.js. The response body is passed as the underlying
  `ArrayBuffer` directly, avoiding the previous `new Uint8Array(buffer)` copy.

- Updated dependencies [9d773d6]
  - @effing/annie@0.28.0
