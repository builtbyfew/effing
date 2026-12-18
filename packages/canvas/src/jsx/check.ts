import type { SKRSContext2D } from "@effing/skia";
import type { TextLayoutResult, TextSegment } from "./text/index.ts";
import { whiteSpaceWidth } from "./text/native.ts";

/**
 * Where `effing render` listens for the text a render draws: a function on
 * `globalThis` under this symbol that returns the listener of the check the
 * current render runs in, if any (so renders outside a check skip the work).
 * A symbol from the global registry, so that every copy of this package
 * reports to the same place. This is a private protocol between
 * `@effing/canvas` and `@effing/dev`, not public API.
 */
const CHECK_LISTENER = Symbol.for("effing.canvas.check");

/** How a text is placed in a render, as `effing render` checks it. */
export type CheckedText = {
  /** The drawn node's path from the root, e.g. `div[0]>div[1]>text[0]`. */
  path: string;
  /** The text, as written (before white space collapses). */
  text: string;
  /**
   * `hidden` when no more than the tolerance (a pixel) of it shows inside
   * the frame and its clips: its one problem then says where.
   */
  status: "clean" | "problem" | "hidden";
  /** What's wrong with it, when `status` isn't `clean`. */
  problems: TextProblem[];
};

export type TextProblem = {
  /**
   * `overflow`: past the content box it's laid out in; `clipped`: cut off by
   * an `overflow: hidden` box; `off-frame`: past the edge of the canvas.
   */
  kind: "overflow" | "clipped" | "off-frame";
  /** The edge it runs furthest past. */
  edge: "top" | "right" | "bottom" | "left";
  /**
   * How far, in layout pixels: the CSS pixels of the root the render was laid
   * out in (a `transform: scale()` scales them).
   */
  px: number;
};

/**
 * Hears the texts of a render, and the canvas it drew them on: an annie draws
 * each frame on a canvas of its own, which tells its renders apart by frame.
 */
export type CheckListener = (texts: CheckedText[], canvas: object) => void;

/** Per-render state of a check: what the draw phase found, and where. */
export type CheckState = {
  texts: CheckedText[];
  /** The `overflow: hidden` boxes the drawing is in, in canvas pixels. */
  clips: Rect[];
  /**
   * Where the drawing must stay, in canvas pixels: the content boxes of the
   * elements it's in, intersected, up to the nearest one that's moved out of
   * its place on purpose (positioned absolutely, offset, pulled by a negative
   * margin or transformed), which may stick out of its parent.
   */
  box: Rect | undefined;
  /** The path of the node being drawn. */
  path: string[];
  /** The opacity it's drawn at, its ancestors' included. */
  opacity: number;
  /** Canvas pixels per layout pixel, as the render started (HiDPI scale). */
  unit: number;
};

export type Rect = { x0: number; y0: number; x1: number; y1: number };

/**
 * Problems up to this many layout pixels (as reported, rounded to whole
 * pixels) are rounding, not bugs.
 */
const TOLERANCE = 1;

/** Opacity below this rounds to nothing in 8-bit colour. */
const INVISIBLE = 0.5 / 255;

/** The listener of the check this render runs in, if any. */
export function checkListener(): CheckListener | undefined {
  const current = (globalThis as Record<symbol, unknown>)[CHECK_LISTENER];
  if (typeof current !== "function") return undefined;
  const listener: unknown = current();
  return typeof listener === "function"
    ? (listener as CheckListener)
    : undefined;
}

/** A fresh check state for a render on `ctx`. */
export function checkState(ctx: SKRSContext2D): CheckState {
  const m = ctx.getTransform();
  const unit = Math.sqrt(Math.abs(m.a * m.d - m.b * m.c));
  return {
    texts: [],
    clips: [],
    box: undefined,
    path: [],
    opacity: 1,
    unit: unit > 0 && Number.isFinite(unit) ? unit : 1,
  };
}

