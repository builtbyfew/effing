---
"@effing/canvas": minor
---

JSX without React: with `"jsxImportSource": "@effing/canvas"` in `tsconfig.json`, JSX has the canvas's own elements

TypeScript then knows what the canvas draws. A style that it doesn't have, such as `perspective`, or something that does nothing in a picture, such as `onClick` or a `<video>`, is an error in the editor already. The types that came from React are `JSXNode`, `JSXElement` and `CSSProperties` of `@effing/canvas`, which also has `Fragment`.

`react` is no longer a peer dependency. Projects that have React's JSX can keep it: its elements are drawn as before.

`renderReactElement` is called `renderElement` now. The old name still works, but is deprecated.
