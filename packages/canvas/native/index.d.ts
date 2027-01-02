// What can be one of a few words, most of them the properties of a context.

export type ImageFormat = "png" | "jpeg" | "qoi";
export type LineCap = "butt" | "round" | "square";
export type LineJoin = "miter" | "round" | "bevel";
export type SmoothingQuality = "low" | "medium" | "high";
export type TextAlign = "start" | "end" | "left" | "right" | "center";
export type TextBaseline =
  "alphabetic" | "top" | "hanging" | "middle" | "ideographic" | "bottom";
export type Direction = "ltr" | "rtl";
export type FontKerning = "auto" | "normal" | "none";
export type Repetition = "" | "repeat" | "repeat-x" | "repeat-y" | "no-repeat";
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

/** The canvases that are in it so far, all of one size. */
export declare class Average {
  constructor(width: number, height: number)
  /**
   * Adds a canvas as it is now, which leaves one that records empty. Returns whether it is time
   * for `addUp`.
   */
  add(canvas: Context): boolean
  /** Draws the canvases that were recorded, and adds them to the average. */
  addUp(): Promise<undefined>
}

/** A gradient. Adding a colour also changes what is drawn later with styles set before. */
export declare class CanvasGradient {
  addColorStop(offset: number, color: string): void
}

/** A picture repeated across, down, both or neither. */
export declare class CanvasPattern {
  /** Places the picture; without a matrix it is back at the origin. */
  setTransform(matrix?: MatrixInit | undefined | null): void
}

export declare class Context {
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
  fillText(text: string, x: number, y: number, maxWidth?: number | undefined | null): void
  strokeText(text: string, x: number, y: number, maxWidth?: number | undefined | null): void
  /**
   * An emoji that no font has counts as the picture that `ctx.renderJsx` draws for it, and
   * `fillText` draws a box as wide.
   */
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
  translate(x: number, y: number): void
  scale(x: number, y: number): void
  rotate(angle: number): void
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
}

