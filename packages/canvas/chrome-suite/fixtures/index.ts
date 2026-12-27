import type { FixtureGroup } from "../fixture.ts";
import canvas2d from "./canvas-2d.ts";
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
  canvas2d,
  motion,
  realLayouts,
];
