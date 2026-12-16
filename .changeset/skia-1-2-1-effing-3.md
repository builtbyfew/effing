---
"@effing/canvas": patch
---

Depend on `@effing/skia` 1.2.1-effing.3. `registerFont` (and so JSX text) renders unchanged, since it always passes each font's weight and style. A font registered without descriptors, with `registerFontFromPath(path, family)` or through `GlobalFonts`, now declares its file's own weight and style (a variable font keeps its whole axes) instead of counting as normal, so a family registered one file per style that way draws each style from its own file.
