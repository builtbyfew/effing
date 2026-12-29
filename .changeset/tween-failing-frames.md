---
"@effing/tween": patch
---

Don't let a frame that fails before its turn stop the process

Frames are drawn side by side and awaited in order. When one failed while an earlier one was still being drawn, or after an earlier one had failed, for instance on an image that doesn't load, its error couldn't be caught and Node exited.
