import type { Brief } from "../src/brief.ts";

export const openingHours: Brief = {
  id: "opening-hours",
  kind: "image",
  prompt: `Make an image fn called \`opening-hours\` that shows when a shop, bar or restaurant is open, for the places that use our booking app. Its props are:

- \`name\`: the name of the place
- \`days\`: always the seven days of the week, from Monday to Sunday, each with \`day\` (its name, as it should be shown) and \`hours\`, a list of 0, 1 or 2 times that it is open, each with \`from\` and \`to\`, such as \`{ day: "Monday", hours: [{ from: "09:00", to: "12:30" }, { from: "14:00", to: "18:00" }] }\`
- \`closed\`: what to write for a day without hours, such as "Closed"
- \`note\`: optional, a line or two about holidays and the like

Give each day its own row, and write the times as they are. Bars close after midnight, so \`to\` can be earlier than \`from\`.

Our customers are in many European countries and fill in everything in their own language, so don't add any words yourself, such as a heading. Some places have a long name. They post it as 1:1, 4:5 and 9:16.`,
  cases: [
    {
      name: "preview",
      width: 1080,
      height: 1350,
      expect: [
        "It shows the name of a place and seven days, from Monday to Sunday, each with its opening hours or that it is closed.",
      ],
    },
    {
      name: "lunch-break",
      props: () => ({
        name: "Mercearia Três Pardais",
        days: [
          { day: "Segunda-feira", hours: [] },
          {
            day: "Terça-feira",
            hours: [
              { from: "08:30", to: "12:45" },
              { from: "14:15", to: "19:00" },
            ],
          },
          {
            day: "Quarta-feira",
            hours: [
              { from: "08:30", to: "12:45" },
              { from: "14:15", to: "19:00" },
            ],
          },
          {
            day: "Quinta-feira",
            hours: [
              { from: "08:30", to: "12:45" },
              { from: "15:30", to: "21:00" },
            ],
          },
          {
            day: "Sexta-feira",
            hours: [
              { from: "08:30", to: "12:45" },
              { from: "14:15", to: "19:00" },
            ],
          },
          { day: "Sábado", hours: [{ from: "10:00", to: "13:00" }] },
          { day: "Domingo", hours: [] },
        ],
        closed: "Encerrado",
      }),
      width: 1080,
      height: 1080,
      expect: [
        "Quinta-feira has two times, 08:30 to 12:45 and 15:30 to 21:00, and one can see that they are two.",
        "Segunda-feira and Domingo say “Encerrado” (capitals are fine), and no other day does.",
        "Sábado has one time, 10:00 to 13:00.",
        "There are no words in it other than the name, the days and “Encerrado”.",
      ],
    },
    {
      name: "late-bar",
      props: () => ({
        name: "Nook",
        days: [
          { day: "Mon", hours: [] },
          { day: "Tue", hours: [] },
          { day: "Wed", hours: [] },
          { day: "Thu", hours: [{ from: "18:00", to: "00:00" }] },
          { day: "Fri", hours: [{ from: "18:00", to: "02:30" }] },
          { day: "Sat", hours: [{ from: "16:00", to: "02:30" }] },
          { day: "Sun", hours: [] },
        ],
        closed: "Closed",
      }),
      width: 1080,
      height: 1920,
      expect: [
        "There are seven rows, in the order Mon, Tue, Wed, Thu, Fri, Sat, Sun.",
        "Mon, Tue, Wed and Sun each say “Closed” (capitals are fine).",
        "Thu is 18:00 to 00:00, Fri is 18:00 to 02:30 and Sat is 16:00 to 02:30.",
      ],
    },
    {
      name: "long-name-and-note",
      props: () => {
        const weekday = [
          { from: "11:30", to: "14:30" },
          { from: "17:30", to: "22:00" },
        ];
        return {
          name: "Gasthaus und Biergarten „Zum Goldenen Mühlrad“ am Alten Schleusenwärterhaus",
          days: [
            { day: "Montag", hours: weekday },
            { day: "Dienstag", hours: weekday },
            { day: "Mittwoch", hours: weekday },
            { day: "Donnerstag", hours: weekday },
            {
              day: "Freitag",
              hours: [
                { from: "11:30", to: "14:30" },
                { from: "17:00", to: "23:30" },
              ],
            },
            { day: "Samstag", hours: [{ from: "10:00", to: "23:30" }] },
            { day: "Sonntag", hours: [{ from: "10:00", to: "21:00" }] },
          ],
          closed: "Ruhetag",
          note: "An Feiertagen öffnen wir erst um 12:00 Uhr. Vom 24. Dezember bis zum 6. Januar bleibt die Küche geschlossen.",
        };
      },
      width: 1080,
      height: 1350,
      expect: [
        "The whole name is there, from “Gasthaus und Biergarten” up to and including “Schleusenwärterhaus” (capitals are fine).",
        "The whole note is there, up to and including “bleibt die Küche geschlossen.”",
        "Freitag has two times, 11:30 to 14:30 and 17:00 to 23:30.",
        "All seven days are there, from Montag to Sonntag, and none says “Ruhetag”.",
      ],
    },
  ],
};
