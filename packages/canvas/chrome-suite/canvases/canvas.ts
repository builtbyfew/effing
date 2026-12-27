import type { ReactElement } from "react";
import type { Layout, PictureDifference } from "../compare.ts";
import type { DrawEnv } from "../fixture.ts";
import type { FontFace } from "../fonts.ts";

/** A canvas of one size with one set of fonts, to draw a fixture on. */
export interface Drawing {
  ctx: CanvasRenderingContext2D;
  /** What a `draw` gets, but for what the fixture itself says. */
  env: Pick<DrawEnv, "loadImage" | "createCanvas" | "Path2D" | "DOMMatrix">;
  /**
   * Lays JSX out on the whole canvas, in its fonts, and draws it under the
   * matrix of `ctx`, which can be a 4x4 one with perspective.
   */
  render(element: ReactElement): Promise<void>;
  /** Where that puts everything, for a canvas that can say. */
  measure?(element: ReactElement): Promise<Layout>;
  /** What is drawn, as RGBA that isn't premultiplied. */
  pixels(): Uint8ClampedArray;
}

/** A difference from Chrome that is accepted, for now or for good. */
export interface KnownDifference {
  why: string;
  /**
   * How far off the picture may be. Left out for a fixture that isn't
   * compared: one that throws, or is judged in another way.
   */
  picture?: PictureDifference;
  /** Set when boxes or lines may be elsewhere too. */
  layout?: true;
}

/** A canvas that the suite can judge: the default export of its module. */
export interface CanvasUnderTest {
  name: string;
  /** The families of `fonts`, in order, are the font of JSX that names none. */
  start(width: number, height: number, fonts: FontFace[]): Promise<Drawing>;
  /**
   * What it does differently, by `group / fixture`. An entry that is no longer
   * true fails the suite, so that the list only shrinks.
   */
  known?: Record<string, KnownDifference>;
}
