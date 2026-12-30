---
"@effing/canvas": minor
---

Add `fonts.fitText`, which replaces `findLargestUsableFontSize`

```ts
const fontSize = fonts.fitText(title, {
  style: { fontFamily: "Inter", fontWeight: 700 },
  maxWidth: 900,
  maxHeight: 300,
});
```

`findLargestUsableFontSize({ text, fonts, … })` still works, but is deprecated. The type `FitTextOptions` is now that of the options above, without `text` and `fonts`.
