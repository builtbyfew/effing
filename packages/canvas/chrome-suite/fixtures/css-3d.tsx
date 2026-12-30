import type { CSSProperties, ReactElement, ReactNode } from "react";
import { IMAGES, page } from "../fixture.ts";
import type { FixtureGroup } from "../fixture.ts";

const css = (name: string, element: ReactElement) => ({
  ...page(name, [260, 200], element),
  is3d: true,
});

const stage = (children: ReactNode, style: CSSProperties = {}) => (
  <div style={{ width: 260, height: 200, perspective: 500, ...style }}>
    {children}
  </div>
);
const box = (
  transform: string,
  background: string,
  style: CSSProperties = {},
  children?: ReactNode,
) => (
  <div
    style={{
      position: "absolute",
      left: 60,
      top: 40,
      width: 140,
      height: 120,
      background,
      transform,
      ...style,
    }}
  >
    {children}
  </div>
);
const card = (style: CSSProperties) => (
  <div
    style={{
      margin: 30,
      height: 108,
      borderRadius: 18,
      padding: 16,
      background: "#1d3557",
      color: "#fff",
      boxShadow: "0 10px 20px rgba(0, 0, 0, 0.4)",
      ...style,
    }}
  >
    <div style={{ fontSize: 24, fontWeight: 700 }}>Open house</div>
    <div style={{ fontSize: 15, marginTop: 6 }}>
      Saturday from two until five, no appointment needed
    </div>
  </div>
);
const together: CSSProperties = { transformStyle: "preserve-3d" };
const RED = "#e63946";
const BLUE = "#457b9d";
const GREEN = "#2a9d8f";
const face = (transform: string, background: string) => (
  <div
    style={{
      position: "absolute",
      width: 80,
      height: 80,
      background,
      transform,
      color: "#fff",
      fontSize: 30,
    }}
  >
    Aa
  </div>
);
const cube = (style: CSSProperties = {}) => (
  <div
    style={{
      ...together,
      position: "absolute",
      left: 90,
      top: 60,
      width: 80,
      height: 80,
      transform: "rotateX(-25deg) rotateY(35deg)",
      ...style,
    }}
  >
    {face("translateZ(40px)", RED)}
    {face("rotateY(90deg) translateZ(40px)", BLUE)}
    {face("rotateY(180deg) translateZ(40px)", GREEN)}
    {face("rotateY(-90deg) translateZ(40px)", "#ffb703")}
    {face("rotateX(90deg) translateZ(40px)", "#8338ec")}
    {face("rotateX(-90deg) translateZ(40px)", "#333")}
  </div>
);
const flip = (degrees: number) =>
  stage(
    <div
      style={{
        ...together,
        position: "absolute",
        inset: 30,
        transform: `rotateY(${degrees}deg)`,
      }}
    >
      {["Front", "Back"].map((side, i) => (
        <div
          key={side}
          style={{
            position: "absolute",
            inset: 0,
            backfaceVisibility: "hidden",
            transform: `rotateY(${i * 180}deg)`,
            background: i ? RED : BLUE,
            color: "#fff",
            fontSize: 40,
            padding: 20,
          }}
        >
          {side}
        </div>
      ))}
    </div>,
  );

const css3d: FixtureGroup = {
  name: "css 3d",
  fixtures: [
    css(
      "rotateY in the perspective of its parent",
      stage(card({ transform: "rotateY(38deg)" })),
    ),
    css(
      "the perspective function",
      card({ transform: "perspective(400px) rotateX(40deg) rotateZ(-8deg)" }),
    ),
    css("without perspective", card({ transform: "rotateY(50deg)" })),
    css(
      "a perspective origin and a transform origin",
      stage(
        card({ transform: "rotateY(-45deg)", transformOrigin: "left bottom" }),
        { perspectiveOrigin: "0 100%" },
      ),
    ),
    css(
      "translate3d, scale3d and rotate3d",
      stage(
        card({
          transform:
            "translate3d(-10%, 10px, 60px) rotate3d(1, 1, 0.5, 35deg) scale3d(0.8, 0.7, 2)",
        }),
      ),
    ),
    css(
      "matrix3d",
      card({
        transform:
          "matrix3d(0.8,0.1,-0.5,0.001,0,1,0,0.001,0.5,0,0.8,0,10,-5,0,1)",
      }),
    ),
    css(
      "rotated in a flat box that is rotated",
      stage(
        box(
          "rotateY(50deg)",
          "#ffe3a3",
          {},
          box("rotateY(-50deg)", RED, {
            left: 20,
            top: 20,
            width: 90,
            height: 60,
          }),
        ),
      ),
    ),
    css(
      "rotated back in a box with preserve-3d",
      stage(
        box(
          "rotateY(50deg)",
          "#ffe3a3",
          together,
          box("rotateY(-50deg)", RED, {
            left: 20,
            top: 20,
            width: 90,
            height: 60,
          }),
        ),
      ),
    ),
    css(
      "nearer ones are in front",
      stage(
        <div style={together}>
          {box("translateZ(40px)", RED)}
          {box("translate(30px, 20px) translateZ(-40px)", BLUE)}
        </div>,
      ),
    ),
    css(
      "behind the background of its parent",
      stage(
        box(
          "rotateY(30deg)",
          "#ffe3a3",
          together,
          box("translateZ(-40px)", RED, { left: -30, top: -20 }),
        ),
      ),
    ),
    css(
      "through each other",
      stage(
        <div style={together}>
          {box("rotateY(40deg)", RED)}
          {box("rotateY(-40deg)", BLUE)}
          {box("rotateX(60deg)", GREEN)}
        </div>,
      ),
    ),
    css("a cube", stage(cube())),
    css("a cube that opacity makes flat", stage(cube({ opacity: 0.6 }))),
    css(
      "a cube in a clip",
      stage(cube(), { overflow: "hidden", width: 150, borderRadius: 40 }),
    ),
    css("a card seen from the front", flip(40)),
    css("a card seen from behind", flip(140)),
    css(
      "a photo with round corners and opacity",
      stage(
        <img
          src={IMAGES.photo}
          style={{
            width: 200,
            margin: 30,
            borderRadius: 14,
            opacity: 0.8,
            transform: "rotateY(-50deg)",
          }}
        />,
      ),
    ),
    css(
      "blur and a clip inside",
      stage(
        box(
          "rotateY(35deg)",
          "#ffe3a3",
          { overflow: "hidden", borderRadius: 20 },
          box("none", RED, {
            left: 90,
            top: 60,
            width: 80,
            height: 80,
            filter: "blur(6px)",
          }),
        ),
      ),
    ),
    css(
      "partly behind the viewer",
      stage(box("rotateX(80deg)", RED, { top: -150, height: 500 }), {
        perspective: 200,
      }),
    ),
  ],
};
export default css3d;
