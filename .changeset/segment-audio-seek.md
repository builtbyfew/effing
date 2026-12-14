---
"@effing/ffs": patch
---

Respect segment-level audio seek

Segment audio now respects `seek`: each segment's audio starts at its own offset instead of always at 0, and its fades stay anchored to the segment's start and end. Effies that already set a segment audio `seek` (previously ignored) will now play from that offset. A negative seek is treated as 0, and a seek past the end of the source gives silence.

Segment audio is also always padded to the segment's full length, so audio that starts after 0 (such as the pre-rendered segments joined in a distributed render) no longer comes out short and pulls later segments' audio early.
