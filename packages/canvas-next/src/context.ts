import { inspect } from "node:util";
import * as native from "@effing/canvas-native";
import { Context, Image, Path2D } from "@effing/canvas-native";
import type {
  CanvasPattern,
  MatrixInit,
  Repetition,
} from "@effing/canvas-native";
import { Canvas } from "./canvas.ts";
import { ImageData, partOf } from "./image-data.ts";
import { DOMMatrix } from "./matrix.ts";
import { checkSize, whole } from "./size.ts";

type Rectangle = [x: number, y: number, width: number, height: number];
type FillRule = "nonzero" | "evenodd";

/**
 * What a browser's `CanvasRenderingContext2D` is, with matrices that can turn
 * the canvas in 3D, and with errors where a browser draws something else than
 * was asked for or nothing at all: for a font that isn't there, a character
 * that no font has, or a value that isn't one.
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
    if (image instanceof Image) return image;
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
    const [across, down] = whole(size, height);
    return new ImageData(Math.abs(across!), Math.abs(down!));
  }

  getImageData(...rectangle: Rectangle): ImageData {
    let [x, y, width, height] = whole(...rectangle) as Rectangle;
    if (width < 0) [x, width] = [x + width, -width];
    if (height < 0) [y, height] = [y + height, -height];
    checkSize("ImageData", width, height);
    const data = native.readPixels(this, x, y, width, height);
    return new ImageData(data, width, height);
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
    const rectangle = whole(partX, partY, partWidth, partHeight) as Rectangle;
    const part = partOf(image, ...rectangle);
    if (!part) return;
    const { data, width, height } = part.image;
    const [left, top] = whole(x, y);
    native.writePixels(
      this,
      data,
      left! + part.x,
      top! + part.y,
      width,
      height,
    );
  }
}

type MatrixArguments = [MatrixInit?] | number[];

function toMatrix([first, ...more]: MatrixArguments): MatrixInit {
  return typeof first === "number"
    ? new DOMMatrix([first, ...(more as number[])])
    : (first ?? {});
}

/** The arguments of a method that can start with a path: `undefined` when it doesn't. */
function withPath<Rest extends unknown[]>(
  args: [Path2D, ...Rest] | Rest,
): [Path2D | undefined, ...Rest] {
  return args[0] instanceof Path2D
    ? (args as [Path2D, ...Rest])
    : [undefined, ...(args as Rest)];
}
