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
 * Findings for the texts the renders of a fn draw, in the order it drew them:
 * one per text and kind of problem. A text is told apart by where it is in
 * the element tree, not by what it says, which can change from frame to
 * frame (a counter, a typewriter).
 *
 * An image is one frame. An annie often moves a text into or out of view on
 * purpose, so only two things are judged: a problem on its last frame, the
 * last render drawn (FFS holds it until the layer ends), and one on every
 * frame (drawn with a problem as often as any text is drawn at all). What
 * happens in between isn't. A text never drawn in view at all is reported
 * too. The worst of a text's reported problems of each kind is quoted, with
 * what it said then.
 */
export function textFindings(renders: CheckedText[][]): Finding[] {
  const byPath = new Map<string, CheckedText[]>();
  for (const text of renders.flat()) {
    const seen = byPath.get(text.path);
    if (seen) seen.push(text);
    else byPath.set(text.path, [text]);
  }
  const frames = Math.max(0, ...[...byPath.values()].map((t) => t.length));
  const last = new Set(renders.at(-1));
  const findings: Finding[] = [];
  for (const drawn of byPath.values()) {
    if (drawn.every((text) => text.status === "hidden")) {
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
    const everyFrame =
      drawn.length >= frames && drawn.every((t) => t.status === "problem");
    const reported = drawn.filter(
      (text) => text.status === "problem" && (everyFrame || last.has(text)),
    );
    const worst = new Map<
      Problem["kind"],
      { problem: Problem; text: string }
    >();
    for (const { problems, text } of reported) {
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
