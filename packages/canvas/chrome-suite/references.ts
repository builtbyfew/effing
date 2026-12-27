/**
 * Draws every fixture in Chrome and writes what it makes of them to
 * `references/`. With `--check`, writes nothing and fails when what is there
 * isn't what Chrome makes of the fixtures now. See README.md.
 */
import {
  existsSync,
  mkdirSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { isDeepStrictEqual } from "node:util";
import { openChrome } from "./chrome.ts";
import { pixelDifference } from "./compare.ts";
import type { Layout } from "./compare.ts";
import { slugOf } from "./fixture.ts";
import { groups } from "./fixtures/index.ts";
import {
  REFERENCES,
  chromeFixturesOf,
  layoutFile,
  pictureFile,
  referencesOf,
} from "./reference-files.ts";

/** How much two runs of the same Chrome may differ, on different machines. */
const SAME = 0.02;

async function main(args: string[]) {
  const check = args.includes("--check");
  const only = args.filter((arg) => !arg.startsWith("--"));
  const chrome = await openChrome();
  const stale: string[] = [];
  try {
    for (const group of groups) {
      const fixtures = chromeFixturesOf(group);
      if (fixtures.length === 0) continue;
      if (only.length > 0 && !only.includes(group.name)) continue;
      const folder = new URL(`${group.name}/`, REFERENCES);
      const wanted = fixtures.map(({ name }) => `${slugOf(name)}.png`);
      if (check) {
        const extra = existsSync(folder)
          ? readdirSync(folder).filter(
              (file) => file.endsWith(".png") && !wanted.includes(file),
            )
          : [];
        stale.push(...extra.map((file) => `${group.name}/${file}: no fixture`));
      } else {
        rmSync(folder, { recursive: true, force: true });
        mkdirSync(folder, { recursive: true });
      }
      const layouts: Record<string, Layout> = {};
      for (const fixture of fixtures) {
        const made = await chrome.render(fixture);
        if (made.layout) layouts[fixture.name] = made.layout;
        if (!check) {
          writeFileSync(pictureFile(group.name, fixture.name), made.png);
          continue;
        }
        const label = `${group.name} / ${fixture.name}`;
        if (!existsSync(pictureFile(group.name, fixture.name))) {
          stale.push(`${label}: no reference`);
          continue;
        }
        const reference = referencesOf(group.name)(fixture.name);
        const pixels = pixelDifference(reference.picture, made.picture);
        if (pixels > SAME) {
          stale.push(`${label}: ${pixels.toFixed(2)}% of pixels differ`);
        }
        if (!isDeepStrictEqual(made.layout, reference.layout)) {
          stale.push(`${label}: its layout differs`);
        }
      }
      if (!check) {
        writeFileSync(
          layoutFile(group.name),
          `${JSON.stringify(layouts, null, 1)}\n`,
        );
      }
      console.log(`${group.name}: ${fixtures.length} fixtures`);
    }
  } finally {
    await chrome.close();
  }
  if (stale.length > 0) {
    console.error(
      `\nThese references aren't what Chrome makes of their fixtures. Run chrome:references and commit the result:\n${stale.join("\n")}`,
    );
    process.exitCode = 1;
  }
}

await main(process.argv.slice(2));
