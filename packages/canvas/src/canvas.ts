import { encode } from "@effing/canvas-native";
import type { ImageFormat } from "@effing/canvas-native";
import { CanvasRenderingContext2D } from "./context.ts";
import { Fonts } from "./fonts.ts";
import { checkSize } from "./size.ts";

export interface CanvasOptions {
  /**
   * The fonts to draw text in, from `loadFonts`: these and no others, whatever
   * the machine has installed. The first is for text that names none, and a
   * character that a font lacks is looked for in all of them, in order.
   */
  fonts?: Fonts;
}

/** A picture in memory to draw on. */
export class Canvas {
  readonly fonts: Fonts;
  readonly #context: CanvasRenderingContext2D;

  constructor(
    readonly width: number,
    readonly height: number,
    { fonts = new Fonts() }: CanvasOptions = {},
  ) {
    checkSize("a canvas", width, height);
    this.fonts = fonts;
    this.#context = new CanvasRenderingContext2D(this);
  }

  /** The context to draw with: the same one every time. */
  getContext(type: "2d"): CanvasRenderingContext2D {
    if (type !== "2d") throw new Error(`A canvas has no ${type} context`);
    return this.#context;
  }

  /**
   * The picture as a file, as it is now: later drawing doesn't change it.
   * QOI is the fastest to make, and what suits an annie.
   *
   * @param quality - From 0 to 100, for JPEG
   */
  async encode(format: ImageFormat, quality = 92): Promise<Buffer> {
    if (!(quality >= 0 && quality <= 100)) {
      throw new Error(`A quality goes from 0 to 100: ${quality}`);
    }
    return encode(this.#context, format, quality);
  }
}

/** Creates a transparent canvas, its size in pixels. */
export function createCanvas(
  width: number,
  height: number,
  options?: CanvasOptions,
): Canvas {
  return new Canvas(width, height, options);
}
