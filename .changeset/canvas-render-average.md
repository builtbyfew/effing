---
"@effing/canvas": minor
"@effing/dev": minor
---

Add `ctx.renderAverage(samples, draw)`, which draws the average of many drawings that each differ a little, for motion blur, depth of field and soft shadows: `await ctx.renderAverage(32, (ctx, i) => drawScene(ctx, i))`. It takes a fraction of the time that averaging them in JavaScript does. `effing manual` has an example of a 3D scene with it.
