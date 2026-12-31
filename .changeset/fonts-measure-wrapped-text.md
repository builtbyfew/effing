---
"@effing/canvas": minor
"@effing/dev": patch
---

Add `fonts.measureWrappedText`, for a box that fits closely around wrapped text

`fonts.measureWrappedText(text, { style, maxWidth })` tells how wide and high a text is that wraps. A box with a `maxWidth` stays that wide once its text wraps, in Chrome as on the canvas, which leaves empty space beside a caption. Give it the measured `width` instead. `effing manual` explains how.
