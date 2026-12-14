---
"@effing/effie": minor
"@effing/ffs": patch
---

Snap segment and transition durations to whole frames

FFS now snaps segment and transition durations to whole frames, as it already did layer times. Off-grid durations let the audio drift from the video, and a transition whose offset rounded to the end of the previous segment truncated the render; a transition that rounds to no frames is now a cut. `snapEffieDataToFrames` in `@effing/effie` does the same snapping, so other timings can agree with the render; `effieDataForSegment` uses it for a video background's seek. A segment that rounds to no frames made FFS render forever, so the Effie schema and the FFS renderer now reject it, along with an empty `segments` list and a zero or negative width, height or fps.
