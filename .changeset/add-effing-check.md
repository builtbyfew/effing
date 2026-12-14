---
"@effing/dev": minor
"@effing/canvas": patch
---

Add `effing check` to find layout and composition mistakes

`effing check [fn...]` runs every fn (or those named) with its `previewProps` and each of its `previewVariants`, at every `dev.resolutions` size, and reports like a linter. For images and annies it reports text that overflows its box, is cut off by an `overflow: hidden` parent, or runs past the edge of the frame, from where `@effing/canvas` lays the text out; an annie's text is only flagged when no frame draws it cleanly. For effies it reports compositions FFS can't render or likely renders wrong, such as a layer that never shows, an effect cut off at its layer's end, or an entry effect hidden under a transition, and prints the video's length. Errors make it exit with code 1. `--variant`, `--resolution` and `--props` narrow what it checks, and `--json` prints structured output.
