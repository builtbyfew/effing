---
"@effing/annie": minor
"@effing/dev": patch
---

Add `trimTail` to leave out the repeated frames at the end of an annie

`yield* trimTail(tween(...))` ends an annie at its last change. FFS holds an annie's last frame until its layer ends, so an effie looks the same without the copies after it. A pause halfway keeps its length. `effing manual` and the warning of `effing render` about such copies point to it.
