# @effing/ffmpeg

## 0.54.0

## 0.53.1

## 0.53.0

## 0.52.2

## 0.52.1

## 0.52.0

## 0.51.0

## 0.50.1

## 0.50.0

## 0.49.0

### Minor Changes

- 3235b22: Update pinned FFmpeg binaries from 9.0.2 to 9.1

  Points the installer at the v9.1 effing-ffmpeg-builds release (still built with
  mbedTLS 3.6.8) and refreshes the pinned SHA-256 checksums for all five targets.
  FFmpeg 9.1 includes fixes for CVEs that affect 9.0.2 and have no 9.0.x release
  yet, such as CVE-2026-107678 (stack exhaustion from recursive freeing of MP4
  `pssh` boxes). With checksum verification on (the default), existing binaries
  are replaced on the next install because they no longer match.

## 0.48.2

### Patch Changes

- 2880ebe: Update pinned FFmpeg binaries to the v9.0.2-1 build (mbedTLS 3.6.8)

  Points the installer at the v9.0.2-1 effing-ffmpeg-builds release: FFmpeg 9.0.2
  rebuilt against mbedTLS 3.6.8 on every platform. mbedTLS 3.6.8 fixes several
  TLS vulnerabilities, including CVE-2026-115490, which affects FFmpeg's `https`
  client: a malicious server could complete a handshake without key
  establishment. Existing 9.0.2 binaries are replaced on the next install because
  they no longer match the pinned checksums.

## 0.48.1

## 0.48.0

## 0.47.3

## 0.47.2

## 0.47.1

## 0.47.0

## 0.46.2

## 0.46.1

## 0.46.0

### Patch Changes

- 4c4e1e7: Update pinned FFmpeg binaries from 9.0.1 to 9.0.2

  Points the installer at the v9.0.2 effing-ffmpeg-builds release and refreshes
  the pinned SHA-256 checksums for all five targets. Existing 9.0.1 binaries are
  replaced on the next install because they no longer match the pinned checksum.

## 0.45.1

## 0.45.0

## 0.44.0

## 0.43.0

## 0.42.0

## 0.41.1

## 0.41.0

### Minor Changes

- 05a9531: Update pinned FFmpeg binaries from 6.1.6 to 9.0.1

  Points the installer at the v9.0.1 effing-ffmpeg-builds release and refreshes
  the pinned SHA-256 checksums for all five platform binaries. The installer now
  also replaces an already-downloaded binary whose SHA-256 does not match the
  pinned digest, so version bumps (and truncated or wrong-arch binaries) no
  longer leave a stale binary behind on existing installs. The existing binary
  stays in place until its replacement has been downloaded and verified, and
  with `FFMPEG_SKIP_CHECKSUM=1` an existing binary is kept as-is.

  Note: FFmpeg 9.0 verifies TLS peer certificates by default and this static
  build's mbedTLS backend only trusts CAs passed via `-ca_file`, so opening
  `https://` inputs with the binary directly requires a CA bundle (or
  `-tls_verify 0`). The `@effing/ffs` server and CLI route such inputs through
  their Node.js proxy.

## 0.40.2

## 0.40.1

### Patch Changes

- 62ae527: Update pinned FFmpeg binaries to 6.1.6

  Points the installer at the v6.1.6 effing-ffmpeg-builds release and refreshes
  the pinned SHA-256 checksums for all five platform binaries.

## 0.40.0

## 0.39.0

### Patch Changes

- dfb481a: Verify the SHA-256 checksum of the downloaded FFmpeg binary against pinned per-platform digests; set `FFMPEG_SKIP_CHECKSUM=1` to opt out for custom builds served via `FFMPEG_BINARIES_URL`.

## 0.38.4

## 0.38.3

## 0.38.2

## 0.38.1

### Patch Changes

- aaf07cc: Documentation accuracy pass across package READMEs, plus an `@effing/ffmpeg` fix: `pathToFFmpeg` now returns `null` on platforms that ship no bundled binary (`linux-ia32`, `linux-arm`, `win32-ia32`), matching the documented contract and the platforms `install.mjs` actually downloads.

  README corrections: `annieResponse` import moved to `@effing/fn` (annie); removed the non-exported `processMotion`/`processEffects`/`processTransition` section, fixed the `render:complete` payload example, and documented `EffieRendererOptions` (ffs); `fonts` marked optional (canvas); added the required `resolution` prop to the Quick Start (effie-preview); documented the `resolutions` `label` field (dev); added `currentFrame`, `seek()`, and the `Scrubber`/`FrameCounter` sub-components (annie-player); listed `effieFileUrl()` (effie).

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

### Patch Changes

- 81d7ca0: Upgrade bundled FFmpeg from 6.1.4 to 6.1.5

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

### Patch Changes

- 4521577: Upgrade bundled FFmpeg from 6.0 to 6.1.4. The 6.1 series fixes multiple known CVEs in FFmpeg 6.0 (heap overflows and use-after-free in filters/demuxers).

  Binaries are now sourced from `builtbyfew/effing-ffmpeg-builds` (built from source on GitHub-hosted runners) instead of `eugeneware/ffmpeg-static`. Linux binaries are fully static (musl-linked) and run on any distro including Alpine.

  Drops support for `linux-ia32`, `linux-arm` (32-bit), and `win32-ia32` — these architectures are no longer published. `darwin-x64`, `darwin-arm64`, `linux-x64`, `linux-arm64`, and `win32-x64` remain supported.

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

### Patch Changes

- 8cabdce: Add CJS export so the package works when bundled in CommonJS format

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

### Minor Changes

- 3637c87: Add `@effing/ffmpeg` package for self-managed FFmpeg binaries
  - New workspace package that downloads FFmpeg 6.0 binaries at install time from ffmpeg-static GitHub releases
  - Replace third-party `ffmpeg-static` dependency in `@effing/ffs` with `@effing/ffmpeg`
