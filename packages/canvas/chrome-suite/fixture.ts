import { readFileSync } from "node:fs";
import type { ReactElement } from "react";
import type { FontFace } from "./fonts.ts";
import { SANS_FACES } from "./fonts.ts";

/** What every fixture says. */
interface FixtureBase {
  /** Unique in its group; also the name of its reference picture. */
  name: string;
  width: number;
  height: number;
  /** The fonts it can use. A page has their families as its font, in order. */
  fonts: FontFace[];
}

/** JSX, drawn as Chrome draws the same markup on a page without margins. */
export interface PageFixture extends FixtureBase {
  kind: "page";
  element: ReactElement;
  /**
   * The 4x4 matrix the context has while it is drawn, in `DOMMatrix` order
   * (m11 to m44).
   */
  matrix?: number[];
  /** Whether its styles have depth, which Chrome draws as it does a matrix. */
  is3d?: boolean;
}

/** Direct drawing, compared with Chrome's own `<canvas>`. */
export interface CanvasFixture extends FixtureBase {
  kind: "canvas";
  /**
   * Runs in the page as well as here, from its source text: it can only use
   * its arguments and what every JavaScript engine has.
   */
  draw: (ctx: CanvasRenderingContext2D, env: DrawEnv) => void | Promise<void>;
}

/** What a `draw` needs besides the context. */
export interface DrawEnv {
  width: number;
  height: number;
  images: typeof IMAGES;
  loadImage(src: string): Promise<CanvasImageSource & { width: number }>;
  createCanvas(width: number, height: number): HTMLCanvasElement;
  Path2D: typeof Path2D;
  DOMMatrix: typeof DOMMatrix;
}

/**
 * Something that moves by equal steps, each a fraction of a pixel. Chrome
 * isn't the reference here: it moves text down by whole pixels, which jitters. The
 * centre of what is drawn must have moved by `frame` times `step`.
 */
export interface MotionFixture extends FixtureBase {
  kind: "motion";
  frames: number;
  step: { x: number; y: number };
  at(frame: number): ReactElement | CanvasFixture["draw"];
}

/** Something that must fail, with a message that matches. */
export interface ErrorFixture extends FixtureBase {
  kind: "error";
  drawn: ReactElement | CanvasFixture["draw"];
  message: RegExp;
}

export type Fixture =
  PageFixture | CanvasFixture | MotionFixture | ErrorFixture;

export interface FixtureGroup {
  name: string;
  fixtures: Fixture[];
}

const asset = (file: string, type: string) =>
  `data:${type};base64,${readFileSync(new URL(`./assets/${file}`, import.meta.url)).toString("base64")}`;

/** The pictures fixtures draw, as data URLs. Made by `assets/make.py`. */
export const IMAGES = {
  /** 240x160, opaque, with different corners. */
  photo: asset("photo.jpg", "image/jpeg"),
  /** The photo stored on its side, with an EXIF orientation that rights it. */
  rotated: asset("rotated.jpg", "image/jpeg"),
  /** 120x120, a ring with soft edges on nothing. */
  ring: asset("ring.png", "image/png"),
  /** The ring as WebP, lossless. */
  webp: asset("ring.webp", "image/webp"),
  /** 4x4 pixels of plain colour, to be scaled up. */
  pixels: asset("pixels.png", "image/png"),
  /** 320x240 of small bricks and thin lines, to be scaled down. */
  wall: asset("wall.png", "image/png"),
  /** An SVG file of 100x60. */
  logo: asset("logo.svg", "image/svg+xml"),
};

type Size = [width: number, height: number];

export function page(
  name: string,
  [width, height]: Size,
  element: ReactElement,
  options: { fonts?: FontFace[]; matrix?: number[] } = {},
): PageFixture {
  return {
    kind: "page",
    name,
    width,
    height,
    fonts: SANS_FACES,
    element,
    ...options,
  };
}

export function drawing(
  name: string,
  [width, height]: Size,
  draw: CanvasFixture["draw"],
  fonts: FontFace[] = SANS_FACES,
): CanvasFixture {
  return { kind: "canvas", name, width, height, fonts, draw };
}

export function motion(
  name: string,
  [width, height]: Size,
  step: { x: number; y: number },
  at: MotionFixture["at"],
): MotionFixture {
  return {
    kind: "motion",
    name,
    width,
    height,
    fonts: SANS_FACES,
    step,
    at,
    frames: 9,
  };
}

export function failing(
  name: string,
  drawn: ErrorFixture["drawn"],
  message: RegExp,
): ErrorFixture {
  return {
    kind: "error",
    name,
    width: 200,
    height: 60,
    fonts: SANS_FACES,
    drawn,
    message,
  };
}

/** The file name of a fixture's reference picture, without its extension. */
export const slugOf = (name: string) =>
  name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
