---
"@effing/fn": minor
"@effing/dev": minor
---

Fn modules can export `previewVariants`, named props beside `previewProps` for edge cases such as a long name or a missing optional field. The dev preview pages get a variant picker (and `?variant=<name>` on the preview pages and endpoints), and `effing render --variant <name>` renders one. Each variant is checked against `propsSchema`, and a mismatch names the variant.
