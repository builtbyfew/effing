# @effing/ffs

## 0.54.0

### Patch Changes

- Updated dependencies [7bd35eb]
- Updated dependencies [a7d2e99]
  - @effing/annie@0.54.0
  - @effing/effie@0.54.0

## 0.53.1

### Patch Changes

- e9a7125: Report failed renders of a render backend again

  An FFS that hands renders to a render backend didn't call `onRenderError` when the backend answered a streamed video with an error status. Since 0.53.0 that is what happens to most failed renders, as the response only starts once the first part of the video is there.
  - @effing/annie@0.53.1
  - @effing/effie@0.53.1

## 0.53.0

### Patch Changes

- f0e3ce8: Keep the sound in sync with the picture in Chrome and Safari

  Both played the sound of an FFS video about 45 ms too early. Chrome closed a gap that the MP4s had after the first bit of audio, and Safari and other Apple players skipped a bit too much of it. The MP4s now have no gap and say how much to skip in the way that Apple's players need. The picture starts at 0 instead of two frames later.

  If you shifted your sound or picture by hand to make up for this, undo that.

  When a render is streamed over HTTP, the response's headers now come once the first part of the video (at most 250 frames) is rendered, not right away. A render that fails before that is answered with an error status, instead of with a video that breaks off. An FFS that hands renders to a render backend now waits up to 20 minutes for each part of the video, instead of 5.
  - @effing/annie@0.53.0
  - @effing/effie@0.53.0

## 0.52.2

### Patch Changes

- @effing/annie@0.52.2
- @effing/effie@0.52.2

## 0.52.1

### Patch Changes

- @effing/annie@0.52.1
- @effing/effie@0.52.1

## 0.52.0

### Patch Changes

- @effing/annie@0.52.0
- @effing/effie@0.52.0

## 0.51.0

### Patch Changes

- 6a93472: Hold an annie's very last frame, and play effects over it

  An annie that ends before its layer does shows its last frame until the layer ends. Two things now hold to that:

  - A layer with a `delay` lost its last frame: an annie that ended early held its second-to-last frame instead, and an annie or image that ran to the layer's end usually showed its second-to-last frame twice (so an effect's last step was lost with it). It now shows its last frame.
  - Effects now play over the held frame, as they would over copies of it. A fade or saturate that ran past an annie's last frame used to stop there, leaving the layer frozen part way (or not faded at all) until it was cut at its end; it now plays out. A scroll keeps moving over the held frame until the layer ends, as it does over an image layer, where it used to stop with the annie.

  Annies whose frames cover their layer render the same, apart from that last frame of a delayed layer.

- 01e0f1a: Respect segment-level audio seek

  Segment audio now respects `seek`: each segment's audio starts at its own offset instead of always at 0, and its fades stay anchored to the segment's start and end. Effies that already set a segment audio `seek` (previously ignored) will now play from that offset. A negative seek is treated as 0, and a seek past the end of the source gives silence.

  Segment audio is also always padded to the segment's full length, so audio that starts after 0 (such as the pre-rendered segments joined in a distributed render) no longer comes out short and pulls later segments' audio early.

- 3b37f49: Snap segment and transition durations to whole frames

  FFS now snaps segment and transition durations to whole frames, as it already did layer times. Off-grid durations let the audio drift from the video, and a transition whose offset rounded to the end of the previous segment truncated the render; a transition that rounds to no frames is now a cut. `snapEffieDataToFrames` in `@effing/effie` does the same snapping, so other timings can agree with the render; `effieDataForSegment` uses it for a video background's seek. A segment that rounds to no frames made FFS render forever, so the Effie schema and the FFS renderer now reject it, along with an empty `segments` list and a zero or negative width, height or fps.

- Updated dependencies [3b37f49]
  - @effing/effie@0.51.0
  - @effing/annie@0.51.0

## 0.50.1

### Patch Changes

- 58d17f9: Fix the colours of rendered videos in browsers and on phones. FFS converted frames to YUV with FFmpeg's default BT.601 matrix and wrote no colour tags, so players decoded the video as BT.709 and every colour shifted, reds the most (a flat `#DB4050` played as `#E84F4E` in Chrome). Every conversion to YUV now uses BT.709, and the output is tagged BT.709 (`color_space`, `color_primaries` and `color_transfer`) in limited range, so the matrix and the tags always match. This covers every render: colour, image and video backgrounds, image layers and annies.

  A video background with colour tags in its bitstream is converted from the matrix it names. An untagged H.264 or MPEG-4 video is read as BT.709, the way browsers and phones play HD video; an untagged HEVC, VP9 or ProRes video is still read as BT.601.

  Videos rendered before this release are untagged BT.601. To fix one without re-encoding, tag it:

  ```sh
  ffmpeg -i in.mp4 -map 0 -c copy -bsf:v h264_metadata=colour_primaries=1:transfer_characteristics=1:matrix_coefficients=6 out.mp4
  ```

  This is right for renders made from colours, images, annies and BT.601 videos. A render with a BT.709 video background passed that video's pixels through unconverted, so tagging it BT.601 shifts the colours of those segments; render it again instead.
  - @effing/annie@0.50.1
  - @effing/effie@0.50.1

## 0.50.0

### Patch Changes

- @effing/annie@0.50.0
- @effing/effie@0.50.0

## 0.49.0

### Patch Changes

- @effing/annie@0.49.0
- @effing/effie@0.49.0

## 0.48.2

### Patch Changes

- @effing/annie@0.48.2
- @effing/effie@0.48.2

## 0.48.1

### Patch Changes

- @effing/annie@0.48.1
- @effing/effie@0.48.1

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

## 0.47.3

### Patch Changes

