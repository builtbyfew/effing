/** @jsxImportSource . */
import { describe, expect, it } from "vitest";
import { flatten } from "./elements.ts";
import { Fragment, createElement, jsx } from "./jsx-runtime.ts";
import type { JSXNode } from "./types.ts";

describe("our own JSX", () => {
  it("is drawn as React's is", () => {
    const Label = ({
      text,
      children,
    }: {
      text: string;
      children?: JSXNode;
    }) => (
      <b>
        {text}
        {children}
      </b>
    );
    expect(
      flatten(
        <>
          <Label text="a">{1}</Label>
          <Label key="b" text="b" />
          {["c", "d"].map((text) => (
            <Fragment key={text}>
              <i style={{ color: "red" }}>{text}</i>
            </Fragment>
          ))}
        </>,
      ),
    ).toEqual([
      { tag: "b", children: ["a1"] },
      { tag: "b", children: ["b"] },
      { tag: "i", style: { color: "red" }, children: ["c"] },
      { tag: "i", style: { color: "red" }, children: ["d"] },
    ]);
  });

  it("has the key of a spread as its key, and not as a prop", () => {
    const card = { key: "a", title: "Hi" };
    const Card = (props: { title: string }) => <p>{Object.keys(props)}</p>;
    const element = <Card {...card} />;
    expect(element).toEqual(jsx(Card, { title: "Hi" }, "a"));
    expect(jsx(Card, card, "b")).toEqual(element);
    expect(flatten(element)).toEqual([{ tag: "p", children: ["title"] }]);
  });

  it("has elements with a key after a spread, which the compiler makes otherwise", () => {
    const card = { key: "a", title: "Hi" };
    expect(createElement("p", card, "b")).toEqual(
      jsx("p", { title: "Hi", children: "b" }, "a"),
    );
    expect(createElement("br", null)).toEqual(jsx("br", {}));
    expect(flatten(createElement("p", {}, "a", <b>b</b>))).toEqual([
      { tag: "p", children: ["a", { tag: "b", children: ["b"] }] },
    ]);
  });

  it("has the types of what can be drawn", () => {
    const Card = ({ title }: { title: string }) => <p>{title}</p>;
    const Later = async () => <p />;
    void [
      <svg key="svg" viewBox="0 0 8 8">
        <style>{".a { fill: red }"}</style>
        <path className="a" d="M0 0h8v8z" strokeLinecap="round" />
      </svg>,
      <p key="p" style={{ WebkitTextStroke: "1px red", textBox: "normal" }} />,
      // @ts-expect-error The canvas has no such style.
      <p key="p" style={{ writingMode: "vertical-rl" }} />,
      // @ts-expect-error It does nothing in a picture.
      <p key="p" style={{ cursor: "pointer" }} />,
      <svg key="svg">
        {/* @ts-expect-error Nor does it as an attribute. */}
        <path cursor="pointer" />
      </svg>,
      // @ts-expect-error There are no classes, except in an SVG.
      <p key="p" className="p-4" />,
      // @ts-expect-error Nobody clicks on a picture.
      <p key="p" onClick={() => {}} />,
      // @ts-expect-error A video isn't drawn.
      <video key="video" />,
      // @ts-expect-error Nor is an image without a URL.
      <img key="img" />,
      // @ts-expect-error Nothing can be in an image.
      <img key="img" src="cat.png">
        Cat
      </img>,
      // @ts-expect-error Nor in the end of a line.
      <br key="br">Hi</br>,
      // @ts-expect-error A component has to get its props.
      <Card key="card" />,
      // @ts-expect-error And to give what to draw at once.
      <Later key="later" />,
    ];
  });
});
