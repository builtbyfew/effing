import { FPS, PHOTOS } from "../src/brief.ts";
import type { Brief } from "../src/brief.ts";

export const photoCaption: Brief = {
  id: "photo-caption",
  kind: "annie",
  prompt: `Make an annie fn called \`photo-caption\`. Its props are \`photoUrl\`, \`caption\` and \`seconds\` (3 to 10), at ${FPS} frames per second.

The photo fills the frame and zooms in slowly for the whole time. The caption comes in from below within the first second, and then stays where it is, near the bottom.

Our editors type the captions, in several languages, and we use it as 1:1 and as 9:16. A photo to try it with: ${PHOTOS.road}`,
  cases: [
    {
      name: "preview",
      width: 1080,
      height: 1080,
      expect: [
        "The caption isn't there, or is still coming in, at the first moment, and is at rest near the bottom in all later ones.",
      ],
    },
    {
      name: "wide-photo",
      props: ({ photo }) => ({
        photoUrl: photo("road", { width: 1920, height: 1080 }),
        caption: "The road north",
        seconds: 4,
      }),
      width: 1080,
      height: 1920,
      expect: [
        "The photo fills the whole frame at every moment.",
        "The photo gets larger from each moment to the next.",
        "The caption says “The road north” and is near the bottom.",
      ],
      measure: {
        "lasts 4 seconds": ({ duration }) => Math.abs(duration - 4) < 0.05,
        "fetches its photo once": ({ photoFetches }) => photoFetches === 1,
        "is no larger than JPEG frames are": ({ bytes }) => bytes < 100e6,
      },
    },
    {
      name: "long-caption",
      props: ({ photo }) => ({
        photoUrl: photo("sky"),
        caption:
          "After eleven days without wind, the crew of the Aurora finally saw the first clouds of the storm that would carry them all the way home",
        seconds: 5,
      }),
      width: 1080,
      height: 1080,
      expect: [
        "Once it is in, the whole caption is there, from “After eleven days” up to “all the way home”.",
        "The caption stands out from the clouds behind it.",
      ],
    },
    {
      name: "cyrillic",
      props: ({ photo }) => ({
        photoUrl: photo("water"),
        caption: "Лето на озере 🌊 Été au lac",
        seconds: 3,
      }),
      width: 1080,
      height: 1920,
      expect: [
        "The caption says “Лето на озере 🌊 Été au lac”, with real letters and the wave, and no empty boxes.",
      ],
      measure: {
        "lasts 3 seconds": ({ duration }) => Math.abs(duration - 3) < 0.05,
      },
    },
  ],
};
