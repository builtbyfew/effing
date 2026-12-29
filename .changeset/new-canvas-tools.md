---
"@effing/dev": minor
"@effing/create": minor
---

Move the manual, `effing render` and the starter to the new canvas

`effing manual` and the starter use the fonts, defaults and errors of the new `@effing/canvas`. What `effing render` says of text that doesn't fit is the same as before, and it now comes from the layout of the new canvas. It also reports characters that no font has. The starter comes with `effing-cloud` 0.9.3, the first that can deploy fns with this canvas.
