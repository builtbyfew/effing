# The native part of `@effing/canvas`

A small Rust addon that stands between two others: [Takumi](https://github.com/kane50613/takumi) lays out text and JSX as Chrome does, and [Skia](https://skia.org), which is what paints in Chrome, paints it. The addon puts a canvas's 2D context on top.

What it has no code for is as much a part of it. Skia never sees a font: Takumi shapes all text, for `fillText` and JSX alike, and Skia only gets the outlines of its letters. Takumi never sees a pixel: its paint tree says what to draw where, and it is drawn here.

## Where things are

| In `src/`    | What it does                                                                                                           |
| ------------ | ---------------------------------------------------------------------------------------------------------------------- |
| `context/`   | The 2D context, `Path2D`, gradients and patterns                                                                       |
| `jsx/`       | JSX, from the elements that JavaScript sends to a document that is ready to paint, and which of its text can't be read |
| `paint/`     | Paints such a document, and SVGs                                                                                       |
| `skia/`      | Skia as the rest sees it, without any `unsafe`; `bridge.*` is the only C++, [checked](https://cxx.rs) to match Rust    |
| `fonts.rs`   | The fonts of a canvas: those it was given and no others                                                                |
| `styled.rs`  | Gives elements their styles, and says which fonts and pictures they lack                                               |
| `text.rs`    | A line of text for the context                                                                                         |
| `image.rs`   | Images                                                                                                                 |
| `encode/`    | A canvas as a PNG, JPEG or QOI file                                                                                    |
| `threads.rs` | Work that is shared between all processors                                                                             |

A canvas is drawn on right away, apart from those of `renderAverage`. What is drawn on these is recorded (`skia/recording.rs`), to be drawn later by whichever thread has time, without what ends up hidden (`skia/covers.rs`). Skia rounds a smooth edge a little differently under the clip that leaves out the hidden part, so now and then a pixel there is one level off. Apart from that, the picture is the same as when it is drawn right away.

`index.js` and `index.d.ts` are written by the compile step, from what is marked `#[napi]`; `words.d.ts` has the types of strings that can be one of a few words.

## Compiling it

```sh
pip install --requirement requirements.txt   # on Linux
pnpm compile                                 # for this machine
pnpm compile --release --target=aarch64-unknown-linux-musl
```

It takes Node.js 22.18 or later, [Rust](https://rustup.rs) and, on Linux, Zig, whose C++ compiler can compile for macOS and for any other Linux. The first time, [`compile.mts`](./compile.mts) fetches Takumi's source and a compiled Skia into `third-party/`, each pinned there: Skia takes hours to compile, and the one that `@napi-rs/canvas` publishes suits us as it is.

There are builds for Linux on x64 and arm64, with glibc 2.28 or later and with musl (Alpine), and for macOS 12 or later on arm64.

CI compiles all of them on Linux, for want of Macs, and tests the one for macOS only once a change is on `main`. To try it on a Mac before that, take it from the run of the Canvas workflow:

```sh
gh run download <run> --name canvas-aarch64-apple-darwin --dir packages/canvas/native
pnpm --filter @effing/canvas test:integration
pnpm --filter @effing/canvas chrome:score --canvas=chrome-suite/effing-canvas.ts
```

Or compile it on Linux with `pnpm compile --release --target=aarch64-apple-darwin`.

Without Rust, that is also how to get the addon for your own machine, to run the demos for instance.

## Publishing it

It has a version of its own and is only published when it changes, so changesets leave it alone. `@effing/canvas` depends on exactly the version that is here.

1. In the pull request that changes it, raise `version` in `package.json`, run `pnpm compile`, which writes it into `index.js` too, and add a changeset for `@effing/canvas`.
2. Once that is merged, see to it that the tests have passed on a Mac: in the run on `main`, or as above.
3. Run the Canvas workflow on `main`: `gh workflow run canvas.yml`. It publishes `@effing/canvas-native` and the package of each target with its `.node` file.

The other packages can be released after that. Until then `pnpm run release` stops before it publishes anything, or `@effing/canvas` would depend on a version that isn't there. If that has happened, run the Release workflow again.

npm lets the workflow do so as each package has it as its trusted publisher, in the GitHub environment `npm`, which only lets `main` in. A package has to exist for that, so one for a new target starts as an empty one, published by hand:

```sh
mkdir /tmp/placeholder && cd /tmp/placeholder
echo '{ "name": "@effing/canvas-native-<target>", "version": "0.0.0" }' > package.json
npm publish --access public
npx npm@11 trust github @effing/canvas-native-<target> --repo builtbyfew/effing --file canvas.yml --env npm --allow-publish
```

Do this shortly before step 3: npm forgets a trusted publisher that publishes nothing for the first two days.

## The changes to Takumi

They are in `patches/`, applied in order when Takumi is fetched. Each is as small as it can be and is about one thing:

| Patch                   | Why                                                                                                                                 |
| ----------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| `01-text-box`           | CSS `text-box`, which trims the space above and below text and which Takumi lacks                                                   |
| `02-style-presets`      | The default styles of HTML elements, for who builds elements without HTML                                                           |
| `03-image-lookup`       | Every image comes from us, so that Skia decodes it, and Takumi only has to know its size                                            |
| `04-svg-pictures`       | An SVG image as a list of things to draw and what they are clipped to, where Takumi leaves it to the painter to lay it out          |
| `05-glyph-outlines`     | The outlines of letters as they are, for `fillText`                                                                                 |
| `06-styled-trees`       | Styles the elements once, to see which images are missing and then to lay them out                                                  |
| `07-font-weight-ranges` | `font-weight: 100 900` in the description of a font                                                                                 |
| `08-missing-families`   | A family that isn't there is only an error if no other in the list is                                                               |
| `09-baselines`          | Lines of text on whole pixels, as Chrome has them                                                                                   |
| `10-content-box`        | `box-sizing` starts as `content-box`, as in CSS                                                                                     |
| `11-unknown-properties` | Tells which style doesn't exist, to make that an error                                                                              |
| `12-filters`            | Lets us say that a `filter: url()` isn't there, rather than skip it                                                                 |
| `13-clip-images-once`   | The edge of an image with round corners isn't clipped twice, which makes it thin                                                    |
| `14-mask-composite`     | CSS `mask-composite`                                                                                                                |
| `15-font-bytes`         | Lets us look into a WOFF2 file, to refuse a font that is made of pictures                                                           |
| `16-first-font-metrics` | How high a line of text is in its first font, for `measureText` and `textBaseline`                                                  |
| `17-synthetic-bold`     | A bold that the font lacks is part of the letters, not a stroke over them, which shows when they are see-through                    |
| `18-text-shadows`       | The stroke of a text has no shadow, as in Chrome                                                                                    |
| `19-white-space`        | White space alone between the boxes of a flex box or grid is not a box of its own, also where `white-space` keeps it                |
| `20-line-breaks`        | U+2028 and U+2029 are spaces, and a line can also break after the hyphens in Hebrew                                                 |
| `21-inline-svg-size`    | The `width` and `height` of an `<svg>` can be 0 or in any unit                                                                      |
| `22-clip-path`          | Lets us say that a box can't have a `clip-path: url()`, rather than skip it                                                         |
| `23-emoji-by-selector`  | ❤️ is an emoji, also when a font has ❤                                                                                              |
| `24-text-fit`           | The line and the underlines of text with `text-fit`, which Takumi scales from other sizes than Chrome                               |
| `25-mask-clip`          | A mask has the box and the round corners of `mask-clip`, on whole pixels, as what a `backdrop-filter` is cut to                     |
| `26-svg-images`         | Tells which images are in an SVG, to make one that can't be read an error                                                           |
| `27-missing-characters` | A character that no font has is an empty box, where fonts have anything from nothing to words for it                                |
| `28-letters-in-parts`   | A font without ṃ can still draw it, as an m and a dot, so it isn't missing                                                          |
| `29-depth`              | 3D transforms, `perspective`, `transform-style` and `backface-visibility`, which the painter puts together                          |
| `30-pending-fonts`      | Which characters wait for a font that isn't there yet, spaces included, and which font sets the line height: the first with a space |

To change one, or move to another Takumi: clone Takumi at the commit in `compile.mts`, `git am` the patches, change what is needed, and write them again with `git format-patch --zero-commit --no-signature --no-numbered --no-stat`. Then have the [Chrome suite](../chrome-suite/README.md) say what became of it.
