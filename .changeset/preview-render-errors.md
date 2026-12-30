---
"@effing/effie-preview": minor
"@effing/dev": patch
---

Show why a render failed in the effie preview, instead of "Rendering..." forever

`EffieVideoPreview` and `EffieCoverPreview` call the new `onError` with a message when their video can't be loaded or breaks off, and `useVideoStream` returns that message as `error`.
