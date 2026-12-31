import { Image, Scene } from "@effing/canvas-native";
import type { Fonts } from "../fonts.ts";
import { reportUnloaded } from "./check.ts";
import { flatten } from "./elements.ts";
import { jsx } from "./jsx-runtime.ts";
import type { CSSProperties } from "./types.ts";

const BLANK = Image.decode(
  Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1 1"/>'),
);

export interface FitTextOptions {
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

/** What `fonts.fitText` does. */
export function fitText(
  fonts: Fonts,
  text: string,
  options: FitTextOptions,
): number {
  const { minFontSize = 1, maxFontSize = 1000 } = options;
  let fits = Math.ceil(minFontSize);
  let tooLarge = Math.floor(maxFontSize) + 1;
  if (![fits, tooLarge].every(Number.isSafeInteger) || fits >= tooLarge) {
    throw new Error(
      `Can't pick a whole font size from ${minFontSize} to ${maxFontSize}`,
    );
  }

  // Also when there is nothing to pick from: it fails on a missing font.
  if (!fitsAt(fits, fonts, text, options)) return fits;

  while (tooLarge - fits > 1) {
    const size = Math.floor((fits + tooLarge) / 2);
    if (fitsAt(size, fonts, text, options)) fits = size;
    else tooLarge = size;
  }
  return fits;
}

/**
 * The same as `options.fonts.fitText(options.text, options)`.
 *
 * @deprecated Use `fonts.fitText`.
 */
export function findLargestUsableFontSize(
  options: FitTextOptions & { text: string; fonts: Fonts },
): number {
  return fitText(options.fonts, options.text, options);
}

function fitsAt(
  fontSize: number,
  fonts: Fonts,
  text: string,
  { style, maxWidth, maxHeight }: FitTextOptions,
): boolean {
  const { height, lines } = layOutText(
    fonts,
    text,
    { ...style, fontSize, width: maxWidth },
    [maxWidth, maxHeight],
  );
  return (
    height <= maxHeight &&
    // A word that is too long for its line sticks out of the box.
    lines.every(({ x, width }) => x >= 0 && x + width <= maxWidth)
  );
}

export interface MeasureTextOptions {
  /**
   * What the text looks like: `fontFamily`, `fontSize`, `fontWeight`,
   * `lineHeight`, `letterSpacing`, `textWrap` and so on. Leave out what is of
   * the box around it, such as `padding` and `display`.
   */
  style?: CSSProperties;
  /** How wide a line can be. When it is left out, the text doesn't wrap. */
  maxWidth?: number;
}

/** What `fonts.measureText` does. */
export function measureText(
  fonts: Fonts,
  text: string,
  options: MeasureTextOptions = {},
): { width: number; height: number } {
  const { style = {}, maxWidth: limit = NO_LIMIT } = options;
  const maxWidth = Math.floor(limit === Infinity ? NO_LIMIT : limit);
  if (!(maxWidth > 0)) {
    throw new Error(`Can't wrap text at a width of ${limit}`);
  }

  const layOutAt = (width: number) =>
    layOutText(fonts, text, { ...style, width }, [maxWidth, maxWidth]);

  const { height, lines } = layOutAt(maxWidth);
  const longest = Math.max(0, ...lines.map(({ width }) => width));
  let width = Math.ceil(longest);
  // More words fit beside each other in a box for a word that is too long.
  if (width > maxWidth) {
    return measureText(fonts, text, { style, maxWidth: width });
  }

  // Mostly right at once. But a line can need more than it is wide, for an
  // indent, or as letters end up closer together once it is known where it ends.
  while (width < maxWidth) {
    const narrower = layOutAt(width).lines;
    if (narrower.every(({ text }, i) => text === lines[i]?.text)) break;
    width++;
  }
  return { width, height: Math.ceil(height) };
}

/** Wider than a line of text gets, and still exact to a fraction of a pixel. */
const NO_LIMIT = 100_000;

/** How high the box of a text is, and where the lines in it are. */
function layOutText(
  fonts: Fonts,
  text: string,
  style: CSSProperties,
  viewport: [width: number, height: number],
) {
  const [element] = flatten(jsx("div", { style, children: text }));
  const scene = new Scene(JSON.stringify(element), ...viewport, fonts);
  reportUnloaded({ fonts }, () => scene.unloadedCharacters);
  // Any will do: the picture of an emoji is as large as the text, whatever it is.
  for (const emoji of scene.neededEmoji) scene.addEmoji(emoji, BLANK);
  scene.layOut();
  const [box, ...lines] = scene.boxes();
  return { height: box!.height, lines };
}
