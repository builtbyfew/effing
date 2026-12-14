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
  /** The drawn node's path from the root, e.g. `div[0]>div[1]>text[0]`. */
  path: string;
  /** The text, as written (before white space collapses). */
  text: string;
  /**
   * `hidden` when the text is entirely outside the frame or a clip: its one
   * problem then says where.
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
  /** How far, in layout pixels (the CSS pixels the element was styled in). */
  px: number;
};

export type CheckListener = ((texts: CheckedText[]) => void) & {
  /** Called when a canvas skips encoding because a check is running. */
  skippedEncoding?: () => void;
};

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
  /** Canvas pixels per layout pixel, as the render started (HiDPI scale). */
  unit: number;
};

export type Rect = { x0: number; y0: number; x1: number; y1: number };

/** Problems up to this many layout pixels are rounding, not bugs. */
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

type Encoding = {
  encode(...args: never[]): Promise<Buffer>;
  encodeSync(...args: never[]): Buffer;
  toBuffer(...args: never[]): Buffer;
};

/**
 * Makes `canvas` encode to an empty Buffer while a check runs: nothing looks
 * at the encoded bytes then, and encoding is most of what a render costs.
 * Decided at each call, so a canvas kept across renders encodes for real
 * outside a check.
 *
 * A skipped `encode()` still resolves on a later turn of the event loop, as a
 * real one does. Resolving at once would let an annie's frames follow each
 * other as microtasks, without the event loop ever running, and Node frees
 * the native memory of canvases that are no longer used only from the event
 * loop: a check would then hold on to every canvas it made.
 */
export function skipEncodingInChecks<C extends Encoding>(canvas: C): C {
  const skip = (): boolean => {
    const listener = checkListener();
    listener?.skippedEncoding?.();
    return listener !== undefined;
  };
  const { encode, encodeSync, toBuffer } = canvas;
  return Object.assign(canvas, {
    encode: (...args: never[]) =>
      skip()
        ? new Promise<Buffer>((resolve) =>
            setImmediate(() => resolve(Buffer.alloc(0))),
          )
        : encode.apply(canvas, args),
    encodeSync: (...args: never[]) =>
      skip() ? Buffer.alloc(0) : encodeSync.apply(canvas, args),
    toBuffer: (...args: never[]) =>
      skip() ? Buffer.alloc(0) : toBuffer.apply(canvas, args),
  });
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
  return px > tolerance ? { edge: worst.edge, px: Math.round(px) } : null;
}

function outside(inner: Rect, outer: Rect): boolean {
  return (
    inner.x1 <= outer.x0 ||
    inner.x0 >= outer.x1 ||
    inner.y1 <= outer.y0 ||
    inner.y0 >= outer.y1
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
 * cut off.
 *
 * @param box - Where the text must stay (see `CheckState.box`), in canvas pixels
 */
export function checkText(
  ctx: SKRSContext2D,
  state: CheckState,
  text: string,
  layout: TextLayoutResult,
  content: { x: number; y: number },
  box: Rect,
): void {
  const { segments } = layout;
  if (segments.length === 0 || layout.height <= 0) return;
  const left = Math.min(...segments.map((s) => s.x));
  const right = Math.max(...segments.map((s) => s.x + s.width));
  const first = segments[0]!;
  const last = segments.at(-1)!;
  const top = Math.max(0, first.y - first.ascent);
  const bottom = Math.min(layout.height, last.y + last.descent);
  if (right <= left || bottom <= top) return;

  const drawn = deviceRect(
    ctx,
    content.x + left,
    content.y + top,
    right - left,
    bottom - top,
  );
  const { unit } = state;
  const frame = { x0: 0, y0: 0, x1: ctx.canvas.width, y1: ctx.canvas.height };
  const clip =
    state.clips.length > 0 ? state.clips.reduce(intersect) : undefined;
  const path = state.path.join(">");

  // Drawn where nothing of it shows: say where it went.
  if (outside(drawn, frame) || (clip && outside(drawn, clip))) {
    const offFrame = outside(drawn, frame);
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
  // frame edge are measured on what the clips leave visible.
  const visible = clip ? intersect(drawn, clip) : drawn;
  const found = [
    { kind: "clipped", at: clip ? overhang(drawn, clip, unit) : null },
    { kind: "overflow", at: overhang(visible, box, unit) },
    { kind: "off-frame", at: overhang(visible, frame, unit) },
  ] as const;
  const problems: TextProblem[] = [];
  const cause = found.find(({ at }) => at);
  if (cause?.at) problems.push({ kind: cause.kind, ...cause.at });
  state.texts.push({
    path,
    text,
    status: problems.length > 0 ? "problem" : "clean",
    problems,
  });
}
