# CLAUDE.md

## Overview

Effing is a TypeScript monorepo for programmatic video creation:

- **Annie** — Streamable animation format (TAR of PNG, JPEG or QOI frames)
- **Effie** — Declarative video composition format (JSON)
- **FFS** — FFmpeg service that renders Effie compositions to MP4
- **Canvas** — Draws JSX and CSS as Chrome does, for images and annie frames; partly in Rust, in `packages/canvas/native`

## Commands

pnpm monorepo. Node.js 22+ required.

```bash
pnpm install          # Install dependencies
pnpm -w lint          # Lint all packages
pnpm -w format        # Format all files
pnpm -w format:check  # Check formatting (as CI does)
pnpm -w typecheck     # Typecheck all packages
pnpm -w build         # Build all packages
pnpm -w test          # Run all tests
pnpm -w docs:api      # Generate API docs
```

In a fresh clone, first run `pnpm -r --filter "./packages/*" build` and then `pnpm install` again: typecheck and tests need the packages built, and the starter's build needs the `effing` command.

Whatever draws needs the canvas addon, which isn't in git: the demos, `effing render` and the integration tests of `packages/canvas`. `packages/canvas/native/README.md` says how to compile or download it. The commands above work without it.

## Testing

- Unit tests: `*.test.ts` (Vitest)
- Mocked tests: `*.mock.test.ts` — use `vi.mock()` and `vi.mocked()`
- Integration tests: `*.integration.test.ts` — run with `pnpm test:integration` in `packages/ffs`, `packages/canvas` or `packages/create`
- `packages/canvas/chrome-suite` compares what the canvas draws with Chrome, see its README
- `bench` scores what agents build with effing, to see whether a change of the manual or the starter helps, see its README

## Standards

- Prettier formatting, ESLint, TypeScript strict mode
- No `any` types unless absolutely necessary
- `docs/api/` is auto-generated — don't edit directly
