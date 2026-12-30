import { Component, forwardRef, memo } from "react";
import { describe, expect, it } from "vitest";
import { flatten } from "./elements.ts";
import type { JSXNode } from "./types.ts";

describe("flatten", () => {
  it("runs components, in memo and forwardRef too", () => {
    const Label = ({ text }: { text: string }) => <b>{text}</b>;
    const Remembered = memo(Label);
    const WithRef = forwardRef<HTMLElement, { text: string }>(
      ({ text }, ref) => <i ref={ref}>{text}</i>,
    );
    WithRef.displayName = "WithRef";
    expect(
      flatten(
        <>
          <Label text="a" />
          <Remembered text="b" />
          <WithRef text="c" />
        </>,
      ),
    ).toEqual([
      { tag: "b", children: ["a"] },
      { tag: "b", children: ["b"] },
      { tag: "i", children: ["c"] },
    ]);
  });

  it("has the elements of React 18 too", () => {
    const element = {
      $$typeof: Symbol.for("react.element"),
      type: "p",
      props: { children: "Hi" },
      key: null,
    };
    expect(flatten(element)).toEqual([{ tag: "p", children: ["Hi"] }]);
  });

  it("makes one text of texts next to each other", () => {
    expect(
      flatten(
        <p>
          {3n} rooms, {"2"} baths
        </p>,
      ),
    ).toEqual([{ tag: "p", children: ["3 rooms, 2 baths"] }]);
  });

  it("leaves out what React does", () => {
    expect(flatten([null, undefined, true, false, "", [], 0])).toEqual(["0"]);
  });

  it("splits props into a style and attributes", () => {
    const style = { color: "red", margin: 0, top: undefined, "--gap": "2px" };
    expect(
      flatten(
        <div className="card" hidden id="a" onClick={() => {}} style={style} />,
      ),
    ).toEqual([
      {
        tag: "div",
        attrs: { class: "card", hidden: "", id: "a" },
        style: { color: "red", margin: 0, "--gap": "2px" },
      },
    ]);
  });

  it("names the attributes of SVG as SVG does", () => {
    const [svg] = flatten(
      <svg viewBox="0 0 8 8" style={{ width: 80 }}>
        <text strokeWidth={2} style={{ fontSize: 5, strokeOpacity: 0.5 }} />
      </svg>,
    );
    expect(svg).toEqual({
      tag: "svg",
      attrs: { viewBox: "0 0 8 8", style: "width:80px" },
      style: { width: 80 },
      children: [
        {
          tag: "text",
          attrs: {
            "stroke-width": "2",
            style: "font-size:5px;stroke-opacity:0.5",
          },
        },
      ],
    });
  });

  it.each([
    ["pointsAtX", "pointsAtX"],
    ["preserveAlpha", "preserveAlpha"],
    ["floodOpacity", "flood-opacity"],
    ["xlinkHref", "xlink:href"],
    ["xmlnsXlink", "xmlns:xlink"],
    ["xmlSpace", "xml:space"],
    ["xmlns", "xmlns"],
  ])("names %s %s", (name, attribute) => {
    const [svg] = flatten(<svg {...{ [name]: "x" }} />);
    expect(svg).toMatchObject({ attrs: { [attribute]: "x" } });
  });

  it("has U+FFFD for half a character", () => {
    expect(flatten("a\ud83d")).toEqual(["a\ufffd"]);
  });

  it("is HTML again in a foreignObject", () => {
    const [svg] = flatten(
      <svg>
        <foreignObject>
          <p style={{ fontSize: 20 }}>Hi</p>
        </foreignObject>
      </svg>,
    );
    expect(svg).toMatchObject({
      children: [
        { children: [{ tag: "p", style: { fontSize: 20 }, children: ["Hi"] }] },
      ],
    });
  });

  it("refuses what it can't draw", () => {
    class Old extends Component {
      override render() {
        return null;
      }
    }
    expect(() => flatten(<Old />)).toThrow("function components");
    const later = Promise.resolve("text") as unknown as JSXNode;
    expect(() => flatten(later)).toThrow("[object Promise]");
    const html = <p dangerouslySetInnerHTML={{ __html: "Hi" }} />;
    expect(() => flatten(html)).toThrow("dangerouslySetInnerHTML");
    const css = "color: red" as unknown as object;
    expect(() => flatten(<p style={css} />)).toThrow("'color: red'");
    expect(() => flatten({ a: 1 } as unknown as JSXNode)).toThrow(
      "[object Object]",
    );
  });
});
