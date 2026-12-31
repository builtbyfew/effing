---
"@effing/canvas": patch
---

Stop reporting that texts in Arabic, Thai and other scripts spill out when they don't

`effing render` no longer says that a text with a `line-height` spills out when only the font for its script, such as Arabic or Thai, reaches further than the first font of the text, which is what such lines are laid out by. It also quotes texts in Arabic and Hebrew in the order they are written in. How far letters reach past a small `line-height` still isn't checked, in any script.

`fonts.measureWrappedText` no longer counts the space at the end of a line in Arabic or Hebrew, which `white-space: pre-wrap` keeps, as that takes no room.
