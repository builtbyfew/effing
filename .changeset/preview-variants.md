---
"@effing/fn": minor
"@effing/dev": minor
---

Fn modules can export `previewVariants`, named props beside `previewProps` for edge cases such as a long name or a missing optional field. The dev preview pages get a variant picker (and `?variant=<name>` on the preview pages and endpoints), and `effing render --variant <name>` renders one. A variant is checked against `propsSchema` when it's previewed or rendered, and a mismatch names the variant.
