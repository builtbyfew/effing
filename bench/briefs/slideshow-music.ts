import { PHOTOS } from "../src/brief.ts";
import type { Brief } from "../src/brief.ts";

const near = (seconds: number) => (output: { duration: number }) =>
  Math.abs(output.duration - seconds) < 0.1;

/** This one changes a video that is there: the slideshow of the starter. */
export const slideshowMusic: Brief = {
  id: "simple-slideshow",
  kind: "effie",
  prompt: `This project has a slideshow, \`simple-slideshow\`. If it isn't there yet, make it first: an effie fn that shows \`slides\`, each with a \`text\`, an \`imageUrl\` and a \`duration\` in seconds, where a slide moves in over the last second of the one before it, so a video lasts the sum of the durations less a second for every slide after the first. Photos to try it with: ${PHOTOS.water} and ${PHOTOS.road}

Give it two more props, which can both be left out: \`musicUrl\`, for music under the whole video that fades out over the last 2 seconds, and \`outro\`, a text. With an \`outro\`, the video ends with 3 more seconds of that text, large, on a plain dark background. The outro cuts in: it doesn't overlap the last slide.

Videos without the new props must stay as they are.`,
  cases: [
    {
      name: "as-it-was",
      props: ({ photo }) => ({
        slides: [
          { text: "First", imageUrl: photo("sky"), duration: 3 },
          { text: "Second", imageUrl: photo("sea"), duration: 4 },
        ],
      }),
      width: 1080,
      height: 1080,
      expect: [
        "It shows two slides, one with “First” and one with “Second”, and nothing after them.",
      ],
      measure: {
        "lasts exactly 6 seconds": near(6),
        "is silent": async ({ loudest }) => (await loudest(0, 6)) < -60,
      },
    },
    {
      name: "music-and-outro",
      props: ({ photo, music }) => ({
        slides: [
          { text: "Our summer", imageUrl: photo("sea"), duration: 4 },
          { text: "Our autumn", imageUrl: photo("road"), duration: 4 },
        ],
        musicUrl: music(),
        outro: "See you next year!",
      }),
      width: 1080,
      height: 1920,
      at: [0.5, 2, 3.5, 5, 6.5, 6.9, 7.1, 8, 9, 9.9],
      expect: [
        "From 7.1 seconds on, only “See you next year!” shows, large, on a plain dark background.",
        "At 5 and 6.5 seconds, the second slide shows, without any of the outro.",
        "At 9.9 seconds the outro still shows in full.",
      ],
      measure: {
        "lasts exactly 10 seconds": near(10),
        "has music from the start": async ({ loudest }) =>
          (await loudest(0, 1)) > -30,
        "has music until the last 2 seconds": async ({ loudest }) =>
          (await loudest(7, 8)) > -30,
        "fades the music out": async ({ loudest }) =>
          (await loudest(9.9, 10)) < (await loudest(7, 8)) - 12,
      },
    },
    {
      name: "long-outro",
      props: ({ photo }) => ({
        slides: [{ text: "Hello", imageUrl: photo("plants"), duration: 3 }],
        outro: "Thank you to all 214 volunteers who made the festival possible",
      }),
      width: 1080,
      height: 1080,
      expect: [
        "The whole outro is there at the end, up to and including “made the festival possible”.",
      ],
      measure: {
        "lasts exactly 6 seconds": near(6),
      },
    },
  ],
};
