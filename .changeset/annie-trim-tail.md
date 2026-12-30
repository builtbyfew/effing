---
"@effing/annie": minor
"@effing/dev": patch
---

Add `trimTail` to leave out the repeated frames at the end of an annie

`yield* trimTail(tween(...))` ends an annie at the last frame that changes the picture, and leaves out the copies of that frame that follow. FFS holds an annie's last frame until its layer ends, so an effie looks the same without them. A pause halfway keeps its length. `effing manual` and the warning of `effing render` about such copies point to `trimTail`.
