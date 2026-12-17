// Native paragraph layout through @effing/skia's `Paragraph`: Skia breaks,
// shapes and paints the text in one place, instead of this package measuring
// it word by word across the native boundary. The paragraph follows the CSS
// line model (every line box exactly `lineHeight` tall, baseline placed by
// half-leading from the font's hhea metrics) and paints unhinted, unsnapped
// glyphs.

import { Paragraph } from "@effing/skia/extensions";
import type {
  ParagraphLine,
  ParagraphPlaceholder,
  ParagraphStyle,
} from "@effing/skia/extensions";

import type { ComputedStyle } from "../style/compute.ts";
import { DEFAULT_FONT_FAMILY } from "../style/compute.ts";
import { isEmoji } from "../language.ts";
import {
  measureTrimMetrics,
  quoteFontFamilies,
  toFontStyle,
  toWeight,
} from "./measure.ts";
import type { PlacedEmoji, TextLayoutResult, TextSegment } from "./index.ts";

export type NativeParagraph = Paragraph;

const TEXT_ALIGNS = new Set([
  "left",
  "right",
  "center",
  "justify",
  "start",
  "end",
]);

function toTextAlign(
  textAlign: string | undefined,
): ParagraphStyle["textAlign"] {
  return textAlign !== undefined && TEXT_ALIGNS.has(textAlign)
    ? (textAlign as ParagraphStyle["textAlign"])
    : "left";
}

/** CSS `word-break`, as the paragraph's `wordBreak`. */
function toWordBreak(style: ComputedStyle): ParagraphStyle["wordBreak"] {
  const { wordBreak } = style;
  return wordBreak === "break-all" || wordBreak === "keep-all"
    ? wordBreak
    : "normal";
}

/**
 * CSS `overflow-wrap`, as the paragraph's `overflowWrap`. The deprecated
 * `word-break: break-word` is `overflow-wrap: anywhere`, which breaks an
 * overlong word as `break-word` does (it only adds to min-content). The
 * legacy `word-wrap` arrives as `overflowWrap` (see `expandStyle`).
 */
function toOverflowWrap(style: ComputedStyle): ParagraphStyle["overflowWrap"] {
  const { overflowWrap, wordBreak } = style;
  return overflowWrap === "break-word" ||
    overflowWrap === "anywhere" ||
    wordBreak === "break-word"
    ? "break-word"
    : "normal";
}

// Skia treats a width of 0 as unbounded; a box with no room wraps at every
// opportunity instead.
const MIN_WIDTH = 0.01;

// A paragraph needs a font size > 0. CSS draws `font-size: 0` text as
// nothing, in line boxes of no height under `line-height: normal`.
const MIN_FONT_SIZE = 1e-3;

/**
 * Where an emoji drawn as an image sits on its line: its bottom 0.1em below
 * the baseline, as CSS `vertical-align: -0.1em`. That's where Chrome draws an
 * emoji glyph (Apple Color Emoji's 🌍 ink spans 0.115em below the baseline to
 * 0.865em above it, at any line height), and what twemoji's own stylesheet
 * gives its images.
 */
const EMOJI_DROP = 0.1;

// A paragraph's native memory (some 20 KB) is released by a finalizer, and
// Node only runs finalizers on a later turn of the event loop. A frame loop
// that awaits nothing but microtasks never gets there, and would grow by every
// paragraph it has built. So they are counted per turn, and a render that
// finds too many outstanding yields one turn itself.
const MAX_PENDING_PARAGRAPHS = 2000;
let pendingParagraphs = 0;
let turnWatched = false;

function countParagraph(): void {
  pendingParagraphs++;
  if (turnWatched) return;
  turnWatched = true;
  // Runs once the event loop turns, by whoever's doing.
  setImmediate(() => {
    pendingParagraphs = 0;
    turnWatched = false;
  });
}

/**
 * How wide a run of spaces and tabs is in a line's font, laid out alone: the
 * room it takes at the end of a line that keeps it (under `pre` and
 * `pre-wrap`). The shaper gives a tab a space's width wherever it is.
 */
export function whiteSpaceWidth(segment: TextSegment, run: string): number {
  const paragraph = new Paragraph([run], {
    fontFamily: quoteFontFamilies(segment.fontFamily),
    fontSize: segment.fontSize,
    fontWeight: toWeight(segment.fontWeight),
    fontStyle: toFontStyle(segment.fontStyle),
    letterSpacing: segment.letterSpacing,
    noWrap: true,
    keepTrailingWhitespace: true,
    engine: "shaper",
  });
  countParagraph();
  return paragraph.layout(MIN_WIDTH).lines[0]?.width ?? 0;
}

/**
 * Give Node a turn of the event loop to release the paragraphs built so far,
 * if enough have piled up since the last one.
 */
export async function releaseParagraphs(): Promise<void> {
  if (pendingParagraphs < MAX_PENDING_PARAGRAPHS) return;
  await new Promise<void>((resolve) => setImmediate(resolve));
}

/**
 * A line box's height, the baseline in it, and the font's ascent and descent
 * it's built from, in px.
 */
