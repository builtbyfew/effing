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
 * A text drawn within this many layout pixels of where the frame before drew
 * it holds still. A layout places an element that doesn't move in exactly the
 * same place, so this only absorbs float noise: the end of an easing creeps
 * by less than a pixel a frame, and still moves.
 */
const STILL = 0.01;

/** A text as one frame draws it. */
type Drawn = CheckedText & { frame: number };

/**
 * Findings for the texts a fn draws: one per text and kind of problem.
 * `frames` holds, for each frame (an image has one), the texts of each
 * render the fn makes for it. A text is told apart by where it is in the
 * element tree of its render (the first, second… of its frame), not by what
 * it says, which can change from frame to frame (a counter, a typewriter);
 * the longest version is quoted.
 *
 * An animation often moves a text into or out of view on purpose, so a text
 * is only reported where it holds still with a problem: on two frames in a
 * row, or on the last frame, which FFS holds until the layer ends (an image's
 * one frame is its last). A frame that draws it with a problem while it moves
 * or changes is excused by a frame that draws it cleanly, at least as long (a
 * typewriter's first letters don't excuse a line that never fits), or when
 * it moves across the edge it runs past (a value rolling out of its slot, a
 * title flying off the frame) at least as far as it runs past that edge
 * where it comes closest to clearing it.
 */
export function textFindings(frames: CheckedText[][][]): Finding[] {
  const byPath = new Map<string, Drawn[]>();
  for (const [frame, renders] of frames.entries()) {
    for (const [r, texts] of renders.entries()) {
      for (const text of texts) {
        const key = `${r}:${text.path}`;
        const seen = byPath.get(key);
        const drawn = { ...text, frame };
        if (seen) seen.push(drawn);
        else byPath.set(key, [drawn]);
      }
    }
  }
  const lastFrame = frames.length - 1;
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
      if (bad.every((t) => t.text.length <= clean)) continue;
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
      const worst = reported(all, kind, clean, lastFrame);
      if (!worst) continue;
      const { edge, px } = worst;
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
 * The problem of this kind to report for a text drawn in these frames, if
 * any: the worst of those where it holds still, else the worst of those
 * nothing excuses (see textFindings).
 */
function reported(
  drawn: Drawn[],
  kind: Problem["kind"],
  clean: number,
  lastFrame: number,
): Problem | undefined {
  const problem = (t: Drawn | undefined) =>
    t?.status === "problem"
      ? t.problems.find((p) => p.kind === kind)
      : undefined;
  const same = (a: Problem, b: Problem) =>
    a.edge === b.edge &&
    Math.abs(a.at.x - b.at.x) <= STILL &&
    Math.abs(a.at.y - b.at.y) <= STILL &&
    Math.abs(a.at.width - b.at.width) <= STILL &&
    Math.abs(a.at.height - b.at.height) <= STILL;
  const across = (p: Problem) =>
    p.edge === "top" || p.edge === "bottom" ? p.at.y : p.at.x;
  const sizeOf = (p: Problem) =>
    `${p.edge} ${Math.round(p.at.width)}x${Math.round(p.at.height)}`;

  // How far the text travels across each edge it runs past, at each size,
  // and how close it gets to clearing it.
  const travel = new Map<string, { min: number; max: number; px: number }>();
  for (const t of drawn) {
    const p = problem(t);
    if (!p) continue;
    const span = travel.get(sizeOf(p)) ?? {
      min: across(p),
      max: across(p),
      px: p.px,
    };
    span.min = Math.min(span.min, across(p));
    span.max = Math.max(span.max, across(p));
    span.px = Math.min(span.px, p.px);
    travel.set(sizeOf(p), span);
  }

  const still: Problem[] = [];
  const unexcused: Problem[] = [];
  for (const [i, t] of drawn.entries()) {
    const p = problem(t);
    if (!p) continue;
    const neighbours = [drawn[i - 1], drawn[i + 1]].filter(
      (n) => n !== undefined && Math.abs(n.frame - t.frame) === 1,
    );
    if (
      t.frame === lastFrame ||
      neighbours.some((n) => {
        const q = problem(n);
        return q !== undefined && same(p, q);
      })
    ) {
      still.push(p);
      continue;
    }
    const span = travel.get(sizeOf(p))!;
    const crosses = span.max - span.min >= span.px;
    if (!crosses && t.text.length > clean) unexcused.push(p);
  }
  const worst = (problems: Problem[]) =>
    problems.reduce<Problem | undefined>(
      (a, b) => (a && a.px >= b.px ? a : b),
      undefined,
    );
  return worst(still) ?? worst(unexcused);
}

function quote(text: string): string {
  const collapsed = text.replace(/\s+/g, " ").trim();
  const short =
    collapsed.length > 60 ? `${collapsed.slice(0, 59).trimEnd()}…` : collapsed;
  return JSON.stringify(short);
}
