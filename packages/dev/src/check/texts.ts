import { error } from "./findings";
import type { Finding } from "./findings";

/**
 * How `@effing/canvas` reports a text it drew during a check (see its
 * `jsx/check.ts`; this is a private protocol between the two packages).
 */
export type CheckedText = {
  path: string;
  text: string;
  status: "clean" | "problem" | "hidden";
  problems: {
    kind: "overflow" | "clipped" | "off-frame";
    edge: "top" | "right" | "bottom" | "left";
    px: number;
    /** Where the text is drawn, relative to the box whose edge it runs past. */
    at: { x: number; y: number; width: number; height: number };
  }[];
};

type Problem = CheckedText["problems"][number];

/**
 * Places that differ by no more than this many layout pixels are the same. A
 * layout places an element that doesn't move in exactly the same place, frame
 * after frame, so this only absorbs float noise: the start or end of an
 * easing, creeping by a hundredth of a pixel a frame, moves.
 */
const SAME = 1e-6;

/**
 * Findings for the texts one or more renders of a fn draw: one per text and
 * kind of problem. A text is told apart by where it is in the element tree,
 * not by what it says, which can change from frame to frame (a counter, a
 * typewriter); the longest version is quoted.
 *
 * An image's texts hold still, so each of their problems is reported. An
 * annie (`animated`) often moves a text into or out of view on purpose, so
 * its frames are judged together. A problem is reported where the text holds
 * still: drawn in the same place, with the same problem, by the render of it
 * just before or after (in the order they're drawn, which is the frames'
 * order, as `@effing/tween` finishes them in order unless some take longer).
 * Where it moves or changes, a frame that draws it with a problem is excused
 * by one that draws it cleanly, at least as long (a typewriter's first
 * letters don't excuse a line that never fits), or when it travels across
 * the edges of the box it runs past, in or out of view, at least as far as it
 * runs past them where it comes closest to clearing them (a value rolling
 * through its slot, a title flying off the frame). The worst problem
 * reported or not excused is quoted.
 *
 * Renders aren't told apart by frame, so texts in the same place in the
 * element trees of two renders of a frame (a background and an overlay, say)
 * count as one, and an annie that ends mid-move, its text cut off on the
 * last frame FFS holds, may not be reported.
 */
export function textFindings(
  texts: CheckedText[],
  animated = false,
): Finding[] {
  const byPath = new Map<string, CheckedText[]>();
  for (const text of texts) {
    const seen = byPath.get(text.path);
    if (seen) seen.push(text);
    else byPath.set(text.path, [text]);
  }
  const findings: Finding[] = [];
  for (const all of byPath.values()) {
    const clean = Math.max(
      -1,
      ...all.filter((t) => t.status === "clean").map((t) => t.text.length),
    );
    const bad = all.filter((t) => t.status !== "clean");
    if (bad.length === 0) continue;
    const quoted = quote(
      bad.reduce((a, b) => (b.text.length > a.text.length ? b : a)).text,
    );
    const shown = bad.filter((text) => text.status === "problem");
    if (shown.length === 0) {
      if (animated && bad.every((t) => t.text.length <= clean)) continue;
      // Never visible at all: drawn entirely outside the frame or a clip.
      const { kind, edge } = bad.find((t) => t.problems[0])?.problems[0] ?? {
        kind: "off-frame",
        edge: "bottom",
      };
      findings.push(
        error(
          kind === "off-frame"
            ? `text is drawn entirely past the ${edge} edge of the frame: ${quoted}`
            : `text is entirely cut off at the ${edge} by overflow: hidden: ${quoted}`,
        ),
      );
      continue;
    }
    const kinds = new Set(shown.flatMap((t) => t.problems.map((p) => p.kind)));
    for (const kind of kinds) {
      const worst = animated
        ? reported(all, kind, clean)
        : worstOf(
            shown.flatMap((t) => t.problems.filter((p) => p.kind === kind)),
          );
      if (!worst) continue;
      const { edge, px } = worst;
      findings.push(
        error(
          kind === "overflow"
            ? `text spills out of the elements it's in by ${px}px at the ${edge}: ${quoted}`
            : kind === "clipped"
              ? `text is cut off ${px}px at the ${edge} by overflow: hidden: ${quoted}`
              : `text runs ${px}px past the ${edge} edge of the frame: ${quoted}`,
        ),
      );
    }
  }
  return findings;
}

/**
 * The problem of this kind to report for a text an annie draws in these
 * frames, if any: the worst of those where it holds still or nothing excuses
 * it (see textFindings).
 */
function reported(
  drawn: CheckedText[],
  kind: Problem["kind"],
  clean: number,
): Problem | undefined {
  const shown = drawn.flatMap((t, index) =>
    t.status === "problem"
      ? t.problems
          .filter((p) => p.kind === kind)
          .map((problem) => ({ problem, length: t.text.length, index }))
      : [],
  );
  const same = (a: Problem, b: Problem) =>
    a.edge === b.edge &&
    a.px === b.px &&
    Math.abs(a.at.x - b.at.x) <= SAME &&
    Math.abs(a.at.y - b.at.y) <= SAME &&
    Math.abs(a.at.width - b.at.width) <= SAME &&
    Math.abs(a.at.height - b.at.height) <= SAME;
  const vertical = (p: Problem) => p.edge === "top" || p.edge === "bottom";
  // Where the text is drawn along an axis, at a size, and how close it
  // comes to clearing the box's edges on that axis.
  const sizeOf = (p: Problem) =>
    `${vertical(p) ? "y" : "x"} ${Math.round(p.at.width)}x${Math.round(p.at.height)}`;
  // Out of view counts too: a text rolling through its slot fast may show
  // on one frame only, between frames where it's out of view.
  const travel = new Map<string, { min: number; max: number; px: number }>();
  for (const t of drawn) {
    for (const p of t.problems.filter((p) => p.kind === kind)) {
      const along = vertical(p) ? p.at.y : p.at.x;
      const span = travel.get(sizeOf(p)) ?? {
        min: along,
        max: along,
        px: Infinity,
      };
      span.min = Math.min(span.min, along);
      span.max = Math.max(span.max, along);
      if (t.status === "problem") span.px = Math.min(span.px, p.px);
      travel.set(sizeOf(p), span);
    }
  }
  const report: Problem[] = [];
  for (const [i, { problem: p, length, index }] of shown.entries()) {
    const still = shown.some(
      (other, j) =>
        j !== i &&
        Math.abs(other.index - index) === 1 &&
        same(p, other.problem),
    );
    const span = travel.get(sizeOf(p))!;
    const crosses = span.max - span.min >= span.px;
    if (still || (!crosses && length > clean)) report.push(p);
  }
  return worstOf(report);
}

function worstOf(problems: Problem[]): Problem | undefined {
  return problems.reduce<Problem | undefined>(
    (a, b) => (a && a.px >= b.px ? a : b),
    undefined,
  );
}

function quote(text: string): string {
  const collapsed = text.replace(/\s+/g, " ").trim();
  const short =
    collapsed.length > 60 ? `${collapsed.slice(0, 59).trimEnd()}…` : collapsed;
  return JSON.stringify(short);
}
