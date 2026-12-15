---
"@effing/ffs": patch
---

Hold an annie's very last frame, and play effects over it

An annie that ends before its layer does shows its last frame until the layer ends. Two things now hold to that:

- A layer with a `delay` held the annie's second-to-last frame instead: the last one was dropped. It now holds the last one.
- Effects now play over the held frame, as they would over copies of it. A fade or saturate that ran past an annie's last frame used to stop there, leaving the layer frozen part way (or not faded at all) until it was cut at its end; it now plays out. A scroll keeps moving over the held frame until the layer ends, as it does over an image layer, where it used to stop with the annie.

Annies whose frames cover their layer render the same.
