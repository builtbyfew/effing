---
"@effing/canvas": patch
---

Draw nothing of what is behind the viewer

With a matrix of large numbers, such as an `m44` of 6000, or a very large picture, what is behind the viewer was drawn too, upside down above the horizon. With very small numbers, nothing was drawn at all. All draw calls and `clip` had this. Multiplying all numbers of a matrix by the same now never changes what is drawn. Strokes in perspective also come out more precisely.
