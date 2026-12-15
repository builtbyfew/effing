---
"@effing/dev": minor
"@effing/canvas": patch
---

`effing render` reports layout and composition mistakes

After writing its file, `effing render` reports, like a linter, what's wrong with the render. For images and annies, whether rendered on their own or as the layers of an effie, it reports text that spills out of the elements it's in, is cut off by `overflow: hidden`, runs past the edge of the frame or is drawn entirely out of view, from where `@effing/canvas` lays the text out; in an annie, a frame that draws a text badly is excused by one that draws it, at least as long, cleanly. It also reports annie frames that mix PNG, JPEG and QOI, which FFS can't decode, and suggests QOI for PNG frames, which take 8–20× longer to encode. Effies are checked before FFS starts, for compositions FFS can't render or likely renders wrong, such as a layer that never shows, an effect cut off at its layer's end, or an entry effect hidden under a transition; an effie with errors isn't rendered (`--skip-validation` renders it anyway). Other errors make the command exit with code 1 once the file is written.
