---
"@effing/canvas": patch
---

An emoji that the chosen set has no picture of no longer makes `ctx.renderJsx` fail. It comes from Twemoji, and when that lacks it too, it is an empty box, which `effing render` reports. Twemoji itself is now version 17.0.3, which has the emoji of Unicode 17, such as 🫪.
