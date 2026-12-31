---
"@effing/canvas": patch
---

Draw an emoji that its set lacks as Twemoji has it, or as a box

An emoji that the chosen set has no picture of no longer makes `ctx.renderJsx` fail. It comes from Twemoji, and when that lacks it too, it is an empty box as wide as the picture would be, which is what `measureText` counts, and `effing render` reports it. Twemoji itself is now version 17.0.3, which has the emoji of Unicode 17, such as 🫪.
