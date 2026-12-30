import { FPS, PHOTOS } from "../src/brief.ts";
import type { Brief } from "../src/brief.ts";

const near = (seconds: number) => (output: { duration: number }) =>
  Math.abs(output.duration - seconds) < 0.1;

export const productPromo: Brief = {
  id: "product-promo",
  kind: "effie",
  prompt: `Make an effie fn called \`product-promo\`, with what it needs, for the products in our shop. Its props are \`name\`, \`price\` (a number, in euros), \`photoUrls\` (1 to 6 photos) and \`cta\`, such as "Order today". The texts come from our shop's system as they are, so some are long.

Each photo is on screen for 3 seconds, with some movement in it, and blends into the next. The name is on screen during all of the photos. Then comes an end card of 4 seconds with the name, the price and the call to action.

We buy media by the second, so the length must be exact: 3 seconds for each photo and 4 for the end card. We need it in 1:1 and 9:16, at ${FPS} frames per second. Photos to try it with: ${PHOTOS.water} and ${PHOTOS.plants}`,
  cases: [
    {
      name: "preview",
      width: 1080,
      height: 1920,
      expect: [
        "It shows photos with a name over them, and ends on a card with the name, a price and a call to action.",
      ],
    },
    {
      name: "two-photos",
      props: ({ photo }) => ({
        name: "River stone vase",
        price: 59,
        photoUrls: [photo("water"), photo("plants")],
        cta: "Order today",
      }),
      width: 1080,
      height: 1080,
      at: [0.1, 1, 2, 3, 4, 5, 5.7, 6.2, 7, 8, 9, 9.9],
      expect: [
        "The name “River stone vase” is there at each moment from 1 to 5 seconds.",
        "The first photo (water) shows at 1 and 2 seconds and the second (plants) at 4 and 5 seconds.",
        "At 8, 9 and 9.9 seconds, the end card shows the name, a price of 59 euros and “Order today”.",
      ],
      measure: { "lasts exactly 10 seconds": near(10) },
    },
    {
      name: "five-photos",
      props: ({ photo }) => ({
        name: "Hand-woven alpaca blanket with fringes, extra large",
        price: 1189.95,
        photoUrls: [
          photo("sea"),
          photo("road", { width: 1600, height: 900 }),
          photo("coffee"),
          photo("sky"),
          photo("plants"),
        ],
        cta: "Order before Friday, delivered before the holidays",
      }),
      width: 1080,
      height: 1920,
      expect: [
        "The whole name is there while the photos show, up to and including “extra large”.",
        "All five photos show, one after the other.",
        "The end card shows a price of 1189.95 euros and all of “Order before Friday, delivered before the holidays”.",
      ],
      measure: { "lasts exactly 19 seconds": near(19) },
    },
    {
      name: "one-photo",
      props: ({ photo }) => ({
        name: "Mug",
        price: 9.5,
        photoUrls: [photo("coffee")],
        cta: "Shop now",
      }),
      width: 1080,
      height: 1080,
      expect: ["The end card shows “Mug”, 9.50 euros and “Shop now”."],
      measure: { "lasts exactly 7 seconds": near(7) },
    },
  ],
};
