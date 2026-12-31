import { beforeAll, expect, it } from "vitest";
import { SANS_FACES, fontData } from "../../chrome-suite/fonts.ts";
import { createCanvas, loadFonts } from "../index.ts";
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

// The lines that Chrome 159 has.
it.each([
  ["Thai", ["ที่", "นี่", "มี", "น้ำ", "ดื่ม", "ฟรี"]],
  // The longest word isn't always the right one: ดีม is one too.
  ["Thai", ["ดี", "มาก", "ครับ"]],
  ["Thai with a sign for a repeated word", ["ขอบ", "คุณ", "มากๆ", "ครับ"]],
  ["Lao", ["ມະນຸດ", "ເກີດ", "ມາ"]],
  ["Lao with a name", ["ມາ", "ອີຣີເຕຣຍ", "ມາ"]],
  ["Khmer", ["ភ្នំពេញ", "មាន", "សមភាព"]],
  ["Burmese", ["ရန်", "ကုန်", "မြို့", "မှ"]],
])("wraps %s between words, which have no spaces", async (_, words) => {
  const scene = await layOut(
    <div style={{ width: 0 }}>{words.join("")}</div>,
    fonts,
    { width: 200, height: 1000 },
  );
  const lines = scene.boxes().flatMap(({ text }) => text ?? []);
  expect(lines).toEqual(words);
});

it("doesn't break words where a line may break anywhere else", async () => {
  const words = async (wordBreak: "keep-all" | "break-all") => {
    const text = <div style={{ width: 0, wordBreak }}>ดีมากครับ</div>;
    const scene = await layOut(text, fonts, { width: 200, height: 1000 });
    return scene.boxes().flatMap(({ text }) => text ?? []);
  };
  expect(await words("keep-all")).toEqual(["ดี", "มาก", "ครับ"]);
  expect(await words("break-all")).toHaveLength(9);
});

it("gives an emoji without a picture the width that is measured", async () => {
  const ctx = createCanvas(200, 200, { fonts }).getContext("2d");
  for (const text of ["🐶🏽", "Hi 🐶🏽, and 🧇🧇!"]) {
    for (const [fontSize, letterSpacing] of [
      [16, 0],
      [37, 2],
    ] as const) {
      const scene = await layOut(
        <div style={{ fontSize, letterSpacing, whiteSpace: "nowrap" }}>
          {text}
        </div>,
        fonts,
        { width: 200, height: 200, emoji: "none" },
      );
      ctx.font = `${fontSize}px sans-serif`;
      ctx.letterSpacing = `${letterSpacing}px`;
      const [line] = scene.boxes().filter(({ text }) => text);
      expect(line!.width).toBeCloseTo(ctx.measureText(text).width, 1);
      expect(scene.missingCharacters).toHaveLength(text.length > 5 ? 2 : 1);
    }
  }
});
