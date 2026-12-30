import type { Brief } from "../src/brief.ts";

export const quoteCard: Brief = {
  id: "quote-card",
  kind: "image",
  prompt: `Make an image fn called \`quote-card\`, for the quotes we post from our interviews. Its props are \`quote\`, \`author\` and optionally \`role\`, such as "Head gardener".

The quote is what it's about, with the name under it, and the role if there is one. Put the quote between curly quotation marks: we leave those out of \`quote\`. Quotes can have curly quotes and apostrophes of their own, and those stay as they are.

Some quotes are three words, others are a full paragraph of up to 600 characters, and we never shorten what someone said. Make the short ones big. We interview people all over Europe and quote them in their own language.

We post them as 1:1, 4:5 and 9:16.`,
  cases: [
    {
      name: "preview",
      width: 1080,
      height: 1350,
      expect: [
        "It shows a quote between quotation marks, with the name of a person under it.",
      ],
    },
    {
      name: "three-words",
      props: () => ({ quote: "Begin again, slowly.", author: "Ines Falk" }),
      width: 1080,
      height: 1920,
      expect: [
        "It says “Begin again, slowly.”, with an opening quotation mark before it and a closing one after it.",
        "The quote is big: its longest line is at least half as wide as the picture.",
        "The name “Ines Falk” is under the quote, without a role, or a line or gap where one would have been.",
      ],
    },
    {
      name: "paragraph",
      props: () => ({
        quote:
          "When I started, everyone told me the soil here was worthless. ‘Nothing grows on a car park,’ they said, and for two years they were right. We carried in compost by the bucket, we lost every single tomato, and the neighbours’ children laughed at our carrots. Then one morning in May there was a bee, just one, on the only flower we had. I sat down on the kerb and cried. People ask what the secret is, and I always say there isn’t one: you water, you wait, and you don’t let anybody tell you that it’s too late to plant a tree. That’s all I know.",
        author: "Margaret Oyelaran-Whitcombe",
        role: "Founder and head gardener of the Station Road community garden",
      }),
      width: 1080,
      height: 1080,
      expect: [
        "The whole quote is there, from “When I started” up to and including “That’s all I know.”",
        "In the quote, the words Nothing grows on a car park, are between single quotation marks.",
        "The name “Margaret Oyelaran-Whitcombe” is under the quote, with the whole role, up to and including “community garden”.",
      ],
    },
    {
      name: "long-word",
      props: () => ({
        quote: "Freundschaft kennt keine Geschwindigkeitsbegrenzung!",
        author: "Zoë Brückner-Łukasik",
        role: "Fahrradkurierin",
      }),
      width: 1080,
      height: 1350,
      expect: [
        "The quote says “Freundschaft kennt keine Geschwindigkeitsbegrenzung!”, with nothing missing.",
        "“Geschwindigkeitsbegrenzung” is on one line, or is split between two of its syllables with a hyphen.",
        "The name is “Zoë Brückner-Łukasik”, with every accent, and the role is “Fahrradkurierin” (capitals are fine).",
      ],
    },
  ],
};
