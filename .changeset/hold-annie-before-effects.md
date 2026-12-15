---
"@effing/ffs": patch
---

Play effects over an annie's held last frame

An annie that ends before its layer does shows its last frame until the layer ends. Effects now play over that held frame, as they would over copies of it: a fade-out, saturate or scroll that runs past an annie's last frame used to stop there, leaving the layer frozen part way (or not faded at all) until it was cut at its end. Annies whose frames already cover their effects render the same.
