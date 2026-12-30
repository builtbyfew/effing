import { FPS, PHOTOS } from "../src/brief.ts";
import type { Brief } from "../src/brief.ts";
import type { Output } from "../src/output.ts";
import { hasNoCutsAt, lasts } from "./video-measures.ts";

/** What to measure of a countdown of this many. */
const measuresOf = (count: number) => ({
  [`lasts exactly ${count * 3 + 3} seconds`]: lasts(count * 3 + 3),
  "goes from one to the next without a cut": (output: Output) =>
    hasNoCutsAt(
      output,
      Array.from({ length: count }, (_, i) => 2 + i * 3),
    ),
});

export const topList: Brief = {
  id: "top-list",
  kind: "effie",
  prompt: `Make an effie fn called \`top-list\`, with what it needs, for the countdown we make every week. Its props are \`title\`, such as "The 5 best walks near town", and \`items\`, 3 to 7 of them, each with a \`title\`, a \`photoUrl\` and a \`note\`. The first item in the list is number one.

It opens with the title. Then it counts down, from the last item in the list to number one. Each item shows its photo, its number, large, its title and its note. It goes from each to the next with a transition of about half a second, whichever suits it, so without plain cuts.

It goes into a slot of a fixed length, so that must be exact: 2 seconds for the title, 3 seconds for each item and 1 second more for number one. The transitions are part of that and make it no shorter or longer: a list of 5 lasts 18 seconds.

Our editors write the texts. The titles, of the list and of the items, are up to 60 characters and the notes up to 120. We use it as 1:1, 4:5 and 9:16, at ${FPS} frames per second. Photos to try it with: ${PHOTOS.road}, ${PHOTOS.sea} and ${PHOTOS.plants}`,
  cases: [
    {
      name: "preview",
      width: 1080,
      height: 1920,
      expect: [
        "It opens with a title and then counts down to number 1, with a photo, a title and a note for each number.",
      ],
    },
    {
      name: "three",
      props: ({ photo }) => ({
        title: "Places to do nothing",
        items: [
          { title: "Bed", photoUrl: photo("coffee"), note: "Open all day." },
          { title: "The beach", photoUrl: photo("sea"), note: "Bring a hat." },
          {
            title: "The garden",
            photoUrl: photo("plants"),
            note: "It's free.",
          },
        ],
      }),
      width: 1080,
      height: 1080,
      at: [1, 3.5, 4.2, 6.5, 7.2, 9.5, 10.5, 11.9],
      expect: [
        "At 1 second it shows the title “Places to do nothing”.",
        "At 3.5 seconds it shows number 3 with “The garden” and green plants, at 6.5 seconds number 2 with “The beach” and a beach, and at 9.5 seconds number 1 with “Bed” and a cup of coffee.",
        "At 11.9 seconds number 1 is still there in full, with “Bed” and “Open all day.”",
      ],
      measure: measuresOf(3),
    },
    {
      name: "seven",
      props: ({ photo }) => ({
        title: "The 7 best day trips by train",
        items: [
          {
            title: "Over the viaduct",
            photoUrl: photo("road"),
            note: "Sit on the left for the view.",
          },
          {
            title: "To the last stop",
            photoUrl: photo("sea"),
            note: "The line ends on the beach.",
          },
          {
            title: "The night train",
            photoUrl: photo("sky"),
            note: "Leaves at 22:14, back for breakfast.",
          },
          {
            title: "The lake loop",
            photoUrl: photo("water", { width: 1920, height: 1080 }),
            note: "Three stations, one swim.",
          },
          {
            title: "The gardens",
            photoUrl: photo("plants"),
            note: "Best in May.",
          },
          {
            title: "Coffee and back",
            photoUrl: photo("coffee"),
            note: "Forty minutes each way.",
          },
          {
            title: "The coast road",
            photoUrl: photo("road", { width: 1600, height: 900 }),
            note: "By bus when the trains don't run.",
          },
        ],
      }),
      width: 1080,
      height: 1920,
      at: [1, 3.5, 6.5, 9.5, 12.5, 15.5, 18.5, 21.5, 23.9],
      expect: [
        "It counts down without leaving one out: 7 at 3.5 seconds, 6 at 6.5, 5 at 9.5, 4 at 12.5, 3 at 15.5, 2 at 18.5 and 1 at 21.5 seconds.",
        "The titles from 7 to 1 are “The coast road”, “Coffee and back”, “The gardens”, “The lake loop”, “The night train”, “To the last stop” and “Over the viaduct”.",
        "Each number is written larger than the title of its item.",
        "At 23.9 seconds number 1 is still there in full, with “Over the viaduct” and “Sit on the left for the view.”",
      ],
      measure: measuresOf(7),
    },
    {
      name: "long-texts",
      props: ({ photo }) => ({
        title: "Four things our readers would rather keep to themselves",
        items: [
          {
            title: "The bakery behind the station that only opens at night",
            photoUrl: photo("coffee"),
            note: "Knock twice, pay in coins, and don't ask what is in the round ones, because nobody who works there has ever told anyone.",
          },
          {
            title: "Swimming in the old quarry before the school bus arrives",
            photoUrl: photo("water"),
            note: "The water is eleven degrees in July, which is why you'll have it to yourself, and why you'll be out of it soon.",
          },
          {
            title: "A bench",
            photoUrl: photo("sky", { width: 1600, height: 900 }),
            note: "They wouldn't say which.",
          },
          {
            title: "Crème brûlée at “Chez Zoë”, on the terrace, in October",
            photoUrl: photo("plants"),
            note: "Ask for a blanket and a table by the wall, where the sun stays until six and the waiters forget that you're there.",
          },
        ],
      }),
      width: 1080,
      height: 1080,
      at: [1, 1.4, 3.5, 4.2, 6.5, 7.2, 9.5, 10.2, 12.5, 13.5, 14.9],
      expect: [
        "At 1 second the whole title is there, up to and including “rather keep to themselves”.",
        "At 3.5 seconds it shows number 4 with all of “Crème brûlée at “Chez Zoë”, on the terrace, in October” and the note up to and including “forget that you're there.”",
        "At 9.5 seconds it shows number 2 with the whole title, up to “the school bus arrives”, and the note up to “out of it soon.”",
        "At 12.5 seconds it shows number 1 with the whole title, up to “only opens at night”, and the note up to “has ever told anyone.”",
      ],
      measure: measuresOf(4),
    },
  ],
};
