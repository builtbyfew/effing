---
"@effing/ffs": patch
---

Segment audio now respects `seek`: each segment's audio starts at its own offset instead of always at 0, and its fades stay anchored to the segment's start and end.