/** Every copy of it knows the files that are added later. */
export declare class Fonts {
  constructor(faces: Array<FontFace>)
  /** The names of the fonts, in the order they were given. */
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
  addPath(other: Path2D, matrix?: MatrixInit | undefined | null): void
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
 * Elements in a box of a given size. First it says which pictures it needs, and once it has been
 * given those it can be laid out and drawn.
 */
export declare class Scene {
  /** Fails when something in the elements can't be drawn: a style that doesn't exist, say. */
  constructor(elements: string, width: number, height: number, fonts: Fonts)
  /** The URLs of the pictures it needs, `data:` URLs included. */
  get neededPictures(): Array<string>
  /**
   * The fonts that have to be loaded first, by their place in the list. Ask again once they are: one
   * that turns out to lack a character leaves it to the next. Also after a picture is added, as
   * there can be text behind an emoji and in an SVG.
   */
  neededFonts(): Array<number>
  /** The characters that no font has, for `effing render` to say so, once it is laid out. */
  get missingCharacters(): Array<string>
  /** Those whose font isn't loaded. */
  get unloadedCharacters(): Array<string>
  /** The emoji that no font has as one, which are drawn as pictures too. */
  get neededEmoji(): Array<string>
  addPicture(url: string, image: Image): void
  addEmoji(emoji: string, image: Image): void
  layOut(): void
  /**
   * Every box and piece of text, in the order they are drawn in. One that is behind the viewer is
   * empty.
   */
  boxes(): Array<LaidOutBox>
}

/** Adds the file of a font that had none, by its place in the list. */
export declare function addFontFile(fonts: Fonts, font: number, data: Uint8Array): void

/** How a text is placed. */
export interface CheckedText {
  /** Which text it is: the same in every frame of an animation. */
  path: string
  text: string
  /** `hidden` when nothing of it can be seen, and its problem says where it went. */
  status: "clean" | "problem" | "hidden"
  /** None, or the one that is closest to what causes it. */
  problems: Array<TextProblem>
}

/** How `draw_scene` would place each text, for `effing render` to say which ones can't be read. */
export declare function checkTexts(context: Context, scene: Scene): Array<CheckedText>

/** How round a corner is: across and down. */
export interface CornerRadius {
  x?: number
  y?: number
}

export declare function createPattern(context: Context, image: Image | Context | undefined, repetition?: Repetition | null): CanvasPattern

/** Draws an average on all of the canvas, whatever its matrix is: the drawings had that already. */
export declare function drawAverage(context: Context, average: Average): void

/**
 * Takes the numbers that a browser's `drawImage` has after the image: `x, y`,
 * `x, y, width, height`, or those four for a part of the image and then for where it goes.
 * Without an image it is the canvas itself.
 */
export declare function drawImage(context: Context, image: Image | Context | undefined, numbers: Array<number>): void

/** Draws JSX from the origin, under everything that is set on the context. */
export declare function drawScene(context: Context, scene: Scene): void

/** The canvas as a file. `quality` goes from 0 to 100, and is for JPEG. */
export declare function encode(context: Context, format: ImageFormat, quality: number): Promise<Buffer>

/** What an `@font-face` rule says of a font file. */
export interface FontFace {
  family: string
  /** The file, or nothing yet for one that is only loaded for a text that needs it. */
  data?: Uint8Array
  /**
   * A weight, or two for a range. When it is left out, the file's own or, without a file, `normal`.
   * The same goes for the style.
   */
  weight?: string
  style?: string
  unicodeRange?: string
}

/**
 * Which fonts without a file are for a character of `text`, by their place in the list. Also those
 * for its capitals and small letters, for `text-transform`, and for the space, which says how high a
 * line is.
 */
export declare function fontsNeededFor(fonts: Fonts, text: string): Array<number>

export declare function getMatrix(context: Context): Array<number>

/** Where layout put something, in pixels from the top left of the scene. */
export interface LaidOutBox {
  x: number
  y: number
  width: number
  height: number
  /** Of a line of text, or of the part of it that is in one element. */
  text?: string
}

/**
 * A matrix by its numbers: a `DOMMatrix`, or an object with some of them. Those of a flat matrix
 * also go by one letter, and what is left out is as in a matrix that changes nothing.
 */
export interface MatrixInit {
  a?: number
  b?: number
  c?: number
  d?: number
  e?: number
  f?: number
  m11?: number
  m12?: number
  m13?: number
  m14?: number
  m21?: number
  m22?: number
  m23?: number
  m24?: number
  m31?: number
  m32?: number
  m33?: number
  m34?: number
  m41?: number
  m42?: number
  m43?: number
  m44?: number
}

/** The characters in an SVG that no font has, for `effing render` to say so. */
export declare function missingInImage(image: Image, fonts: Fonts): Array<string>

/** The characters of a text that no font has, for `effing render` to say so. */
export declare function missingInText(context: Context, text: string): Array<string>

export declare function multiplyMatrix(context: Context, matrix: MatrixInit): void

/** RGBA that isn't premultiplied, transparent outside the canvas. */
export declare function readPixels(context: Context, x: number, y: number, width: number, height: number): Uint8ClampedArray

/**
 * Has `reset()` only note down what is drawn from then on, for an `Average` or until somebody needs
 * the pixels.
 */
export declare function record(context: Context): void

export declare function setMatrix(context: Context, matrix: MatrixInit): void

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

export interface TextProblem {
  /**
   * `overflow` when it sticks out of a box it is in, `clipped` when `overflow: hidden` cuts it
   * off, and `off-frame` when the edge of the canvas does.
   */
  kind: "overflow" | "clipped" | "off-frame"
  /** Where it sticks out furthest. */
  edge: "top" | "right" | "bottom" | "left"
  /** How far, in the pixels that the elements are laid out in. */
  px: number
}

/** The characters in an SVG whose font isn't loaded. */
export declare function unloadedInImage(image: Image, fonts: Fonts): Array<string>

/** The characters of a text whose font isn't loaded. */
export declare function unloadedInText(context: Context, text: string): Array<string>

/** Replaces what is on the canvas at `x`, `y`. */
export declare function writePixels(context: Context, data: Uint8ClampedArray, x: number, y: number, width: number, height: number): void
