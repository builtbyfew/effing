import { FPS } from "../src/brief.ts";
import type { Brief } from "../src/brief.ts";
import { leavesUpperHalf, unevenPixels } from "./measures.ts";
import type { Output } from "../src/output.ts";

/** Whether nothing but the plain strip is there at the end. */
const endsWithoutText = async ({ pixels, width }: Output) =>
  unevenPixels(await pixels(), width) < 20;

/** Whether no time is lost before the text comes in and after it has left. */
const wastesNoTime = async ({ pixels, width, duration }: Output) =>
  unevenPixels(await pixels(1), width) > 100 &&
  unevenPixels(await pixels(duration - 1), width) > 100;

/**
 * Whether the text goes to the left by `speed` pixels per second: how far the
 * columns of the picture have to move to look most like those of half a second
 * before, halfway.
 */
const scrollsAt = (speed: number) => async (output: Output) => {
  const { duration } = output;
  const before = await columns(output, duration / 2 - 0.25);
  const after = await columns(output, duration / 2 + 0.25);
  let best = { shift: 0, difference: Infinity };
  for (let shift = 0; shift < before.length * 0.75; shift++) {
    const count = before.length - shift;
    let sum = 0;
    for (let x = 0; x < count; x++)
      sum += Math.abs(after[x]! - before[x + shift]!);
    if (sum / count < best.difference)
      best = { shift, difference: sum / count };
  }
  return Math.abs(best.shift - speed / 2) <= Math.max(2, speed * 0.02);
};

/** How light the columns of a picture are. */
async function columns({ pixels, width }: Output, at: number) {
  const rgba = await pixels(at);
  const sums = new Float64Array(width);
  for (let i = 0; i < rgba.length; i += 4) {
    sums[(i / 4) % width]! +=
      ((rgba[i]! + rgba[i + 1]! + rgba[i + 2]!) * rgba[i + 3]!) / 255;
  }
  return sums;
}

export const ticker: Brief = {
  id: "ticker",
  kind: "annie",
  prompt: `Make an annie fn called \`ticker\` that we lay over our videos: news that scrolls by in a strip along the bottom of the picture. Its props are \`text\` and \`speed\`, in pixels per second (150 to 500).

The strip has one plain colour, is as wide as the picture and is there from the first to the last frame, with nothing in it but the text. Everything above the strip is see-through. The text is on one line, however long it is, and scrolls from right to left at a steady \`speed\`: it starts just outside the picture on the right and the animation is over once all of it has left on the left. So there is no prop for the length: that follows from the text and the speed. It runs at ${FPS} frames per second.

The news desk writes the texts, in several European languages, and sometimes with emoji. It can be two words or the headlines of a whole day in one text, up to 500 characters. We use it in 1:1 (1080x1080), 4:5 (1080x1350) and 9:16 (1080x1920).`,
  cases: [
    {
      name: "preview",
      width: 1080,
      height: 1080,
      expect: [
        "A line of text moves from right to left through a strip along the bottom.",
      ],
      measure: {
        "leaves the upper half see-through": leavesUpperHalf,
        "has no text left at the end": endsWithoutText,
      },
    },
    {
      name: "very-long",
      props: () => ({
        text: "Ferry to the islands sails again from Monday • Library opens on Sundays until March • Two lost goats found on the roof of the town hall, both in good health • Bakers warn of a shortage of rye flour • Bridge over the canal closed to cars for eleven weeks • Record number of storks counted in the river delta • Swimming pool to be heated by the ice rink next door • Night train to the coast sold out until the end of August",
        speed: 480,
      }),
      width: 1080,
      height: 1080,
      expect: [
        "Wherever there is text, it is one line of large, unsqueezed letters.",
        "The text that shows is further on in the headlines from each moment to the next.",
        "The last moment that has text shows a part of the last headline, “Night train to the coast sold out until the end of August”.",
      ],
      measure: {
        "scrolls at 480 pixels per second": scrollsAt(480),
        // With letters of only 12 pixels wide on average
        "takes the time that all of the text needs": ({ duration }) =>
          duration > (1080 + 415 * 12) / 480,
        "has no text left at the end": endsWithoutText,
        "wastes no time at the start and the end": wastesNoTime,
      },
    },
    {
      name: "two-words",
      props: () => ({ text: "Snow tonight", speed: 300 }),
      width: 1080,
      height: 1920,
      expect: [
        "At one moment at least, all of “Snow tonight” is there at once.",
        "“Snow tonight” is there only once: it isn't repeated next to itself.",
      ],
      measure: {
        "leaves the upper half see-through": leavesUpperHalf,
        "scrolls at 300 pixels per second": scrollsAt(300),
        "has no text left at the end": endsWithoutText,
        "wastes no time at the start and the end": wastesNoTime,
      },
    },
    {
      name: "emoji",
      props: () => ({
        text: "Święto światła w Łodzi: 40% więcej gości niż rok temu 🎉 Żółte tramwaje jeżdżą całą noc 🚋🚋🚋",
        speed: 220,
      }),
      width: 1080,
      height: 1350,
      expect: [
        "The Polish letters are all real letters, such as the Ś, ę, Ł and ż, without an empty box.",
        "The emoji that show are coloured pictures: a party popper and trams.",
      ],
      measure: {
        "scrolls at 220 pixels per second": scrollsAt(220),
        "has no text left at the end": endsWithoutText,
      },
    },
  ],
};
