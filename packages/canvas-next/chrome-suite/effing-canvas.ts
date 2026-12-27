import type { ReactElement } from "react";
import {
  DOMMatrix,
  Path2D,
  createCanvas,
  loadFonts,
  loadImage,
  renderReactElement,
} from "../src/index.ts";
import { layOut } from "../src/jsx/scene.ts";
import type { CanvasUnderTest, Drawing, KnownDifference } from "./canvas.ts";
import { PICTURE_TOLERANCE } from "./compare.ts";
import { fontData } from "./fonts.ts";

const smallCorners: KnownDifference = {
  why: "Chrome draws the corners of a border less precisely, by a fifth of a pixel",
  picture: { worst: 32, share: 3 },
};
const linesOfOtherFonts: KnownDifference = {
  why: "Only where it says that a line is: it takes the height of the font that has the characters, Chrome that of the first font",
  picture: PICTURE_TOLERANCE,
  layout: true,
};

const known: Record<string, KnownDifference> = {
  "text / a decoration runs through its children": {
    why: "An underline goes on inside a letter that it crosses, where Chrome leaves out the whole letter",
    picture: { worst: 51, share: 0.2 },
  },
  "text / right to left with a price in it": linesOfOtherFonts,
  "text / a right-to-left word in a left-to-right line": linesOfOtherFonts,
  "fonts / characters the first font lacks come from the next":
    linesOfOtherFonts,
  "fonts / one family split by unicode range": linesOfOtherFonts,
  "text / Thai, wrapped between words it doesn't show": {
    why: "Takumi has no dictionary of Thai, so it can only break a line at a space",
    picture: { worst: 200, share: 17 },
    layout: true,
  },
  "text / Japanese, wrapped between characters": {
    why: "Takumi doesn't put punctuation closer together, as `text-spacing-trim` has it",
    picture: { worst: 180, share: 17 },
    layout: true,
  },
  "text / vertical text": { why: "Takumi has no `writing-mode`" },
  "text / trimmed in the first and last of its blocks": {
    why: "`text-box` only trims the lines of the element itself, not those of the blocks in it",
    picture: { worst: 255, share: 31 },
    layout: true,
  },
  "paint / rounded borders": smallCorners,
  "paint / rounded and bordered images": smallCorners,
  "canvas 2d / text at each baseline": {
    why: "Chrome moves text to whole pixels up or down, which would make it shake in an animation",
    picture: { worst: 32, share: 2 },
  },
  "canvas 2d / text as wide as it measures": {
    why: "Chrome's canvas leaves out the kerning next to a space, which it does have on a page",
    picture: { worst: 36, share: 2 },
  },
};

/** The canvas of this package. */
const effingCanvas: CanvasUnderTest = {
  name: "@effing/canvas",
  known,

  async start(width, height, faces) {
    const fonts = await loadFonts(
      faces.map((face) => ({ ...face, src: fontData(face) })),
    );
    const canvas = createCanvas(width, height, { fonts });
    const ctx = canvas.getContext("2d");
    const env = {
      loadImage,
      createCanvas: (width: number, height: number) =>
        createCanvas(width, height, { fonts }),
      Path2D,
      DOMMatrix,
    };

    return {
      ctx: ctx as unknown as CanvasRenderingContext2D,
      env: env as unknown as Drawing["env"],
      render: (element) => renderReactElement(ctx, element),
      async measure(element: ReactElement) {
        const scene = await layOut(element, fonts, { width, height });
        // The first is the page.
        const [, ...laidOut] = scene.boxes();
        return {
          boxes: laidOut
            .filter(({ text }) => text === undefined)
            .map((box) => ({ ...box, name: "box" })),
          lines: laidOut.flatMap(({ text, ...box }) =>
            text === undefined ? [] : [{ text, ...box }],
          ),
        };
      },
      pixels: () => ctx.getImageData(0, 0, width, height).data,
    };
  },
};

export default effingCanvas;
