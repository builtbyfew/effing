import { readFileSync } from "node:fs";
import type { Layout } from "./compare.ts";
import { slugOf } from "./fixture.ts";
import type { CanvasFixture, FixtureGroup, PageFixture } from "./fixture.ts";
import { fromPng } from "./pictures.ts";
import type { Picture } from "./pictures.ts";

export const REFERENCES = new URL("./references/", import.meta.url);

export const layoutFile = (group: string) =>
  new URL(`${group}/layout.json`, REFERENCES);
export const pictureFile = (group: string, name: string) =>
  new URL(`${group}/${slugOf(name)}.png`, REFERENCES);

export interface Reference {
  picture: Picture;
  png: Buffer;
  layout?: Layout;
}

/** What Chrome made of the fixtures of `group`, by name. */
export function referencesOf(group: string) {
  const layouts = JSON.parse(readFileSync(layoutFile(group), "utf8")) as Record<
    string,
    Layout
  >;
  return (name: string): Reference => {
    const png = readFileSync(pictureFile(group, name));
    return { png, picture: fromPng(png), layout: layouts[name] };
  };
}

/** The fixtures of `group` that Chrome is the reference of. */
export const chromeFixturesOf = (group: FixtureGroup) =>
  group.fixtures.filter(
    (fixture): fixture is PageFixture | CanvasFixture =>
      fixture.kind === "page" || fixture.kind === "canvas",
  );
