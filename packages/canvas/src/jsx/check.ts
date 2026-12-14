import type { SKRSContext2D } from "@effing/skia";
import type { TextLayoutResult } from "./text/index.ts";

/**
 * Where `effing check` listens for the text a render draws: a function on
 * `globalThis` under this symbol that returns the listener of the check the
 * current render runs in, if any (so renders outside a check skip the work).
 * A symbol from the global registry, so that every copy of this package
 * reports to the same place. This is a private protocol between
 * `@effing/canvas` and `@effing/dev`, not public API.
 */
const CHECK_LISTENER = Symbol.for("effing.canvas.check");

/** How a text is placed in a render, as `effing check` sees it. */
export type CheckedText = {
  /** The drawn node's path from the root, e.g. `div>div[1]>span[0]`. */
  path: string;
  /** The text, as written (before white space collapses). */
  text: string;
  /**
   * `hidden` when the text is entirely outside the frame or a clip, which a
   * render does on purpose (an animation before it brings text in).
   */
  status: "clean" | "problem" | "hidden";
  /** What's wrong with it, when `status` is `problem`. */
  problems: TextProblem[];
};

export type TextProblem = {
  /**
   * `overflow`: past its own box; `clipped`: cut off by an ancestor's
   * `overflow: hidden`; `off-frame`: past the edge of the canvas.
   */
  kind: "overflow" | "clipped" | "off-frame";
  /** The edge it runs furthest past. */
  edge: "top" | "right" | "bottom" | "left";
  /** How far, in canvas pixels. */
  px: number;
};

export type CheckListener = (texts: CheckedText[]) => void;

/** Per-render state of a check: what the draw phase found, and where. */
export type CheckState = {
  texts: CheckedText[];
  /** The `overflow: hidden` boxes the drawing is in, in canvas pixels. */
  clips: Rect[];
  /** The path of the node being drawn. */
  path: string[];
};

type Rect = { x0: number; y0: number; x1: number; y1: number };

/** Problems smaller than this many canvas pixels are rounding, not bugs. */
const TOLERANCE = 1;

/** The listener of the check this render runs in, if any. */
export function checkListener(): CheckListener | undefined {
  const current = (globalThis as Record<symbol, unknown>)[CHECK_LISTENER];
  if (typeof current !== "function") return undefined;
  const listener: unknown = current();
  return typeof listener === "function"
    ? (listener as CheckListener)
    : undefined;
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

/** The edge where `inner` runs furthest past `outer`, if it does. */
function overhang(inner: Rect, outer: Rect): Omit<TextProblem, "kind"> | null {
  const edges = [
    { edge: "top", px: outer.y0 - inner.y0 },
    { edge: "right", px: inner.x1 - outer.x1 },
    { edge: "bottom", px: inner.y1 - outer.y1 },
    { edge: "left", px: outer.x0 - inner.x0 },
  ] as const;
  const worst = edges.reduce((a, b) => (b.px > a.px ? b : a));
  return worst.px > TOLERANCE
    ? { edge: worst.edge, px: Math.round(worst.px) }
    : null;
}

function outside(inner: Rect, outer: Rect): boolean {
  return (
    inner.x1 <= outer.x0 ||
    inner.x0 >= outer.x1 ||
    inner.y1 <= outer.y0 ||
    inner.y0 >= outer.y1
  );
}

function intersect(a: Rect, b: Rect): Rect {
  return {
    x0: Math.max(a.x0, b.x0),
    y0: Math.max(a.y0, b.y0),
    x1: Math.min(a.x1, b.x1),
    y1: Math.min(a.y1, b.y1),
  };
}

/**
 * Records how a text is placed: against the clips it's drawn in, and with
 * what they leave visible, against its own content box (unless that box clips
 * it, which then shows as `clipped`) and the canvas.
 */
export function checkText(
  ctx: SKRSContext2D,
  state: CheckState,
  text: string,
  layout: TextLayoutResult,
  content: { x: number; y: number; width: number; height: number },
  clipsItself: boolean,
): void {
  const { segments } = layout;
  if (segments.length === 0 || layout.height <= 0) return;
  const left = Math.min(...segments.map((s) => s.x));
  const right = Math.max(...segments.map((s) => s.x + s.width));
  if (right <= left) return;

  const drawn = deviceRect(
    ctx,
    content.x + left,
    content.y,
    right - left,
    layout.height,
  );
  const frame = { x0: 0, y0: 0, x1: ctx.canvas.width, y1: ctx.canvas.height };
  const clip =
    state.clips.length > 0 ? state.clips.reduce(intersect) : undefined;
  const checked = { path: state.path.join(">"), text, problems: [] } as Omit<
    CheckedText,
    "status"
  >;

  if (outside(drawn, frame) || (clip && outside(drawn, clip))) {
    state.texts.push({ ...checked, status: "hidden" });
    return;
  }
  // Overflow and the frame edge are measured on what the clips leave
  // visible: text cut off by a clip is reported as that, once.
  const visible = clip ? intersect(drawn, clip) : drawn;
  const box = deviceRect(
    ctx,
    content.x,
    content.y,
    content.width,
    content.height,
  );
  const found = [
    { kind: "overflow", at: clipsItself ? null : overhang(visible, box) },
    { kind: "clipped", at: clip ? overhang(drawn, clip) : null },
    { kind: "off-frame", at: overhang(visible, frame) },
  ] as const;
  for (const { kind, at } of found) {
    if (at) checked.problems.push({ kind, ...at });
  }
  state.texts.push({
    ...checked,
    status: checked.problems.length > 0 ? "problem" : "clean",
  });
}
