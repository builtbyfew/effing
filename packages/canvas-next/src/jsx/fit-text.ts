import { Scene } from "@effing/canvas-native";
import type { Fonts } from "@effing/canvas-native";
import type { CSSProperties } from "react";
import { flatten } from "./elements.ts";
import type { PlainElement } from "./elements.ts";

export interface FitTextOptions {
  text: string;
  fonts: Fonts;
  /**
   * What the text looks like, but for its size: `fontFamily`, `fontWeight`,
   * `lineHeight`, `letterSpacing` and so on. With a `whiteSpace` of `nowrap`
   * it has to fit on one line.
   */
  style?: Omit<CSSProperties, "fontSize">;
  maxWidth: number;
  maxHeight: number;
  /** 1 when it is left out. */
  minFontSize?: number;
  /** 1000 when it is left out. */
  maxFontSize?: number;
}

/**
 * The largest font size, in whole pixels, at which a text fits in a box. Gives
 * `minFontSize` when it doesn't fit at that size either.
 */
export function findLargestUsableFontSize(options: FitTextOptions): number {
  const { minFontSize = 1, maxFontSize = 1000 } = options;
  let fits = Math.ceil(minFontSize);
  let tooLarge = Math.floor(maxFontSize) + 1;

  while (tooLarge - fits > 1) {
    const size = Math.floor((fits + tooLarge) / 2);
    if (fitsAt(size, options)) fits = size;
    else tooLarge = size;
  }
  return fits;
}

function fitsAt(
  fontSize: number,
  { text, fonts, style, maxWidth, maxHeight }: FitTextOptions,
): boolean {
  const element: PlainElement = {
    tag: "div",
    style: { ...(style as PlainElement["style"]), fontSize, width: maxWidth },
    children: flatten(text),
  };
  const scene = new Scene(JSON.stringify(element), maxWidth, maxHeight, fonts);
  scene.layOut();
  const [box, ...lines] = scene.boxes();
  return (
    box!.height <= maxHeight &&
    // A word that is too long for its line sticks out of the box.
    lines.every(({ x, width }) => x >= 0 && x + width <= maxWidth)
  );
}
