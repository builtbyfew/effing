---
"@effing/effie": minor
"@effing/dev": minor
---

Add `effieTimeline`, to cut a video to its music

`effieTimeline({ fps, bpm, firstBeat })` makes a timeline that knows when each beat falls. Its `effieData` returns a normal effie, but its segments say when they end in the video (`until: film.beatAt(8)`) instead of how long they last. The timeline works out the durations, including the overlap of transitions, and rounds the cuts themselves to whole frames, so they don't drift away from the music.

A segment's `layers` can also be a function there. It gets the segment's `start`, `duration` and `frameCount`, for example to make an annie that lasts as long as its segment.

`effing manual` mentions it too.
