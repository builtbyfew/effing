---
"@effing/create": minor
---

Drop React from the starter

Its `tsconfig.json` has `"jsxImportSource": "@effing/canvas"` now, so its JSX is that of the canvas, and `react` and `@types/react` are no longer in its `package.json`. Its `.dockerignore` leaves out `dist`, which the image builds itself.
