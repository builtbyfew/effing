import { FPS } from "../src/brief.ts";
import type { Brief } from "../src/brief.ts";
import { fillsFrame } from "./measures.ts";
import type { Output } from "../src/output.ts";

/** Blocks of 90 by 90 pixels, 12 next to each other in every size. */
const BLOCK = 90;

/**
 * How much two moments differ, from 0 to 255: the mean over all of it, and
 * that of the block that differs most, for one shape that jumps among many.
 */
function difference(a: Buffer, b: Buffer, width: number) {
  const across = Math.ceil(width / BLOCK);
  const blocks = new Float64Array(
    across * Math.ceil(a.length / 4 / width / BLOCK),
  );
  let sum = 0;
  for (let i = 0; i < a.length; i += 4) {
    const [x, y] = [(i / 4) % width, Math.floor(i / 4 / width)];
    let here = 0;
    for (let c = 0; c < 3; c++) here += Math.abs(a[i + c]! - b[i + c]!);
    sum += here;
    blocks[Math.floor(y / BLOCK) * across + Math.floor(x / BLOCK)]! += here;
  }
  return {
    mean: sum / ((a.length / 4) * 3),
    most: Math.max(...blocks) / (BLOCK * BLOCK * 3),
  };
}

/**
 * Whether the step from the last frame to the first is no larger than others.
 * Those next to it count too, as it may move faster at some moments.
 */
async function loops({ pixels, width, duration }: Output) {
  const frames = Math.round(duration * FPS);
  const frame = (n: number) => pixels(n / FPS);
  const starts = [0, 0.2, 0.4, 0.6, 0.8].map((p) => Math.floor(p * frames));
  const steps = [];
  for (const n of [...starts, frames - 2]) {
    steps.push(difference(await frame(n), await frame(n + 1), width));
  }
  const jump = difference(await pixels(), await frame(0), width);
  // The little extra is for colours that are rounded
  return (
    jump.mean <= Math.max(...steps.map(({ mean }) => mean)) * 1.5 + 0.05 &&
    jump.most <= Math.max(...steps.map(({ most }) => most)) * 2 + 0.5
  );
}

/** Whether it looks different after a while, wherever it is in its loop. */
async function moves({ pixels, width, duration }: Output) {
  const first = await pixels(0);
  for (const p of [0.13, 0.29, 0.41]) {
    const later = await pixels(p * duration);
    if (difference(first, later, width).mean > 0.5) return true;
  }
  return false;
}

const lasts =
  (seconds: number) =>
  ({ duration }: Output) =>
    Math.abs(duration - seconds) < 0.05;

export const patternLoop: Brief = {
  id: "pattern-loop",
  kind: "annie",
  prompt: `Make an annie fn called \`pattern-loop\`: a decorative background that keeps moving, for the screens in our shops. Its props are \`colorA\` and \`colorB\`, as hex codes such as "#FF6B35", and \`seconds\`, how long one round of the loop takes (2 to 10, and not always a whole number).

It is a pattern of shapes, such as waves, stripes, dots or whatever you think looks good, that fills the whole picture and moves all the time. Use only the two colours, and blends of the two. Both must be easy to recognise. There is no text in it.

The screens play it over and over, for hours, so nobody should be able to tell where it starts again. It lasts exactly \`seconds\`, at ${FPS} frames per second. Every season has its own two colours, some bright, some soft and close to each other, and the screens are 1:1 (1080x1080), 4:5 (1080x1350) and 9:16 (1080x1920).`,
  cases: [
    {
      name: "preview",
      width: 1080,
      height: 1080,
      expect: ["A pattern in two colours fills the whole picture."],
      measure: {
        "goes from its last frame to its first without a jump": loops,
        moves,
      },
    },
    {
      name: "bright",
      props: () => ({ colorA: "#FFD23F", colorB: "#7B2CBF", seconds: 3 }),
      width: 1080,
      height: 1920,
      expect: [
        "The pattern fills the whole picture, from the top to the bottom, at every moment.",
        "Yellow (#FFD23F) and purple (#7B2CBF) are both easy to recognise, and there is no other colour that isn't a blend of these.",
      ],
      measure: {
        "lasts 3 seconds": lasts(3),
        "goes from its last frame to its first without a jump": loops,
        moves,
        "fills the frame": fillsFrame,
      },
    },
    {
      name: "soft",
      props: () => ({ colorA: "#F4D9D0", colorB: "#D9ABAB", seconds: 7.3 }),
      width: 1080,
      height: 1350,
      expect: [
        "A pattern of shapes can be seen at every moment, not one even colour.",
        "All of it is in soft pinks, between #F4D9D0 and #D9ABAB.",
      ],
      measure: {
        "lasts 7.3 seconds": lasts(7.3),
        "goes from its last frame to its first without a jump": loops,
        moves,
      },
    },
    {
      name: "dark-short",
      props: () => ({ colorA: "#0B132B", colorB: "#3A506B", seconds: 2 }),
      width: 1080,
      height: 1080,
      expect: [
        "A pattern of shapes can be seen at every moment, not one even colour.",
        "All of it is in dark blues, between #0B132B and #3A506B.",
      ],
      measure: {
        "lasts 2 seconds": lasts(2),
        "goes from its last frame to its first without a jump": loops,
        moves,
      },
    },
  ],
};
