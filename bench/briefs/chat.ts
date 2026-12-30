import { FPS } from "../src/brief.ts";
import type { Brief } from "../src/brief.ts";
import { fillsFrame, isSame, lastsAtMost } from "./measures.ts";
import type { Output } from "../src/output.ts";

/** Whether something was added in every 2 seconds, and nothing after that. */
const adds = (messages: number) => async (output: Output) => {
  for (let i = 1; i < messages; i++) {
    if (await isSame(i * 2 - 0.5, i * 2 + 1.5)(output)) return false;
  }
  return isSame(messages * 2 - 0.9)(output);
};

/** When each message is the latest, and in place. */
const moments = (messages: number) =>
  Array.from({ length: messages }, (_, i) => i * 2 + 1.5);

export const chat: Brief = {
  id: "chat",
  kind: "annie",
  isPostedItself: true,
  prompt: `Make an annie fn called \`chat\` that plays a conversation between two people as on a phone, in chat bubbles. Its props are \`contact\`, the name of the other person, and \`messages\`, a list of 2 to 8 objects with a \`text\` and \`from\`, which is "me" or "them".

The name of the contact is at the top, all the time. My messages are on the right and theirs on the left, in another colour. The first message comes in right away and then there is a new one every 2 seconds, below the ones before it, each of them in place within a second. After the last one the conversation stands still, and the whole is over at most 3 seconds after that one came in. When there is no more room, the older messages move up and out of view, behind the name, as in any chat app: the newest message is always there in full.

It runs at ${FPS} frames per second. The conversations are written by our community team: from "ok" to messages of 200 characters, with emoji, and sometimes an emoji by itself, and one person can send several in a row. We post them as they are, with nothing under them, in 1:1 (1080x1080), 4:5 (1080x1350) and 9:16 (1080x1920).`,
  cases: [
    {
      name: "preview",
      width: 1080,
      height: 1920,
      expect: [
        "Messages in chat bubbles come in one after the other, some on the left and some on the right, under a name.",
      ],
      measure: { "fills the frame": fillsFrame },
    },
    {
      name: "eight-long",
      props: () => ({
        contact: "Marguerite",
        messages: [
          {
            from: "them",
            text: "Hi! I just walked past the old cinema on the square and there is a sign on the door: they are looking for people who want to help to open it again this spring. Isn't that something for us?",
          },
          {
            from: "me",
            text: "Really? I thought they were going to tear it down. My grandparents met there, in the third row, during a film that neither of them could remember anything about afterwards.",
          },
          { from: "them", text: "That settles it then" },
          {
            from: "them",
            text: "They need someone for the projector, two people for the bar, and somebody who dares to climb on the roof to have a look at the letters. The C and the M have not lit up since 1998.",
          },
          { from: "me", text: "I'm not going on any roof" },
          {
            from: "me",
            text: "But I could do the projector. I still have the manual of the one we had at school, and I think it is even the same brand. How hard can it be?",
          },
          {
            from: "them",
            text: "Famous last words. The first meeting is on Thursday at eight, in the foyer. Bring a warm coat, because the heating has not worked since the C and the M went out.",
          },
          {
            from: "me",
            text: "I'll be there. Tell them that I want to sit in the third row when it opens, and that I will bring two very old people who would love to see how that film ends.",
          },
        ],
      }),
      width: 1080,
      height: 1080,
      at: moments(8),
      expect: [
        "At each moment, the newest message is there in full. In order, the messages start with “Hi! I just walked”, “Really? I thought”, “That settles it”, “They need someone”, “I'm not going”, “But I could”, “Famous last words” and “I'll be there”.",
        "The name “Marguerite” is at the top at every moment, and no message can be seen through it or over it.",
        "The messages are in the order in which they were sent, the newest at the bottom.",
        "In the last moment, the last message is there up to and including “how that film ends.”, on the right.",
      ],
      measure: {
        "adds a message every 2 seconds": adds(8),
        "lasts at most 17 seconds": lastsAtMost(17),
      },
    },
    {
      name: "two-short",
      props: () => ({
        contact: "Jo",
        messages: [
          { from: "me", text: "Did you feed the cat?" },
          { from: "them", text: "ok" },
        ],
      }),
      width: 1080,
      height: 1920,
      at: [0.5, 1.5, 1.9, 2.5, 3.5, 5],
      expect: [
        "At 1.5 and 1.9 seconds, the only message is “Did you feed the cat?”, on the right.",
        "In the last moment there are two messages, “Did you feed the cat?” on the right and “ok” on the left, below it.",
        "The bubble of “ok” is much narrower than that of “Did you feed the cat?”.",
      ],
      measure: {
        "adds a message every 2 seconds": adds(2),
        "lasts at most 5 seconds": lastsAtMost(5),
      },
    },
    {
      name: "emoji",
      props: () => ({
        contact: "Zoë & Çağla",
        messages: [
          { from: "them", text: "We're here!! 🏕️" },
          { from: "them", text: "👩‍👩‍👧‍👦" },
          {
            from: "me",
            text: "Already?? 😱 The key is under the blue flowerpot 🪴 and the dog only looks dangerous 🐕",
          },
          { from: "them", text: "He ate the map 🗺️" },
          { from: "me", text: "👍🏽" },
        ],
      }),
      width: 1080,
      height: 1350,
      at: moments(5),
      expect: [
        "The name at the top is “Zoë & Çağla”.",
        "The second message is one emoji of a family, not four separate people or faces.",
        "In the last moment, the newest message is a thumbs up, on the right.",
        "All emoji are coloured pictures, and there is no empty box.",
      ],
      measure: { "adds a message every 2 seconds": adds(5) },
    },
  ],
};
