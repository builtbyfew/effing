---
"@effing/ffs": patch
---

Report failed renders of a render backend again

An FFS that hands renders to a render backend didn't call `onRenderError` when the backend answered a streamed video with an error status. Since 0.53.0 that is what happens to most failed renders, as the response only starts once the first part of the video is there.
