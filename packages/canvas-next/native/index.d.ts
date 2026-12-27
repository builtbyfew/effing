/** What the properties of a context can be that are one of a few words. */
export type LineCap = "butt" | "round" | "square";
export type LineJoin = "miter" | "round" | "bevel";
export type SmoothingQuality = "low" | "medium" | "high";
export type TextAlign = "start" | "end" | "left" | "right" | "center";
export type TextBaseline =
  "alphabetic" | "top" | "hanging" | "middle" | "ideographic" | "bottom";
export type Direction = "ltr" | "rtl";
export type FontKerning = "auto" | "normal" | "none";
export type Repetition = "repeat" | "repeat-x" | "repeat-y" | "no-repeat";
export type CompositeOperation =
  | "source-over"
  | "source-in"
  | "source-out"
  | "source-atop"
  | "destination-over"
  | "destination-in"
  | "destination-out"
  | "destination-atop"
  | "lighter"
  | "copy"
  | "xor"
  | "multiply"
  | "screen"
  | "overlay"
  | "darken"
  | "lighten"
  | "color-dodge"
  | "color-burn"
  | "hard-light"
  | "soft-light"
  | "difference"
  | "exclusion"
  | "hue"
  | "saturation"
  | "color"
  | "luminosity";

/**
 * Which binding artifact the generated loader actually loaded: `'native'` for
 * a native addon, otherwise the `platformArchABI` of the WASI flavor. Every
 * flavor napi-rs can build is listed, because `NAPI_RS_NATIVE_LIBRARY_PATH`
 * can point the loader at a WASI artifact this package does not build itself.
 */
export declare const __napiBindingTarget: 'native' | 'wasm32-wasi' | 'wasm32-wasip1'

/** A gradient. Adding a colour also changes what is drawn later with styles set before. */
export declare class CanvasGradient {
  addColorStop(offset: number, color: string): void
}

/** A picture repeated across, down, both or neither. */
export declare class CanvasPattern {
  /** Places the picture; without a matrix it is back at the origin. */
  setTransform(matrix?: Matrix4x4 | undefined | null): void
}

export declare class Context {
  /**
   * Takes the numbers that `drawImage` has after the image: `x, y`, `x, y, width, height`, or
   * those four for a part of the image and then for where it goes.
   */
  drawPicture(image: Image, numbers: Array<number>): void
  /** RGBA that isn't premultiplied, transparent outside the canvas. */
  readPixels(x: number, y: number, width: number, height: number): Uint8ClampedArray
  /** Replaces what is on the canvas at `x`, `y`. */
  writePixels(data: Uint8ClampedArray, x: number, y: number, width: number, height: number): void
  get fillStyle(): string | CanvasGradient | CanvasPattern
  set fillStyle(value: string | CanvasGradient | CanvasPattern)
  get strokeStyle(): string | CanvasGradient | CanvasPattern
  set strokeStyle(value: string | CanvasGradient | CanvasPattern)
  get globalAlpha(): number
  set globalAlpha(alpha: number)
  get globalCompositeOperation(): CompositeOperation
  set globalCompositeOperation(value: CompositeOperation)
  get lineWidth(): number
  set lineWidth(width: number)
  get lineCap(): LineCap
  set lineCap(value: LineCap)
  get lineJoin(): LineJoin
  set lineJoin(value: LineJoin)
  get miterLimit(): number
  set miterLimit(limit: number)
  get lineDashOffset(): number
  set lineDashOffset(offset: number)
  getLineDash(): Array<number>
  setLineDash(lengths: Array<number>): void
  get shadowColor(): string
  set shadowColor(value: string)
  get shadowOffsetX(): number
  set shadowOffsetX(offset: number)
  get shadowOffsetY(): number
  set shadowOffsetY(offset: number)
  get shadowBlur(): number
  set shadowBlur(blur: number)
  get filter(): string
  set filter(value: string)
  get imageSmoothingEnabled(): boolean
  set imageSmoothingEnabled(enabled: boolean)
  get imageSmoothingQuality(): SmoothingQuality
  set imageSmoothingQuality(value: SmoothingQuality)
  get textAlign(): TextAlign
  set textAlign(value: TextAlign)
  get textBaseline(): TextBaseline
  set textBaseline(value: TextBaseline)
  createLinearGradient(x0: number, y0: number, x1: number, y1: number): CanvasGradient
  createRadialGradient(x0: number, y0: number, r0: number, x1: number, y1: number, r1: number): CanvasGradient
  createConicGradient(start: number, x: number, y: number): CanvasGradient
  createPattern(image: Image, repetition?: Repetition | null): CanvasPattern
  fillText(text: string, x: number, y: number, maxWidth?: number | undefined | null): void
  strokeText(text: string, x: number, y: number, maxWidth?: number | undefined | null): void
  measureText(text: string): TextMetrics
  get font(): string
  set font(value: string)
  get letterSpacing(): string
  set letterSpacing(value: string)
  get wordSpacing(): string
  set wordSpacing(value: string)
  get fontKerning(): FontKerning
  set fontKerning(value: FontKerning)
  get fontStretch(): string
  set fontStretch(value: string)
  get fontVariantCaps(): string
  set fontVariantCaps(value: string)
  get direction(): Direction
  set direction(value: Direction)
  moveTo(x: number, y: number): void
  lineTo(x: number, y: number): void
  quadraticCurveTo(x1: number, y1: number, x: number, y: number): void
  bezierCurveTo(x1: number, y1: number, x2: number, y2: number, x: number, y: number): void
  arcTo(x1: number, y1: number, x2: number, y2: number, radius: number): void
  arc(x: number, y: number, radius: number, start: number, end: number, counterclockwise?: boolean | undefined | null): void
  ellipse(x: number, y: number, radiusX: number, radiusY: number, rotation: number, start: number, end: number, counterclockwise?: boolean | undefined | null): void
  rect(x: number, y: number, width: number, height: number): void
  roundRect(x: number, y: number, width: number, height: number, radii?: number | CornerRadius | Array<number | CornerRadius>): void
  closePath(): void
  constructor(width: number, height: number, fonts: Fonts)
  save(): void
  restore(): void
  /** Makes the canvas as it was when it was new. */
  reset(): void
  translate(x: number, y: number): void
  scale(x: number, y: number): void
  rotate(angle: number): void
  matrix(): Matrix4x4
  setMatrix(matrix: Matrix4x4): void
  multiplyMatrix(matrix: Matrix4x4): void
  beginPath(): void
  /** Without a path these are about the current one. */
  fill(path?: Path2D | undefined | null, rule?: string | undefined | null): void
  stroke(path?: Path2D | undefined | null): void
  clip(path?: Path2D | undefined | null, rule?: string | undefined | null): void
  isPointInPath(path: Path2D | undefined | null, x: number, y: number, rule?: string | undefined | null): boolean
  isPointInStroke(path: Path2D | undefined | null, x: number, y: number): boolean
  fillRect(x: number, y: number, width: number, height: number): void
  strokeRect(x: number, y: number, width: number, height: number): void
  clearRect(x: number, y: number, width: number, height: number): void
  /** Draws JSX from the origin, under everything that is set on the context. */
  drawScene(scene: Scene): void
  /** What is on the canvas now, as an image to draw. */
  snapshot(): Image
  /** `quality` goes from 0 to 100, and is for JPEG. */
  encode(format: 'png' | 'jpeg' | 'qoi', quality: number): Promise<Buffer>
}

