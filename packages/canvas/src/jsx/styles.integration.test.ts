import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { Scene } from "@effing/canvas-native";
import { beforeAll, expect, it } from "vitest";
import { SANS_FACES, fontData } from "../../chrome-suite/fonts.ts";
import { loadFonts } from "../index.ts";
import type { Fonts } from "../index.ts";
import { STYLES } from "./styles.ts";

let fonts: Fonts;
beforeAll(async () => {
  const [face] = SANS_FACES;
  fonts = await loadFonts([{ ...face!, src: fontData(face!) }]);
});

/** Every style in the types of `csstype`, in camel case. */
function knownStyles(): string[] {
  const { resolve } = createRequire(import.meta.url);
  const types = readFileSync(
    resolve("csstype/package.json").replace("package.json", "index.d.ts"),
    "utf8",
  );
  const [camelCase] = types.split(
    "export interface StandardLonghandPropertiesHyphen",
  );
  const names = camelCase!.matchAll(/^ {2}(\w+)\?:/gm);
  return [...new Set(Array.from(names, ([, name]) => name!))];
}

function isRead(name: string, value: string): boolean {
  const element = { tag: "p", style: { [name]: value }, children: ["Hi"] };
  try {
    new Scene(JSON.stringify(element), 100, 100, fonts);
    return true;
  } catch {
    return false;
  }
}

/** One that does nothing, as `cursor`, can have any value. */
const isDrawn = (name: string) => isRead(name, "inherit") && !isRead(name, "]");

it("has every style that is drawn in the types, and no other", () => {
  const ofWebkit = STYLES.map(
    (name) => `Webkit${name[0]!.toUpperCase()}${name.slice(1)}`,
  );
  const inTypes = new Set<string>([...STYLES, ...ofWebkit]);
  const known = knownStyles();
  expect(known).toEqual(expect.arrayContaining([...STYLES]));

  // The prefixes of other browsers are only for old pages, and a picture is of
  // one moment.
  const candidates = known.filter(
    (name) => !/^(Moz|ms|O|Khtml)[A-Z]|^(Webkit)?[aA]nimation/.test(name),
  );
  expect(candidates.filter((name) => inTypes.has(name))).toEqual(
    candidates.filter(isDrawn),
  );
});
