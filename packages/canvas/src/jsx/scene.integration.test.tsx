import { beforeAll, expect, it } from "vitest";
import { SANS_FACES, fontData } from "../../chrome-suite/fonts.ts";
import { loadFonts } from "../index.ts";
import type { Fonts } from "../index.ts";
import { layOut } from "./scene.ts";

let fonts: Fonts;
beforeAll(async () => {
  const [face] = SANS_FACES;
  fonts = await loadFonts([{ ...face!, src: fontData(face!) }]);
});

it("says that a box behind the viewer is empty", async () => {
  const behind = { height: 50, transform: "translateZ(600px)" };
  const scene = await layOut(
    <div style={{ perspective: 500 }}>
      <div style={{ height: 50 }} />
      <div style={behind}>Behind</div>
    </div>,
    fonts,
    { width: 200, height: 100 },
  );
  const empty = { x: 0, y: 0, width: 0, height: 0 };

  const [, , ...boxes] = scene.boxes();
  expect(boxes).toEqual([
    { x: 0, y: 0, width: 200, height: 50 },
    empty,
    { ...empty, text: "Behind" },
  ]);
});
