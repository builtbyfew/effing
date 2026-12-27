import { Fonts } from "@effing/canvas-native";
import { CanvasRenderingContext2D } from "./context.ts";

export interface CanvasOptions {
  /**
   * The fonts to draw text in, from `loadFonts`: these and no others, whatever
   * the machine has installed. The first is for text that names none, and a
   * character that a font lacks is looked for in all of them, in order.
   */
  fonts?: Fonts;
}

export type ImageFormat = "png" | "jpeg" | "qoi";

/** A picture in memory to draw on. */
export class Canvas {
  readonly #context: CanvasRenderingContext2D;

  constructor(
    readonly width: number,
    readonly height: number,
    { fonts = new Fonts() }: CanvasOptions = {},
  ) {
    this.#context = new CanvasRenderingContext2D(this, fonts);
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
  encode(format: ImageFormat, quality = 92): Promise<Buffer> {
    return this.#context.encode(format, quality);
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
