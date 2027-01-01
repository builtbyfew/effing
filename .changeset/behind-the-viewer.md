---
"@effing/canvas": patch
---

Draw nothing of what is behind the viewer

With a matrix of large numbers, such as an `m44` of 6000, what is behind the viewer was drawn too, upside down above the horizon. With very small numbers, nothing was drawn at all. All draw calls and `clip` had this, and `drawImage` also with a very large picture. Now it doesn't matter if all numbers of a matrix are multiplied by the same number. Strokes in perspective also come out more precisely.
