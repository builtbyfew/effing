---
"@effing/canvas": patch
---

Don't report a letter as missing that a font draws in two parts

Such as ṃ, with a font that only has the m and the dot. `effing render` said that no font has it and exited with code 1, although it was drawn right.
