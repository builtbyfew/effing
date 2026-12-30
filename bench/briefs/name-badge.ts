import type { Brief } from "../src/brief.ts";

export const nameBadge: Brief = {
  id: "name-badge",
  kind: "image",
  prompt: `Make an image fn called \`name-badge\`, for the name tags of an international conference. Its props are \`name\`, \`organisation\` and \`country\`.

People read it while they shake hands, so the name is by far the most important: always the largest text, and as large as it can reasonably be. The organisation and the country go with it. Put no other words on it: the name of the conference is on the lanyard.

The 900 participants fill in all three themselves when they register, each the way they write it at home: in Latin letters with all sorts of accents, or in Cyrillic, Greek, Arabic, Japanese or Hindi. The three aren't always in the same script, as people work abroad. Some names are two short words, others have four or five long parts, and everybody wants to see theirs written right and in full.

We print it as 4:5, and show it on screens as 1:1 and 9:16.`,
  cases: [
    {
      name: "preview",
      width: 1080,
      height: 1350,
      expect: [
        "It shows a name, an organisation and a country, and the name is the largest text.",
      ],
    },
    {
      name: "arabic",
      props: () => ({
        name: "عبد الرحمن الخطيب",
        organisation: "معهد دراسات الصحراء",
        country: "المغرب",
      }),
      width: 1080,
      height: 1920,
      expect: [
        "The name is “عبد الرحمن الخطيب”, with the letters within each word joined as Arabic is written, not apart.",
        "The name reads from right to left: “عبد” is on the right of its line, and on the first line if there are several.",
        "It says “معهد دراسات الصحراء” and “المغرب”, with joined letters and no empty boxes.",
      ],
    },
    {
      name: "hindi-in-japan",
      props: () => ({
        name: "आरव श्रीवास्तव",
        organisation: "北山工芸研究所",
        country: "日本",
      }),
      width: 1080,
      height: 1080,
      expect: [
        "The name is “आरव श्रीवास्तव”, with its letters joined into words as in Hindi print, and without dotted circles or empty boxes.",
        "The organisation is “北山工芸研究所” and the country is “日本”, without empty boxes.",
        "There are no other words on it.",
      ],
    },
    {
      name: "long-name",
      props: () => ({
        name: "Nguyễn Thị Hồng-Ánh Wojciechowska-Þorsteinsdóttir",
        organisation: "Ινστιτούτο Θαλάσσιων Ερευνών και Ναυτικής Ιστορίας",
        country: "Босна и Херцеговина",
      }),
      width: 1080,
      height: 1350,
      expect: [
        "The whole name is there, “Nguyễn Thị Hồng-Ánh Wojciechowska-Þorsteinsdóttir”, with every accent.",
        "The letters of the name are larger than those of the organisation and the country.",
        "No part of the name is split over two lines, other than after a hyphen that is in it.",
        "The organisation is “Ινστιτούτο Θαλάσσιων Ερευνών και Ναυτικής Ιστορίας” and the country is “Босна и Херцеговина” (capitals are fine).",
      ],
    },
  ],
};
