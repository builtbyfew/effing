import { FPS } from "../src/brief.ts";
import type { Brief } from "../src/brief.ts";
import { fillsFrame, isSame, lastsAtMost } from "./measures.ts";
import type { Output } from "../src/output.ts";

/** Whether the card turns when it should, and stands still before and after. */
const turnsAfter = (seconds: number) => async (output: Output) =>
  (await isSame(0, seconds - 0.1)(output)) &&
  !(await isSame(0, seconds + 0.5)(output)) &&
  !(await isSame(seconds + 0.5)(output)) &&
  (await isSame(seconds + 1.1)(output));

const moments = (seconds: number) =>
  [-seconds, -0.1, 0.3, 0.4, 0.6, 0.7, 1.1].map((after) => seconds + after);

export const cardFlip: Brief = {
  id: "card-flip",
  kind: "annie",
  isPostedItself: true,
  prompt: `Make an annie fn called \`card-flip\` for our daily quiz: a card with a question on the front, which turns around to the answer on its back. Its props are \`question\`, \`answer\` and \`seconds\`, how long people get to think (2 to 8).

The card is in the middle of the picture from the first frame, on a background that fills the picture. The question stands still for \`seconds\`. Then the card turns around in exactly one second, in 3D and in perspective, left to right like a revolving door, and you see the front turn away and the back come round. Then the answer stands still, and the whole is over at most 3 seconds after the turn. It is one card, so its front and back are equally large. It runs at ${FPS} frames per second.

Our quiz makers write anything from a question of three words to one of 200 characters, and an answer can be a single digit or an explanation of up to 250 characters. We post it in 1:1 (1080x1080), 4:5 (1080x1350) and 9:16 (1080x1920).`,
  cases: [
    {
      name: "preview",
      width: 1080,
      height: 1080,
      expect: [
        "It starts with a question on a card, and ends with the answer to it on that card.",
      ],
      measure: { "fills the frame": fillsFrame },
    },
    {
      name: "one-digit",
      props: () => ({
        question: "How many hearts does an octopus have?",
        answer: "3",
        seconds: 2,
      }),
      width: 1080,
      height: 1920,
      at: moments(2),
      expect: [
        "At 0 and 1.9 seconds the card says “How many hearts does an octopus have?”, and the answer is nowhere to be seen.",
        "In the last moment the answer on the card is “3”, and not mirrored.",
        "At 2.4 or 2.6 seconds, or at both, the card is seen at an angle in perspective: of its left and right edge, one is longer than the other.",
        "The card is as large in the last moment as it is in the first.",
      ],
      measure: {
        "turns after 2 seconds, in one second": turnsAfter(2),
        "lasts at most 6 seconds": lastsAtMost(6),
      },
    },
    {
      name: "long-answer",
      props: () => ({
        question: "Why is the sky blue?",
        answer:
          "Sunlight is a mix of all colours. The air scatters short waves, such as blue, far more than long ones, such as red. So blue light reaches your eyes from every direction, while the rest mostly comes straight from the sun.",
        seconds: 3,
      }),
      width: 1080,
      height: 1080,
      at: moments(3),
      expect: [
        "In the last moment the whole answer is on the card, from “Sunlight is a mix” up to “straight from the sun.”, and not mirrored.",
        "At 0 and 2.9 seconds the card says “Why is the sky blue?”.",
        "The card is as large in the last moment as it is in the first.",
        "The edge of the picture cuts nothing off the card at any moment, also while it turns.",
      ],
      measure: {
        "turns after 3 seconds, in one second": turnsAfter(3),
      },
    },
    {
      name: "long-question",
      props: () => ({
        question:
          "Which explorer was the first to reach the South Pole, on 14 December 1911, five weeks before a British expedition that had set out at about the same time and arrived to find a tent and a letter?",
        answer: "Roald Amundsen 🇳🇴",
        seconds: 7.5,
      }),
      width: 1080,
      height: 1350,
      at: moments(7.5),
      expect: [
        "At 0 and 7.4 seconds the whole question is on the card, from “Which explorer” up to “a tent and a letter?”.",
        "In the last moment the card says “Roald Amundsen” with a Norwegian flag, and not mirrored.",
        "No moment shows the question and the answer at once, or one of them mirrored.",
      ],
      measure: {
        "turns after 7.5 seconds, in one second": turnsAfter(7.5),
      },
    },
  ],
};
