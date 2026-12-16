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

/** Moves of up to this many layout pixels are rounding, not motion. */
const STILL = 1;

/**
 * Findings for the texts drawn by one or more renders of a fn: one per text
 * and kind of problem. An animation draws a text in many frames, often moving
 * it in or out of view on purpose, so a frame that draws a text badly is
 * excused by one that draws it cleanly, as long as the clean one is at least
 * as long: a typewriter's first letters don't excuse a line that never fits.
 * A text that moves through the edge it runs past is excused too (a value
 * rolling out of its slot, a title flying off the frame, whose clean frames
 * are another fn's), unless it comes to rest past it: in two frames it's
 * drawn the same size, but further in or out of that edge, and the last
 * frame that draws it hasn't stopped there.
 * A text is told apart by where it is in the element tree, not by what it
 * says, which can change from frame to frame (a counter, a typewriter); the
 * longest version is quoted. So in an annie that renders more than once per
 * frame, texts in the same place in two renders count as one, and a clean
 * one can excuse the other.
 */
export function textFindings(texts: CheckedText[]): Finding[] {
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
    const drawn = all.filter(
      (t) => t.status !== "clean" && t.text.length > clean,
    );
    if (drawn.length === 0) continue;
    const quoted = quote(
      drawn.reduce((a, b) => (b.text.length > a.text.length ? b : a)).text,
    );
    const shown = drawn.filter((text) => text.status === "problem");
    if (shown.length === 0) {
      // Never visible at all: drawn entirely outside the frame or a clip.
      const { kind, edge } = drawn.find((t) => t.problems[0])?.problems[0] ?? {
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
    const worst = new Map<Problem["kind"], Problem>();
    for (const problem of shown.flatMap((text) => text.problems)) {
      const seen = worst.get(problem.kind);
      if (!seen || problem.px > seen.px) worst.set(problem.kind, problem);
    }
    for (const kind of worst.keys()) {
      if (movesThrough(all, kind)) worst.delete(kind);
    }
    for (const { kind, edge, px } of worst.values()) {
      findings.push(
        error(
          kind === "overflow"
            ? `text overflows its box by ${px}px at the ${edge}: ${quoted}`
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
 * Whether a text moves through the edge it runs past with this kind of
 * problem: two of its frames with the problem draw it the same size, but
 * further across that edge; and the last two frames that draw it don't show
 * it held still past it (where the animation ends, which FFS holds).
 */
function movesThrough(frames: CheckedText[], kind: Problem["kind"]): boolean {
  const across = (p: Problem) =>
    p.edge === "top" || p.edge === "bottom" ? p.at.y : p.at.x;
  // How far across each edge the text is drawn, by size.
  const spans = new Map<string, { min: number; max: number }>();
  let moves = false;
  for (const p of frames.flatMap((text) => text.problems)) {
    if (p.kind !== kind) continue;
    const key = `${p.edge} ${Math.round(p.at.width)}x${Math.round(p.at.height)}`;
    const span = spans.get(key) ?? { min: across(p), max: across(p) };
    span.min = Math.min(span.min, across(p));
    span.max = Math.max(span.max, across(p));
    spans.set(key, span);
    if (span.max - span.min > STILL) moves = true;
  }
  if (!moves) return false;
  const shown = (text: CheckedText | undefined) =>
    text?.status === "problem"
      ? text.problems.find((p) => p.kind === kind)
      : undefined;
  const [a, b] = frames.slice(-2).map(shown);
  return !(
    a &&
    b &&
    a.edge === b.edge &&
    Math.abs(a.at.x - b.at.x) <= STILL &&
    Math.abs(a.at.y - b.at.y) <= STILL
  );
}

function quote(text: string): string {
  const collapsed = text.replace(/\s+/g, " ").trim();
  const short =
    collapsed.length > 60 ? `${collapsed.slice(0, 59).trimEnd()}…` : collapsed;
  return JSON.stringify(short);
}
