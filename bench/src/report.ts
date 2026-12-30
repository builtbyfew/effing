import type { AgentRun } from "./agent.ts";
import { difference, scoreOf, valueOf } from "./score.ts";
import type { Builds, Check, Estimate, Score } from "./score.ts";

export type Build = { checks: Check[]; spent: Omit<AgentRun, "said"> };

const percent = (value: number) => (value * 100).toFixed(1);
const about = ({ mean, margin }: Estimate) =>
  `${percent(mean)}%${Number.isNaN(margin) ? "" : ` ±${percent(margin)}`}`;

/** What is kept of the builds of a run, to compare others with. */
export const valuesOf = (builds: Record<string, Build[]>): Builds =>
  Object.fromEntries(
    Object.entries(builds).map(([id, all]) => [
      id,
      all.map(({ checks }) => valueOf(checks)),
    ]),
  );

const summary = (score: Score) =>
  Object.entries(score).map(
    ([name, estimate]) => `${name.padEnd(12)} ${about(estimate)}`,
  );

export function report(builds: Record<string, Build[]>): string {
  const lines = [...summary(scoreOf(valuesOf(builds))), ""];
  for (const [id, all] of Object.entries(builds)) {
    const { score } = scoreOf(valuesOf({ [id]: all }));
    const seconds = all.reduce((sum, b) => sum + b.spent.seconds, 0);
    // Unknown for a --build-command
    const dollars = all.reduce((sum, b) => sum + (b.spent.dollars ?? NaN), 0);
    const cost = dollars ? ` and $${(dollars / all.length).toFixed(2)}` : "";
    lines.push(
      `${id}: ${percent(score.mean)}% (${all.length} built, ${Math.round(seconds / all.length / 60)} min${cost} each)`,
    );
    const wrong = new Map<string, string[]>();
    for (const { checks } of all) {
      for (const { case: one, name, passed, why } of checks) {
        if (passed) continue;
        const key = one ? `${one}: ${name}` : name;
        wrong.set(key, [...(wrong.get(key) ?? []), why ?? ""]);
      }
    }
    for (const [name, whys] of [...wrong].sort(
      ([, a], [, b]) => b.length - a.length,
    )) {
      lines.push(`  ${whys.length}/${all.length} ${name}`);
      for (const why of whys) {
        if (why) lines.push(`      ${why.trim().replaceAll("\n", "\n      ")}`);
      }
    }
  }
  return lines.join("\n");
}

export function reportDifference(before: Builds, after: Builds): string {
  const lines = [...summary(difference(before, after)), ""];
  for (const id of Object.keys(before)) {
    if (!after[id]) continue;
    const [a, b] = [before, after].map(
      (builds) => scoreOf({ [id]: builds[id]! }).score.mean,
    ) as [number, number];
    lines.push(`${id}: ${percent(a)}% -> ${percent(b)}%`);
  }
  return lines.join("\n");
}
