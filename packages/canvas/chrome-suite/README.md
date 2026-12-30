# Chrome suite

What `@effing/canvas` should draw, according to Chrome. Each fixture is a piece of JSX or a drawing on a 2D context. Chrome draws it, that picture is checked in, and a canvas passes when it draws the same.

It knows nothing of how a canvas works, so any canvas can be put to it.

## Scoring a canvas

```sh
pnpm --filter @effing/canvas chrome:score --canvas=path.ts                   # every group
pnpm --filter @effing/canvas chrome:score --canvas=path.ts text "canvas 2d"  # some groups
```

`path.ts` is a module, by its path from `packages/canvas`, whose default export is a `CanvasUnderTest`: see [`canvas.ts`](./canvas.ts).

It prints how many fixtures pass and what is wrong with the others, which makes it fail, and writes a page to `chrome-suite/report/` with Chrome's picture, the canvas's and their difference next to each other.

## What is compared

- **Places.** Every box and line of text must be within 0.5px of where Chrome puts it, if the canvas can say where it puts them (`measure`). A page in 3D is only compared by its pixels.
- **Pixels.** Pictures are compared by the mean colour of each square of 4x4 pixels, which passes over the edges of letters but not over a wrong shadow or colour. No square may be off by more than 24 levels (of 255), and at most 2% of them by more than 12.

Two kinds of fixture don't have Chrome as their reference:

- **Motion.** Something that moves by a fraction of a pixel each frame must stay within 0.2px of its path. Chrome moves text down by whole pixels, which jitters in a video.
- **Errors.** A font that isn't given must be an error that names it, where Chrome uses a font of the system. So must a style that can't be read, which Chrome leaves out.

A canvas lists what it does differently as its `known` differences, each with the reason and how far off it may be. A difference that is gone fails too, so the list only gets shorter.

## References

The files in `references/` are made by one version of Chrome on Linux, as pictures of text differ between versions and platforms. CI makes them again and fails if that changes any.

```sh
pnpm --filter @effing/canvas chrome:install             # that Chrome, in node_modules
pnpm --filter @effing/canvas chrome:references          # makes all of them
pnpm --filter @effing/canvas chrome:references text     # makes one group
```

To move to another Chrome, change its version in the `chrome:install` script and in `chrome.ts`, make the references again and look at what changed.

The page Chrome gets has the fonts of the fixture and a body of its size without margins. Everything else is the browser's default. Four things are set, the first three to suit video:

- Letters keep their own shape and width (`--font-render-hinting=none`), as on a phone or a Mac. Chrome on Linux fits them to whole pixels otherwise.
- Letters have no coloured edges for the subpixels of a screen (`--disable-lcd-text`).
- A page in 3D is drawn at four times its size and then made smaller, as Chrome turns a picture of the page and blurs it.
- Layers are put together as with a GPU, which SwiftShader stands in for. Without one, Chrome uses other code, which gets a `backdrop-filter` with opacity or a mask wrong.

## Adding a fixture

Add it to its group in `fixtures/`, make the references of that group, look at the new picture, and commit both.

- `page` takes JSX, `drawing` a function that draws on a 2D context, `motion` something that moves and `failing` something that must be an error.
- A `drawing` also runs in Chrome's page, from its source text, so it can only use its arguments.
- Keep it small and about one thing, and name it after what it shows.
- Use the fonts in `fonts.ts` and the pictures in `IMAGES`. A fixture that needs a character they don't have is refused.

Emoji aren't covered yet.