- bde3774: Add `FFS_URL_REWRITES`, which sends outbound fetches for configured origins to another origin (e.g. a service's internal URL instead of its public one behind a CDN), while cache keys, events and errors keep the original URL.
  - @effing/annie@0.47.3
  - @effing/effie@0.47.3

## 0.47.2

### Patch Changes

- c9ca8f7: Upgrade `body-parser` to 1.20.9, which fixes a denial of service via trailing bytes after a compressed request body (GHSA-27r3-jxmh-p828)
  - @effing/annie@0.47.2
  - @effing/effie@0.47.2

## 0.47.1

### Patch Changes

- 174d3f5: FFS now takes a layer's `delay`, `from` and `until` to mean their nearest frame. A layer handing over to the next at times given off the frame grid, such as `until: 2.933` and `delay: 2.967` for frames 88 and 89 at 30 fps, no longer leaves those frames uncovered. Exact fractions such as `107/30`, which floating point puts a hair past the frame, no longer drop a frame either. A motion's `start` snaps to a frame too, counted from the frame the layer's content starts on, so a delayed layer's motion is active from its first frame.
- Updated dependencies [174d3f5]
  - @effing/effie@0.47.1
  - @effing/annie@0.47.1

## 0.47.0

### Minor Changes

- 6b90482: Decode JPEG annies on several threads: FFmpeg's JPEG decoder is single-threaded, so a streamed JPEG annie is now split round-robin over up to 4 tracks of a Matroska stream (one decoder each; a decoder per 4 cores) and interleaved back in the filter graph, with the same frames and timestamps. FFmpeg waits at most 50 ms for an annie to have a frame per decoder; an annie that has fewer is split over fewer. Annies whose frames on disk differ in size or format, short complete annies, and PNG/QOI annies (whose decoders are multi-threaded already) aren't split. `FFmpegRunner` takes a `decodeTracks` option to change the limit (1 turns splitting off).
- 9d4523f: Start FFmpeg before annies are complete: each annie is streamed into FFmpeg through a pipe as its frames come in, so FFmpeg starts once the other sources are ready and every annie has its first frame, instead of after the last frame of the slowest annie. An annie whose frames mix image formats (e.g. JPEG and PNG) now fails the render instead of dropping the frames that don't match the first.

### Patch Changes

- 00cf373: Render an opaque layer that covers the frame for its whole segment (a JPEG photo or a JPEG annie, say) over a colour background as the segment's base, instead of converting it to an alpha format and blending it over the background. FFS reads whether a layer is opaque, and its size, from the fetched image's header (an annie's first frame) before it starts FFmpeg. This saves FFmpeg CPU time and around 0.6–1 GB of memory in renders with full-frame photos. For JPEG layers over a colour background the output is unchanged, byte for byte; an opaque RGB PNG or QOI base layer in a render that also has JPEG layers can differ by a few levels of rounding in its segment.
  - @effing/annie@0.47.0
  - @effing/effie@0.47.0

## 0.46.2

### Patch Changes

- 4489e25: `EffieRenderer.close()` stops every render in progress. A render still fetching its sources no longer starts FFmpeg once the fetches finish. `FFmpegRunner.close()` likewise keeps FFmpeg from starting, and a closed runner can't run again
- 4489e25: `EffieRenderer` now routes HTTP(S) video and audio URLs through its own local proxy when no `httpProxy` is given, so https sources render with the bundled FFmpeg 9, which can't verify TLS peers itself. Pass `httpProxy: false` to let FFmpeg open these URLs directly
- 5b0b448: Require undici 7.29.1, express 4.22.3 and body-parser 1.20.8 or later, which fix several security advisories
  - @effing/annie@0.46.2
  - @effing/effie@0.46.2

## 0.46.1

### Patch Changes

- @effing/annie@0.46.1
- @effing/effie@0.46.1

## 0.46.0

### Minor Changes

- e3525d7: Render QOI image layers, image backgrounds and annie frames

  FFS renders [QOI](https://qoiformat.org) images (with 3 or 4 channels) as image layers and image backgrounds, and annies with QOI frames, at every scale. It needed no code changes, as FFmpeg's QOI decoder and its probing of FFS's extensionless source files already handled them; integration tests now cover QOI from data URLs and over HTTP, at scale 1 and 0.5, including annies whose frames switch between 3 and 4 channels.

- 41d4075: Scale image and animation layers in FFmpeg instead of sharp (requires FFmpeg 8.1 or newer)

  Renders with a scale other than 1 used to downscale every image layer, image background and animation frame with sharp before FFmpeg read it. The layers are now scaled inside the FFmpeg filter graph, and sharp is no longer a dependency, so scaled renders no longer need it installed:

  - Scaled JPEG layers and image backgrounds look sharper: sharp re-encoded them at JPEG quality 80, which added visible block artifacts.
  - JPEG layers and backgrounds tagged with an EXIF orientation are now rotated in scaled renders too, as they already were at scale 1.
  - Animations render faster at reduced scale, since their frames are no longer resized one by one before FFmpeg starts: in benchmarks, a 150-frame 1080p animation rendered at half scale in 0.5 s instead of 2.1 s (PNG frames) and 1.0 s instead of 1.7 s (JPEG frames).
  - Scaled renders now decode images at full size, where sharp used to shrink them before FFmpeg read them, so their peak memory stays close to that of a full-size render: in a benchmark with eight 4000×3000 image layers, FFmpeg peaked at 877 MB at scale 0.25 and 1212 MB at scale 0.5 (129 MB and 371 MB before), against 1333 MB at scale 1. Compositions of only static images also take slightly longer (about 0.2 s for nine 1080p image layers).
  - Layers keep their sizes (`floor(width * scale)` by `floor(height * scale)` pixels), positions and motion. They are scaled with premultiplied alpha, so transparent edges don't darken. Images without an alpha channel, such as JPEGs, are scaled directly instead; animation frames are always premultiplied, as an animation's frames may switch between formats with and without alpha.

  Breaking changes:

  - Scaled renders need FFmpeg 8.1 or newer, which added the alpha mode negotiation they use. The bundled FFmpeg is 9.0.2; if you point `FFMPEG` at your own binary, FFmpeg 8.0 still renders at scale 1 but fails scaled renders. The one-time version warning now fires below 8.1.
  - `FFmpegRunner.run` no longer takes an `imageTransformer`: its signature is now `run(sourceFetcher, referenceResolver?, urlTransformer?)`. Callers that passed a reference resolver or URL transformer positionally must drop the `imageTransformer` argument.

### Patch Changes

- e3525d7: Upload covers with the Content-Type of their format

  With `upload.coverUrl`, FFS uploaded every cover as `image/png`, whatever its format. It now sniffs the cover's bytes and uploads PNG, JPEG and QOI covers as `image/png`, `image/jpeg` and `image/qoi`. For other formats it uses the image type the cover's source declared (a data URL's media type or the response's `Content-Type`), or `application/octet-stream` if there is none.

  If you presign `coverUrl` with a fixed `Content-Type` that doesn't match the cover's actual format, the upload now fails. A URL presigned for `image/png` with a JPEG cover, for example, used to succeed and store a mislabelled object, and is now rejected by the storage service because the signed and sent `Content-Type` differ. Presign `coverUrl` without a fixed `Content-Type`, or with the cover's real one.

  Covers are usually shown in browsers, which can't display QOI, so make covers PNG or JPEG.

- 1a89e43: Decode static images once instead of for every frame

  Image layers and image backgrounds were read with `-loop 1`, so FFmpeg decoded the full-size image again for every output frame, and converted or cover-scaled it every time too. Each image is now decoded once, converted (layers) or cover-scaled (backgrounds) once, and repeated inside the filter graph. In benchmarks, compositions with 1080p and 4K images rendered two to three times as fast at full scale, and faster at smaller scales too, while FFmpeg's peak memory roughly halved. Durations, frame counts, timing and effects are unchanged, and so is the rendered video.

  A corrupt or truncated PNG now fails the render right away. Before, FFmpeg could keep re-reading it and the render never finished.

  Annies whose frames change pixel format partway (rgb24 and rgba PNGs mixed, say) or size now render with the right timing and frame count. Before, the change restarted FFmpeg's filter graph: the annie's later frames showed up early and the segment came out a frame or two too long. A frame of a different size is now resized to the size of the annie's first frame, without keeping its aspect ratio.

- 9519ba3: Scale shake motion with the render, so scaled renders look like the full render

  A shake's `intensity` is in pixels, but scaled renders (`render(scale)` with a scale other than 1) used it as is, so at scale 0.5 a shaking layer moved twice as far relative to the frame and the layer as in the full-size render. The intensity is now multiplied by the render's scale, so scaled renders with shake motion look like the full render, downscaled. Slide and bounce were already relative to the frame and layer size, and no effect or transition takes a size in pixels. Full-size renders are unchanged.

- Updated dependencies [e3525d7]
- Updated dependencies [e3525d7]
- Updated dependencies [f87422e]
- Updated dependencies [9519ba3]
  - @effing/annie@0.46.0
  - @effing/effie@0.46.0

## 0.45.1

### Patch Changes

- f6996b8: Validate `ffs render --allow-local-files` compositions instead of rejecting their `file:` sources

  `--allow-local-files` had no effect without `--skip-validation`, because the composition was validated against the web-only Effie schema before the flag was checked. With the flag, `ffs render` now validates against `effieDataWithFilesSchema`, which also accepts `file:` URLs for layer, background, audio and `sources` entries; the cover must still be a web URL, and everything else is checked as before.
  - @effing/annie@0.45.1
  - @effing/effie@0.45.1

## 0.45.0

### Patch Changes

- e74f68d: Fail cleanly when a source or a video stream fails partway

  - `GET /render/:id/video` aborts the response when the render fails partway, instead of ending it cleanly as a truncated MP4. When ffmpeg exited with an error mid-stream (a source connection that dropped, say), the error was uncaught and stopped the FFS server. When the render backend's stream failed, the client got a short video that looked complete.
  - `proxyBinaryStream` no longer ends the response when the stream fails; it rejects and leaves the response for the caller to abort.
  - A warmup fetch whose source fails partway (a dropped connection, or an annie whose fn failed mid-stream) now fails, caching nothing. Before, the error was uncaught, which stopped the FFS server, and the warmup waited forever.
  - A source whose download fails partway is reported as a fetch failure that names it, `Failed to fetch <url>: response body failed: terminated`, with code `FETCH_FAILED` (and a 422 from `GET /render/:id/video`), instead of a bare `terminated` with `INTERNAL_ERROR`. The read error is kept as the error's `cause`.
  - A source whose download failed before the renderer started reading it no longer raises an uncaught exception, which stopped the FFS server; the render fails instead.
  - `GET /warmup/:id/progress` proxied to a warmup backend always ends with a `complete` or `error` event. When the backend's stream failed, or ended without either, the client's stream ended without one.
  - A warmup backend's progress stream that fails partway is reported as `Backend stream failed: terminated` with code `BACKEND_FAILED`, by both `GET /warmup/:id/progress` and `GET /render/:id/progress`, instead of `terminated` with `INTERNAL_ERROR`. `proxyRemoteSSE` rejects with a `BackendError` that keeps the read error as its `cause`.
  - @effing/annie@0.45.0
  - @effing/effie@0.45.0

## 0.44.0

### Patch Changes

- @effing/annie@0.44.0
- @effing/effie@0.44.0

## 0.43.0

### Patch Changes

- @effing/annie@0.43.0
- @effing/effie@0.43.0

## 0.42.0

### Patch Changes

- @effing/annie@0.42.0
- @effing/effie@0.42.0

## 0.41.1

### Patch Changes

- @effing/annie@0.41.1
- @effing/effie@0.41.1

## 0.41.0

### Minor Changes

- 05a9531: Render with FFmpeg 9.0.1 (requires FFmpeg 8.0 or newer)

  The filter graph now targets FFmpeg 8.0 or newer and the bundled binary is
  9.0.1:

  - Dropped the `fifo` filter from the global background chain; it was removed
    upstream in FFmpeg 7.0. The chain always goes through `split` now, also
    for a single consumer.
  - Delayed layers are padded with `tpad` instead of a concatenated transparent
    colour source. The padding is generated at the layer's own size, so a
    delayed layer smaller than the frame no longer fails the render with a
    concat size mismatch; the stream is re-anchored to the effie's frame rate
    after padding, which keeps FFmpeg >= 8.0 from running away for ~1e6 frames
    on delayed image layers; and it is capped at the segment duration, so a
    delay whose `delay * fps` is not an integer (e.g. 0.25 s at 30 fps) no
    longer yields an extra frame per segment that drifted video from audio.
  - Output is pinned to limited colour range (`-color_range tv`) so a JPEG
    (full-range) layer no longer turns the whole output into a full-range video
    on FFmpeg >= 7.1.
  - `ffs render` now routes HTTP(S) video/audio inputs through the local proxy
    like the server does, so FFmpeg 9's default TLS verification (which has no
    system CA store in the static build) does not break https sources.
  - The HTTP proxy cancels the upstream fetch when FFmpeg drops a response,
    which it does for every byte-range re-request (e.g. after reading an mp4's
    `moov` atom), instead of leaving the upstream connection open.
  - A warning is logged once per process when the resolved FFmpeg binary is
    older than 8.0.

  Behaviour change: FFmpeg 6.1 dropped the last frame of any video with a
  layered segment, so videos are now exactly `fps * duration` frames long (one
  frame longer than before). FFmpeg 6.1 still renders with that caveat; FFmpeg
  7.x is not supported because its `xfade` rejects the segment chains as
  variable frame rate.

### Patch Changes

- Updated dependencies [ce15abd]
  - @effing/effie@0.41.0
  - @effing/annie@0.41.0

## 0.40.2

### Patch Changes

- a776c25: Reset the sample aspect ratio after cover-scaling a background clip

  Cover-scaling a background whose aspect doesn't divide evenly into the frame
  (for example a 1920×1080 clip in a 1080×1920 effie, which scales to 3413×1920)
  made ffmpeg's `scale` filter compensate with a non-square SAR of 10240:10239,
  and `crop` kept it. Any segment using a different source (a colour background,
  a 9:16 clip) still had SAR 1:1, so the segment `concat` refused to join them
  and the render failed with "Nothing was written into output file". When every
  segment shared the same landscape clip the render went through but the MP4 was
  tagged with a 1920:3413 display aspect ratio instead of 9:16.

  Both background chains (global and per-segment) now end in `setsar=1`, so
  landscape clips in portrait effies, and portrait clips in landscape effies,
  render with square pixels.
  - @effing/annie@0.40.2
  - @effing/effie@0.40.2

## 0.40.1

### Patch Changes

- 62ae527: Upgrade dependencies to address security advisories

  Bumps undici to ^7.29.0 (HTTP smuggling, CRLF injection, cache-poisoning and
  WebSocket DoS advisories), body-parser to ^1.20.6 and express to ^4.22.2
  (pulling in qs 6.15.3 to fix DoS advisories), and sharp to ^0.35.0 (inherited
  libvips CVEs). No advisories remain in the package's dependency tree.

- 69d0b14: Security dependency refresh: regenerate the lockfile so all transitive
  dev-tooling dependencies resolve to their newest in-range patched versions,
  resolving 40 of the 41 remaining audit advisories (minimatch, brace-expansion,
  flatted, ajv, js-yaml, yaml, markdown-it, linkify-it, rollup, postcss, nanoid,
  and undici). Also align `@types/express` with the express 4 runtime (`^4.17.25`
  instead of `^5.0.0`), which keeps `req.params` values typed as plain strings —
  the v5 types model express 5 behavior where params can be `string | string[]`.
  - @effing/annie@0.40.1
  - @effing/effie@0.40.1

## 0.40.0

### Patch Changes

- fd0e0bd: Extract animation frames with the canonical `@effing/annie` reader instead of a hand-rolled `tar-stream` pipeline. Behavior is preserved: on-disk frame filenames stay identical (so the ffmpeg `frame_%05d` input keeps matching), the per-frame image transformer still runs, and a failing transform or malformed archive still rejects the render and cleans up the temp directory. Frame entry names are now validated against the canonical `frame_<digits>` pattern before being used as filenames.
- Updated dependencies [fd0e0bd]
  - @effing/annie@0.40.0
  - @effing/effie@0.40.0

## 0.39.0

### Patch Changes

- 7058ab0: Bump @aws-sdk/client-s3 and @aws-sdk/lib-storage to drop the vulnerable fast-xml-parser transitive dependency (GHSA-m7jm-9gc2-mpf2 and related advisories)
- ecb06f4: Reuse undici connection pools across fetches and kill ffmpeg when a client aborts a direct-stream download

  `ffsFetch` now caches undici Agents per timeout config instead of creating a
  new connection pool on every call, enabling keep-alive connection reuse and
  avoiding orphaned sockets. Direct video streaming now settles its response
  promise when the client disconnects mid-download, so the renderer is always
  closed and the spawned ffmpeg process (and its temp dir) no longer leaks on
  aborted downloads.

- 3581919: Fail fast instead of hanging when an animation frame can't be transformed, and remove the temp directory when a render fails before ffmpeg spawns
- 74cca68: Pin outbound fetches to the DNS results that passed SSRF validation (closing a DNS-rebinding window), use a timing-safe API key comparison, and document the security-related environment variables.
- 4136049: Stream rendered videos to a temp file and upload from disk instead of buffering the whole MP4 in memory, keeping peak memory bounded during render-and-upload.
- d125693: Validate background colors instead of accepting arbitrary strings

  The `color` background's `color` field previously accepted any string, and
  the FFS renderer interpolated it directly into an ffmpeg lavfi filtergraph
  (`color=<value>:size=...`), so a crafted value could smuggle extra lavfi
  filters into the render. The Effie schema now constrains `color` to the
  forms ffmpeg's `color` source accepts — named colors, `#RRGGBB[AA]`, and
  `0xRRGGBB[AA]`, each with an optional `@alpha` suffix — and the FFS renderer
  independently rejects colors containing filtergraph metacharacters, which
  also covers renders that skip schema validation (`FFS_SKIP_VALIDATION`).

- Updated dependencies [3d4fb42]
- Updated dependencies [d125693]
  - @effing/effie@0.39.0

## 0.38.4

### Patch Changes

- ce3d907: Stop halving audio when global and segment tracks are mixed

  The audio mix was emitted with amix's default `normalize=1`, which scales each
  input by 1/n. Because every segment always contributes a full-length audio
  stream to the mix — real audio, or synthesized `anullsrc` silence for segments
  without audio — both amix inputs stayed "active" for the entire timeline, so any
  global audio track was consistently attenuated by 6 dB (and segment audio was
  halved too whenever a global track was present). In the common case of a
  background track over otherwise-silent segments, the only real audio source was
  needlessly cut in half.

  The mix now uses `normalize=0`, so every source plays at exactly its configured
  `volume`. Since summing without normalization can exceed full scale, a
  master-bus look-ahead limiter (`alimiter`, peaks limited at 0 dBFS with
  auto-leveling disabled) is applied to both audio output paths to prevent
  clipping; it is transparent for signal already at or below 0 dBFS.

  Note: compositions that combine a global track with segment audio (or layer a
  global track over silent segments) will be up to 6 dB louder than before. If you
  previously raised `volume` to compensate for the attenuation, lower it so the
  summed level stays at or below full scale.
  - @effing/effie@0.38.4

## 0.38.3

### Patch Changes

- @effing/effie@0.38.3

## 0.38.2

### Patch Changes

- 3a362ef: Fix default H.264 CRF (28 → 23)

  The renderer encodes with libx264 but used a constant rate factor of 28, which
  is libx265's default — not libx264's. libx264's own default is 23, so videos
  were being encoded with more aggressive compression (and lower quality) than
  the codec's intended baseline. The CRF is now 23 to match the encoder in use.
  - @effing/effie@0.38.2

## 0.38.1

### Patch Changes

- @effing/effie@0.38.1

## 0.38.0

### Patch Changes

- af92693: Round motion overlay coordinates to eliminate per-frame slide jitter

  Layers animated with slide motion showed ±2px positional jitter on individual
  frames: the overlay filter snaps x/y down to even values for yuv420p chroma
  alignment, and epsilon-level float noise in the unrounded position expression
  flipped boundary-coincident values (e.g. 719.9999999 vs 720) across the
  snapping boundary. Motion coordinate expressions (slide, bounce, shake) are
  now wrapped in round() so positions land on exact integers before snapping.
  - @effing/effie@0.38.0

## 0.37.1

### Patch Changes

- @effing/effie@0.37.1

## 0.37.0

### Patch Changes

- @effing/effie@0.37.0

## 0.36.2

### Patch Changes

- 4af809a: Fix top-level audio fades being shifted by `seek`

  Reset the audio stream's timestamps before applying fades. `atrim` preserves
  the source PTS, so after a `seek` the stream's timestamps start at the seek
  offset rather than 0. Because the fade filters anchor on PTS, the fade-out
  started ~seek seconds early (leaving the back half silent) and the fade-in was
  skipped entirely when `seek > fadeIn`. Moving `asetpts=PTS-STARTPTS` ahead of
  the fades anchors both correctly relative to the played audio.
  - @effing/effie@0.36.2

## 0.36.1

### Patch Changes

- @effing/effie@0.36.1

## 0.36.0

### Patch Changes

- @effing/effie@0.36.0

## 0.35.3

### Patch Changes

- @effing/effie@0.35.3

## 0.35.2

### Patch Changes

- aeff511: Fix green flash and off-by-one when rendering animation layers with `delay`

  The delay-padding source was `nullsrc`, which emits uninitialised YUV bytes that decode to opaque #008700 when composited over a layer without alpha (e.g. JPEG-encoded annie frames), and defaults to `rate=25` regardless of the effie's fps — producing a frame-rate boundary at the concat point that pushed the output past the segment duration. Padding is now produced by `color=c=black@0` with an explicit `rate=${fps}` and `format=yuva420p`, so the prefix composites transparently and the timeline stays aligned.

- Updated dependencies [9143bdd]
  - @effing/effie@0.35.2

## 0.35.1

### Patch Changes

- @effing/effie@0.35.1

## 0.35.0

### Patch Changes

- @effing/effie@0.35.0

## 0.34.0

### Patch Changes

- @effing/effie@0.34.0

## 0.33.1

### Patch Changes

- Updated dependencies [b18e42f]
- Updated dependencies [c481551]
  - @effing/effie@0.33.1

## 0.33.0

### Patch Changes

- a975209: Fix layer `delay` extending the rendered segment past `segment.duration`

  When a layer had `delay > 0`, the renderer prepended a `nullsrc` to the layer stream that pushed its length to `segment.duration + delay`. ffmpeg's overlay default `eof_action=repeat` then extended the rendered output past `segment.duration`, with the background's last frame frozen during the tail. The fix trims the source to `segment.duration - delay` before the `nullsrc` prefix, so the padded layer matches the background length. The `@effing/effie` README is also updated to clarify that `delay` defers when a layer's content starts playing, while `from` is a visibility gate that lets content keep playing from `t = 0` regardless.

- 91de6e2: Pad segment audio with silence so audio shorter than its segment doesn't cause the next segment's audio to start early
- Updated dependencies [a975209]
  - @effing/effie@0.33.0

## 0.32.0

### Patch Changes

- @effing/effie@0.32.0

## 0.31.4

### Patch Changes

- @effing/effie@0.31.4

## 0.31.3

### Patch Changes

- @effing/effie@0.31.3

## 0.31.2

### Patch Changes

- @effing/effie@0.31.2

## 0.31.1

### Patch Changes

- @effing/effie@0.31.1

## 0.31.0

### Patch Changes

- @effing/effie@0.31.0

## 0.30.2

### Patch Changes

- @effing/effie@0.30.2

## 0.30.1

### Patch Changes

- 4212c57: Fix overlay enable window to respect `delay` on layers without explicit `from`

  Previously, a delayed layer's overlay was enabled for `[0, segment.duration]` regardless of `delay`, while its content stream was front-padded with `nullsrc` for `delay` seconds. Depending on the negotiated pixel format, this padding could composite as opaque green (or any uninitialized color) over lower layers during `[0, delay]`, especially when the layer's motion parked it on-canvas during that window. The fix defaults the overlay enable window to `[delay, segment.duration]`, matching the existing convention in `processMotion` where `delay` already shifts the motion's effective start. An explicit `from` still overrides.

- Updated dependencies [a599d8c]
- Updated dependencies [bc9afd0]
  - @effing/effie@0.30.1

## 0.30.0

### Patch Changes

- @effing/effie@0.30.0

## 0.29.1

### Patch Changes

- @effing/effie@0.29.1

## 0.29.0

### Minor Changes

- 5b31489: Add `ffs render` CLI for direct video rendering

  The `ffs` binary now supports a `render <url-or-json-file> <output.mp4>` subcommand that fetches an Effie composition (URL or local JSON), validates it, and renders to an MP4 file without going through the HTTP server. The previous default behavior (starting the HTTP server) is preserved and also available as `ffs serve`. As part of this, the binary entry moved from `dist/server.js` to `dist/cli.js` and the `./server` subpath export was removed (it had no known consumers).

### Patch Changes

- 1e0faa7: Surface non-zero ffmpeg exit codes as stream errors

  The stream returned by `EffieRenderer.render()` (and used internally by the `ffs render` CLI and HTTP handlers) previously ended normally when the underlying ffmpeg process exited non-zero, letting callers' `pipeline()` resolve successfully on truncated or empty output. It now holds back the end-of-stream signal until ffmpeg has exited and emits an `error` event on non-zero exits so downstream consumers fail loudly.
  - @effing/effie@0.29.0

## 0.28.0

### Patch Changes

- 2b2adb7: Disable HTTP redirect following in ffsFetch for SSRF protection

  Redirects can bypass SSRF validation by first targeting an allowed URL that
  redirects to an internal IP. ffsFetch now uses `redirect: "manual"` and rejects
  any 3xx response with a descriptive error. Demo preview URLs updated from
  picsum.photos (which relies on redirects) to direct static.effing.dev URLs.

- Updated dependencies [9d773d6]
  - @effing/effie@0.28.0

## 0.27.0

### Minor Changes

- 98293fc: Add SSRF protection to ffsFetch

  All outbound HTTP requests now validate URLs against private/internal IP ranges
  (loopback, RFC 1918, link-local, cloud metadata, IPv6 unique local) with DNS
  pre-resolution to catch hostnames that resolve to blocked addresses. Protection
  is enabled by default in production (NODE_ENV=production) and can be overridden
  via FFS_ALLOW_PRIVATE_NETWORKS=true|false.

### Patch Changes

- 3215339: Classify Effie data and cover image fetch failures as FETCH_FAILED instead of INTERNAL_ERROR
  - @effing/effie@0.27.0

## 0.26.1

### Patch Changes

- 64c9b1f: Change license from O'Saasy to MIT
- Updated dependencies [64c9b1f]
  - @effing/effie@0.26.1

## 0.26.0

### Patch Changes

- 4aec7ac: Mark sharp as external in tsup build config

  When sharp moved from dependencies to optionalDependencies, tsup stopped
  auto-externalizing it and bundled its JS source into the dist output. Since
  sharp's native .node binaries can't be bundled, the import failed at runtime.
  Explicitly marking sharp as external keeps it as a bare import resolved from
  node_modules.
  - @effing/effie@0.26.0

## 0.25.1

### Patch Changes

- 8ce5c99: Make sharp an optional dependency for lighter installs when delegating rendering

  FFS instances that delegate rendering to a remote backend never use sharp locally.
  Sharp is now in `optionalDependencies` and imported lazily, so `pnpm install
--no-optional` produces a working install without sharp's native binaries.

- ac1fa72: Propagate backend error responses instead of returning generic 500s

  When FFS delegates rendering to a backend instance, error responses are now
  parsed for structured error info (code, message) and propagated to the caller.
  Previously all backend failures surfaced as INTERNAL_ERROR with a generic
  message.
  - @effing/effie@0.25.1

## 0.25.0

### Minor Changes

- 16c355e: Add onRenderError callback to server context

  Callers can now pass an `onRenderError` callback to `createServerContext` to
  observe render failures. The callback receives the error, an error code, and
  (when available) the effie data and metadata for the failed job.

### Patch Changes

- @effing/effie@0.25.0

## 0.24.8

### Patch Changes

- @effing/effie@0.24.8

## 0.24.7

### Patch Changes

- @effing/effie@0.24.7

## 0.24.6

### Patch Changes

- @effing/effie@0.24.6

## 0.24.5

### Patch Changes

- @effing/effie@0.24.5

## 0.24.4

### Patch Changes

- @effing/effie@0.24.4

## 0.24.3

### Patch Changes

- @effing/effie@0.24.3

## 0.24.2

### Patch Changes

- @effing/effie@0.24.2

## 0.24.1

### Patch Changes

- @effing/effie@0.24.1

## 0.24.0

### Patch Changes

- @effing/effie@0.24.0

## 0.23.2

### Patch Changes

- @effing/effie@0.23.2

## 0.23.1

### Patch Changes

- @effing/effie@0.23.1

## 0.23.0

### Patch Changes

- @effing/effie@0.23.0

## 0.22.3

### Patch Changes

- @effing/effie@0.22.3

## 0.22.2

### Patch Changes

- @effing/effie@0.22.2

## 0.22.1

### Patch Changes

- @effing/effie@0.22.1

## 0.22.0

### Patch Changes

- @effing/effie@0.22.0

## 0.21.1

### Patch Changes

- @effing/effie@0.21.1

## 0.21.0

### Minor Changes

- 2d0cb86: Surface fetch errors in HTTP API

  Source URL fetch failures now return a `422` status with error code `FETCH_FAILED`
  (instead of a generic `500 INTERNAL_ERROR`) on the `/render/:id/video` endpoint.
  The render progress SSE `error` event now includes a `code` field (`FETCH_FAILED`
  or `INTERNAL_ERROR`) and preserves the original error message with URL and status
  details.

### Patch Changes

- 0c45351: Add error codes to warmup SSE events

  The warmup SSE `error` event now includes a `code` field, consistent with render
  SSE error events. Also switches validation error responses in `/warmup` and
  `/purge` handlers to use `sendError()` for consistency.
  - @effing/effie@0.21.0

## 0.20.1

### Patch Changes

- @effing/effie@0.20.1

## 0.20.0

### Patch Changes

- @effing/effie@0.20.0

## 0.19.3

### Patch Changes

- @effing/effie@0.19.3

## 0.19.2

### Patch Changes

- @effing/effie@0.19.2

## 0.19.1

### Patch Changes

- @effing/effie@0.19.1

## 0.19.0

### Patch Changes

- @effing/effie@0.19.0

## 0.18.6

### Patch Changes

- @effing/effie@0.18.6

## 0.18.5

### Patch Changes

- @effing/effie@0.18.5

## 0.18.4

### Patch Changes

- @effing/effie@0.18.4

## 0.18.3

### Patch Changes

- @effing/effie@0.18.3

## 0.18.2

### Patch Changes

- @effing/effie@0.18.2

## 0.18.1

### Patch Changes

- @effing/effie@0.18.1

## 0.18.0

### Patch Changes

- @effing/effie@0.18.0

## 0.17.1

### Patch Changes

- 8cdb6be: Simplify `onRenderComplete` callback signature from per-phase timings to a single `wallClockTime: number`, fix the hook to fire correctly in all render paths (local direct-stream, backend proxy, and upload mode), and add tests covering every code path including error handling.
  - @effing/effie@0.17.1

## 0.17.0

### Minor Changes

- 686ddfb: feat(ffs): add `onRenderComplete` callback hook with per-phase timings

### Patch Changes

- @effing/effie@0.17.0

## 0.16.0

### Minor Changes

- b5a388b: Add optional `timings` parameter to `createRenderJob`, `createWarmupJob`, and `purgeCache` handlers for measuring operation durations
- 06949ba: Deferred Effie URL fetching: when `effie` is a URL string, the fetch is deferred to the SSE progress stream with `effie:fetching`/`effie:fetched` events. Introduces `ResolvedRenderJob` and `DeferredRenderJob` types (exported). Also renames keepalive phase `"uploading"` to `"upload"` for consistency, and adds `"upload"` to the error event's phase union so upload failures report the correct phase.

### Patch Changes

- @effing/effie@0.16.0

## 0.15.1

### Patch Changes

- adc5abd: Change `FETCH_FAILED` error status from 502 to 422 so CDNs treat it as a client error instead of an origin failure.
  - @effing/effie@0.15.1

## 0.15.0

### Patch Changes

- @effing/effie@0.15.0

## 0.14.1

### Patch Changes

- @effing/effie@0.14.1

## 0.14.0

### Patch Changes

- @effing/effie@0.14.0

## 0.13.1

### Patch Changes

- 1aaa59b: Add `default_base_moof` movflag to fragmented MP4 output for broader player compatibility
  - @effing/effie@0.13.1

## 0.13.0

### Patch Changes

- @effing/effie@0.13.0

## 0.12.0

### Patch Changes

- @effing/effie@0.12.0

## 0.11.2

### Patch Changes

- @effing/effie@0.11.2

## 0.11.1

### Patch Changes

- @effing/effie@0.11.1

## 0.11.0

### Patch Changes

- @effing/effie@0.11.0

## 0.10.5

### Patch Changes

- @effing/effie@0.10.5

## 0.10.4

### Patch Changes

- @effing/effie@0.10.4

## 0.10.3

### Patch Changes

- @effing/effie@0.10.3

## 0.10.2

### Patch Changes

- @effing/effie@0.10.2

## 0.10.1

### Patch Changes

- @effing/effie@0.10.1

## 0.10.0

### Patch Changes

- @effing/effie@0.10.0

## 0.9.0

### Minor Changes

- 5b96977: Accept raw EffieData as request body for /render, /warmup, and /purge

  All three endpoints now accept raw `EffieData` directly as the JSON body, in addition to the existing wrapped `{ effie: ... }` format. When using the raw format, `scale` and `purge` can be passed as query parameters (`?scale=0.5&purge=true`). The starter demo has been updated to use the raw format, eliminating unnecessary parse/re-stringify round-trips.

### Patch Changes

- 026c78e: Return FETCH_FAILED error code when remote Effie URL fetch fails

  When `createRenderJob` receives a string URL for `body.effie` and the fetch fails (network error or non-OK response), the endpoint now returns HTTP 502 with `ErrorCode.FETCH_FAILED` instead of falling through to the generic 500 `INTERNAL_ERROR` catch-all. This lets clients distinguish "your URL was unreachable" from "something broke internally."
  - @effing/effie@0.9.0

## 0.8.0

### Minor Changes

- 3008ef2: Consolidate SSE event types to reduce stringly-typed event drift

  Export `WarmupEventMap`, `RenderEventMap`, and typed sender utilities from a new `@effing/ffs/sse` entrypoint. Replace the untyped `SSEEventSender` with a generic `TypedEventSender<TMap>` so `createEventSender` and `prefixEventSender` enforce correct payloads per event name at compile time. A plain `EventSender` remains for wire boundaries like `proxyRemoteSSE`.

  On the client in `@effing/effie-preview`, derive `EffieWarmupEvent` from `WarmupEventMap` via a mapped type and normalise all variants to `{ type, data }` so the client union stays in sync with the server automatically.

- 0922e98: Unify HTTP error responses with machine-readable error codes

  All JSON error responses now include a `code` field with a machine-readable identifier (`UNAUTHORIZED`, `INVALID_EFFIE`, `NOT_FOUND`, `BACKEND_FAILED`, `FETCH_FAILED`, `INTERNAL_ERROR`). The `error` and `issues` fields are unchanged, so existing consumers are not affected. New `ApiError` type and `sendError` helper are exported from `@effing/ffs/handlers`.

### Patch Changes

- 893a38c: Enable HTTP proxy by default even when render backend resolver is configured

  Previously, configuring a `renderBackendResolver` implicitly disabled the HTTP proxy. This caused local-fallback jobs (where the resolver returns `null`) to lose proxy URL transformation. The proxy now starts by default regardless of resolver presence; pass `httpProxy: false` to explicitly disable it.

- 893a38c: Close `EffieRenderer` in `renderAndUploadInternal` on failure

  `EffieRenderer` was not closed if rendering or upload threw, leaving ffmpeg resources alive longer than intended. Wrap render/upload in `try/finally` so `renderer.close()` runs unconditionally.

- 893a38c: Preserve SSE parser state across chunks in `proxyRemoteSSE`

  `currentEvent`/`currentData` were reinitialized on every read chunk, so SSE events whose terminating blank line arrived in a subsequent chunk were silently dropped. Move parser state outside the read loop so events spanning chunk boundaries are correctly forwarded.

- 893a38c: Drain non-frame tar entries during Annie extraction

  Non-frame tar entries (e.g. directory entries, metadata) were not drained or advanced, which could stall extraction. Now these entries are resumed and skipped.

- 01a7bce: Pass metadata to render backend resolver in `streamRenderVideo`

  The `renderBackendResolver` in `streamRenderVideo` was called without the `metadata` argument, so backend routing decisions that depend on metadata would fail. `VideoJob` now carries `metadata` and all call sites pass it through.
  - @effing/effie@0.8.0

## 0.7.3

### Patch Changes

- 6008f66: fix(ffs): fix S3 transient store key construction

  `S3TransientStore.getFullKey` now joins prefix and key with `/` instead of concatenating them directly. The prefix is also normalized to strip trailing slashes on construction.
  - @effing/effie@0.7.3

## 0.7.2

### Patch Changes

- 18c7496: fix(ffs): fix segment background scaling, data-URL cover upload, and store deletion ordering
  - Segment backgrounds now use `force_original_aspect_ratio=increase,crop=WxH` matching global backgrounds, preventing aspect ratio distortion
  - Cover image upload handles `data:` URLs inline instead of passing them to `ffsFetch` with an undici `Agent` dispatcher
  - Render job is now deleted from the transient store only after confirming it exists
  - @effing/effie@0.7.2

## 0.7.1

### Patch Changes

- 0a96fc7: Fix render backend proxy in the `/render` endpoints:
  - Upload mode with a render backend now fetches the binary video from the backend's `/render/:id/video` and uploads it locally, instead of proxying SSE to `/render/:id/progress` which would re-run the full orchestration on the backend.
  - `streamRenderVideo` no longer deletes the `VideoJob` before proxying to a render backend, fixing 404s on the backend side.
  - Extracted reusable `uploadRenderedVideo` helper from `renderAndUploadInternal` for sharing between local and backend render+upload flows.
  - @effing/effie@0.7.1

## 0.7.0

### Minor Changes

- 7ad0a15: Revamp FFS server API: consolidate warmup-and-render into a single `/render` endpoint that always includes warmup. Contains breaking changes (acceptable during early unstable project phase).
  - `POST /render` now creates a combined warmup+render job and returns `{ id, progressUrl }`.
  - `GET /render/:id/progress` streams SSE with `warmup:*`/`render:*` events. Non-upload mode emits `ready` with `{ videoUrl }`.
  - `GET /render/:id/video` serves the rendered MP4. Returns 404 until warmup completes.
  - `POST /warmup` response changed to `{ id, progressUrl }`. Progress stream moved to `GET /warmup/:id/progress`.
  - `POST /render` accepts a `purge` option to purge cached sources before warmup.
  - Removed `POST /warmup-and-render`, `GET /warmup-and-render/:id`, and standalone `GET /render/:id`.
  - Unified storage TTLs: single `ttlMs` property and `FFS_TRANSIENT_STORE_TTL_MS` env var replace the previous `sourceTtlMs`/`jobDataTtlMs` split.
  - Removed `WarmupAndRenderJob` type; `RenderJob` now includes warmup fields. Added `VideoJob` type.

### Patch Changes

- @effing/effie@0.7.0

## 0.6.1

### Patch Changes

- 9909d44: Add `Cache-Control: public, immutable, max-age=86400` header to render responses

  Render jobs are deleted before streaming starts, so follow-up requests to the
  same URL return 404. The new header lets intermediate cache layers retain the
  response, complementing the client-side service-worker cache in the starter demo.
  - @effing/effie@0.6.1

## 0.6.0

### Minor Changes

- 2457a17: Replace static backend env vars with dynamic resolver callbacks

  Backend routing is now configured via `warmupBackendResolver` and
  `renderBackendResolver` callbacks passed to `createServerContext`, instead of
  the removed `FFS_WARMUP_BACKEND_BASE_URL`, `FFS_RENDER_BACKEND_BASE_URL`,
  `FFS_WARMUP_BACKEND_API_KEY`, and `FFS_RENDER_BACKEND_API_KEY` env vars.
  Resolvers receive the job's effie data (or sources) and optional metadata,
  and return a `BackendConfig` or `null` to handle locally. Job creation
  handlers (`createRenderJob`, `createWarmupJob`, `createWarmupAndRenderJob`)
  accept an optional `metadata` parameter stored with the job and forwarded to
  resolvers. `createServerContext` also accepts an explicit `httpProxy` flag
  (defaults to `true` when no render resolver is set). Renamed
  `FFS_JOB_METADATA_TTL_MS` to `FFS_JOB_DATA_TTL_MS` and `jobMetadataTtlMs`
  to `jobDataTtlMs` on the `TransientStore` interface.

### Patch Changes

- @effing/effie@0.6.0

## 0.5.0

### Minor Changes

- eb0ab07: Make @effing/ffmpeg an optional dependency for @effing/ffs
  - Move @effing/ffmpeg from dependencies to optionalDependencies so FFS can start without it (falls back to system `ffmpeg`)
  - Lazily resolve the FFmpeg binary at render time via dynamic `await import()` instead of importing at module load
  - Lazily import `EffieRenderer` in render handlers to avoid loading FFmpeg modules at startup
  - Make `httpProxy` optional in `ServerContext` to support external render backends
  - Remove `getFFmpegVersion()` startup log (depended on synchronous binary resolution)
  - Mark @effing/ffmpeg as external in tsup config to preserve correct `import.meta.url` path resolution

### Patch Changes

- 3637c87: Add `@effing/ffmpeg` package for self-managed FFmpeg binaries
  - New workspace package that downloads FFmpeg 6.0 binaries at install time from ffmpeg-static GitHub releases
  - Replace third-party `ffmpeg-static` dependency in `@effing/ffs` with `@effing/ffmpeg`
  - @effing/effie@0.5.0

## 0.4.1

### Patch Changes

- 93b824f: Print FFmpeg version on FFS startup
  - Log the FFmpeg version string at server boot for easier debugging
  - Centralize FFmpeg binary path resolution into a module-level constant
  - @effing/effie@0.4.1

## 0.4.0

### Minor Changes

- a716c0b: Support `PORT` env var fallback and backend API keys
  - `PORT` is now used as fallback when `FFS_PORT` is not set (precedence: `FFS_PORT` > `PORT` > `2000`), improving compatibility with hosting platforms like Railway, Render, and Heroku
  - New `FFS_WARMUP_BACKEND_API_KEY` and `FFS_RENDER_BACKEND_API_KEY` environment variables for authenticating to backends when using backend separation

### Patch Changes

- @effing/effie@0.4.0

## 0.3.0

### Minor Changes

- d2aedba: Add separate TTL configuration for source caching vs job metadata
  - New `FFS_SOURCE_CACHE_TTL_MS` environment variable for cached sources (default: 60 minutes)
  - New `FFS_JOB_DATA_TTL_MS` environment variable for job data (default: 8 hours)
  - Removes `FFS_TRANSIENT_STORE_TTL_MS` in favor of the two separate TTLs
  - Jobs are deleted after use, so the longer job TTL only applies to orphaned jobs

- d6d2edf: Add unified `/warmup-and-render` endpoint that combines warmup and render into a single SSE stream
  - New `POST /warmup-and-render` endpoint creates a combined job
  - New `GET /warmup-and-render/:id` streams progress for both phases with prefixed events (`warmup:*`, `render:*`)
  - Add backend separation support via `FFS_WARMUP_BACKEND_BASE_URL` and `FFS_RENDER_BACKEND_BASE_URL` environment variables

### Patch Changes

- @effing/effie@0.3.0

## 0.2.0

### Minor Changes

- e67c47a: Add HTTP proxy for FFmpeg URL handling

  Static FFmpeg binaries can have DNS resolution issues on Alpine Linux (musl libc). This adds an HTTP proxy that routes video/audio URLs through localhost, letting Node.js handle DNS lookups instead of FFmpeg.
  - Add `HttpProxy` class with `start()`, `transformUrl()`, and `close()` methods
  - Make `createServerContext()` async to ensure proxy is ready before handling requests
  - Pass `httpProxy` to `EffieRenderer` which transforms URLs via `urlTransformer` callback

### Patch Changes

- a852902: Use "cover" mode for background scaling

  Backgrounds are now scaled to fill the frame while maintaining aspect ratio, cropping any overflow. This matches CSS `background-size: cover` behavior.

- 5865b01: Pass HTTP video/audio URLs directly to FFmpeg

  HTTP(S) video and audio sources are now passed directly to FFmpeg instead of downloading them first. This reduces memory usage and avoids unnecessary file I/O for streaming media.

- e1a56e6: Fix potential FFmpeg deadlocks by using split/fifo filters for global background

  When multiple segments use the global background, FFmpeg previously created separate filter chains from the same input, requiring it to decode the same frames multiple times. This could cause deadlocks without proper buffering.

  Now the global background is processed once with fps/scale, then split into independent streams with fifo buffers for each segment that needs it.

- Updated dependencies [e67c47a]
  - @effing/effie@0.2.0

## 0.1.2

### Patch Changes

- @effing/effie@0.1.2

## 0.1.1

### Patch Changes

- @effing/effie@0.1.1
