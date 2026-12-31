import * as native from "@effing/canvas-native";
import { fitText, measureWrappedText } from "./jsx/fit-text.ts";
import type {
  FitTextOptions,
  MeasureWrappedTextOptions,
} from "./jsx/fit-text.ts";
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
  /**
   * The characters to use it for, as `U+0-FF, U+131`. All when left out. As in
   * a browser, a font with a range is only fetched once a text needs it, and
   * is a normal one of weight 400 unless it says otherwise. The first font is
   * always fetched, and bytes are there already.
   */
  unicodeRange?: string;
}

/** Fonts to draw with, from `loadFonts`. */
export class Fonts extends native.Fonts {
  readonly #places: (FileSource | undefined)[];
  readonly #loading = new Map<number, Promise<void>>();

  /** `files` has nothing for the fonts that are only fetched when needed. */
  constructor(
    sources: FontSource[] = [],
    files: (Uint8Array | undefined)[] = [],
  ) {
    super(
      sources.map(({ family, weight, style, unicodeRange }, i) => ({
        family,
        weight: weight?.toString(),
        style,
        unicodeRange,
        data: files[i],
      })),
    );
    this.#places = sources.map(({ src }, i) => (files[i] ? undefined : src));
  }

  /**
   * Fetches the fonts, of every weight and style, with a `unicodeRange` that has
   * a character of `text`, in upper or lower case, or the space, which sets the
   * height of a line.
   *
   * `ctx.renderJsx` fetches what it draws with by itself. `fitText`,
   * `measureWrappedText`, `ctx.fillText`, `ctx.measureText` and `ctx.drawImage` with an
   * SVG can't wait, so do it before those for a text that can have any character. It
   * fetches nothing when there is nothing to fetch.
   *
   * @example
   * ```ts
   * await fonts.load(title);
   * const { width } = ctx.measureText(title);
   * ```
   */
  async load(text: string): Promise<void> {
    await this.fetch(native.fontsNeededFor(this, text));
  }

  /**
   * The largest font size, in whole pixels, at which a text fits in a box. Gives
   * the smallest one allowed when it doesn't fit at that size either. An emoji
   * that no font has counts as the picture that `ctx.renderJsx` draws for it.
   *
   * @example
   * ```ts
   * await fonts.load(title);
   * const fontSize = fonts.fitText(title, {
   *   style: { fontFamily: "Inter", fontWeight: 700 },
   *   maxWidth: 900,
   *   maxHeight: 300,
   * });
   * ```
   */
  fitText(text: string, options: FitTextOptions): number {
    return fitText(this, text, options);
  }

  /**
   * How wide and high a text is that wraps at `maxWidth`, in whole pixels. A box
   * of that width fits closely around the lines, and they wrap the same in it. In
   * CSS alone it stays as wide as it may be once its text wraps. When a word is
   * wider than `maxWidth`, the text wraps at the width of that word.
   *
   * @example
   * ```tsx
   * await fonts.load(caption);
   * const style: CSSProperties = {
   *   fontFamily: "Inter",
   *   fontSize: 64,
   *   textAlign: "center",
   *   textWrap: "balance",
   * };
   * const { width } = fonts.measureWrappedText(caption, { style, maxWidth: 800 });
   * await ctx.renderJsx(
   *   <div style={{ ...style, width, padding: 24, background: "white" }}>
   *     {caption}
   *   </div>,
   * );
   * ```
   */
  measureWrappedText(
    text: string,
    options: MeasureWrappedTextOptions,
  ): { width: number; height: number } {
    return measureWrappedText(this, text, options);
  }

  /** @internal Fetches those at these places in the list, once each. */
  async fetch(fonts: number[]): Promise<void> {
    await Promise.all(fonts.map((font) => this.#fetchOnce(font)));
  }

  #fetchOnce(font: number): Promise<void> {
    const known = this.#loading.get(font);
    if (known) return known;

    const loading = read(this.#places[font]!).then((file) =>
      native.addFontFile(this, font, file),
    );
    this.#loading.set(font, loading);
    // Another try may do better.
    loading.catch(() => this.#loading.delete(font));
    return loading;
  }
}

/**
 * Loads fonts to give to `createCanvas`. Load them once, and use them for
 * every canvas: they remember the text that was laid out in them.
 *
 * One with a `unicodeRange` is only fetched once a text needs it, unless it is
 * the first.
 *
 * @example
 * ```ts
 * const fonts = await loadFonts([
 *   { family: "Inter", src: "https://example.com/inter.woff2" },
 *   { family: "Inter", src: "./inter-bold.ttf", weight: 700 },
 *   {
 *     family: "Noto Sans Arabic",
 *     src: "https://example.com/noto-sans-arabic.woff2",
 *     unicodeRange: "U+600-6FF",
 *   },
 * ]);
 * const canvas = createCanvas(1080, 1080, { fonts });
 * ```
 */
export async function loadFonts(sources: FontSource[]): Promise<Fonts> {
  const files = sources.map(({ src, unicodeRange }, i) =>
    // The first is what text falls back on, and bytes are there already.
    i > 0 && unicodeRange && isPlace(src) ? undefined : read(src),
  );
  return new Fonts(sources, await Promise.all(files));
}

function isPlace(src: FileSource): src is string | URL {
  return typeof src === "string" || src instanceof URL;
}
