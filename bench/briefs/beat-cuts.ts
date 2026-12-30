import { FPS, PHOTOS } from "../src/brief.ts";
import type { Brief, PhotoName } from "../src/brief.ts";
import { changesAt, hasSoundThroughout, lasts } from "./video-measures.ts";

/** When each of the photos starts, and when the last one ends. */
const cuts = (photos: PhotoName[], bpm: number, beatsPerPhoto: number) =>
  [...photos, "end"].map((_, i) => (i * beatsPerPhoto * 60) / bpm);

/** The middle of the time that some of the photos show. */
const during = (starts: number[], photos: number[]) =>
  photos.map((n) => (starts[n - 1]! + starts[n]!) / 2);

const fast: PhotoName[] = [
  ...(["sea", "road", "coffee", "sky", "plants", "water"] as const),
  ...(["coffee", "sea", "plants", "road", "water", "sky"] as const),
  ...(["road", "coffee", "sea", "water", "plants", "sky"] as const),
  ...(["sea", "plants", "coffee", "water", "road", "sea"] as const),
];
const bars: PhotoName[] = [
  ...(["water", "sea", "plants", "sky", "coffee", "road"] as const),
  ...(["sea", "water", "coffee", "plants", "sky", "road"] as const),
];
const slow: PhotoName[] = ["plants", "sky", "road", "sea", "coffee"];

const fastCuts = cuts(fast, 97, 1);
const barCuts = cuts(bars, 174, 4);
const slowCuts = cuts(slow, 63.5, 4);

export const beatCuts: Brief = {
  id: "beat-cuts",
  kind: "effie",
  prompt: `Make an effie fn called \`beat-cuts\`: photos that cut to the next one on the beat of the music. Its props are \`musicUrl\`, \`bpm\` (the tempo, in beats per minute), \`beatsPerPhoto\` and \`photoUrls\`.

The first beat is at the very start of the music, and the music starts with the video. Each photo is there for \`beatsPerPhoto\` beats, the last one too, and then the video ends, with the music playing until that moment. They are hard cuts, and they must be on the beat up to the last one: our editors hear it when a cut is off.

Only the photos, which fill the frame and stay still, without any text on them. The same photo can come back later on.

The tempo is anything from 60 to 200 and not always a whole number, such as 92.5. There are 1 to 8 beats per photo and 3 to 30 photos, in any shape. We use it as 1:1, 4:5 and 9:16, at ${FPS} frames per second. Photos to try it with: ${PHOTOS.road}, ${PHOTOS.coffee}, ${PHOTOS.sky} and ${PHOTOS.sea}`,
  cases: [
    {
      name: "preview",
      width: 1080,
      height: 1080,
      expect: ["It shows several photos, one at a time, without any text."],
    },
    {
      name: "every-beat",
      props: ({ photo, music }) => ({
        musicUrl: music(),
        bpm: 97,
        beatsPerPhoto: 1,
        photoUrls: fast.map((name) => photo(name)),
      }),
      width: 1080,
      height: 1920,
      at: during(fastCuts, [1, 2, 3, 4, 5, 6, 19, 20, 21, 22, 23, 24]),
      expect: [
        "Every moment shows one photo that fills the whole frame, with nothing over it.",
        "The first six moments show, in this order: a beach by the sea, a road, a cup of coffee, a sky with clouds, green plants, blue water.",
        "The last six moments show, in this order: a beach by the sea, green plants, a cup of coffee, blue water, a road, a beach by the sea.",
      ],
      measure: {
        "lasts exactly 24 beats": lasts(fastCuts.at(-1)!),
        "cuts on every beat and nowhere else": (output) =>
          changesAt(output, fastCuts),
        "has music from start to end": hasSoundThroughout,
      },
    },
    {
      name: "every-bar",
      props: ({ photo, music }) => ({
        musicUrl: music(),
        bpm: 174,
        beatsPerPhoto: 4,
        photoUrls: bars.map((name) =>
          name === "sea" || name === "road"
            ? photo(name, { width: 1920, height: 1080 })
            : photo(name),
        ),
      }),
      width: 1080,
      height: 1080,
      at: during(barCuts, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]),
      expect: [
        "Every moment shows one photo that fills the whole frame, with nothing over it.",
        "The moments show, in this order: blue water, a beach by the sea, green plants, a sky with clouds, a cup of coffee, a road, a beach by the sea, blue water, a cup of coffee, green plants, a sky with clouds, a road.",
      ],
      measure: {
        "lasts exactly 48 beats": lasts(barCuts.at(-1)!),
        "cuts on every fourth beat and nowhere else": (output) =>
          changesAt(output, barCuts),
      },
    },
    {
      name: "slow",
      props: ({ photo, music }) => ({
        musicUrl: music(),
        bpm: 63.5,
        beatsPerPhoto: 4,
        photoUrls: slow.map((name) =>
          name === "sky"
            ? photo(name, { width: 1600, height: 900 })
            : photo(name),
        ),
      }),
      width: 1080,
      height: 1350,
      expect: [
        "It shows, in this order: green plants, a sky with clouds, a road, a beach by the sea, a cup of coffee.",
        "Every photo looks the same at each of the moments that show it, without a zoom or a move.",
      ],
      measure: {
        "lasts exactly 20 beats": lasts(slowCuts.at(-1)!),
        "cuts on every fourth beat and nowhere else": (output) =>
          changesAt(output, slowCuts),
        "has music from start to end": hasSoundThroughout,
      },
    },
  ],
};
