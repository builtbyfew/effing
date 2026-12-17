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
  }[];
};

type Problem = CheckedText["problems"][number];

/**
 * Findings for the texts the renders of a fn draw, in the order it drew them,
 * over its `frames`: one per text and kind of problem. A text is told apart
 * by where it is in the element tree, not by what it says, which can change
 * from frame to frame (a counter, a typewriter).
 *
 * An image is one frame. An annie often moves a text into or out of view on
 * purpose, so a text is only judged on its last frame, the last render drawn
 * (FFS holds it until the layer ends), or, when it isn't drawn there, on
 * every frame: drawn on as many as the annie has, always with a problem, or
 * always out of view. It's quoted as it's drawn on the last frame, or the
 * last one that draws it.
 */
export function textFindings(
  renders: CheckedText[][],
  frames: number,
): Finding[] {
  const byPath = new Map<string, CheckedText[]>();
  for (const text of renders.flat()) {
    const seen = byPath.get(text.path);
    if (seen) seen.push(text);
    else byPath.set(text.path, [text]);
  }
  const last = new Set(renders.at(-1));
  const findings: Finding[] = [];
  for (const drawn of byPath.values()) {
    const onLast = drawn.filter((text) => last.has(text));
    const judged =
      onLast.length > 0
        ? onLast
        : drawn.length >= frames &&
            (drawn.every((t) => t.status === "problem") ||
              drawn.every((t) => t.status === "hidden"))
          ? [drawn.at(-1)!]
          : [];
    if (
      judged.length > 0 &&
      judged.every((text) => text.status === "hidden") &&
      drawn.every((text) => text.status === "hidden")
    ) {
      // Never visible at all: drawn entirely outside the frame or a clip.
      const text = drawn.reduce((a, b) =>
        b.text.length > a.text.length ? b : a,
      );
      const { kind, edge } = text.problems[0] ?? {
        kind: "off-frame",
        edge: "bottom",
      };
      findings.push(
        error(
          kind === "off-frame"
            ? `text is drawn entirely past the ${edge} edge of the frame: ${quote(text.text)}`
            : `text is entirely cut off at the ${edge} by overflow: hidden: ${quote(text.text)}`,
        ),
      );
      continue;
    }
    const worst = new Map<
      Problem["kind"],
      { problem: Problem; text: string }
    >();
    for (const { status, problems, text } of judged) {
      if (status !== "problem") continue;
      for (const problem of problems) {
        const seen = worst.get(problem.kind);
        if (!seen || problem.px > seen.problem.px) {
          worst.set(problem.kind, { problem, text });
        }
      }
    }
    for (const [kind, { problem, text }] of worst) {
      const { edge, px } = problem;
      const quoted = quote(text);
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

function quote(text: string): string {
  const collapsed = text.replace(/\s+/g, " ").trim();
  const short =
    collapsed.length > 60 ? `${collapsed.slice(0, 59).trimEnd()}…` : collapsed;
  return JSON.stringify(short);
}
