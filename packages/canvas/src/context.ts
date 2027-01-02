import { inspect } from "node:util";
import * as native from "@effing/canvas-native";
import { Average, Context, Image, Path2D } from "@effing/canvas-native";
import type {
  CanvasPattern,
  MatrixInit,
  Repetition,
  TextMetrics,
} from "@effing/canvas-native";
import { Canvas } from "./canvas.ts";
import { ImageData, partOf } from "./image-data.ts";
import {
  reportAsPartOf,
  reportMissing,
  reportTexts,
  reportUnloaded,
} from "./jsx/check.ts";
import type { RenderOptions } from "./jsx/render.ts";
import { layOut } from "./jsx/scene.ts";
import type { JSXNode } from "./jsx/types.ts";
import { DOMMatrix } from "./matrix.ts";
import { checkSize, wholePixels } from "./size.ts";

type FillRule = "nonzero" | "evenodd";

/** What the addon can add up. */
const MOST_SAMPLES = 2 ** 24;

/**
 * What a browser's `CanvasRenderingContext2D` is, with matrices that can turn
 * the canvas in 3D, and with errors where a browser draws something else than
 * was asked for or nothing at all: for a font that isn't there, or a value that
 * isn't one.
 */
export class CanvasRenderingContext2D extends Context {
  constructor(readonly canvas: Canvas) {
    super(canvas.width, canvas.height, canvas.fonts);
  }

  getTransform(): DOMMatrix {
    return new DOMMatrix(native.getMatrix(this));
  }

  setTransform(matrix?: MatrixInit): void;
  setTransform(
    a: number,
    b: number,
    c: number,
    d: number,
    e: number,
    f: number,
  ): void;
  setTransform(...matrix: MatrixArguments): void {
    native.setMatrix(this, toMatrix(matrix));
  }

  /** Unlike a browser's, this also takes a matrix, which can be a 3D one. */
  transform(matrix: MatrixInit): void;
  transform(
    a: number,
    b: number,
    c: number,
    d: number,
    e: number,
    f: number,
  ): void;
  transform(...matrix: MatrixArguments): void {
    native.multiplyMatrix(this, toMatrix(matrix));
  }

  resetTransform(): void {
    native.setMatrix(this, {});
  }

  override fill(rule?: FillRule): void;
  override fill(path: Path2D, rule?: FillRule): void;
  override fill(...args: [Path2D, FillRule?] | [FillRule?]): void {
    super.fill(...withPath<[FillRule?]>(args));
  }

  override clip(rule?: FillRule): void;
  override clip(path: Path2D, rule?: FillRule): void;
  override clip(...args: [Path2D, FillRule?] | [FillRule?]): void {
    super.clip(...withPath<[FillRule?]>(args));
  }

  override isPointInPath(x: number, y: number, rule?: FillRule): boolean;
  override isPointInPath(
    path: Path2D,
    x: number,
    y: number,
    rule?: FillRule,
  ): boolean;
  override isPointInPath(
    ...args: [Path2D, number, number, FillRule?] | [number, number, FillRule?]
  ): boolean {
    return super.isPointInPath(...withPath<[number, number, FillRule?]>(args));
  }

  override isPointInStroke(x: number, y: number): boolean;
  override isPointInStroke(path: Path2D, x: number, y: number): boolean;
  override isPointInStroke(
    ...args: [Path2D, number, number] | [number, number]
  ): boolean {
    return super.isPointInStroke(...withPath<[number, number]>(args));
  }

  /**
   * Draws an empty box for a character that no font has, an emoji included. It
   * can't wait for a font with a `unicodeRange`: see `fonts.load`.
   */
  override fillText(
    text: string,
    x: number,
    y: number,
    width?: number | null,
  ): void {
    super.fillText(text, x, y, width);
    this.#report(text);
  }

  /** The same with only the outlines of the letters. */
  override strokeText(
    text: string,
    x: number,
    y: number,
    width?: number | null,
  ): void {
    super.strokeText(text, x, y, width);
    this.#report(text);
  }

