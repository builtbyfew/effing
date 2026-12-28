import type { CSSProperties, ReactNode } from "react";
import { page } from "../fixture.ts";
import type { FixtureGroup } from "../fixture.ts";
import { ARABIC, HEBREW, JAPANESE, ROUND, SANS_FACES, THAI } from "../fonts.ts";

const STREET =
  "A house on a quiet street, with a garden behind it that catches the sun until late.";

const text = (
  name: string,
  children: ReactNode,
  style: CSSProperties = {},
  size: [number, number] = [240, 120],
  fonts = SANS_FACES,
) =>
  page(
    name,
    size,
    <div style={{ fontSize: 18, padding: 8, ...style }}>{children}</div>,
    { fonts },
  );

/** A box that hugs its text: what it trims shows in its height. */
const Trimmed = ({
  textBox = "trim-both cap alphabetic",
  style,
  children,
}: {
  textBox?: string;
  style?: CSSProperties;
  children: ReactNode;
}) => (
  <div style={{ background: "#ffb703", textBox, ...style } as CSSProperties}>
    {children}
  </div>
);

const trimmed = (name: string, children: ReactNode) =>
  text(
    name,
    <div style={{ display: "grid", gap: 12 }}>{children}</div>,
    { fontSize: 22 },
    [240, 260],
  );

const clampedTo = (lines: number): CSSProperties => ({
  display: "-webkit-box",
  WebkitBoxOrient: "vertical",
  WebkitLineClamp: lines,
  overflow: "hidden",
});

