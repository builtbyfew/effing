import type { FixtureGroup } from "../fixture.ts";
import canvas2d from "./canvas-2d.ts";
import css3d from "./css-3d.tsx";
import fonts from "./fonts.tsx";
import layout from "./layout.tsx";
import motion from "./motion.tsx";
import paint from "./paint.tsx";
import realLayouts from "./real-layouts.tsx";
import svg from "./svg.tsx";
import text from "./text.tsx";
import threeD from "./three-d.tsx";

export const groups: FixtureGroup[] = [
  layout,
  text,
  fonts,
  paint,
  svg,
  threeD,
  css3d,
  canvas2d,
  motion,
  realLayouts,
];

/** The groups of these names, or all of them without any. */
export function groupsNamed(names: string[]): FixtureGroup[] {
  const unknown = names.find((name) => !groups.some((g) => g.name === name));
  if (unknown !== undefined) throw new Error(`There is no group "${unknown}"`);
  return groups.filter(
    ({ name }) => names.length === 0 || names.includes(name),
  );
}
