import type { CSSProperties, ReactNode } from "react";
import { page } from "../fixture.ts";
import type { FixtureGroup } from "../fixture.ts";

const COLOURS = ["#e63946", "#457b9d", "#ffb703", "#2a9d8f", "#6d597a"];

/** Coloured boxes, each with a style of its own. */
const boxes = (...styles: CSSProperties[]) =>
  styles.map((style, i) => (
    <div key={i} style={{ background: COLOURS[i % 5], ...style }} />
  ));

const box = (width: number, height: number, style: CSSProperties = {}) => ({
  width,
  height,
  ...style,
});

/** Coloured boxes holding a word each. */
const words = (names: string[], style: CSSProperties = {}) =>
  names.map((name, i) => (
    <div key={name} style={{ background: COLOURS[i % 5], ...style }}>
      {name}
    </div>
  ));

const flex = (name: string, style: CSSProperties, children: ReactNode) =>
  page(
    `flex: ${name}`,
    [260, 140],
    <div style={{ display: "flex", height: 140, background: "#eee", ...style }}>
      {children}
    </div>,
  );

const grid = (name: string, style: CSSProperties, children: ReactNode) =>
  page(
    `grid: ${name}`,
    [260, 160],
    <div style={{ display: "grid", height: 160, background: "#eee", ...style }}>
      {children}
    </div>,
  );

