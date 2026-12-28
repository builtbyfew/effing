import { existsSync, readFileSync } from "node:fs";
import type { Layout } from "./compare.ts";
import { slugOf } from "./fixture.ts";
import type { CanvasFixture, Fixture, PageFixture } from "./fixture.ts";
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
  const layouts = existsSync(layoutFile(group))
    ? (JSON.parse(readFileSync(layoutFile(group), "utf8")) as Record<
        string,
        Layout
      >)
    : {};
  return (name: string): Reference => {
    const png = readFileSync(pictureFile(group, name));
    return { png, picture: fromPng(png), layout: layouts[name] };
  };
}

/** Whether Chrome is the reference of `fixture`. */
export const hasReference = (
  fixture: Fixture,
): fixture is PageFixture | CanvasFixture =>
  fixture.kind === "page" || fixture.kind === "canvas";
