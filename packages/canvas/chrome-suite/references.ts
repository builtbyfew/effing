/**
 * Draws every fixture in Chrome and writes what it makes of them to
 * `references/`: `references.ts [group…]`. See README.md.
 */
import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { openChrome } from "./chrome.ts";
import { pictureDifference, within } from "./compare.ts";
import type { Layout } from "./compare.ts";
import { slugOf } from "./fixture.ts";
import { groups, groupsNamed } from "./fixtures/index.ts";
import { fromPng } from "./pictures.ts";
import {
  REFERENCES,
  hasReference,
  layoutFile,
  pictureFile,
} from "./reference-files.ts";

/** What two machines may make of the same picture. */
const SAME = { worst: 1, share: 0 };

const only = process.argv.slice(2);
const chrome = await openChrome();
try {
  for (const group of groupsNamed(only)) {
    const fixtures = group.fixtures.filter(hasReference);
    const folder = new URL(`${group.name}/`, REFERENCES);
    if (fixtures.length === 0) {
      rmSync(folder, { recursive: true, force: true });
      continue;
    }
    mkdirSync(folder, { recursive: true });
    const layouts: Record<string, Layout> = {};
    for (const fixture of fixtures) {
      const { png, picture, layout } = await chrome.render(fixture);
      if (layout) layouts[fixture.name] = layout;
      const file = pictureFile(group.name, fixture.name);
      const same =
        existsSync(file) &&
        within(pictureDifference(fromPng(readFileSync(file)), picture), SAME);
      if (!same) writeFileSync(file, png);
    }
    const files = fixtures.map(({ name }) => `${slugOf(name)}.png`);
    if (Object.keys(layouts).length > 0) {
      files.push("layout.json");
      writeFileSync(
        layoutFile(group.name),
        `${JSON.stringify(layouts, null, 1)}\n`,
      );
    }
    for (const file of readdirSync(folder)) {
      if (!files.includes(file)) rmSync(new URL(file, folder));
    }
    console.log(`${group.name}: ${fixtures.length} fixtures`);
  }
} finally {
  await chrome.close();
}
if (only.length === 0) {
  for (const folder of readdirSync(REFERENCES)) {
    if (!groups.some(({ name }) => name === folder)) {
      rmSync(new URL(`${folder}/`, REFERENCES), { recursive: true });
    }
  }
}
