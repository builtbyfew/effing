---
"@effing/ffs": patch
---

Keep the sound in sync with the picture in Chrome and Safari

Both played the sound of an FFS video about 45 ms too early. Chrome closed a gap that the MP4s had after the first bit of audio, and Safari and other Apple players skipped a bit too much of it. The MP4s now have no gap and say how much to skip in the way that Apple's players need. The picture starts at 0 instead of two frames later.

If you shifted your sound or picture by hand to make up for this, undo that.

When a render is streamed over HTTP, the response's headers now come once the first part of the video (at most 250 frames) is rendered, not right away. A render that fails before that is answered with an error status, instead of with a video that breaks off. An FFS that hands renders to a render backend now waits up to 20 minutes for each part of the video, instead of 5.
