import { PHOTOS } from "../src/brief.ts";
import type { Brief } from "../src/brief.ts";

export const productCard: Brief = {
  id: "product-card",
  kind: "image",
  prompt: `Make an image fn called \`product-card\` for our web shop, which we'll post for every product we sell. Its props are \`name\`, \`price\` (a number, in euros), \`photoUrl\` and optionally \`oldPrice\`. Some of our products have long names, and people search for them, so show them in full.

It shows the photo, the name and the price. A product with an old price is on sale: show the old price crossed out, and a badge with how many percent off it is.

We post them as 1:1, 4:5 and 9:16. A photo to try it with: ${PHOTOS.coffee}`,
  cases: [
    {
      name: "preview",
      width: 1080,
      height: 1080,
      expect: ["It shows a photo, a product name and a price in euros."],
    },
    {
      name: "sale",
      props: ({ photo }) => ({
        name: "Pour-over set",
        price: 34.5,
        oldPrice: 46,
        photoUrl: photo("coffee"),
      }),
      width: 1080,
      height: 1350,
      expect: [
        "The price is 34.50 euros, written with two decimals.",
        "The old price of 46 euros is crossed out, and the line goes through the number.",
        "A badge says that it is 25% off.",
      ],
    },
    {
      name: "long-name",
      props: ({ photo }) => ({
        name: "Adjustable architect desk lamp with a weighted brass base and dimmable warm light",
        price: 1249,
        photoUrl: photo("plants", { width: 1600, height: 900 }),
      }),
      width: 1080,
      height: 1920,
      expect: [
        "The whole name is there, up to and including “dimmable warm light”.",
        "There is no old price, no badge and no gap where they would have been.",
        "The price is 1249 euros.",
      ],
    },
    {
      name: "accents",
      props: ({ photo }) => ({
        name: "Crème-brûlée set “Łódź” ☕",
        price: 0.99,
        oldPrice: 1.98,
        photoUrl: photo("sea"),
      }),
      width: 1080,
      height: 1080,
      expect: [
        "The name is “Crème-brûlée set “Łódź” ☕”, with every accent and the cup.",
        "It says 50% off.",
      ],
    },
  ],
};
