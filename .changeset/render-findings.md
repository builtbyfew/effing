---
"@effing/dev": minor
"@effing/canvas": patch
---

`effing render` reports layout and composition mistakes

`effing render` now reports what's wrong with what it renders, like a linter:

- **Images and annies**, rendered on their own or as the layers of an effie: text that spills out of the elements it's in, is cut off by `overflow: hidden`, runs past the edge of the frame or is drawn entirely out of view, judged by where `@effing/canvas` lays the text out. In an annie, a frame that draws a text badly is excused by one that draws it cleanly, as long as the clean one is at least as long, and a text that moves through the edge it runs past (rolling out of its slot, flying off the frame) is excused unless it comes to rest there. The letter spacing after a line's last letter, which draws nothing, doesn't count.
- **Annies**: frames that mix PNG, JPEG and QOI (FFS needs one format per annie); PNG frames, which take 8–20× longer to encode than QOI; last frames that copy the one before them, which FFS would hold anyway; frames that never change, which an image fn would draw once; and, in an effie, frames its layer never shows.
- **Effies**, before FFS starts: compositions FFS can't render or likely renders wrong, such as a layer that never shows, an effect cut off at its layer's end, or an entry effect hidden under a transition. An effie with errors isn't rendered (`--skip-validation` renders it anyway).

In an effie, a finding that holds for only some of the layers or backgrounds showing a fn starts with those. Errors in images and annies make the command exit with code 1 once the file is written; warnings don't.