type LineBox = {
  lineHeight: number;
  baseline: number;
  ascent: number;
  descent: number;
};

/**
 * A line box, as the paragraph lays it out by Chrome's half-leading (Blink's
 * `CalculateLeadingSpace`): the ascent and descent rounded to whole pixels,
 * and the half of the leading above them floored to whole pixels, after
 * halving it in Chrome's 1/64px layout units. For Liberation Sans at 20px in a
 * 30px line, the baseline is at 22px; in a `normal` one, 23px tall, at 18px.
 *
 * @param lineHeight - The line height in px, as the paragraph reports it
 *   (rounded to 1/64px)
 * @param ascent - The font's hhea ascent in px
 * @param descent - Its hhea descent in px, positive below the baseline
 */
function halfLeadingLineBox(
  lineHeight: number,
  ascent: number,
  descent: number,
): LineBox {
  const a = Math.round(ascent);
  const d = Math.round(descent);
  const leading = (lineHeight - a - d) * 64;
  return {
    lineHeight,
    baseline: a + Math.floor(Math.trunc(leading / 2) / 64),
    ascent: a,
    descent: d,
  };
}

const graphemeSegmenter = new Intl.Segmenter(undefined, {
  granularity: "grapheme",
});

/**
 * The text as a paragraph's content, with every emoji grapheme an inline
 * placeholder for its image.
 */
type Content = {
  items: (string | ParagraphPlaceholder)[];
  /** The emoji, in the order of their placeholders. */
  emoji: string[];
  /**
   * Maps a UTF-16 index in the paragraph's text, where a placeholder counts
   * as one unit, to one in `text`; undefined when they're the same.
   */
  toTextIndex?: (index: number) => number;
};

function splitEmoji(
  text: string,
  fontSize: number,
  letterSpacing: number,
): Content {
  const items: (string | ParagraphPlaceholder)[] = [];
  const emoji: string[] = [];
  // Paragraph index → text index, at the start of each emoji and after it.
  const marks: [number, number][] = [];
  let run = "";
  let paragraphIndex = 0;
  let textIndex = 0;
  for (const { segment } of graphemeSegmenter.segment(text)) {
    if (!isEmoji(segment)) {
      run += segment;
      paragraphIndex += segment.length;
      textIndex += segment.length;
      continue;
    }
    if (run) items.push(run);
    run = "";
    items.push({
      // Letter spacing follows every character, an emoji too, but a
      // paragraph doesn't add it to a placeholder.
      width: Math.max(0, fontSize + letterSpacing),
      height: fontSize,
      verticalAlign: "baseline",
      baselineOffset: fontSize * (1 - EMOJI_DROP),
      // Lines break around it as around an emoji, not an inline-block: it
      // stays with the punctuation next to it, so "Hi 🎉! ok" breaks as
      // "Hi | 🎉! | ok" and "(🎉)" stays whole, as in browsers.
      lineBreak: "emoji",
    });
    emoji.push(segment);
    marks.push([paragraphIndex, textIndex]);
    paragraphIndex += 1;
    textIndex += segment.length;
    marks.push([paragraphIndex, textIndex]);
  }
  if (run) items.push(run);
  if (emoji.length === 0) return { items: [text], emoji };
  return {
    items,
    emoji,
    toTextIndex: (index) => {
      // The last mark at or before `index`; text runs map one to one.
      let mark: [number, number] = [0, 0];
      for (const m of marks) {
        if (m[0] > index) break;
        mark = m;
      }
      return mark[1] + (index - mark[0]);
    },
  };
}

/**
 * Lay out already-transformed text natively: one segment per line, CSS
 * half-leading line boxes from the font's hhea metrics (Chrome's for
 * `line-height: normal`), an ellipsis for nowrap + text-overflow and for
 * line-clamp, and text-box-trim.
 *
 * @param lineHeight - Line box height in px, or undefined for `normal`
 * @param emojiEnabled - Whether emoji are drawn as images, each in an inline
 *   box of its own
 */
