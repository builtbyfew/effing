---
"@effing/canvas": minor
"@effing/dev": minor
---

Add `ctx.renderAverage`, for motion blur, depth of field and soft shadows

`await ctx.renderAverage(32, (ctx, i) => drawScene(ctx, i))` draws a scene many times, each time a little different, and puts the average on the canvas. It takes a fraction of the time that averaging in JavaScript does. `effing manual` has an example of a 3D scene with it.
