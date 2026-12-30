import { FPS, PHOTOS } from "../src/brief.ts";
import type { Brief } from "../src/brief.ts";
import type { Output } from "../src/output.ts";
import { keepsInPlace, lasts, slidesInFromRight } from "./video-measures.ts";

const BLUE: [number, number, number] = [0x1d, 0x3f, 0xbb];

/** When each photo after the first comes in. */
const changes = (photos: number) =>
  Array.from({ length: photos - 1 }, (_, i) => (i + 1) * 3);

/** What to measure of a video with this many photos. */
const measuresOf = (photos: number) => ({
  [`lasts exactly ${photos * 3 + 5} seconds`]: lasts(photos * 3 + 5),
  "keeps the name of the agency in its place": (output: Output) =>
    keepsInPlace(
      output,
      BLUE,
      [0, ...changes(photos)].map((start) => start + 1.5),
      [
        0,
        ...[...changes(photos), photos * 3].flatMap((time) =>
          [-12, -8, -4, -1, 0, 1, 4, 8, 12].map((n) => time + n / FPS),
        ),
        photos * 3 + 2.5,
        photos * 3 + 4.9,
      ],
    ),
  "slides every next photo in from the right": (output: Output) =>
    slidesInFromRight(output, changes(photos)),
});

export const listingVideo: Brief = {
  id: "listing-video",
  kind: "effie",
  prompt: `Make an effie fn called \`listing-video\`, with what it needs, for the houses that estate agents sell with our software. Its props are:

- \`address\`
- \`price\`, a number in whole euros, to write like €425,000
- \`photoUrls\`, 2 to 6 photos
- \`facts\`, 3 to 6 of them, each with a \`label\` and a \`value\`, such as { "label": "Bedrooms", "value": "4" }
- \`agentName\` and \`agentPhone\`
- \`agency\`, the name of the agency

Every photo gets 3 seconds. The next one slides in from the right, in half a second, and apart from that the photos don't move, as zooming makes rooms look odd. The address and the price are on screen during all of the photos. Then comes an end card of 5 seconds with all of the facts and the name and phone number of the agent. So a video lasts 3 seconds for each photo and 5 for the end card, exactly.

The name of the agency is in white on a solid block of blue, #1D3FBB, in the top left corner. It's there during the whole video, on the end card too, and stays exactly where it is, also while the photos slide.

The agents fill in everything themselves: an address can be a line of 80 characters, a value "South-facing, 64 m² with a covered terrace", and an agency "Vale" or "Lantern & Quill Homes". They post the videos as 1:1, 4:5 and 9:16, at ${FPS} frames per second. Photos to try it with: ${PHOTOS.plants} and ${PHOTOS.sky}`,
  cases: [
    {
      name: "preview",
      width: 1080,
      height: 1920,
      expect: [
        "It shows photos with an address and a price, and ends on a card with facts and the name and phone number of an agent.",
        "The name of an agency is in the top left corner at every moment, in white on blue.",
      ],
    },
    {
      name: "two-photos",
      props: ({ photo }) => ({
        address: "7 Mill Lane, Ashcombe",
        price: 95000,
        photoUrls: [photo("sea"), photo("road")],
        facts: [
          { label: "Bedrooms", value: "1" },
          { label: "Area", value: "48 m²" },
          { label: "Plot", value: "None" },
        ],
        agentName: "Jo Pell",
        agentPhone: "07700 900142",
        agency: "Vale",
      }),
      width: 1080,
      height: 1350,
      at: [0.5, 1, 2, 3.8, 4.5, 5.2, 8, 9, 10, 10.9],
      expect: [
        "From 0.5 to 5.2 seconds, the address “7 Mill Lane, Ashcombe” and the price “€95,000” are there at every moment.",
        "From 8 seconds on, the end card shows bedrooms 1, area 48 m² and plot None, with “Jo Pell” and “07700 900142”.",
        "“Vale” is in white on a blue block in the top left corner at every moment, at the same place and in the same size.",
      ],
      measure: measuresOf(2),
    },
    {
      name: "six-photos",
      props: ({ photo }) => ({
        address:
          "The Old Schoolhouse, 14b Upper Church Lane, Kilbracken-on-the-Water, North Vale",
        price: 1285000,
        photoUrls: [
          photo("road", { width: 1920, height: 1080 }),
          photo("sea"),
          photo("coffee"),
          photo("plants", { width: 1600, height: 1200 }),
          photo("sky"),
          photo("water"),
        ],
        facts: [
          { label: "Bedrooms", value: "6" },
          { label: "Bathrooms", value: "3" },
          { label: "Living area", value: "412 m²" },
          { label: "Plot", value: "2,150 m²" },
          { label: "Built", value: "1887, renovated in 2019" },
        ],
        agentName: "Maximiliana Oyelaran-Vandenbroucke",
        agentPhone: "+44 7700 900 618",
        agency: "Lantern & Quill Homes",
      }),
      width: 1080,
      height: 1920,
      at: [1.5, 4.5, 7.5, 10.5, 13.5, 16.5, 17.2, 19, 20, 21, 22, 22.9],
      expect: [
        "The six moments up to 16.5 seconds show six different photos, each of which fills the whole frame.",
        "At each of the moments up to 17.2 seconds, the whole address is there, from “The Old Schoolhouse” up to “North Vale”, with the price “€1,285,000”.",
        "The end card shows all five facts, up to and including “1887, renovated in 2019”.",
        "The end card shows “Maximiliana Oyelaran-Vandenbroucke” and “+44 7700 900 618”.",
      ],
      measure: measuresOf(6),
    },
    {
      name: "many-facts",
      props: ({ photo }) => ({
        address: "Flat 12, 230 Harbour Road, Saint-Rémy",
        price: 349500,
        photoUrls: [photo("water"), photo("coffee"), photo("sky")],
        facts: [
          { label: "Bedrooms", value: "2, and a study" },
          { label: "Living area", value: "86 m²" },
          {
            label: "Terrace",
            value: "South-facing, 64 m² with a covered part",
          },
          { label: "Energy label", value: "B" },
          {
            label: "Parking",
            value: "Two places in the garage under the flats",
          },
          { label: "Available from", value: "1 September 2027" },
        ],
        agentName: "Zoë Ødegård",
        agentPhone: "+44 7700 900 275",
        agency: "Harbour Row",
      }),
      width: 1080,
      height: 1080,
      at: [0.5, 1.5, 2.3, 3.8, 5.2, 6.8, 8.2, 10, 11, 12, 13, 13.9],
      expect: [
        "The end card shows all six facts: “2, and a study”, “86 m²”, “South-facing, 64 m² with a covered part”, “B”, “Two places in the garage under the flats” and “1 September 2027”, each with its label.",
        "The end card shows “Zoë Ødegård” and “+44 7700 900 275”.",
        "“Harbour Row” is in white on a blue block in the top left corner at every moment, and nothing else is in its way.",
      ],
      measure: measuresOf(3),
    },
  ],
};
