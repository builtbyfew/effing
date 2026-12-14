---
"@effing/dev": minor
"@effing/canvas": patch
---

Add `effing check` to find layout and composition mistakes

`effing check [fn...]` runs every fn (or those named) with its `previewProps` and each of its `previewVariants`, at every `dev.resolutions` size, and reports like a linter. For images and annies it reports text that spills out of the elements it's in, is cut off by `overflow: hidden`, runs past the edge of the frame or is drawn entirely out of view, from where `@effing/canvas` lays the text out; in an annie, a frame that draws a text badly is excused by one that draws it, at least as long, cleanly. For effies it reports compositions FFS can't render or likely renders wrong, such as a layer that never shows, an effect cut off at its layer's end, or an entry effect hidden under a transition, and prints the video's length. Errors make it exit with code 1. It checks against the project's running `effing dev` server when there is one, and during a check `createCanvas` from `@effing/canvas` makes canvases that encode to an empty buffer, which skips most of a render's cost. `--variant`, `--resolution` and `--props` narrow what it checks, and `--json` prints structured output.
