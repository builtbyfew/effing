import { FPS } from "../src/brief.ts";
import type { Brief } from "../src/brief.ts";
import { fillsFrame, isSame, lastsAtMost } from "./measures.ts";
import type { Output } from "../src/output.ts";

/** Whether all is in place after the 3 seconds, and wasn't at the start. */
const growsInTime = async (output: Output) =>
  !(await isSame(0)(output)) && (await isSame(3.05)(output));

export const barChart: Brief = {
  id: "bar-chart",
  kind: "annie",
  isPostedItself: true,
  prompt: `Make an annie fn called \`bar-chart\` for the figures we post every week: a title and a bar for each value, which grows from nothing to its length. Its props are \`title\`, \`unit\` (such as "km") and \`bars\`, a list of 2 to 10 objects with a \`label\` and a \`value\`.

Keep the bars in the order we give them. All start from the same line, and their lengths are in proportion to the values. Each has its label and its value with it, and the value is followed by the unit, like "12,500 km", with commas in large numbers. All bars are at full length within 3 seconds, and then the chart stands still. It lasts 6 seconds at most, at ${FPS} frames per second.

The values are never negative, but they can be 0, have a decimal, or run into the millions, and in one chart the largest can be thousands of times the smallest. Labels have up to 40 characters, and titles up to 80. We post it by itself, not over a video, so give it a background. We use 1:1 (1080x1080), 4:5 (1080x1350) and 9:16 (1080x1920).`,
  cases: [
    {
      name: "preview",
      width: 1080,
      height: 1080,
      expect: [
        "There is a title and there are bars that get longer over time, each with a label, and with a value and a unit at the end.",
      ],
      measure: { "fills the frame": fillsFrame },
    },
    {
      name: "ten-bars",
      props: () => ({
        title: "Visitors per museum in 2026",
        unit: "visitors",
        bars: [
          { label: "Maritime Museum", value: 184300 },
          { label: "City Gallery", value: 962000 },
          { label: "Museum of Glass", value: 41250 },
          { label: "Natural History Museum", value: 2415800 },
          { label: "Clock Tower", value: 310 },
          { label: "Railway Museum", value: 528900 },
          { label: "Museum of Buttons", value: 87 },
          { label: "Science Centre", value: 1207900 },
          { label: "Old Mint", value: 15400 },
          { label: "Lighthouse", value: 6020 },
        ],
      }),
      width: 1080,
      height: 1080,
      expect: [
        "The last moment has all ten labels, in this order: Maritime Museum, City Gallery, Museum of Glass, Natural History Museum, Clock Tower, Railway Museum, Museum of Buttons, Science Centre, Old Mint, Lighthouse.",
        "In the last moment, each label has its own value: 184,300, 962,000, 41,250, 2,415,800, 310, 528,900, 87, 1,207,900, 15,400 and 6,020, each followed by “visitors”.",
        "In the last moment, the bar of the Natural History Museum is the longest, and that of the Science Centre is about half as long.",
      ],
      measure: {
        "is complete within 3 seconds": growsInTime,
        "lasts at most 6 seconds": lastsAtMost(6),
      },
    },
    {
      name: "two-bars",
      props: () => ({
        title: "Rain",
        unit: "mm",
        bars: [
          { label: "May", value: 12.5 },
          { label: "June", value: 50 },
        ],
      }),
      width: 1080,
      height: 1920,
      expect: [
        "The last moment has two bars, May with “12.5 mm” and June with “50 mm”, and nothing that suggests that there are more.",
        "In the last moment, the bar of May is about a quarter as long as that of June.",
        "The title says “Rain”.",
      ],
      measure: { "is complete within 3 seconds": growsInTime },
    },
    {
      name: "long-labels",
      props: () => ({
        title:
          "How our colleagues travelled to work in the first week of the new cycling season",
        unit: "km",
        bars: [
          { label: "Bicycle, including electric bicycles", value: 3480.5 },
          { label: "Train, tram, metro and regional buses", value: 5921 },
          { label: "Car, alone", value: 1160 },
          { label: "Car, shared with at least one colleague", value: 742.8 },
          { label: "On foot", value: 96.4 },
          { label: "Hot-air balloon", value: 0 },
        ],
      }),
      width: 1080,
      height: 1350,
      expect: [
        "The whole title is there, up to and including “the new cycling season”.",
        "In the last moment, all six labels are there in full, also “Train, tram, metro and regional buses” and “Car, shared with at least one colleague”.",
        "In the last moment, the values are 3,480.5 km, 5,921 km, 1,160 km, 742.8 km, 96.4 km and 0 km, in this order.",
        "In the last moment, the hot-air balloon has no bar, or one with next to no length.",
      ],
    },
  ],
};