const layout: FixtureGroup = {
  name: "layout",
  fixtures: [
    page(
      "block: margins, padding and border add to the width",
      [240, 140],
      <div style={{ background: "#eee" }}>
        <div
          style={{
            width: 120,
            height: 30,
            margin: 10,
            padding: 8,
            border: "4px solid #457b9d",
            background: "#ffb703",
          }}
        />
        <div
          style={{
            boxSizing: "border-box",
            width: 120,
            height: 30,
            margin: "0 0 0 auto",
            padding: 8,
            border: "4px solid #457b9d",
            background: "#ffb703",
          }}
        />
      </div>,
    ),
    page(
      "block: margins collapse",
      [200, 150],
      <div style={{ background: "#eee", marginTop: 6 }}>
        <div
          style={{ height: 20, margin: "12px 0 30px", background: "#e63946" }}
        />
        <div style={{ margin: "10px 0" }}>
          <div
            style={{ height: 20, margin: "18px 0", background: "#457b9d" }}
          />
        </div>
        <div style={{ height: 20, marginTop: -8, background: "#ffb703" }} />
      </div>,
    ),
    page(
      "block: percentages and limits",
      [240, 120],
      <div style={{ height: "100%", background: "#eee" }}>
        {boxes(
          { width: "50%", height: "20%" },
          { width: "90%", maxWidth: 150, height: "20%", marginLeft: "10%" },
          { width: "10%", minWidth: 60, height: 24 },
          { width: "calc(100% - 50px)", height: "min(30px, 50%)" },
        )}
      </div>,
    ),
    page(
      "block: viewport units and aspect ratio",
      [240, 120],
      <div>
        {boxes(
          { width: "50vw", height: "25vh" },
          { width: 80, aspectRatio: "16 / 9" },
          { height: "20vh", aspectRatio: "2" },
        )}
      </div>,
    ),
    page(
      "block: floats with text around them",
      [240, 140],
      <div style={{ fontSize: 15 }}>
        <div
          style={{
            float: "left",
            width: 60,
            height: 50,
            margin: "4px 8px 4px 0",
            background: "#e63946",
          }}
        />
        <div
          style={{
            float: "right",
            width: 40,
            height: 80,
            marginLeft: 8,
            background: "#457b9d",
          }}
        />
        A house on a quiet street, with a garden behind it that catches the sun
        until late in the evening.
      </div>,
    ),
    page(
      "inline: boxes in a line of text",
      [240, 110],
      <div style={{ fontSize: 18, padding: 6 }}>
        Text with{" "}
        <span
          style={{
            display: "inline-block",
            width: 30,
            height: 30,
            background: "#ffb703",
          }}
        />{" "}
        in it and{" "}
        <span
          style={{
            display: "inline-block",
            padding: "2px 8px",
            background: "#2a9d8f",
          }}
        >
          a label
        </span>{" "}
        that wraps with it.
      </div>,
    ),
    page(
      "inline: vertical align",
      [300, 90],
      <div style={{ fontSize: 24, padding: 10, background: "#eee" }}>
        Ag
        {(
          [
            "baseline",
            "top",
            "middle",
            "bottom",
            "text-top",
            "super",
            "8px",
          ] as const
        ).map((verticalAlign, i) => (
          <span
            key={i}
            style={{
              display: "inline-block",
              width: 18,
              height: 18 + 5 * i,
              margin: 3,
              verticalAlign,
              background: COLOURS[i % 5],
            }}
          />
        ))}
        g
      </div>,
    ),
    page(
      "inline: padding, border and background across lines",
      [220, 120],
      <div style={{ fontSize: 18, lineHeight: "34px", padding: 6 }}>
        Before{" "}
        <span
          style={{
            padding: "3px 8px",
            border: "2px solid #e63946",
            borderRadius: 8,
            background: "#ffe3a3",
          }}
        >
          a marked piece of text over two lines
        </span>{" "}
        after
      </div>,
    ),

    flex(
      "grow and shrink",
      {},
      boxes({ flex: 1 }, { flex: 2 }, { width: 60 }, { flex: "1 1 40px" }),
    ),
    flex(
      "items shrink by default",
      {},
      boxes(
        box(120, 60),
        box(120, 60, { flexShrink: 0 }),
        box(120, 60, { flexShrink: 3 }),
      ),
    ),
    flex(
      "words don't shrink below their width",
      { fontSize: 20 },
      words(["Extraordinary", "neighbourhood", "wide"]),
    ),
    flex(
      "justify content",
      { flexDirection: "column", justifyContent: "space-between" },
      [
        ...(
          [
            "flex-end",
            "center",
            "space-between",
            "space-around",
            "space-evenly",
          ] as const
        ).map((justifyContent) => (
          <div
            key={justifyContent}
            style={{ display: "flex", justifyContent, gap: 4 }}
          >
            {boxes(box(30, 22), box(50, 22), box(20, 22))}
          </div>
        )),
      ],
    ),
    flex("align items", { alignItems: "center", gap: 6 }, [
      ...boxes(
        box(30, 40),
        box(30, 40, { alignSelf: "flex-start" }),
        box(30, 40, { alignSelf: "flex-end" }),
        { width: 30 },
        { width: 30, alignSelf: "stretch" },
      ),
    ]),
    flex("align by baseline", { alignItems: "baseline", gap: 8 }, [
      <div key="a" style={{ fontSize: 40, background: "#ffb703" }}>
        Ag
      </div>,
      <div
        key="b"
        style={{ fontSize: 14, paddingTop: 20, background: "#e63946" }}
      >
        small
      </div>,
      <div key="c" style={{ fontSize: 22, background: "#2a9d8f" }}>
        two
        <br />
        lines
      </div>,
    ]),
    flex(
      "wrap with gaps",
      {
        flexWrap: "wrap",
        gap: "8px 14px",
        alignContent: "flex-start",
        padding: 10,
        boxSizing: "border-box",
      },
      boxes(
        box(90, 30),
        box(80, 20),
        box(70, 40),
        box(110, 30),
        box(60, 30),
        box(130, 24),
      ),
    ),
    flex(
      "wrapped lines are stretched",
      { flexWrap: "wrap" },
      boxes({ width: 150 }, { width: 150 }, { width: 100 }),
    ),
    flex(
      "wrap reverse and order",
      { flexWrap: "wrap-reverse" },
      boxes(
        box(100, 30, { order: 2 }),
        box(100, 40),
        box(100, 50, { order: -1 }),
        box(100, 20),
      ),
    ),
    flex(
      "column and row reverse",
      { flexDirection: "column-reverse", gap: 5 },
      [
        ...boxes(box(100, 20), box(140, 20)),
        <div
          key="r"
          style={{ display: "flex", flexDirection: "row-reverse", gap: 5 }}
        >
          {boxes(box(40, 30), box(60, 30))}
        </div>,
      ],
    ),
    flex(
      "auto margins push",
      { alignItems: "flex-start" },
      boxes(
        box(40, 30),
        box(40, 30, { marginLeft: "auto" }),
        box(40, 30, { margin: "auto 10px" }),
      ),
    ),
    flex(
      "a column centres its text",
      {
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        fontSize: 20,
        textAlign: "center",
      },
      [
        <div key="a">Open house</div>,
        <div key="b" style={{ width: 160, background: "#ffb703" }}>
          Saturday from two until five
        </div>,
      ],
    ),
    flex(
      "nested, with text that takes what is left",
      { gap: 10, padding: 10, boxSizing: "border-box", fontSize: 16 },
      [
        <div key="a" style={{ width: 60, background: "#457b9d" }} />,
        <div key="b" style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontWeight: 700 }}>
            A long title over more than one line
          </div>
          <div style={{ display: "flex", gap: 6, marginTop: 6 }}>
            {words(["one", "two"], { padding: "2px 6px" })}
          </div>
        </div>,
      ],
    ),
    flex(
      "text directly in the box",
      { alignItems: "center", gap: 8, fontSize: 18 },
      ["Loose text ", <b key="b">bold</b>, " and more of it"],
    ),

    grid(
      "fractions and gaps",
      { gridTemplateColumns: "2fr 1fr 60px", gap: 8 },
      boxes({}, {}, {}, {}, {}),
    ),
    grid(
      "spans and areas",
      {
        gridTemplateColumns: "repeat(4, 1fr)",
        gridTemplateRows: "repeat(3, 1fr)",
        gap: 6,
      },
      boxes(
        { gridColumn: "1 / 3", gridRow: "1 / 3" },
        { gridColumn: "span 2" },
        { gridRow: "2 / span 2", gridColumn: 4 },
        {},
        { gridColumn: "1 / -2" },
      ),
    ),
    grid(
      "named areas",
      {
        gridTemplateAreas: '"head head" "side main"',
        gridTemplateColumns: "70px 1fr",
        gridTemplateRows: "40px 1fr",
      },
      boxes({ gridArea: "main" }, { gridArea: "head" }, { gridArea: "side" }),
    ),
    grid(
      "rows fitted to their text",
      {
        gridTemplateColumns: "auto 1fr",
        gap: "4px 12px",
        alignContent: "start",
        fontSize: 16,
      },
      words([
        "Rooms",
        "Four, one of them on the ground floor",
        "Garden",
        "South",
      ]),
    ),
    grid(
      "minmax and auto-fill",
      {
        gridTemplateColumns: "repeat(auto-fill, minmax(70px, 1fr))",
        gridAutoRows: 40,
        gap: 6,
      },
      boxes({}, {}, {}, {}, {}),
    ),
    grid(
      "placing items in their cells",
      { gridTemplateColumns: "1fr 1fr 1fr", placeItems: "center" },
      boxes(
        box(40, 30),
        box(40, 30, { justifySelf: "end" }),
        box(40, 30, { alignSelf: "start" }),
        { alignSelf: "stretch", width: 20 },
        box(40, 30, { placeSelf: "end start" }),
      ),
    ),
    grid(
      "tracks aligned in the box",
      {
        gridTemplateColumns: "50px 50px",
        gridTemplateRows: "30px 30px",
        justifyContent: "space-evenly",
        alignContent: "center",
        gap: 10,
      },
      boxes({}, {}, {}, {}),
    ),

    page(
      "sizes: fitted to the content",
      [260, 145],
      <div style={{ width: 240, fontSize: 18 }}>
        {(["min-content", "max-content", "fit-content"] as const).map(
          (width) => (
            <div
              key={width}
              style={{ width, background: "#ffb703", margin: 4 }}
            >
              Two words
            </div>
          ),
        )}
        <div style={{ width: "fit-content", background: "#2a9d8f" }}>
          Text that is wider than what there is for it
        </div>
      </div>,
    ),
    page(
      "inline flex and grid",
      [260, 80],
      <div style={{ fontSize: 18, padding: 10 }}>
        Rooms{" "}
        <span
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 6,
            padding: "2px 8px",
            background: "#ffb703",
          }}
        >
          <span style={{ width: 12, height: 12, background: "#e63946" }} />
          four
        </span>{" "}
        and{" "}
        <span
          style={{
            display: "inline-grid",
            gridTemplateColumns: "20px 20px",
            background: "#2a9d8f",
          }}
        >
          <span>1</span>
          <span>2</span>
        </span>
      </div>,
    ),
    page(
      "position: absolute by each side",
      [240, 140],
      <div
        style={{
          position: "relative",
          height: 120,
          margin: 10,
          background: "#eee",
        }}
      >
        {boxes(
          { position: "absolute", left: 10, top: 10, width: 40, height: 40 },
          {
            position: "absolute",
            right: -5,
            bottom: 10,
            width: 40,
            height: 40,
          },
          { position: "absolute", inset: "50px 60px 20px 30px" },
          {
            position: "absolute",
            left: "50%",
            top: "50%",
            width: 30,
            height: 30,
            transform: "translate(-50%, -50%)",
          },
          {
            position: "absolute",
            inset: 0,
            margin: "auto",
            width: 12,
            height: 12,
          },
        )}
      </div>,
    ),
    page(
      "position: relative moves the box, not its place",
      [200, 100],
      <div style={{ background: "#eee" }}>
        {boxes(
          box(80, 25),
          box(80, 25, { position: "relative", left: 40, top: 10 }),
          box(80, 25),
        )}
      </div>,
    ),
    page(
      "position: absolute without sides stays in place",
      [220, 80],
      <div style={{ fontSize: 18, padding: 8 }}>
        Price{" "}
        <span style={{ position: "absolute", background: "#ffb703" }}>
          on request
        </span>
        <div
          style={{
            position: "absolute",
            width: 40,
            height: 10,
            background: "#e63946",
          }}
        />
      </div>,
    ),
    page(
      "position: the containing block is the nearest positioned one",
      [200, 120],
      <div
        style={{
          position: "relative",
          margin: 10,
          padding: 10,
          height: 80,
          background: "#eee",
        }}
      >
        <div style={{ padding: 20, background: "#ccc" }}>
          <div
            style={{
              position: "absolute",
              right: 4,
              bottom: 4,
              width: 30,
              height: 30,
              background: "#e63946",
            }}
          />
        </div>
        <div
          style={{
            transform: "translateX(20px)",
            width: 80,
            height: 40,
            background: "#bbb",
          }}
        >
          <div
            style={{
              position: "absolute",
              right: 4,
              bottom: 4,
              width: 20,
              height: 20,
              background: "#457b9d",
            }}
          />
        </div>
      </div>,
    ),
    page(
      "stacking: positioned boxes cover the rest",
      [200, 120],
      <div>
        <div
          style={{
            position: "absolute",
            left: 10,
            top: 10,
            width: 100,
            height: 60,
            background: "#457b9d",
          }}
        />
        <div
          style={{
            width: 80,
            height: 50,
            marginLeft: 60,
            background: "#ffb703",
          }}
        />
        <div
          style={{
            position: "relative",
            width: 60,
            height: 50,
            marginLeft: 30,
            marginTop: -20,
            background: "#e63946",
          }}
        />
      </div>,
    ),
    page(
      "stacking: z-index within its own context",
      [200, 130],
      <div>
        <div
          style={{
            position: "absolute",
            zIndex: 1,
            left: 10,
            top: 10,
            width: 100,
            height: 80,
            background: "#457b9d",
          }}
        >
          <div
            style={{
              position: "absolute",
              zIndex: 99,
              left: 40,
              top: 30,
              width: 90,
              height: 30,
              background: "#2a9d8f",
            }}
          />
        </div>
        <div
          style={{
            position: "absolute",
            zIndex: 2,
            left: 80,
            top: 20,
            width: 70,
            height: 80,
            background: "#ffb703",
          }}
        />
        <div
          style={{
            position: "absolute",
            zIndex: -1,
            left: 0,
            top: 60,
            width: 200,
            height: 60,
            background: "#ccc",
          }}
        />
      </div>,
    ),
    page(
      "stacking: opacity and transform make a layer",
      [200, 120],
      <div>
        <div
          style={{
            opacity: 0.9,
            width: 100,
            height: 60,
            background: "#457b9d",
          }}
        />
        <div
          style={{
            width: 100,
            height: 60,
            marginTop: -30,
            marginLeft: 40,
            background: "#ffb703",
          }}
        />
        <div
          style={{
            transform: "translateX(90px)",
            width: 60,
            height: 60,
            marginTop: -70,
            background: "#e63946",
          }}
        />
      </div>,
    ),
    page(
      "overflow: hidden with rounded corners",
      [200, 130],
      <div
        style={{
          width: 140,
          height: 90,
          margin: 20,
          borderRadius: 24,
          overflow: "hidden",
          border: "4px solid #1d3557",
          background: "#eee",
        }}
      >
        <div
          style={{
            width: 100,
            height: 100,
            marginLeft: 80,
            marginTop: -10,
            background: "#e63946",
          }}
        />
      </div>,
    ),
    page(
      "display none and contents",
      [200, 80],
      <div style={{ display: "flex", gap: 6 }}>
        <div
          style={{ display: "none", width: 50, height: 50, background: "red" }}
        />
        <div style={{ display: "contents" }}>
          {boxes(box(40, 40), box(40, 30))}
        </div>
        <div
          style={{
            visibility: "hidden",
            width: 20,
            height: 20,
            background: "red",
          }}
        />
        {boxes(box(30, 50))}
      </div>,
    ),
    page(
      "white space between boxes, which is only kept in a line of text",
      [240, 200],
      <div style={{ whiteSpace: "pre", fontSize: 15 }}>
        {boxes(box(40, 20))}
        {"\n  "}
        <div style={{ display: "flex", gap: 10, background: "#eee" }}>
          {" "}
          {words(["one", "two"])}
          {"\n  "}
          {words(["three"])}
        </div>
        <div style={{ display: "grid", background: "#ddd" }}>
          {"  "}
          {words(["four"])}
          {"\n"}
        </div>
        <div style={{ display: "table" }}>
          {words(["five", "six"], { display: "table-cell" })}
          {"  "}
        </div>
        {words(["seven"], { display: "table-cell" })}
        {"  "}
        {words(["eight"], { display: "table-cell" })}
      </div>,
    ),
    page(
      "table with borders and a cell across columns",
      [240, 120],
      <table style={{ borderCollapse: "collapse", fontSize: 15 }}>
        <tbody>
          <tr>
            <td colSpan={2} style={{ border: "1px solid #457b9d", padding: 4 }}>
              Ground floor
            </td>
          </tr>
          <tr>
            <td style={{ border: "1px solid #457b9d", padding: 4 }}>Kitchen</td>
            <td
              style={{
                border: "1px solid #457b9d",
                padding: 4,
                width: 80,
                textAlign: "right",
              }}
            >
              18 m²
            </td>
          </tr>
        </tbody>
      </table>,
    ),
  ],
};

export default layout;
