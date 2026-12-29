---
"@effing/canvas": patch
---

Draw the first part of an emoji that is cut after its joiner

`"👨‍👩‍👧".slice(0, 3)` draws 👨, where it failed on a picture that doesn't exist. For text that is typed letter by letter, `Intl.Segmenter` keeps emoji whole.
