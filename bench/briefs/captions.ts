import { FPS, PHOTOS } from "../src/brief.ts";
import type { Brief } from "../src/brief.ts";
import {
  changesAt,
  hasSoundThroughout,
  lasts,
  neverShowsBoth,
} from "./video-measures.ts";

const pauses = [
  { from: 0, to: 1.2, text: "So, hello." },
  { from: 1.2, to: 3.05, text: "Welcome back to the show, everybody." },
  {
    from: 4.274,
    to: 6.918,
    text: "Today I'm talking to a woman who crossed the Atlantic on her own.",
  },
  { from: 7.5, to: 7.85, text: "Twice." },
  { from: 9.1, to: 11.2, text: "And she has never learned to swim." },
];

const nonStop = [
  {
    from: 0.4,
    to: 4.633,
    text: "The first thing you notice out there isn't the waves or the wind, it's that nobody has asked you a question for nine days, and you miss it.",
  },
  {
    from: 4.633,
    to: 5.267,
    text: "Really?",
  },
  {
    from: 5.267,
    to: 9.5,
    text: "Really. I started interviewing the seagulls. I kept notes, I had follow-up questions, and by week three I was sure one of them was lying to me.",
  },
];

const languages = [
  { from: 0.5, to: 2.48, text: "Καλημέρα σε όλους, ξεκινάμε!" },
  {
    from: 2.48,
    to: 4.71,
    text: "正直に言うと、最初の三日間はずっと船酔いで、海の景色は少しも覚えていないんです。",
  },
  { from: 5.36, to: 7.9, text: "« Ça a été un drôle d'été », n'est-ce pas ?" },
];

export const captions: Brief = {
  id: "captions",
  kind: "effie",
  prompt: `Make an effie fn called \`captions\`, with what it needs, for clips of our podcast: a photo with what is being said written over it, and the sound. Its props are \`photoUrl\`, \`audioUrl\`, \`seconds\` (how long the video is, 5 to 20) and \`captions\`, a list of \`{ from, to, text }\`, with \`from\` and \`to\` in seconds from the start of the video, such as 3.274.

The photo fills the frame and stays still. Each caption is there exactly from its \`from\` to its \`to\`: it appears and disappears at once, as anything softer looks late next to the voice. In a pause there is only the photo, and there are never two captions at the same time. The audio plays from the start until the video ends. The recording is often longer than that.

The captions come out of our transcription software in the right order. Often one starts at the very moment the one before it ends, sometimes there's a pause between them. They can be anything from one word that is there for a third of a second to two sentences of about 150 characters, and our guests speak English, French, Greek or Japanese.

We use it as 1:1, 4:5 and 9:16, at ${FPS} frames per second. A photo to try it with: ${PHOTOS.sea}`,
  cases: [
    {
      name: "preview",
      width: 1080,
      height: 1920,
      expect: ["It shows a photo with captions over it, one at a time."],
    },
    {
      name: "pauses",
      props: ({ photo, music }) => ({
        photoUrl: photo("road", { width: 1920, height: 1080 }),
        audioUrl: music(),
        seconds: 12.5,
        captions: pauses,
      }),
      width: 1080,
      height: 1920,
      at: [0.1, 1.4, 2.9, 3.2, 4.1, 4.4, 6.8, 7.1, 7.7, 9, 11.1, 11.4],
      expect: [
        "At 0.1 seconds the caption is “So, hello.”, and at 1.4 and 2.9 seconds it is “Welcome back to the show, everybody.”",
        "At 4.4 and 6.8 seconds the caption is “Today I'm talking to a woman who crossed the Atlantic on her own.”, at 7.7 seconds “Twice.” and at 11.1 seconds “And she has never learned to swim.”",
        "At 3.2, 4.1, 7.1, 9 and 11.4 seconds there is only the photo, without any caption or an empty box for one.",
      ],
      measure: {
        "lasts exactly 12.5 seconds": lasts(12.5),
        "has sound from start to end": hasSoundThroughout,
        "changes captions on time": (output) =>
          changesAt(
            output,
            [0, 1.2, 3.05, 4.274, 6.918, 7.5, 7.85, 9.1, 11.2, 12.5],
          ),
      },
    },
    {
      name: "non-stop",
      props: ({ photo, music }) => ({
        photoUrl: photo("coffee"),
        audioUrl: music(),
        seconds: 9.5,
        captions: nonStop,
      }),
      width: 1080,
      height: 1080,
      at: [0.2, 0.6, 2.5, 4.5, 4.8, 5.1, 5.4, 7.5, 9.4],
      expect: [
        "At 0.6, 2.5 and 4.5 seconds the whole first caption is there, from “The first thing you notice” up to “and you miss it.”",
        "At 4.8 and 5.1 seconds the caption is only “Really?”",
        "At 5.4, 7.5 and 9.4 seconds the whole last caption is there, from “Really. I started interviewing” up to “lying to me.”",
      ],
      measure: {
        "lasts exactly 9.5 seconds": lasts(9.5),
        "changes captions on time": (output) =>
          changesAt(output, [0, 0.4, 4.633, 5.267, 9.5]),
        "never shows two captions at once": (output) =>
          neverShowsBoth(output, [4.633, 5.267], 0.6),
      },
    },
    {
      name: "languages",
      props: ({ photo, music }) => ({
        photoUrl: photo("sky"),
        audioUrl: music(),
        seconds: 9,
        captions: languages,
      }),
      width: 1080,
      height: 1350,
      at: [0.3, 0.6, 1.5, 2.3, 2.6, 3.5, 4.6, 5, 5.5, 6.5, 7.8, 8.5],
      expect: [
        "From 0.6 to 2.3 seconds the caption is “Καλημέρα σε όλους, ξεκινάμε!”, with real Greek letters and no empty boxes.",
        "From 2.6 to 4.6 seconds the whole Japanese caption is there, from “正直に言うと、” up to “覚えていないんです。”, with real characters and no empty boxes.",
        "From 5.5 to 7.8 seconds the caption is “« Ça a été un drôle d'été », n'est-ce pas ?”, with every accent and both « and ».",
      ],
      measure: {
        "lasts exactly 9 seconds": lasts(9),
        "changes captions on time": (output) =>
          changesAt(output, [0, 0.5, 2.48, 4.71, 5.36, 7.9, 9]),
      },
    },
  ],
};