/** The canvas-pixel bounds of a rectangle drawn at the current transform. */
export function deviceRect(
  ctx: SKRSContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
): Rect {
  const m = ctx.getTransform();
  const corners = [
    [x, y],
    [x + width, y],
    [x, y + height],
    [x + width, y + height],
  ].map(([cx, cy]) => [
    m.a * cx! + m.c * cy! + m.e,
    m.b * cx! + m.d * cy! + m.f,
  ]);
  const xs = corners.map((c) => c[0]!);
  const ys = corners.map((c) => c[1]!);
  return {
    x0: Math.min(...xs),
    y0: Math.min(...ys),
    x1: Math.max(...xs),
    y1: Math.max(...ys),
  };
}

/**
 * The edge where `inner` runs furthest past `outer`, in layout pixels, if it
 * does by more than the tolerance.
 */
function overhang(
  inner: Rect,
  outer: Rect,
  unit: number,
  tolerance = TOLERANCE,
): Omit<TextProblem, "kind"> | null {
  const edges = [
    { edge: "top", px: outer.y0 - inner.y0 },
    { edge: "right", px: inner.x1 - outer.x1 },
    { edge: "bottom", px: inner.y1 - outer.y1 },
    { edge: "left", px: outer.x0 - inner.x0 },
  ] as const;
  const worst = edges.reduce((a, b) => (b.px > a.px ? b : a));
  const px = worst.px / unit;
  if (px <= tolerance || Math.round(px) <= tolerance) return null;
  return { edge: worst.edge, px: Math.round(px) };
}

/**
 * How far a line's letters reach from its left edge. A line that keeps its
 * trailing spaces and tabs (under `pre` and `pre-wrap`) counts them in its
 * width; and the shaper adds letter spacing after every letter, the last one
 * too, on the right. Both are blank space, which counts only where a
 * decoration is drawn along it; with negative spacing, the last letter
 * reaches past the width by as much. A line cut short ends in its ellipsis,
 * which gets no letter spacing. Lines of cursive scripts such as Arabic get
 * none either, and a right-to-left line cut short isn't flagged as cut; with
 * positive spacing such lines are taken a spacing short.
 */
function inkWidth(segment: TextSegment): number {
  const { width, letterSpacing, textDecoration } = segment;
  if (segment.ellipsized) return width;
  const decorated =
    textDecoration !== undefined &&
    /underline|overline|line-through/.test(textDecoration);
  if (decorated) return Math.max(width, width - letterSpacing);
  const blank = /[ \t]+$/.exec(segment.text)?.[0];
  const trailing = blank ? whiteSpaceWidth(segment, blank) : 0;
  return Math.max(0, width - trailing - letterSpacing);
}

/** Whether a rectangle is no more than the tolerance wide or high. */
function thin(rect: Rect, unit: number): boolean {
  return (
    rect.x1 - rect.x0 <= TOLERANCE * unit ||
    rect.y1 - rect.y0 <= TOLERANCE * unit
  );
}

export function intersect(a: Rect, b: Rect): Rect {
  return {
    x0: Math.max(a.x0, b.x0),
    y0: Math.max(a.y0, b.y0),
    x1: Math.min(a.x1, b.x1),
    y1: Math.min(a.y1, b.y1),
  };
}

/**
 * Records how a text is placed: against the clips it's drawn in, and with
 * what they leave visible, against the content boxes it's laid out in and the
 * canvas. Its extent is its lines' width, and their height where the font
 * reaches into them: a tall line's leading is empty, and is no problem when
 * cut off. Against clips and the canvas, its width is where its letters reach
 * (see inkWidth); against its box, it's no more than the width it was laid
 * out at, which the box was sized to (tight letter spacing reaching past that
 * is no overflow). A text of which no more than the tolerance shows is hidden,
 * and one drawn no bigger than that, or faded to nothing, isn't recorded.
 *
 * @param box - Where the text must stay (see `CheckState.box`), in canvas pixels
 * @param cutOnPurpose - Whether it's styled `text-overflow: clip`: then it may
 * be cut off by clips and the frame, and only spilling out of its box on a
 * side where it isn't cut off is a problem; hidden, it isn't recorded.
 */
