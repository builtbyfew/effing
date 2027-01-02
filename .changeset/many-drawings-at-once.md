---
"@effing/canvas": patch
---

Make `ctx.renderAverage` faster, on all processors

The drawings are now made on all processors at once, and what ends up hidden behind something opaque isn't drawn at all. A picture in perspective is scaled down only once, however often it is drawn, which also speeds up `drawImage` outside `renderAverage`. With 56 drawings of 1080x1920, most scenes take a quarter to a third of the time on 4 processors. On one, some take half the time and none takes noticeably longer. The picture stays the same, apart from a pixel that is now and then a level or two of 255 off.

`clip` now also leaves nothing when all of its path is as far behind the viewer. It clipped to the mirror image then.
