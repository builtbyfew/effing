import type { CSSProperties } from "react";
import { failing, page } from "../fixture.ts";
import type { FixtureGroup } from "../fixture.ts";
import {
  BOLD,
  FEATURES,
  HEBREW,
  ITALIC,
  MONO,
  REGULAR,
  ROUND,
  SANS,
  SANS_FACES,
} from "../fonts.ts";
import type { FontFace } from "../fonts.ts";

/** One line for each style, in the first font. */
const lines = (name: string, styles: CSSProperties[], fonts: FontFace[]) =>
  page(
    name,
    [260, 20 + 30 * styles.length],
    <div style={{ fontSize: 22, lineHeight: "30px", padding: "10px" }}>
      {styles.map((style, i) => (
        <div key={i} style={style}>
          Hamburgefonstiv
        </div>
      ))}
    </div>,
    { fonts },
  );

const weights = (...list: number[]) =>
  list.map((fontWeight) => ({ fontWeight }));

const group: FixtureGroup = {
  name: "fonts",
  fixtures: [
    lines(
      "the nearest weight, up from 600 and down from 500",
      weights(100, 400, 500, 600, 900),
      SANS_FACES,
    ),
    lines("only a bold face", weights(100, 400, 700), [BOLD]),
    lines("bold made from a regular face", weights(400, 700), [REGULAR]),
    lines(
      "a made-up bold that is see-through, and with a shadow and a stroke",
      [
        { color: "#1d355766" },
        { textShadow: "4px 4px 0 #ffb703" },
        { WebkitTextStroke: "1px #e63946" },
        {
          color: "transparent",
          WebkitTextStroke: "2px transparent",
          background: "linear-gradient(90deg, #e63946, #1d3557) text",
        },
      ].map((style) => ({ ...style, fontWeight: 700 })),
      [REGULAR],
    ),
    lines(
      "italic made from an upright face",
      [{}, { fontStyle: "italic" }],
      [REGULAR],
    ),
    lines(
      "no made-up bold when it is turned off",
      [{ fontWeight: 700, fontSynthesis: "none" }],
      [REGULAR],
    ),
    lines(
      "an italic face, and bold italic made from it",
      [{ fontStyle: "italic" }, { fontStyle: "italic", fontWeight: 700 }],
      SANS_FACES,
    ),
    lines("a variable font at five weights", weights(100, 350, 400, 550, 700), [
      MONO,
    ]),
    lines("a variable font beyond its range", weights(900), [MONO]),
    lines("a variable font limited to a range", weights(100, 300, 500, 700), [
      { ...MONO, weight: "300 500" },
    ]),
    lines(
      "variation settings",
      [
        { fontVariationSettings: '"wght" 250' },
        { fontVariationSettings: '"wght" 650' },
      ],
      [MONO],
    ),
    lines("faces given weights their files don't have", weights(300, 900), [
      { ...REGULAR, weight: "900" },
      { ...BOLD, weight: "300" },
    ]),
    lines(
      "faces without a weight or style",
      [{}, { fontStyle: "italic" }],
      [
        { family: SANS, file: REGULAR.file },
        { ...ITALIC, weight: undefined },
      ],
    ),
    lines(
      "the first family that is there",
      [{ fontFamily: `"Not Here", ${ROUND.family}, ${SANS}` }],
      [...SANS_FACES, ROUND],
    ),
    page(
      "characters the first font lacks come from the next",
      [280, 80],
      <div
        style={{
          fontSize: 26,
          padding: 10,
        }}
      >
        Aé Ω ß {"\u05d1\u05d9\u05ea"} € 5
      </div>,
      { fonts: [ROUND, ...SANS_FACES, HEBREW] },
    ),
    page(
      "one family split by unicode range",
      [260, 130],
      <div style={{ fontSize: 26, padding: 10 }}>
        Letters 0123456789
        <br />
        mixed4you
      </div>,
      {
        fonts: [
          { ...REGULAR, family: "Split", unicodeRange: "U+0-2F, U+3A-FF" },
          { ...MONO, family: "Split", weight: "400", unicodeRange: "U+30-39" },
        ],
      },
    ),
    page(
      "OpenType features",
      [200, 190],
      <div style={{ fontSize: 28, padding: 10 }}>
        <div>To. We AV</div>
        <div style={{ fontKerning: "none" }}>To. We AV</div>
        <div>
          11:17 {"->"}{" "}
          <span style={{ fontFeatureSettings: '"calt" 0' }}>{"->"}</span>
        </div>
        <div style={{ fontVariantNumeric: "tabular-nums" }}>11:17</div>
        <div style={{ fontFeatureSettings: '"tnum"' }}>11:17</div>
      </div>,
      { fonts: [FEATURES] },
    ),
    page(
      "the font shorthand and relative sizes",
      [260, 110],
      <div style={{ font: `italic 700 20px/1.6 ${SANS}`, padding: 10 }}>
        Shorthand <span style={{ fontSize: "1.5em" }}>1.5em</span>{" "}
        <span style={{ fontSize: "0.75rem" }}>0.75rem</span>{" "}
        <span style={{ fontWeight: "normal", fontSize: "80%" }}>80%</span>
      </div>,
    ),
    failing(
      "a family that isn't given",
      <div style={{ fontFamily: "Not Here" }}>Text</div>,
      /Not Here/,
    ),
    failing(
      "an installed font that isn't given",
      <div style={{ fontFamily: "DejaVu Sans" }}>Text</div>,
      /DejaVu Sans/,
    ),
    failing("a character no font has", <div>Price: 漢</div>, /漢/),
    failing(
      "a family that isn't given, in fillText",
      (ctx) => {
        ctx.font = '20px "Not Here"';
        ctx.fillText("Text", 10, 30);
      },
      /Not Here/,
    ),
    failing(
      "a character no font has, in fillText",
      (ctx) => {
        ctx.font = '20px "Suite Sans"';
        ctx.fillText("漢", 10, 30);
      },
      /漢/,
    ),
  ],
};

export default group;
