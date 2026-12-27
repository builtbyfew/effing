import { Fonts } from "@effing/canvas-native";
import { read } from "./read.ts";
import type { FileSource } from "./read.ts";

/** What an `@font-face` rule says of a font file. */
export interface FontSource {
  /** The name that `font-family` and `ctx.font` know it by. */
  family: string;
  /** A TTF, OTF, WOFF or WOFF2 file. */
  src: FileSource;
  /**
   * The weight it is for, or two for a range: `"100 900"`. The weights that
   * the file has when it is left out.
   */
  weight?: number | string;
  /** `italic`, say. The style that the file has when it is left out. */
  style?: string;
  /** The characters to use it for, as `U+0-FF, U+131`. All when left out. */
  unicodeRange?: string;
}

/**
 * Loads fonts to give to `createCanvas`. Load them once, and use them for
 * every canvas: they remember the text that was laid out in them.
 *
 * @example
 * ```ts
 * const fonts = await loadFonts([
 *   { family: "Inter", src: "https://example.com/inter.woff2" },
 *   { family: "Inter", src: "./inter-bold.ttf", weight: 700 },
 * ]);
 * const canvas = createCanvas(1080, 1080, { fonts });
 * ```
 */
export async function loadFonts(sources: FontSource[]): Promise<Fonts> {
  const files = await Promise.all(sources.map(({ src }) => read(src)));
  const fonts = new Fonts();

  sources.forEach(({ family, weight, style, unicodeRange }, i) => {
    const data = files[i]!;
    fonts.add({
      family,
      data,
      weight: weight?.toString(),
      style,
      unicodeRange,
    });
  });
  return fonts;
}