  /**
   * An emoji that no font has counts as the picture that `renderJsx` draws for
   * it, and `fillText` draws a box as wide. It can't wait for a font with a
   * `unicodeRange`: see `fonts.load`.
   */
  override measureText(text: string): TextMetrics {
    reportUnloaded(this.canvas, () => native.unloadedInText(this, text));
    return super.measureText(text);
  }

  #report(text: string): void {
    reportMissing(this.canvas, () => native.missingInText(this, text));
    reportUnloaded(this.canvas, () => native.unloadedInText(this, text));
  }

  /**
   * Draws JSX, laid out and painted as Chrome does.
   *
   * Await it before you go on with `ctx`, unlike the other methods: it may have
   * fonts and images to load, and it draws when it has them all. What is drawn
   * or set on `ctx` in the meantime comes first.
   *
   * It starts at the origin of `ctx`, and goes under everything that is set
   * there: its matrix, which can turn it in 3D, clip, alpha, filter and shadow.
   * Nothing is drawn when something in it can't be: a style that doesn't exist,
   * a font that isn't there, a font or an image that doesn't load. A character
   * that no font has is drawn as an empty box, which `effing render` reports.
   *
   * @example
   * ```tsx
   * const canvas = createCanvas(1080, 1080, { fonts });
   * const ctx = canvas.getContext("2d");
   * await ctx.renderJsx(<Card />);
   * const png = await canvas.encode("png");
   * ```
   */
  async renderJsx(
    element: JSXNode,
    options: RenderOptions = {},
  ): Promise<void> {
    const { canvas } = this;
    const { width = canvas.width, height = canvas.height } = options;
    const size = { width, height };
    const scene = await layOut(element, canvas.fonts, { ...options, ...size });
    reportTexts(this, scene);
    reportMissing(canvas, () => scene.missingCharacters);
    native.drawScene(this, scene);
  }

  /**
   * Draws the average of many drawings, each a little different: for motion
   * blur, depth of field, soft shadows and blurry reflections. In OpenGL this
   * is what the accumulation buffer is for.
   *
   * `draw` is called `samples` times, one after the other, and awaited. Each
   * time it gets a clean `ctx` to draw on in place of this one: transparent,
   * with nothing set but the matrix that this one has, and for that drawing
   * only. It also gets the number of the drawing, from 0. What differs is up to
   * you: the moment, the place of the camera or that of the lamp. The more
   * samples, the smoother the blur and the longer it takes: 16 is enough for
   * something that moves a little, 64 for a wide blur.
   *
   * Await it before you go on with `ctx`, as with `renderJsx`. The average goes
   * on the canvas as `drawImage` would put it there: once, under the clip,
   * alpha, blending, filter and shadow that are set. Nothing is drawn when
   * `draw` fails.
   *
   * @example
   * ```ts
   * // A ball that moves by 120 pixels while the shutter is open.
   * await ctx.renderAverage(32, (ctx, i) => {
   *   ctx.fillStyle = "tomato";
   *   ctx.beginPath();
   *   ctx.arc(480 + 120 * (i / 32), 540, 80, 0, 2 * Math.PI);
   *   ctx.fill();
   * });
   * ```
   */
  async renderAverage(
    samples: number,
    draw: (ctx: CanvasRenderingContext2D, index: number) => unknown,
  ): Promise<void> {
    if (!Number.isInteger(samples) || samples < 1 || samples > MOST_SAMPLES) {
      throw new Error(
        `The number of samples has to be a whole number from 1 to ${MOST_SAMPLES}: ${inspect(samples)}`,
      );
    }
    const { width, height, fonts } = this.canvas;
    const canvas = new Canvas(width, height, { fonts });
    reportAsPartOf(this.canvas, canvas);
    const ctx = canvas.getContext("2d");
    const matrix = this.getTransform();
    const average = new Average(width, height);
    native.record(ctx);
    for (let i = 0; i < samples; i++) {
      ctx.reset();
      ctx.setTransform(matrix);
      await draw(ctx, i);
      if (average.add(ctx)) await average.addUp();
    }
    await average.addUp();
    native.drawAverage(this, average);
  }

  drawImage(image: Image | Canvas, x: number, y: number): void;
  drawImage(
    image: Image | Canvas,
    x: number,
    y: number,
    width: number,
    height: number,
  ): void;
  /** Draws a part of the image. */
  drawImage(
    image: Image | Canvas,
    fromX: number,
    fromY: number,
    fromWidth: number,
    fromHeight: number,
    x: number,
    y: number,
    width: number,
    height: number,
  ): void;
  drawImage(image: Image | Canvas, ...numbers: number[]): void {
    native.drawImage(this, this.#pictureOf(image), numbers);
  }

  createPattern(
    image: Image | Canvas,
    repetition?: Repetition | null,
  ): CanvasPattern {
    return native.createPattern(this, this.#pictureOf(image), repetition);
  }

  /** For the addon, where it takes no picture to draw this canvas itself. */
  #pictureOf(image: Image | Canvas): Image | Context | undefined {
    if (image instanceof Image) {
      const { canvas } = this;
      reportMissing(canvas, () => native.missingInImage(image, canvas.fonts));
      reportUnloaded(canvas, () => native.unloadedInImage(image, canvas.fonts));
      return image;
    }
    if (!(image instanceof Canvas)) {
      throw new Error(
        `Only an image or a canvas can be drawn: ${inspect(image)}`,
      );
    }
    const context = image.getContext("2d");
    return context === this ? undefined : context;
  }

  createImageData(width: number, height: number): ImageData;
  createImageData(like: ImageData): ImageData;
  createImageData(size: number | ImageData, height = 0): ImageData {
    if (typeof size !== "number") return new ImageData(size.width, size.height);
    return new ImageData(
      Math.abs(Math.trunc(size)),
      Math.abs(Math.trunc(height)),
    );
  }

  /** With a negative size the rectangle goes to the left, or up. */
  getImageData(x: number, y: number, width: number, height: number): ImageData {
    const [across, down] = [Math.trunc(width), Math.trunc(height)];
    const size = [Math.abs(across), Math.abs(down)] as const;
    checkSize("ImageData", ...size);

    const left = wholePixels(x) + Math.min(across, 0);
    const top = wholePixels(y) + Math.min(down, 0);
    return new ImageData(native.readPixels(this, left, top, ...size), ...size);
  }

  /** Puts pixels in place of what is there, or only those in a part of `image`. */
  putImageData(
    image: ImageData,
    x: number,
    y: number,
    partX = 0,
    partY = 0,
    partWidth = image.width,
    partHeight = image.height,
  ): void {
    const part = partOf(
      image,
      wholePixels(partX),
      wholePixels(partY),
      wholePixels(partWidth),
      wholePixels(partHeight),
    );
    if (!part) return;
    const { data, width, height } = part.image;
    const [left, top] = [wholePixels(x) + part.x, wholePixels(y) + part.y];
    native.writePixels(this, data, left, top, width, height);
  }
}

type MatrixArguments = [MatrixInit?] | number[];

function toMatrix(args: MatrixArguments): MatrixInit {
  const first = args[0] ?? {};
  if (args.length > 1 || typeof first === "number") {
    return new DOMMatrix(args as number[]);
  }
  // Else a list of numbers would be a matrix without any.
  const isMatrix = typeof first === "object" && !("length" in first);
  return isMatrix ? first : new DOMMatrix(first as number[]);
}

/** The arguments of a method that can start with a path: `undefined` when it doesn't. */
function withPath<Rest extends unknown[]>(
  args: [Path2D, ...Rest] | Rest,
): [Path2D | undefined, ...Rest] {
  return args[0] instanceof Path2D
    ? (args as [Path2D, ...Rest])
    : [undefined, ...(args as Rest)];
}
