---
"@effing/canvas": patch
---

Draw groups as fast on a large canvas as on a small one

Opacity, blend modes and masks in an SVG, `backdrop-filter`, a mask or an opacity around a filter, `background-blend-mode` and `background-clip: text` all took time for the whole canvas, however small the element. A frame of 1080x1920 with 200 short half-transparent lines now takes 5 ms rather than 490.
