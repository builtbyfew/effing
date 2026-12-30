import type { Brief } from "../src/brief.ts";

export const standings: Brief = {
  id: "standings",
  kind: "image",
  prompt: `Make an image fn called \`standings\` that shows the table of a football league, which we post after every round. Its props are \`title\`, \`rows\` and optionally \`highlight\`.

Each row has \`team\`, \`played\`, \`points\` and \`goalDifference\` (whole numbers, and the goal difference can be negative). They come in no particular order. The team with the most points is on top. With equal points, the better goal difference comes first, and if that is equal too, the alphabet decides. Number the places from 1.

Show all four for every team, with a plus or a minus for the goal difference, like +12 and −7, and just 0 for zero. The digits must line up from row to row, so that the numbers are easy to compare: units under units.

\`highlight\` is the name of a team, whose row then stands out. Without it, all rows look alike.

Our leagues have 3 to 12 teams, from all over Europe. Some team names are more than 40 characters, and clubs want to see theirs in full. We post it as 1:1, 4:5 and 9:16.`,
  cases: [
    {
      name: "preview",
      width: 1080,
      height: 1350,
      expect: [
        "It shows a league table with a title, and for each team a place, a name, matches played, a goal difference and points.",
        "The teams are in order of points, with the most on top.",
      ],
    },
    {
      name: "twelve-teams",
      props: () => ({
        title: "Coastal League, round 22",
        rows: [
          {
            team: "Eastfield Town",
            played: 22,
            points: 9,
            goalDifference: -21,
          },
          { team: "Saltmarsh", played: 22, points: 33, goalDifference: 2 },
          { team: "Olympia", played: 22, points: 40, goalDifference: 9 },
          { team: "Lakeside", played: 21, points: 24, goalDifference: -8 },
          { team: "Harbour City", played: 22, points: 51, goalDifference: 28 },
          {
            team: "Northgate Rovers",
            played: 22,
            points: 8,
            goalDifference: -31,
          },
          { team: "Kestrel Park", played: 21, points: 29, goalDifference: 0 },
          {
            team: "Olympia Juniors",
            played: 22,
            points: 40,
            goalDifference: 14,
          },
          { team: "Red Mill", played: 22, points: 47, goalDifference: 19 },
          { team: "Brightwater", played: 22, points: 33, goalDifference: 2 },
          { team: "Old Foundry", played: 22, points: 18, goalDifference: -11 },
          { team: "Vale United", played: 22, points: 27, goalDifference: -3 },
        ],
        highlight: "Olympia",
      }),
      width: 1080,
      height: 1080,
      expect: [
        "There are twelve teams, from top to bottom: Harbour City, Red Mill, Olympia Juniors, Olympia, Brightwater, Saltmarsh, Kestrel Park, Vale United, Lakeside, Old Foundry, Eastfield Town, Northgate Rovers.",
        "The row of Olympia, in fourth place, is highlighted, and that of Olympia Juniors isn't.",
        "In the column of points, the last digits are straight under each other, also those of 9 and 8 under those of the larger numbers.",
        "Kestrel Park has a goal difference of 0, without a plus or a minus.",
      ],
    },
    {
      name: "first-round",
      props: () => ({
        title: "Group C",
        rows: [
          { team: "Abbot Hill", played: 1, points: 0, goalDifference: -2 },
          { team: "Union Quay", played: 0, points: 0, goalDifference: 0 },
          { team: "Ferry Lane", played: 1, points: 3, goalDifference: 2 },
        ],
      }),
      width: 1080,
      height: 1920,
      expect: [
        "There are exactly three teams, from top to bottom: Ferry Lane, Union Quay, Abbot Hill.",
        "The row of Union Quay has a 0 for matches played, for goal difference and for points.",
        "No row is highlighted: the three have the same style, apart from a background that alternates.",
      ],
    },
    {
      name: "long-names",
      props: () => ({
        title:
          "European Amateur Cup for Works and Railway Teams, Northern Division",
        rows: [
          { team: "IF Ö", played: 28, points: 37, goalDifference: -6 },
          {
            team: "Association Sportive des Cheminots d’Évreville",
            played: 28,
            points: 44,
            goalDifference: 3,
          },
          { team: "FK Žďárek", played: 28, points: 3, goalDifference: -104 },
          {
            team: "Königsbrücker Turn- und Sportgemeinschaft",
            played: 28,
            points: 78,
            goalDifference: 104,
          },
          {
            team: "Gwardia Łąkowo",
            played: 28,
            points: 49,
            goalDifference: 12,
          },
          {
            team: "Club Atlético Unión de San Bartolomé",
            played: 28,
            points: 55,
            goalDifference: 31,
          },
          { team: "Røde Stjerne", played: 28, points: 21, goalDifference: -26 },
          {
            team: "Tramway Athletic",
            played: 28,
            points: 30,
            goalDifference: -14,
          },
        ],
        highlight: "Association Sportive des Cheminots d’Évreville",
      }),
      width: 1080,
      height: 1350,
      expect: [
        "These names are there in full: “Königsbrücker Turn- und Sportgemeinschaft”, “Club Atlético Unión de San Bartolomé” and “Association Sportive des Cheminots d’Évreville”.",
        "The goal difference is +104 for the first team and −104 for the last, FK Žďárek, each on one line.",
        "The whole title is there, up to and including “Northern Division”.",
        "The row of “Association Sportive des Cheminots d’Évreville”, in fourth place, is the only one that is highlighted.",
      ],
    },
  ],
};
