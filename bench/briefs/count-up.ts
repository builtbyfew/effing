import { FPS } from "../src/brief.ts";
import type { Brief } from "../src/brief.ts";
import type { Output } from "../src/output.ts";

/** Whether the corners can be seen through at some moments. */
async function isOverlay({ pixels, width, height, duration }: Output) {
  for (const at of [0, duration / 2, duration]) {
    const rgba = await pixels(at);
    const corners = [0, width - 1, width * (height - 1), width * height - 1];
    if (corners.some((i) => rgba[i * 4 + 3] !== 0)) return false;
  }
  return true;
}

export const countUp: Brief = {
  id: "count-up",
  kind: "annie",
  prompt: `Make an annie fn called \`count-up\` that we can lay over our videos: a number that counts up from 0, with a label under it. Its props are \`value\` (a whole number), \`label\`, \`seconds\`, and optionally \`prefix\` and \`suffix\`, such as "€" and "%".

It counts fast at first and slows down towards the end, and ends on exactly the value. Write large numbers with commas, like 12,500. It runs at ${FPS} frames per second.

The footage under it can be light or dark. We'll use it for yearly figures, so anything from 3 to a few billion.`,
  cases: [
    {
      name: "preview",
      width: 1080,
      height: 1080,
      expect: ["There is a number that goes up, with a label under it."],
      measure: { "can be laid over a video": isOverlay },
    },
    {
      name: "billions",
      props: () => ({
        value: 2147483647,
        label: "messages sent in 2026",
        seconds: 3,
        suffix: "+",
      }),
      width: 1080,
      height: 1920,
      expect: [
        "The last moment says exactly “2,147,483,647+”, on one line.",
        "The number goes up from each moment to the next, or stays the same near the end.",
        "The label under it says “messages sent in 2026”.",
      ],
      measure: {
        "can be laid over a video": isOverlay,
        "lasts at most 3 seconds": ({ duration }) => duration < 3.05,
      },
    },
    {
      name: "small",
      props: () => ({ value: 3, label: "new offices", seconds: 2 }),
      width: 1080,
      height: 1080,
      expect: [
        "The last moment says exactly “3”, without anything before or after it.",
        "The label says “new offices”.",
        "The number and the label would stand out from white footage as well as from black footage.",
      ],
    },
    {
      name: "money",
      props: () => ({
        value: 48250,
        label: "raised for the children's hospital by our colleagues",
        seconds: 4,
        prefix: "€",
      }),
      width: 1080,
      height: 1080,
      expect: [
        "The last moment says exactly “€48,250”.",
        "The whole label is there, up to and including “by our colleagues”.",
      ],
    },
  ],
};
