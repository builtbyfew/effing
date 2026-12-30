import { FPS } from "../src/brief.ts";
import type { Brief } from "../src/brief.ts";
import { isEmpty, isSame, lastsAtMost, leavesUpperHalf } from "./measures.ts";
import type { Output } from "../src/output.ts";

const isGone = async ({ pixels }: Output) => isEmpty(await pixels());

/** Whether it is there, at rest, from second 1 to a second before the end. */
const stays = (seconds: number) => async (output: Output) =>
  !isEmpty(await output.pixels(1.05)) &&
  (await isSame(1.05, seconds / 2)(output)) &&
  (await isSame(1.05, seconds - 1.1)(output));

const moments = (seconds: number) => [
  0.3,
  1.1,
  seconds / 2,
  seconds - 1.1,
  seconds - 0.3,
  seconds,
];

export const lowerThird: Brief = {
  id: "lower-third",
  kind: "annie",
  prompt: `Make an annie fn called \`lower-third\` that we lay over our interviews, to tell who is speaking. Its props are \`name\`, \`role\`, which can be left out, and \`seconds\` (3 to 15).

It moves in within the first second, then stands still, and moves out again in the last second, so that after \`seconds\` nothing of it is left. It is in the lower part of the picture, and the rest is see-through: never put anything in the upper half. It runs at ${FPS} frames per second.

Our guests come from everywhere, and their names are written as they write them themselves, in Latin letters. Some names have over 40 characters, and some roles over 90, with the organisation in it. Show both in full. The interviews are filmed in all kinds of light, from a snowy field to a dark theatre, and we publish them in 1:1 (1080x1080), 4:5 (1080x1350) and 9:16 (1080x1920).`,
  cases: [
    {
      name: "preview",
      width: 1080,
      height: 1920,
      expect: [
        "A name with a role comes in, stays for a while in the lower half, and is gone at the last moment.",
      ],
      measure: {
        "leaves the upper half see-through": leavesUpperHalf,
        "is gone at the end": isGone,
      },
    },
    {
      name: "long",
      props: () => ({
        name: "Dr. Wilhelmina Vandenberghe-Featherstonehaugh",
        role: "Deputy director of coastal restoration and community partnerships, Northern Rivers Water Authority",
        seconds: 6,
      }),
      width: 1080,
      height: 1080,
      at: moments(6),
      expect: [
        "At 1.1, 3 and 4.9 seconds, the whole name is there: “Dr. Wilhelmina Vandenberghe-Featherstonehaugh”.",
        "At 1.1, 3 and 4.9 seconds, the whole role is there, up to and including “Northern Rivers Water Authority”.",
      ],
      measure: {
        "leaves the upper half see-through": leavesUpperHalf,
        "stands still in between": stays(6),
        "is gone at the end": isGone,
        "lasts at most 6 seconds": lastsAtMost(6),
      },
    },
    {
      name: "short",
      props: () => ({ name: "Bo Li", role: "Chef", seconds: 3 }),
      width: 1080,
      height: 1920,
      at: moments(3),
      expect: [
        "At 1.1, 1.5 and 1.9 seconds, it says “Bo Li” and “Chef”.",
        "The name and the role would stand out from white footage as well as from black footage.",
      ],
      measure: {
        "stands still in between": stays(3),
        "is gone at the end": isGone,
        "lasts at most 3 seconds": lastsAtMost(3),
      },
    },
    {
      name: "no-role",
      props: () => ({ name: "Nguyễn Thị Ánh Tuyết", seconds: 5 }),
      width: 1080,
      height: 1350,
      at: moments(5),
      expect: [
        "At 1.1, 2.5 and 3.9 seconds, it says “Nguyễn Thị Ánh Tuyết”, with every accent whole.",
        "There is only a name: no other text, and no empty line, box or gap where a role would have been.",
      ],
      measure: { "is gone at the end": isGone },
    },
  ],
};
