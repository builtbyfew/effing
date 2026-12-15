---
"@effing/ffs": patch
---

Hold an annie's very last frame, and play effects over it

An annie that ends before its layer does shows its last frame until the layer ends. Two things now hold to that:

- A layer with a `delay` of whole frames lost its last frame: an annie that ended early held its second-to-last frame instead, and an annie or image that ran to the layer's end showed its second-to-last frame twice (so an effect's last step was lost with it). It now shows its last frame.
- Effects now play over the held frame, as they would over copies of it. A fade or saturate that ran past an annie's last frame used to stop there, leaving the layer frozen part way (or not faded at all) until it was cut at its end; it now plays out. A scroll keeps moving over the held frame until the layer ends, as it does over an image layer, where it used to stop with the annie.

Annies whose frames cover their layer render the same, apart from that last frame of a delayed layer.
