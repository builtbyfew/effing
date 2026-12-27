/**
 * Draws every fixture with a canvas and compares it with Chrome's references:
 * `score.ts [--canvas=module] [--report=folder] [group…]`. Fails when a
 * fixture differs that isn't a known difference. See README.md.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import type { CanvasUnderTest } from "./canvases/canvas.ts";
import { differencePicture } from "./compare.ts";
import { slugOf } from "./fixture.ts";
import { groups } from "./fixtures/index.ts";
import { judge } from "./judge.ts";
import type { Verdict } from "./judge.ts";
import { toPng } from "./pictures.ts";
import { chromeFixturesOf, referencesOf } from "./reference-files.ts";
import type { Reference } from "./reference-files.ts";

const args = process.argv.slice(2);
const option = (name: string) =>
  args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
const only = args.filter((arg) => !arg.startsWith("--"));
const report = option("report");
const path = option("canvas");

const { default: canvas } = (await import(
  path ? pathToFileURL(resolve(path)).href : "./canvases/today.ts"
)) as { default: CanvasUnderTest };

const text = (content: string) =>
  content.replaceAll("&", "&amp;").replaceAll("<", "&lt;");

/** One fixture in the report: Chrome's picture, the canvas's and what differs. */
function reportOf(label: string, verdict: Verdict, reference?: Reference) {
  const pictures = [reference?.png];
  if (verdict.picture) {
    pictures.push(toPng(verdict.picture));
    if (reference) {
      pictures.push(
        toPng(differencePicture(reference.picture, verdict.picture)),
      );
    }
  }
  const images = pictures.map((png) =>
    png ? `<img src="data:image/png;base64,${png.toString("base64")}">` : "",
  );
  return `<section class="${verdict.passed ? "passed" : "failed"}">
    <h2>${text(label)}</h2>
    <div>${images.join("\n")}</div>
    <pre>${text(verdict.problems.join("\n"))}</pre>
  </section>`;
}

const sections: string[] = [];
const failures: string[] = [];
const labels = new Set(
  groups.flatMap(({ name, fixtures }) =>
    fixtures.map((fixture) => `${name} / ${fixture.name}`),
  ),
);
let total = 0;
console.log(canvas.name);
for (const group of groups) {
  if (only.length > 0 && !only.includes(group.name)) continue;
  const compared = new Set<unknown>(chromeFixturesOf(group));
  const referenceOf = compared.size > 0 ? referencesOf(group.name) : undefined;
  let passed = 0;
  for (const fixture of group.fixtures) {
    const label = `${group.name} / ${fixture.name}`;
    const reference = compared.has(fixture)
      ? referenceOf?.(fixture.name)
      : undefined;
    const verdict = await judge(canvas, label, fixture, reference);
    if (verdict.passed) passed++;
    else failures.push(`${label}\n  ${verdict.problems.join("\n  ")}`);
    if (report) sections.push(reportOf(label, verdict, reference));
  }
  total += group.fixtures.length;
  console.log(`  ${group.name}: ${passed} of ${group.fixtures.length}`);
}
console.log(`  all: ${total - failures.length} of ${total}`);

if (report) {
  mkdirSync(report, { recursive: true });
  const file = resolve(report, `${slugOf(canvas.name)}.html`);
  writeFileSync(
    file,
    `<!doctype html>
<meta charset="utf-8">
<title>${text(canvas.name)}</title>
<style>
  body { font: 14px system-ui; margin: 24px; background: #f6f6f6; }
  section { margin-bottom: 28px; }
  h2 { font-size: 15px; }
  .failed h2::after { content: " differs"; color: #c0392b; }
  div { display: flex; gap: 12px; align-items: flex-start; }
  img { background: repeating-conic-gradient(#ddd 0 25%, #fff 0 50%) 0 0 / 16px 16px; }
</style>
<h1>${text(canvas.name)}: Chrome, the canvas, and where they differ</h1>
${sections.join("\n")}
`,
  );
  console.log(`Report: ${file}`);
}
for (const label of Object.keys(canvas.known ?? {})) {
  if (!labels.has(label)) {
    failures.push(`${label}\n  is a known difference, but not a fixture`);
  }
}
if (failures.length > 0) {
  console.error(`\n${failures.join("\n")}`);
  process.exitCode = 1;
}