export function checkText(
  ctx: SKRSContext2D,
  state: CheckState,
  text: string,
  layout: TextLayoutResult,
  content: { x: number; y: number },
  box: Rect,
  cutOnPurpose: boolean,
): void {
  const { segments } = layout;
  if (segments.length === 0 || layout.height <= 0) return;
  // Faded out to nothing (as a fade computed with a cosine ends).
  if (state.opacity < INVISIBLE) return;
  const left = Math.min(...segments.map((s) => s.x));
  const inks = segments.map(inkWidth);
  const ink = Math.max(...segments.map((s, i) => s.x + inks[i]!));
  const laid = Math.max(
    ...segments.map((s, i) => s.x + Math.min(s.width, inks[i]!)),
  );
  const first = segments[0]!;
  const last = segments.at(-1)!;
  const top = Math.max(0, first.y - first.ascent);
  const bottom = Math.min(layout.height, last.y + last.descent);
  if (ink <= left || bottom <= top) return;

  const rect = (right: number) =>
    deviceRect(
      ctx,
      content.x + left,
      content.y + top,
      right - left,
      bottom - top,
    );
  const drawn = rect(ink);
  const { unit } = state;
  // Scaled down to nothing (as a pop-in starts): there's nothing to place.
  if (thin(drawn, unit)) return;
  const frame = { x0: 0, y0: 0, x1: ctx.canvas.width, y1: ctx.canvas.height };
  const clip =
    state.clips.length > 0 ? state.clips.reduce(intersect) : undefined;
  const path = state.path.join(">");

  // Drawn where nothing of it shows, or a sliver: say where it went.
  const inFrame = intersect(drawn, frame);
  const offFrame = thin(inFrame, unit);
  if (offFrame || (clip && thin(intersect(inFrame, clip), unit))) {
    if (cutOnPurpose) return;
    // Entirely out of view, so some edge is past: no tolerance needed.
    const at = overhang(drawn, offFrame ? frame : clip!, unit, -Infinity);
    state.texts.push({
      path,
      text,
      status: "hidden",
      problems: at ? [{ kind: offFrame ? "off-frame" : "clipped", ...at }] : [],
    });
    return;
  }

  // One problem per text, the one closest to its cause: cut off by a clip,
  // else spilling out of its box, else past the frame edge. Overflow and the
  // frame edge are measured on what the clips leave visible. Text cut off on
  // purpose may run through its boxes on a side where it's cut off.
  const visible = (r: Rect) => (clip ? intersect(r, clip) : r);
  const view = clip ? intersect(clip, frame) : frame;
  // Cut off on a side: past it by more than rounding, as overhang counts.
  const cut = (px: number) =>
    px / unit > TOLERANCE && Math.round(px / unit) > TOLERANCE;
  const within: Rect = cutOnPurpose
    ? {
        x0: cut(view.x0 - drawn.x0) ? -Infinity : box.x0,
        y0: cut(view.y0 - drawn.y0) ? -Infinity : box.y0,
        x1: cut(drawn.x1 - view.x1) ? Infinity : box.x1,
        y1: cut(drawn.y1 - view.y1) ? Infinity : box.y1,
      }
    : box;
  const found = [
    { kind: "clipped", at: clip ? overhang(drawn, clip, unit) : null },
    {
      kind: "overflow",
      at: laid > left ? overhang(visible(rect(laid)), within, unit) : null,
    },
    { kind: "off-frame", at: overhang(visible(drawn), frame, unit) },
  ] as const;
  const problems: TextProblem[] = [];
  const cause = found.find(
    ({ kind, at }) => at && !(cutOnPurpose && kind !== "overflow"),
  );
  if (cause?.at) problems.push({ kind: cause.kind, ...cause.at });
  state.texts.push({
    path,
    text,
    status: problems.length > 0 ? "problem" : "clean",
    problems,
  });
}
