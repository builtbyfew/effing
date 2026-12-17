---
"@effing/tween": patch
---

`tweenToArray` keeps the caller's async context (`AsyncLocalStorage`) for every frame; it lost it after the first frames. Tween also lets `effing render` tell which frame each render is for, with no change to its API or behaviour.
