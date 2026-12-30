---
"@effing/canvas": minor
---

Add the canvas's own JSX elements and types, so that projects need no React

With `"jsxImportSource": "@effing/canvas"` in `tsconfig.json`, TypeScript knows what the canvas draws. A style that it doesn't have, such as `writingMode`, or something that does nothing in a picture, such as `onClick` or a `<video>`, is an error in the editor already. In place of React's types, `@effing/canvas` has `JSXNode` (for `ReactNode`), `JSXElement` (for `ReactElement`) and `CSSProperties`, and it has `Fragment` too.

`react` is no longer a peer dependency. Projects that have React's JSX can keep it: its elements are drawn as before.

`renderReactElement(ctx, element, options)` is now a method of the context, `ctx.renderJsx(element, options)`. The old function still works, but is deprecated.
