---
"@effing/ffs": patch
---

Keep the sound in sync with the picture in Chrome

The MP4s had a gap of about 45 ms in the audio, right after its first packet. Chrome doesn't play such a gap, so it played all sound that much too early, until the viewer seeked. The audio no longer has the gap, and the picture now starts at 0 instead of two frames later.

If you shifted your sound or picture by hand to make up for this, undo that. When a render is streamed over HTTP, the response now starts with the first piece of video rather than with an empty header before it.
