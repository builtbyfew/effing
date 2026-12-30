---
"@effing/annie": minor
"@effing/dev": patch
---

Add `untilStill` to end an annie when nothing moves any more

`yield* untilStill(tween(...))` leaves out the copies of a frame at the end of an annie. FFS holds an annie's last frame until its layer ends, so an effie looks the same without them. A pause halfway keeps its length. `effing manual` and the warning of `effing render` about such copies point to it.
