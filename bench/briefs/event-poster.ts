import { PHOTOS } from "../src/brief.ts";
import type { Brief } from "../src/brief.ts";

export const eventPoster: Brief = {
  id: "event-poster",
  kind: "image",
  prompt: `Make an image fn called \`event-poster\`, for the concerts and festivals in our calendar. Its props are \`photoUrl\`, \`title\`, \`startsAt\`, \`venue\` and \`lineup\`, a list of 1 to 12 names.

\`startsAt\` comes from our calendar as an ISO string with the offset of the venue, such as "2027-06-12T19:30:00+02:00". Write it in English, the way people do, with the day of the week, the day, the month and the time. It's the time on the clock at the venue: this one starts at half past seven in the evening, wherever the poster is made.

The names of the lineup are in the order in which they should be on the poster. The photo sets the mood, so it must stay recognisable. Organisers choose the photo and type the title and the venue themselves: some titles are one word, others are a whole sentence, and some venues come with their address.

We need it as 1:1, 4:5 and 9:16. A photo to try it with: ${PHOTOS.water}`,
  cases: [
    {
      name: "preview",
      width: 1080,
      height: 1350,
      expect: [
        "It shows a photo, a title, a venue, one or more names, and a date and time written out for people.",
      ],
    },
    {
      name: "after-midnight",
      props: ({ photo }) => ({
        photoUrl: photo("sky"),
        title: "Afterglow",
        startsAt: "2027-01-01T00:30:00+09:00",
        venue: "Pier 9",
        lineup: ["Mirela Vash"],
      }),
      width: 1080,
      height: 1920,
      expect: [
        "The date is Friday 1 January, in any usual notation, with or without the year.",
        "The time is half past midnight, such as 00:30 or 12:30 AM.",
        "It says “Afterglow”, “Pier 9” and “Mirela Vash” (capitals are fine).",
        "The photo can be recognised: clouds against a sky.",
      ],
    },
    {
      name: "twelve-names",
      props: ({ photo }) => ({
        photoUrl: photo("road", { width: 1600, height: 900 }),
        title: "Tunnel Festival",
        startsAt: "2027-08-28T14:00:00-04:00",
        venue: "Greenway Park",
        lineup: [
          "Paper Lantern Club",
          "Kit & the Kettles",
          "Søren Vås",
          "DJ Halfmoon",
          "The Very Slow Trains",
          "Đurić Trio",
          "Ox",
          "Night Bus 14",
          "Los Primos del Faro",
          "Cinder and Salt",
          "Tall Grass Choir",
          "Yumi O.",
        ],
      }),
      width: 1080,
      height: 1080,
      expect: [
        "All twelve names are there, in this order: Paper Lantern Club, Kit & the Kettles, Søren Vås, DJ Halfmoon, The Very Slow Trains, Đurić Trio, Ox, Night Bus 14, Los Primos del Faro, Cinder and Salt, Tall Grass Choir, Yumi O. (capitals are fine).",
        "It is clear where each name ends and the next one begins, by a line, a gap or a sign between them.",
        "The date is Saturday 28 August and the time is two in the afternoon, such as 14:00 or 2 PM.",
      ],
    },
    {
      name: "long-title",
      props: ({ photo }) => ({
        photoUrl: photo("sea"),
        title:
          "An evening of songs for rivers, harbours and everyone who lives by the water",
        startsAt: "2027-03-03T19:05:00+00:00",
        venue: "The Old Customs House, Warehouse 14, Eastern Quay, Port Merrin",
        lineup: [
          "Saltmarsh Singers",
          "Edda Quill",
          "The Ferrymen’s Brass Band",
          "Tomás Ibarrola",
        ],
      }),
      width: 1080,
      height: 1350,
      expect: [
        "The whole title is there, up to and including “everyone who lives by the water” (capitals are fine).",
        "The whole venue is there, from “The Old Customs House” up to and including “Port Merrin”.",
        "The date is Wednesday 3 March and the time is five past seven in the evening, such as 19:05 or 7:05 PM.",
        "All four names are there: Saltmarsh Singers, Edda Quill, The Ferrymen’s Brass Band and Tomás Ibarrola.",
      ],
    },
  ],
};
