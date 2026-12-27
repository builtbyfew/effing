import { createElement } from "react";
import {
  DOMMatrix,
  Path2D,
  createCanvas,
  loadImage,
  renderReactElement,
} from "../../src/index.ts";
import type { FontData } from "../../src/index.ts";
import { fontData } from "../fonts.ts";
import type { CanvasUnderTest, Drawing } from "./canvas.ts";

/**
 * The canvas as it is released, for comparison only: its layout has defaults
 * of its own, so many fixtures differ by design. `comparison/` tests it.
 */
const today: CanvasUnderTest = {
  name: "today's canvas",
  async start(width, height, faces) {
    const canvas = createCanvas(width, height);
    const ctx = canvas.getContext("2d");
    const fonts = faces.map((face) => ({
      name: face.family,
      data: fontData(face),
      weight: Number(face.weight?.split(" ")[0] ?? 400) as FontData["weight"],
      style: face.style ?? "normal",
    }));
    return {
      ctx: ctx as unknown as CanvasRenderingContext2D,
      env: {
        loadImage,
        createCanvas,
        Path2D,
        DOMMatrix,
      } as unknown as Drawing["env"],
      render: (element) =>
        renderReactElement(
          ctx,
          // It lays its elements out in a row; those of a page are below each
          // other and as wide as the page.
          createElement(
            "div",
            {
              style: {
                display: "flex",
                flexDirection: "column",
                width: "100%",
                height: "100%",
              },
            },
            element,
          ),
          { fonts },
        ),
      pixels: () => ctx.getImageData(0, 0, width, height).data,
    };
  },
};

export default today;
