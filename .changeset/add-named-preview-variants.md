---
"@effing/fn": minor
"@effing/dev": minor
---

Add named preview variants to fn modules

Fn modules can export `previewVariants`: named overrides of `previewProps` for edge cases such as a long name or a missing optional field. Each variant sets only the props it changes (a shallow merge; a prop set to `undefined` is left out). The dev preview pages get a props picker (`default`, then each variant) and `?variant=<name>`, as do the raw preview endpoints, and `effing render --variant <name>` renders one. The merged props are checked against `propsSchema` when a variant is previewed or rendered, and a mismatch names the variant.
