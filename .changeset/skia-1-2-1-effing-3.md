---
"@effing/canvas": patch
---

Depend on `@effing/skia` 1.2.1-effing.3. It only changes how fonts registered without weight/style descriptors match, which `@effing/canvas` 0.50 never does (it always passes descriptors), so rendering is unchanged; it keeps local renders on the same skia as effing cloud.
