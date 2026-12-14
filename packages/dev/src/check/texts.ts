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

/**
 * Findings for the texts drawn by one or more renders of a fn: one per text
 * and kind of problem. An animation draws a text in many frames, often moving
 * it in or out of view on purpose, so a text is only flagged when no frame
 * draws it cleanly.
 */
export function textFindings(texts: CheckedText[]): Finding[] {
  const byText = new Map<string, CheckedText[]>();
  for (const text of texts) {
    const key = `${text.path}\0${text.text}`;
    byText.set(key, [...(byText.get(key) ?? []), text]);
  }
  const findings: Finding[] = [];
  for (const drawn of byText.values()) {
    if (drawn.some((text) => text.status === "clean")) continue;
    const worst = new Map<string, CheckedText["problems"][number]>();
    for (const problem of drawn.flatMap((text) => text.problems)) {
      const seen = worst.get(problem.kind);
      if (!seen || problem.px > seen.px) worst.set(problem.kind, problem);
    }
    const quoted = quote(drawn[0]!.text);
    for (const { kind, edge, px } of worst.values()) {
      findings.push(
        error(
          kind === "overflow"
            ? `text overflows its box by ${px}px at the ${edge}: ${quoted}`
            : kind === "clipped"
              ? `text is cut off ${px}px at the ${edge} by an overflow: hidden parent: ${quoted}`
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