const group: FixtureGroup = {
  name: "text",
  fixtures: [
    text("wraps between words", STREET),
    text("small text", STREET, { fontSize: 11 }),
    text("large text", "Sold", { fontSize: 90, fontWeight: 700 }),
    text(
      "line height as a number, a length and a percentage",
      [
        <div key="a" style={{ lineHeight: 1 }}>
          One
          <br />
          two
        </div>,
        <div key="b" style={{ lineHeight: "26px" }}>
          One
          <br />
          two
        </div>,
        <div key="c" style={{ lineHeight: "80%" }}>
          One
          <br />
          two
        </div>,
      ],
      { display: "flex", gap: 16 },
    ),
    text(
      "line height is passed on by its number",
      <div style={{ fontSize: 30 }}>
        Big
        <br />
        <span style={{ fontSize: 12 }}>small</span>
      </div>,
      { lineHeight: 1.2 },
    ),
    text("aligned right", STREET, { textAlign: "right" }),
    text("centred", STREET, { textAlign: "center" }),
    text("justified", STREET, { textAlign: "justify" }),
    text("mixed styles in one paragraph", [
      "A ",
      <b key="b">bold word</b>,
      ", an ",
      <i key="i">italic one</i>,
      ", ",
      <span key="c" style={{ color: "#e63946", fontSize: 26 }}>
        a large red one
      </span>,
      " and the rest.",
    ]),
    text(
      "a style that changes within a word",
      [
        "Neigh",
        <b key="b">bour</b>,
        "hood ",
        <span key="s" style={{ color: "#e63946" }}>
          A
        </span>,
        "V",
      ],
      { fontSize: 32 },
    ),
    text("letter and word spacing", [
      <div key="a" style={{ letterSpacing: 4 }}>
        FOR SALE
      </div>,
      <div key="b" style={{ letterSpacing: "-0.05em" }}>
        Tightly set text
      </div>,
      <div key="c" style={{ wordSpacing: 12 }}>
        Words set apart
      </div>,
    ]),
    text(
      "letter spacing centred, with its last gap",
      <div
        style={{
          letterSpacing: 20,
          textAlign: "center",
          background: "#ffe3a3",
        }}
      >
        ABC
      </div>,
    ),
    text("case changed by CSS", [
      <div key="a" style={{ textTransform: "uppercase" }}>
        straße à louer
      </div>,
      <div key="b" style={{ textTransform: "capitalize" }}>
        new in the area
      </div>,
      <div key="c" style={{ textTransform: "lowercase" }}>
        ÉTÉ À PARIS
      </div>,
    ]),
    text("white space collapses", "  Several   spaces \n and a line break  "),
    text("white space kept", "Two  spaces\n  and indented", {
      whiteSpace: "pre",
    }),
    text(
      "white space kept, but wrapped",
      "Two  spaces and a line too long for the box\nand   a break",
      { whiteSpace: "pre-wrap" },
    ),
    text("line breaks kept, spaces collapsed", "Two   spaces\nnext line", {
      whiteSpace: "pre-line",
    }),
    text("no wrapping", STREET, { whiteSpace: "nowrap" }),
    text("a tab", "a\tb\n\tc", { whiteSpace: "pre", tabSize: 6 }),
    text(
      "a word longer than the line",
      "Grundstücksverkehrsgenehmigungszuständigkeit",
      { width: 150 },
    ),
    text(
      "a word broken anywhere",
      "Grundstücksverkehrsgenehmigungszuständigkeit",
      { width: 150, overflowWrap: "anywhere" },
    ),
    text("words broken at every letter", "Break this text all over", {
      width: 100,
      wordBreak: "break-all",
    }),
    text(
      "hyphens, soft hyphens and slashes",
      "a well-known neigh\u00adbour\u00adhood and/or some-thing",
      { width: 90 },
      [240, 160],
    ),
    text(
      "no-break space and zero-width space",
      "€\u00a01.250.000 for\u200bthis\u200bone",
      { width: 70 },
    ),
    text(
      "separators of lines and paragraphs",
      "First\u2028second line\u2029and third",
    ),
    text("balanced lines", "A garden that catches the sun until late", {
      textWrap: "balance",
    }),
    text("no lonely last word", STREET, { textWrap: "pretty", width: 210 }),
    text("cut off with an ellipsis", STREET, {
      width: 150,
      whiteSpace: "nowrap",
      overflow: "hidden",
      textOverflow: "ellipsis",
    }),
    text("two lines and an ellipsis", STREET, {
      padding: 0,
      display: "-webkit-box",
      WebkitBoxOrient: "vertical",
      WebkitLineClamp: 2,
      overflow: "hidden",
    }),
    text("first line indented", STREET, { textIndent: 30 }),
    text("underline, overline and strikethrough", [
      <div key="a" style={{ textDecoration: "underline" }}>
        Underlined, going gently
      </div>,
      <div
        key="b"
        style={{
          textDecoration: "line-through",
          textDecorationColor: "#e63946",
          textDecorationThickness: 3,
        }}
      >
        € 450.000
      </div>,
      <div key="c" style={{ textDecoration: "overline" }}>
        Overlined
      </div>,
      <div key="d" style={{ textDecoration: "underline wavy #457b9d" }}>
        Wavy
      </div>,
    ]),
    text(
      "underline offset, dots and dashes",
      [
        <div
          key="a"
          style={{ textDecoration: "underline", textUnderlineOffset: 9 }}
        >
          Further away
        </div>,
        <div key="b" style={{ textDecoration: "underline dotted 5px" }}>
          Dotted
        </div>,
        <div key="c" style={{ textDecoration: "underline dashed 5px" }}>
          Dashed
        </div>,
        <div key="d" style={{ textDecoration: "underline double 3px" }}>
          Double
        </div>,
      ],
      { fontSize: 30, lineHeight: 1.5 },
      [240, 200],
    ),
    text(
      "a decoration runs through its children",
      <span style={{ textDecoration: "underline" }}>
        Small <span style={{ fontSize: 34, color: "#e63946" }}>Large</span>{" "}
        small
      </span>,
    ),
    text(
      "shadows",
      [
        <div key="a" style={{ textShadow: "2px 2px 0 #ffb703" }}>
          Hard shadow
        </div>,
        <div
          key="b"
          style={{
            textShadow: "0 0 6px #457b9d, 3px 3px 2px rgba(230, 57, 70, 0.6)",
          }}
        >
          Two shadows
        </div>,
      ],
      { fontSize: 30, fontWeight: 700 },
    ),
    text(
      "outlined letters",
      [
        <div
          key="a"
          style={{ WebkitTextStroke: "2px #e63946", color: "transparent" }}
        >
          Outline
        </div>,
        <div
          key="b"
          style={{
            WebkitTextStroke: "4px #1d3557",
            color: "#ffb703",
            paintOrder: "stroke fill",
          }}
        >
          Outside
        </div>,
        <div
          key="c"
          style={{
            WebkitTextStroke: "2px #e63946",
            color: "#fff",
            textShadow: "8px 6px 1px #457b9d99",
          }}
        >
          Shadow
        </div>,
      ],
      { fontSize: 44, fontWeight: 700 },
      [240, 190],
    ),
    text("half transparent text that overlaps", "AVAVA", {
      fontSize: 60,
      fontWeight: 700,
      letterSpacing: -14,
      color: "rgba(230, 57, 70, 0.5)",
    }),
    text("superscript and subscript", [
      "320 m",
      <sup key="a">2</sup>,
      " and CO",
      <sub key="b">2</sub>,
      " in a line",
    ]),
    text(
      "headings, paragraphs and lists as a browser has them",
      [
        <h2 key="a">Heading</h2>,
        <p key="b">A paragraph.</p>,
        <ul key="c">
          <li>First</li>
          <li>Second</li>
        </ul>,
        <ol key="d">
          <li>One</li>
          <li>Two</li>
        </ol>,
      ],
      { fontSize: 14 },
      [240, 260],
    ),
    text(
      "text trimmed to its capitals",
      [
        <span
          key="a"
          style={
            {
              display: "inline-block",
              background: "#ffb703",
              padding: "8px 12px",
              textBox: "trim-both cap alphabetic",
            } as CSSProperties
          }
        >
          SOLD
        </span>,
        " ",
        <span
          key="b"
          style={
            {
              display: "inline-block",
              background: "#2a9d8f",
              padding: "8px 12px",
              textBox: "trim-both ex alphabetic",
            } as CSSProperties
          }
        >
          sun
        </span>,
        " ",
        <span
          key="c"
          style={{ display: "inline-block", background: "#e63946" }}
        >
          none
        </span>,
      ],
      { fontSize: 24 },
    ),
    text(
      "trimmed over two lines",
      <div
        style={
          {
            background: "#ffb703",
            textBox: "trim-both cap alphabetic",
          } as CSSProperties
        }
      >
        Two lines of a title
      </div>,
      { fontSize: 34 },
    ),
    text(
      "a gradient in text that is at a fraction of a pixel",
      <div
        style={{
          marginTop: 0.4,
          color: "transparent",
          background: "linear-gradient(90deg, #d62828, #003049)",
          backgroundClip: "text",
        }}
      >
        For sale
      </div>,
      { fontSize: 40 },
    ),
    text(
      "text that starts at half a pixel above its box",
      <div style={{ position: "absolute", top: -0.5 }}>
        For{" "}
        <span
          style={{
            background: "#ffb703",
            fontSize: 20,
            verticalAlign: "sub",
          }}
        >
          sale
        </span>
      </div>,
      { fontSize: 40, position: "relative" },
    ),
    text("fitted to its width", [
      <div key="a" style={{ textFit: "grow" } as CSSProperties}>
        A <u>few</u> words
      </div>,
      <div key="c" style={{ textFit: "grow" } as CSSProperties}>
        One <u style={{ background: "#ffb703" }}>in a box</u>
      </div>,
      <div
        key="b"
        style={
          {
            textFit: "shrink",
            whiteSpace: "nowrap",
            WebkitTextStroke: "1px #d62828",
          } as CSSProperties
        }
      >
        A line that is far too long for its box
      </div>,
    ]),
    trimmed("trimmed in the first and last of its blocks", [
      <Trimmed key="a">
        <div>A title</div>
        <div>in two blocks</div>
      </Trimmed>,
      <Trimmed key="b">
        <div>
          <div style={{ fontSize: 34 }}>12 homes</div>
          <div>for sale</div>
        </div>
        <div>near the river</div>
        <div>
          <div style={{ fontSize: 14 }}>from January</div>
        </div>
      </Trimmed>,
      <Trimmed key="c" textBox="trim-start ex text">
        <div>only</div>
        <div>the top</div>
      </Trimmed>,
    ]),
    trimmed("trimmed up to a border, a padding or a flex box", [
      <Trimmed key="a">
        <div style={{ paddingTop: 4 }}>A padding</div>
        <div style={{ borderBottom: "2px solid #e63946" }}>and a border</div>
      </Trimmed>,
      <Trimmed key="b">
        <div style={{ display: "flex" }}>A flex box</div>
        <div style={{ display: "flow-root" }}>and another box</div>
      </Trimmed>,
    ]),
    trimmed("trimmed where text is next to blocks", [
      <Trimmed key="a">
        Text
        <div>and a block</div>
      </Trimmed>,
      <Trimmed key="b">
        <div>A block</div>
        and text
      </Trimmed>,
      <Trimmed key="c">
        <span>
          <div>A block</div>
          in the text
          <div>and one after it</div>
        </span>
      </Trimmed>,
    ]),
    trimmed("trimmed at the line it is clamped to", [
      <Trimmed key="a" style={clampedTo(2)}>
        A title that would take three lines if it were not clamped to two
      </Trimmed>,
      <Trimmed key="b" style={clampedTo(3)}>
        <div>The first of two blocks</div>
        <div>
          and the second, where the last line is cut, as more of it would follow
        </div>
      </Trimmed>,
    ]),
    trimmed("trimmed where only empty lines follow the text", [
      <Trimmed key="a">
        Text
        <br />
        <span />
      </Trimmed>,
      <Trimmed key="b">
        <div>A block</div>
        <div>
          <span>
            and text
            <div />
          </span>
        </div>
      </Trimmed>,
      <div key="c" style={clampedTo(3)}>
        <Trimmed>
          In a box that is clamped
          <br />
          <span />
        </Trimmed>
      </div>,
    ]),
    trimmed("absolute boxes and floats in trimmed text", [
      <Trimmed key="a">
        <div style={{ position: "absolute", left: 100 }}>Before</div>
        Text
        <div style={{ position: "absolute", left: 100 }}>and after</div>
      </Trimmed>,
      <Trimmed key="b" style={{ marginTop: 20 }}>
        <div style={{ float: "right" }}>Float</div>
        Text
      </Trimmed>,
    ]),
    trimmed("trimmed and clamped to as many lines as there are", [
      <Trimmed key="a" style={clampedTo(2)}>
        One
        <br />
        two
      </Trimmed>,
    ]),
    trimmed("trimmed at the top and fitted to its width", [
      <Trimmed
        key="a"
        textBox="trim-start cap alphabetic"
        style={{ textFit: "grow" } as CSSProperties}
      >
        Only its top
      </Trimmed>,
    ]),
    trimmed("a shadow of text that is fitted to its width", [
      <div
        key="a"
        style={
          {
            textFit: "grow",
            textShadow: "4px 20px 2px #d62828",
          } as CSSProperties
        }
      >
        With a shadow
      </div>,
    ]),
    trimmed("trimmed and fitted to its width", [
      <Trimmed key="a" style={{ textFit: "grow" } as CSSProperties}>
        A few words
      </Trimmed>,
      <Trimmed
        key="b"
        style={
          {
            textFit: "shrink",
            whiteSpace: "nowrap",
            width: 224,
          } as CSSProperties
        }
      >
        A line that is too long for its box
      </Trimmed>,
    ]),
    text(
      "a trimmed box in a line",
      [
        "Now ",
        <span
          key="a"
          style={
            {
              background: "#ffb703",
              padding: 4,
              textBox: "trim-both cap alphabetic",
            } as CSSProperties
          }
        >
          for sale
        </span>,
        " or for rent, with a garden",
      ],
      { fontSize: 26 },
    ),
    trimmed(
      "trimmed list",
      <Trimmed>
        <ol style={{ margin: 0 }}>
          <li>Kitchen</li>
          <li>
            <div>Garden</div>
          </li>
        </ol>
      </Trimmed>,
    ),
    text(
      "right to left",
      "\u05d1\u05d9\u05ea \u05dc\u05de\u05db\u05d9\u05e8\u05d4 \u05d1\u05e2\u05d9\u05e8",
      { direction: "rtl", fontSize: 26 },
      undefined,
      [HEBREW, ...SANS_FACES],
    ),
    text(
      "right to left with a price in it",
      "\u05de\u05d7\u05d9\u05e8 \u20ac 450.000 (\u05d7\u05d3\u05e9) ABC",
      { direction: "rtl", fontSize: 22 },
      undefined,
      [HEBREW, ...SANS_FACES],
    ),
    text(
      "a right-to-left word in a left-to-right line",
      [
        "The word ",
        <b key="b" style={{ color: "#e63946" }}>
          {"\u05d1\u05d9\u05ea"}
        </b>,
        " means house",
      ],
      {},
      undefined,
      [...SANS_FACES, HEBREW],
    ),
    text(
      "Thai, wrapped between words it doesn't show",
      "\u0e1a\u0e49\u0e32\u0e19\u0e2a\u0e27\u0e22\u0e43\u0e01\u0e25\u0e49\u0e2a\u0e16\u0e32\u0e19\u0e35\u0e23\u0e16\u0e44\u0e1f\u0e1f\u0e49\u0e32\u0e1e\u0e23\u0e49\u0e2d\u0e21\u0e2a\u0e27\u0e19",
      { width: 150, fontSize: 22 },
      undefined,
      [THAI],
    ),
    text(
      "Arabic, its letters joined",
      "بيت كبير مع حديقة، 250 م",
      { direction: "rtl", fontSize: 26 },
      undefined,
      [ARABIC, ...SANS_FACES],
    ),
    text(
      "Hebrew, wrapped after its hyphens",
      "בית\u05beספר\nתל-גבעה\nמרכז\u00adהעיר\nבית\u00adabcd\nמרכז\u00ad(עיר)",
      { direction: "rtl", fontSize: 22, width: 70, whiteSpace: "pre-line" },
      [240, 350],
      [HEBREW, ...SANS_FACES],
    ),
    text(
      "Japanese, wrapped between characters",
      "静かな通りに面した庭付きの家です。「日当たりも良い」、三部屋。",
      { fontSize: 24 },
      [180, 190],
      [JAPANESE],
    ),
    text(
      "accents put on their letters",
      "e\u0301 o\u0308 n\u0303 A\u030a \u0151",
      { fontSize: 34 },
    ),
    text(
      "lines with two fonts",
      [
        "Round ",
        <span key="s" style={{ fontFamily: ROUND.family, fontSize: 28 }}>
          and sans
        </span>,
        " in the same paragraph, twice over",
      ],
      {},
      undefined,
      [...SANS_FACES, ROUND],
    ),
    text("vertical text", "Te koop", {
      writingMode: "vertical-rl",
      fontSize: 24,
    }),
  ],
};

export default group;