export function layoutTextNative(
  text: string,
  style: ComputedStyle,
  maxWidth: number,
  lineHeight: number | undefined,
  emojiEnabled?: boolean,
): TextLayoutResult {
  const styledFontSize = style.fontSize ?? 16;
  const fontSize = Number.isFinite(styledFontSize)
    ? Math.max(styledFontSize, MIN_FONT_SIZE)
    : 16;
  const fontFamily = style.fontFamily ?? DEFAULT_FONT_FAMILY;
  const fontWeight = style.fontWeight ?? 400;
  const fontStyle = style.fontStyle ?? "normal";
  const letterSpacing =
    typeof style.letterSpacing === "number" &&
    Number.isFinite(style.letterSpacing)
      ? style.letterSpacing
      : 0;
  const whiteSpace = style.whiteSpace ?? "normal";
  const noWrap = whiteSpace === "nowrap" || whiteSpace === "pre";
  const lineClamp =
    style.lineClamp && style.lineClamp >= 1
      ? Math.floor(style.lineClamp)
      : undefined;
  const ellipsis =
    lineClamp !== undefined || (noWrap && style.textOverflow === "ellipsis")
      ? "…"
      : undefined;
  const width = maxWidth > 0 ? maxWidth : MIN_WIDTH;

  const content = emojiEnabled
    ? splitEmoji(text, fontSize, letterSpacing)
    : { items: [text], emoji: [] };

  // The shaper keeps its own cache of shaped lines, so building a paragraph
  // for text it has seen (the next frame of a video, or Yoga measuring a node
  // again) is cheap.
  const paragraph = new Paragraph(content.items, {
    fontFamily: quoteFontFamilies(fontFamily),
    fontSize,
    fontWeight: toWeight(fontWeight),
    fontStyle: toFontStyle(fontStyle),
    letterSpacing,
    // Undefined for `normal`, which the paragraph sizes as Chrome does.
    lineHeight,
    textAlign: toTextAlign(style.textAlign),
    noWrap,
    maxLines: lineClamp,
    ellipsis,
    // `pre` and `pre-wrap` keep the spaces before a line break in the line.
    keepTrailingWhitespace: whiteSpace === "pre" || whiteSpace === "pre-wrap",
    wordBreak: toWordBreak(style),
    overflowWrap: toOverflowWrap(style),
    // Laid out with the Blink-style shaper canvas text uses, as Chrome's
    // inline layout shapes it, rather than SkParagraph.
    engine: "shaper",
  });
  countParagraph();
  const layout = paragraph.layout(width);

  // The paragraph places each baseline by Chrome's half-leading in its line
  // box, a normal one too.
  const box = halfLeadingLineBox(
    layout.lineHeight,
    layout.ascent,
    layout.descent,
  );

  // An empty paragraph has no lines, where CSS keeps one empty line box.
  const lines: ParagraphLine[] =
    layout.lines.length > 0
      ? layout.lines
      : [
          {
            left: 0,
            width: 0,
            baseline: box.baseline,
            startIndex: 0,
            endIndex: 0,
            hardBreak: true,
          },
        ];
  const toTextIndex = content.toTextIndex ?? ((index: number) => index);
  // A line cut short by the ellipsis ends in it: what's before it may be
  // spaces that, kept in the line, show in its middle. Text that doesn't wrap
  // cuts every line too long for the box; text that wraps, only the last
  // line clamped. Ending on a line break, a line is only cut by a clamp, and
  // only when more text follows it. Not caught: a line of blanks the
  // ellipsis follows in a box narrower than them, and right-to-left lines.
  const lineText = (line: ParagraphLine, i: number) => {
    const end = toTextIndex(line.endIndex);
    const last = i === lines.length - 1;
    const cut =
      ellipsis !== undefined &&
      (text[end] === "\n"
        ? last && end + 1 < text.length
        : end < text.length && (noWrap || last));
    return (
      text.slice(toTextIndex(line.startIndex), end) + (cut ? ellipsis : "")
    );
  };
  const segments: TextSegment[] = lines.map((line, i) => ({
    text: lineText(line, i),
    x: line.left,
    y: line.baseline,
    width: line.width,
    height: layout.lineHeight,
    fontSize,
    fontFamily,
    fontWeight,
    fontStyle,
    color: style.color ?? "black",
    ascent: layout.ascent,
    descent: layout.descent,
    textDecoration: style.textDecoration,
    letterSpacing,
    lineIndex: i,
  }));

  const emoji: PlacedEmoji[] = [];
  layout.placeholders.forEach((placed, i) => {
    // A placeholder that line-clamp or an ellipsis cut off has no box.
    if (!placed) return;
    emoji.push({
      grapheme: content.emoji[i]!,
      x: placed.x,
      y: placed.y,
      size: fontSize,
      baseline: lines[placed.line]!.baseline,
    });
  });

  // Normal line boxes are whole pixels tall; text of no font size, laid out
  // at MIN_FONT_SIZE, has them of no height, as in CSS.
  let height = lines.length * layout.lineHeight;

  let paragraphOffsetY = 0;
  const textBoxTrim = style.textBoxTrim;
  if (textBoxTrim && textBoxTrim !== "none") {
    const trim = measureTrimMetrics(
      fontSize,
      fontFamily,
      fontWeight,
      fontStyle,
      box,
      style.textBoxEdge ?? "text",
    );
    if (textBoxTrim === "trim-start" || textBoxTrim === "trim-both") {
      for (const seg of segments) seg.y -= trim.overTrim;
      for (const e of emoji) {
        e.y -= trim.overTrim;
        e.baseline -= trim.overTrim;
      }
      height -= trim.overTrim;
      paragraphOffsetY -= trim.overTrim;
    }
    if (textBoxTrim === "trim-end" || textBoxTrim === "trim-both") {
      height -= trim.underTrim;
    }
  }

  return {
    segments,
    width: segments.reduce((w, s) => Math.max(w, s.width), 0),
    height,
    maxContentWidth: layout.maxIntrinsicWidth,
    minContentWidth: layout.minIntrinsicWidth,
    paragraph,
    paragraphOffsetY,
    emoji,
  };
}
