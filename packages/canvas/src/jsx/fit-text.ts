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

export interface MeasureWrappedTextOptions {
  /**
   * What the text looks like: `fontFamily`, `fontSize`, `fontWeight`,
   * `lineHeight`, `letterSpacing`, `textWrap` and so on. It can also have styles
   * of the box around it, such as `padding`: those don't count. Don't use `vw`
   * and `vh`, as only `ctx.renderJsx` knows how large the canvas is.
   */
  style?: CSSProperties;
  /** How wide a line can be, in pixels. */
  maxWidth: number;
}

/** What `fonts.measureWrappedText` does. */
export function measureWrappedText(
  fonts: Fonts,
  text: string,
  { style = {}, maxWidth }: MeasureWrappedTextOptions,
): { width: number; height: number } {
  const limit = Math.floor(maxWidth);
  if (!Number.isSafeInteger(limit) || limit < 1) {
    throw new Error(`Can't wrap text at a width of ${maxWidth}`);
  }
  const look = textStyleOf(style);
  const layOutAt = (width: number, changes?: CSSProperties) => {
    const inBox = { ...look, ...changes, width };
    return wrapText(fonts, text, inBox, width, [limit, limit]);
  };

  // A word that is too long gets the room it needs, and then more words may fit
  // beside each other. There is no such room for an indent of 100%.
  let boxWidth = limit;
  let box = layOutAt(boxWidth);
  while (box.excess > 0) {
    const width = boxWidth + Math.ceil(box.excess);
    const wider = layOutAt(width);
    if (wider.excess >= box.excess) break;
    [boxWidth, box] = [width, wider];
  }

  // Justified lines are as wide as the box, whatever is in them.
  const { longest } = isJustified(look)
    ? layOutAt(boxWidth, { textAlign: "start", textAlignLast: "auto" })
    : box;

  // As wide as the longest line is mostly right at once. But a line can need
  // more, for an indent, or as letters end up closer together once it is known
  // where it ends.
  let width = Math.min(Math.ceil(longest), boxWidth);
  for (; width < boxWidth; width++) {
    const { texts, excess } = layOutAt(width);
    const wrapsTheSame = texts.every((text, i) => text === box.texts[i]);
    if (wrapsTheSame && excess <= box.excess) break;
  }
  return { width, height: Math.ceil(box.height) };
}

/** The styles that matter for how large a text is, without those of its box. */
function textStyleOf(style: CSSProperties): CSSProperties {
  const ofText =
    /^(--|direction|font|hyphen|letter|line|maxLines|overflow|tab|text|unicodeBidi|WebkitLine|white|word)/;
  return Object.fromEntries(
    Object.entries(style).filter(
      ([name, value]) =>
        ofText.test(name) ||
        // What `WebkitLineClamp` needs.
        name === "WebkitBoxOrient" ||
        (name === "display" && value === "-webkit-box"),
    ),
  );
}

const isJustified = ({ textAlign, textAlignLast }: CSSProperties) =>
  /justify/i.test(`${textAlign} ${textAlignLast}`);

/** The last line before the rest is cut off, or `NaN`. */
const clampOf = ({ lineClamp, WebkitLineClamp, maxLines }: CSSProperties) =>
  parseInt(`${lineClamp ?? WebkitLineClamp ?? maxLines}`);

/** The lines of a text in a box that is `width` wide, as `style` has it too. */
function wrapText(
  fonts: Fonts,
  text: string,
  style: CSSProperties,
  width: number,
  viewport: [width: number, height: number],
) {
  const { height, lines: boxes } = layOutText(fonts, text, style, viewport);
  // `display: -webkit-box` can have a box around the lines.
  const lines = boxes.filter(({ text }) => text !== undefined);
  const clamp = clampOf(style);
  let longest = 0;
  // How far lines reach past the end of the box. Past its start they only do on
  // purpose, with a negative indent.
  let excess = 0;
  for (const [i, line] of lines.entries()) {
    // Only the first line has the indent, which moves the tabs after it.
    const look = i ? { ...style, textIndent: 0 } : style;
    const spaces = hangingSpace(fonts, line, look, viewport);
    longest = Math.max(longest, line.width - spaces);
    // The ellipsis of a text that is cut off can stick out, as in Chrome, and
    // more room doesn't help.
    if (i + 1 === clamp) continue;
    const end =
      style.direction === "rtl" ? width - line.x : line.x + line.width;
    excess = Math.max(excess, end - spaces - width);
  }
  return {
    height,
    texts: lines.map(({ text }) => text),
    longest,
    // Layout is in steps of 1/64px: one is only rounding.
    excess: excess <= 1 / 64 ? 0 : excess,
  };
}

/**
 * How wide the spaces at the end of a line are. `white-space: pre-wrap` keeps
 * them, but they don't take room in the box.
 */
function hangingSpace(
  fonts: Fonts,
  { text = "", width }: { text?: string; width: number },
  style: CSSProperties,
  viewport: [width: number, height: number],
): number {
  const { whiteSpace, whiteSpaceCollapse } = style;
  if (/break-spaces/i.test(`${whiteSpace} ${whiteSpaceCollapse}`)) return 0;
  // Other spaces, such as a no-break space, do take room. The text of a line is
  // as it is seen: from right to left, it ends at the left.
  const atEnd = style.direction === "rtl" ? /^[ \t\u3000]+/ : /[ \t\u3000]+$/;
  const [spaces] = text.match(atEnd) ?? [];
  if (!spaces) return 0;
  const widthOf = (text: string) => {
    // A `display: -webkit-box` leaves out a text of only spaces.
    const look: CSSProperties = {
      ...style,
      display: "block",
      whiteSpace: "pre",
      textAlign: "start",
      textAlignLast: "auto",
    };
    return layOutText(fonts, text, look, viewport).lines[0]?.width ?? 0;
  };
  if (!spaces.includes("\t")) return widthOf(spaces);
  // How wide a tab is depends on what is before it. Text from right to left isn't
  // in the order of the tabs, so rather too much room than too little there.
  const rest = text.replace(atEnd, "");
  if (style.direction === "rtl" && rest.includes("\t")) return 0;
  return Math.max(0, width - widthOf(rest));
}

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