export declare class Fonts {
  constructor()
  add(face: FontFace): void
  get families(): Array<string>
}

export declare class Image {
  /** Reads a PNG, JPEG, WebP or SVG file. */
  static decode(data: Uint8Array): Image
  get width(): number
  get height(): number
}

export declare class Path2D {
  /** An empty path, a copy of another, or what SVG path data draws. */
  constructor(from?: Path2D | string | undefined | null)
  addPath(other: Path2D, matrix?: Matrix4x4 | undefined | null): void
  moveTo(x: number, y: number): void
  lineTo(x: number, y: number): void
  quadraticCurveTo(x1: number, y1: number, x: number, y: number): void
  bezierCurveTo(x1: number, y1: number, x2: number, y2: number, x: number, y: number): void
  arcTo(x1: number, y1: number, x2: number, y2: number, radius: number): void
  arc(x: number, y: number, radius: number, start: number, end: number, counterclockwise?: boolean | undefined | null): void
  ellipse(x: number, y: number, radiusX: number, radiusY: number, rotation: number, start: number, end: number, counterclockwise?: boolean | undefined | null): void
  rect(x: number, y: number, width: number, height: number): void
  roundRect(x: number, y: number, width: number, height: number, radii?: number | CornerRadius | Array<number | CornerRadius>): void
  closePath(): void
}

/**
 * Elements in a box of a given size. First it says which pictures it lacks, and once it has been
 * given those it can be laid out and drawn.
 */
export declare class Scene {
  /**
   * Fails when something in the elements can't be drawn: a style or a character that no font
   * has, say.
   */
  constructor(elements: string, width: number, height: number, fonts: Fonts)
  /** The URLs of the pictures it needs, `data:` URLs included. */
  get missingPictures(): Array<string>
  /** The emoji that no font has, which are drawn as pictures too. */
  get missingEmoji(): Array<string>
  addPicture(url: string, image: Image): void
  addEmoji(emoji: string, image: Image): void
  layOut(): void
  /** Every box and piece of text, in the order they are drawn in. */
  boxes(): Array<LaidOutBox>
}

/** How round a corner is: across and down. */
export interface CornerRadius {
  x?: number
  y?: number
}

/** A font file, with the descriptors of an `@font-face` rule. */
export interface FontFace {
  family: string
  data: Uint8Array
  /** A weight, or two for a range. Its file's own when left out, as are the others. */
  weight?: string
  style?: string
  unicodeRange?: string
}

/** Where layout put something, in pixels from the top left of the scene. */
export interface LaidOutBox {
  x: number
  y: number
  width: number
  height: number
  /** Of a line of text, or of the part of it that is in one element. */
  text?: string
}

/** A 4x4 matrix, column by column. A `DOMMatrix` is one. */
export interface Matrix4x4 {
  m11: number
  m12: number
  m13: number
  m14: number
  m21: number
  m22: number
  m23: number
  m24: number
  m31: number
  m32: number
  m33: number
  m34: number
  m41: number
  m42: number
  m43: number
  m44: number
}

/** How large a text would be, in distances from where it would be drawn. */
export interface TextMetrics {
  width: number
  actualBoundingBoxLeft: number
  actualBoundingBoxRight: number
  actualBoundingBoxAscent: number
  actualBoundingBoxDescent: number
  fontBoundingBoxAscent: number
  fontBoundingBoxDescent: number
  emHeightAscent: number
  emHeightDescent: number
  alphabeticBaseline: number
  hangingBaseline: number
  ideographicBaseline: number
}
