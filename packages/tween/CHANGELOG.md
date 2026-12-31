# @effing/tween

## 0.54.0

### Minor Changes

- 7bd35eb: Add `phase` and `clamp` to time the moves of an animation

  `phase(t, start, duration)` says how far a move has got: 0 until it starts, 1 once it's over, and evenly from 0 to 1 in between. Its result goes straight into an easing function, as in `easeOutCubic(phase(t, 0.2, 0.5))`, and the three arguments can be in seconds, frames or any other unit. `clamp(x, min, max)` keeps a value within bounds, which are 0 and 1 by default. `effing manual` points to both.

## 0.53.1

## 0.53.0

## 0.52.2

## 0.52.1

### Patch Changes

- e63f004: Don't let a frame that fails before its turn stop the process

  Frames are drawn side by side and awaited in order. When one failed while an earlier one was still being drawn, or after an earlier one had failed, for instance on an image that doesn't load, its error couldn't be caught and Node exited.

- e63f004: Centre the text of the README's example and say what `concurrency` overlaps

## 0.52.0

## 0.51.0

### Patch Changes

- 6a93472: `tweenToArray` keeps the caller's async context (`AsyncLocalStorage`) for every frame; it lost it after the first frames. Tween also lets `effing render` tell which frame each render is for, with no change to its API or behaviour.

## 0.50.1

## 0.50.0

## 0.49.0

## 0.48.2

## 0.48.1

## 0.48.0

## 0.47.3

## 0.47.2

## 0.47.1

## 0.47.0

## 0.46.2

## 0.46.1

## 0.46.0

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

## 0.39.0

### Patch Changes

- 9bbcaf4: Cap default concurrency at `min(os.availableParallelism(), 8)`

  Frame callbacks are dominated by synchronous draw work on the JS main thread;
  extra concurrency only overlaps the async portions (e.g. native encoding on
  libuv's threadpool, which defaults to 4 threads). Benchmarks show throughput
  saturates around 4-8 in-flight frames under default settings, while in-order
  yielding retains one completed frame buffer per slot — so on many-core hosts
  the old default (`os.availableParallelism()`) added peak memory without adding
  throughput. Pass `options.concurrency` explicitly to go higher (e.g. together
  with a larger `UV_THREADPOOL_SIZE`).

## 0.38.4

## 0.38.3

## 0.38.2

## 0.38.1

## 0.38.0

## 0.37.1

## 0.37.0

## 0.36.2

## 0.36.1

### Patch Changes

- 2f76772: Use os.availableParallelism() for default concurrency

  The default concurrency now derives from `os.availableParallelism()` instead of
  `os.cpus().length`, so it respects cgroup CPU quotas and CPU affinity. This
  avoids over-subscribing worker tasks when running inside a CPU-limited container.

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

## 0.29.0

## 0.28.0

## 0.27.0

## 0.26.1

### Patch Changes

- 64c9b1f: Change license from O'Saasy to MIT

## 0.26.0

## 0.25.1

## 0.25.0

## 0.24.8

## 0.24.7

## 0.24.6

## 0.24.5

## 0.24.4

## 0.24.3

## 0.24.2

## 0.24.1

## 0.24.0

## 0.23.2

### Patch Changes

- dbe77e2: Remove `@effing/satori` package and update all references to use `@effing/canvas`

  The satori package has been fully replaced by the canvas package's built-in JSX
  rendering. All documentation, code examples, and cross-references now point to
  `@effing/canvas` instead. The comparison test in canvas inlines emoji loading
  rather than importing from the removed satori package.

## 0.23.1

## 0.23.0

## 0.22.3

## 0.22.2

## 0.22.1

## 0.22.0

## 0.21.1

## 0.21.0

## 0.20.1

## 0.20.0

## 0.19.3

## 0.19.2

## 0.19.1

## 0.19.0

## 0.18.6

## 0.18.5

## 0.18.4

## 0.18.3

## 0.18.2

## 0.18.1

## 0.18.0

## 0.17.1

## 0.17.0

## 0.16.0

## 0.15.1

## 0.15.0

## 0.14.1

## 0.14.0

## 0.13.1

## 0.13.0

## 0.12.0

## 0.11.2

## 0.11.1

## 0.11.0

## 0.10.5

## 0.10.4

## 0.10.3

## 0.10.2

## 0.10.1

## 0.10.0

## 0.9.0

## 0.8.0

## 0.7.3

## 0.7.2

## 0.7.1

## 0.7.0

## 0.6.1

## 0.6.0

## 0.5.0

## 0.4.1

## 0.4.0

## 0.3.0

## 0.2.0

## 0.1.2

## 0.1.1
