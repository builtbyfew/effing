import { Context, Image, Path2D } from "@effing/canvas-native";
import type { CanvasPattern, Fonts, Repetition } from "@effing/canvas-native";
import { Canvas } from "./canvas.ts";
import { ImageData } from "./image-data.ts";
import { DOMMatrix } from "./matrix.ts";

type FillRule = "nonzero" | "evenodd";

/**
 * What a browser's `CanvasRenderingContext2D` is, with matrices that can turn
 * the canvas in 3D, and with errors where a browser draws something else than
 * was asked for or nothing at all: for a font that isn't there, a character
 * that no font has, or a value that isn't one.
 */
export class CanvasRenderingContext2D extends Context {
  constructor(
    readonly canvas: Canvas,
    readonly fonts: Fonts,
  ) {
    super(canvas.width, canvas.height, fonts);
  }

  getTransform(): DOMMatrix {
    return DOMMatrix.fromMatrix(this.matrix());
  }

  setTransform(matrix?: DOMMatrix): void;
  setTransform(
    a: number,
    b: number,
    c: number,
    d: number,
    e: number,
    f: number,
  ): void;
  setTransform(...matrix: [DOMMatrix?] | number[]): void {
    this.setMatrix(toMatrix(matrix));
  }

  /** Unlike a browser's, this also takes a matrix, which can be a 3D one. */
  transform(matrix: DOMMatrix): void;
  transform(
    a: number,
    b: number,
    c: number,
    d: number,
    e: number,
    f: number,
  ): void;
  transform(...matrix: [DOMMatrix?] | number[]): void {
    this.multiplyMatrix(toMatrix(matrix));
  }

  resetTransform(): void {
    this.setMatrix(new DOMMatrix());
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
    this.drawPicture(toImage(image), numbers);
  }

  override createPattern(
    image: Image | Canvas,
    repetition?: Repetition | null,
  ): CanvasPattern {
    return super.createPattern(toImage(image), repetition);
  }

  createImageData(width: number, height: number): ImageData;
  createImageData(like: ImageData): ImageData;
  createImageData(size: number | ImageData, height = 0): ImageData {
    return typeof size === "number"
      ? new ImageData(Math.abs(size), Math.abs(height))
      : new ImageData(size.width, size.height);
  }

  getImageData(x: number, y: number, width: number, height: number): ImageData {
    if (width < 0) [x, width] = [x + width, -width];
    if (height < 0) [y, height] = [y + height, -height];
    return new ImageData(this.readPixels(x, y, width, height), width, height);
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
    const part = image.part(partX, partY, partWidth, partHeight);
    if (!part) return;
    const { data, width, height } = part.image;
    this.writePixels(data, x + part.x, y + part.y, width, height);
  }
}

function toMatrix(matrix: [DOMMatrix?] | number[]): DOMMatrix {
  const [first] = matrix;
  return typeof first === "number"
    ? new DOMMatrix(matrix as number[])
    : (first ?? new DOMMatrix());
}

/** The arguments of a method that can start with a path: `undefined` when it doesn't. */
function withPath<Rest extends unknown[]>(
  args: [Path2D, ...Rest] | Rest,
): [Path2D | undefined, ...Rest] {
  return args[0] instanceof Path2D
    ? (args as [Path2D, ...Rest])
    : [undefined, ...(args as Rest)];
}

function toImage(image: Image | Canvas): Image {
  return image instanceof Canvas ? image.getContext("2d").snapshot() : image;
}
