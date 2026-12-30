---
"@effing/tween": minor
"@effing/dev": patch
---

Add `phase` and `clamp` to time the moves of an animation

`phase(t, start, duration)` says how far a move has got: 0 until it starts, 1 once it's over, and evenly from 0 to 1 in between. Its result goes straight into an easing function, as in `easeOutCubic(phase(t, 0.2, 0.5))`, and the three arguments can be in seconds, frames or any other unit. `clamp(x, min, max)` keeps a value within bounds, which are 0 and 1 by default. `effing manual` points to both.
