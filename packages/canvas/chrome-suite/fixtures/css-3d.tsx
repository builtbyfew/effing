import type { CSSProperties, ReactElement, ReactNode } from "react";
import { IMAGES, failing, page } from "../fixture.ts";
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
const face = (
  transform: string,
  background: string,
  style: CSSProperties = {},
  children: ReactNode = "Aa",
) => (
  <div
    style={{
      position: "absolute",
      width: 80,
      height: 80,
      background,
      transform,
      color: "#fff",
      fontSize: 30,
      ...style,
    }}
  >
    {children}
  </div>
);
const cube = (style: CSSProperties = {}, inside?: ReactNode) => (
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
    {inside}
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
    css(
      "the rotate, translate and scale properties",
      stage(
        card({
          rotate: "y 40deg",
          translate: "10px 0 40px",
          scale: "0.8 0.8 2",
          transform: "rotateX(20deg)",
        }),
      ),
    ),
    css(
      "rotate about an axis between others",
      stage(card({ rotate: "1 1 0 40deg" })),
    ),
    css(
      "a transform origin above the box",
      stage(
        card({
          transform: "rotateY(40deg)",
          transformOrigin: "50% 50% -100px",
        }),
      ),
    ),
    css(
      "a backdrop filter on a turned box",
      stage(
        <>
          {box("none", `url(${IMAGES.photo})`)}
          {box("rotateY(50deg)", "rgba(255, 255, 255, 0.3)", {
            left: 80,
            top: 60,
            backdropFilter: "blur(5px)",
          })}
        </>,
      ),
    ),
    css(
      "overflow makes it flat",
      stage(cube({ overflow: "hidden", background: "#ddd" })),
    ),
    css(
      "overflow: clip makes it flat too",
      stage(cube({ overflow: "clip", background: "#ddd" })),
    ),
    css(
      "a cube in a cube",
      stage(
        cube(
          {},
          face(
            "translateZ(60px) rotateY(20deg)",
            GREEN,
            { ...together, width: 40, height: 40 },
            face("rotateY(60deg)", BLUE, { width: 40, height: 40 }),
          ),
        ),
      ),
    ),
    css(
      "a space in a flat box in a space",
      stage(
        <div style={together}>
          {box("rotateY(40deg)", "#ffe3a3", {}, cube({ left: 20, top: 20 }))}
          {box("rotateY(-40deg)", BLUE)}
        </div>,
      ),
    ),
    css(
      "boxes in between that are not turned",
      stage(
        <div style={together}>
          <div style={{ ...together, margin: 10, background: "#eee" }}>
            {box("rotateY(40deg)", RED)}
          </div>
          <div style={{ margin: 10, background: "#ddd" }}>
            {box("rotateY(-40deg)", BLUE)}
          </div>
        </div>,
      ),
    ),
    css(
      "moved in a plane with 2D transforms",
      stage(
        box(
          "rotateY(40deg)",
          "#ffe3a3",
          together,
          <>
            Below
            {box(
              "translate(-20px, 10px) rotate(10deg)",
              RED,
              { left: 40, width: 80, height: 60 },
              "Moved",
            )}
            {box("translateZ(-20px)", BLUE, {
              left: 0,
              top: 60,
              width: 80,
              height: 60,
            })}
          </>,
        ),
      ),
    ),
    css(
      "depth goes before z-index",
      stage(
        <div style={together}>
          {box("translateZ(-20px)", RED, { zIndex: 5 })}
          {box("translate(20px, 20px)", BLUE, { zIndex: 1 })}
          {box("translate(-20px, -20px)", GREEN, { zIndex: -1 })}
        </div>,
      ),
    ),
    css(
      "opacity, shadows and filters on planes that are cut",
      stage(
        <div style={together}>
          {box("rotateY(40deg)", RED, { opacity: 0.6 })}
          {box("rotateY(-40deg)", BLUE, { boxShadow: "0 0 20px #000" })}
          {box("rotateX(50deg)", GREEN, { filter: "blur(3px)" })}
        </div>,
      ),
    ),
    css(
      "only its own back is hidden",
      stage(
        <>
          {box(
            "rotateY(160deg)",
            "#ffe3a3",
            { ...together, backfaceVisibility: "hidden", width: 90 },
            <>
              Hidden
              {box("translateZ(30px)", RED, {
                left: 20,
                top: 20,
                width: 60,
                height: 60,
              })}
            </>,
          )}
          {box(
            "rotateY(160deg)",
            "#ffe3a3",
            { left: 150, width: 90 },
            box("none", BLUE, {
              left: 20,
              top: 20,
              width: 60,
              height: 60,
              backfaceVisibility: "hidden",
            }),
          )}
        </>,
      ),
    ),
    css(
      "the hidden back of a glass box",
      stage(
        <>
          {box("none", `url(${IMAGES.photo})`)}
          {box(
            "rotateY(160deg)",
            "rgba(255, 255, 255, 0.5)",
            {
              left: 90,
              top: 60,
              width: 80,
              height: 80,
              backdropFilter: "blur(5px)",
              backfaceVisibility: "hidden",
            },
            "Hidden",
          )}
          <div style={{ position: "absolute", left: 20, top: 20 }}>Shown</div>
        </>,
      ),
    ),
    css(
      "through each other in a box that is seen from the side",
      stage(
        box(
          "rotateY(90deg)",
          "#000",
          together,
          <>
            {box("rotateY(-60deg)", RED, { left: 0, top: 0 })}
            {box("rotateY(-120deg)", BLUE, { left: 0, top: 10 })}
          </>,
        ),
      ),
    ),
    css(
      "cards that are turned by more and more",
      stage(
        <div
          style={{
            ...together,
            display: "flex",
            flexWrap: "wrap",
            gap: 10,
            padding: 20,
          }}
        >
          {[RED, BLUE, GREEN, "#ffb703", "#8338ec", "#333"].map((color, i) => (
            <div
              key={color}
              style={{
                width: 64,
                height: 70,
                background: color,
                transform: `rotateX(${i * 25}deg) rotateY(${i * 15}deg)`,
              }}
            />
          ))}
        </div>,
      ),
    ),
    css(
      "a blurred floor that goes on behind the viewer",
      stage(
        box("rotateX(70deg)", RED, {
          left: 30,
          top: -100,
          width: 200,
          height: 400,
          filter: "blur(2px)",
        }),
        { perspective: 150 },
      ),
    ),
    css(
      "in their own order at the same depth",
      stage(
        <div style={{ ...together, height: 200, background: "#eee" }}>
          {box("translateZ(0)", RED, { left: 20, top: 20 })}
          <div
            style={{
              marginLeft: 60,
              width: 100,
              height: 100,
              background: BLUE,
            }}
          >
            Under
          </div>
          {box("none", BLUE, { left: 60, top: 50 }, "Over")}
          {box("translateZ(0)", GREEN, { left: 120, top: 80, width: 100 })}
          {box("translate(10px, 10px)", "#333", {
            left: 150,
            top: 110,
            width: 90,
            height: 60,
          })}
        </div>,
      ),
    ),
    css(
      "in their own order on a turned box",
      stage(
        <div
          style={{
            ...together,
            margin: 20,
            height: 160,
            background: "#eee",
            transform: "rotateY(40deg)",
          }}
        >
          {box("translateZ(0)", RED, { left: 20, top: 20 })}
          {box("none", BLUE, { left: 60, top: 50, width: 100 }, "Over")}
          {box("translateZ(20px)", GREEN, {
            left: 120,
            top: 80,
            width: 60,
            height: 60,
          })}
          {box("none", "#333", { left: 130, top: 20, width: 60, height: 100 })}
        </div>,
      ),
    ),
    css(
      "on both sides of what is flat in the space",
      stage(
        <div
          style={{ ...together, margin: 20, height: 160, background: "#eee" }}
        >
          {box("rotateY(60deg)", RED, { left: 20, top: 20, height: 60 })}
          {box("none", BLUE, { left: 60, top: 50, width: 100 }, "Flat")}
        </div>,
      ),
    ),
    css(
      "flat boxes on a hidden back",
      stage(
        <div
          style={{
            ...together,
            margin: 20,
            height: 160,
            background: "#ffe3a3",
            transform: "rotateY(180deg)",
            backfaceVisibility: "hidden",
          }}
        >
          {box("none", RED, { left: 0, top: 0, width: 60, height: 60 }, "None")}
          {box(
            "translateX(1px)",
            BLUE,
            { left: 70, top: 0, width: 60, height: 60 },
            "2D",
          )}
          {box(
            "translate3d(1px, 0, 0)",
            GREEN,
            { left: 140, top: 0, width: 60, height: 60 },
            "3D",
          )}
          <div
            style={{
              position: "absolute",
              left: 0,
              top: 70,
              width: 60,
              height: 60,
              background: RED,
              opacity: 0.5,
            }}
          >
            Opacity
          </div>
          <div
            style={{
              position: "absolute",
              left: 70,
              top: 70,
              width: 60,
              height: 60,
              background: BLUE,
              overflow: "hidden",
            }}
          >
            Clip
          </div>
          <div
            style={{
              position: "relative",
              left: 140,
              top: 70,
              width: 60,
              height: 60,
              background: GREEN,
              zIndex: 1,
            }}
          >
            Index
          </div>
        </div>,
      ),
    ),
    css(
      "nearly flat boxes on a hidden back",
      stage(
        <>
          <div
            style={{
              ...together,
              margin: 20,
              height: 60,
              background: "#ffe3a3",
              transform: "rotateY(180deg)",
              backfaceVisibility: "hidden",
            }}
          >
            {box(
              "translateX(0)",
              RED,
              { left: 0, top: 0, width: 50, height: 50 },
              "Zero",
            )}
            {box(
              "none",
              BLUE,
              { ...together, left: 55, top: 0, width: 50, height: 50 },
              "Space",
            )}
            {box(
              "none",
              GREEN,
              { perspective: 300, left: 110, top: 0, width: 50, height: 50 },
              "Eye",
            )}
            {box(
              "none",
              "#999",
              { rotate: "10deg", left: 165, top: 0, width: 50, height: 50 },
              "Turn",
            )}
            {box(
              "none",
              "#999",
              { translate: "0 0 9px", left: 0, top: 55, width: 50, height: 20 },
              "Near",
            )}
          </div>
          <div
            style={{
              margin: 20,
              height: 60,
              background: "#ffe3a3",
              transform: "rotateY(180deg)",
              backfaceVisibility: "hidden",
            }}
          >
            {box(
              "translateX(1px)",
              RED,
              { left: 0, top: 0, width: 50, height: 50 },
              "Flat",
            )}
          </div>
        </>,
      ),
    ),
    css(
      "flipped by scale isn't from behind",
      stage(
        box("scaleX(-1)", RED, { backfaceVisibility: "hidden" }, "Mirrored"),
      ),
    ),
    css(
      "in a line of text",
      stage(
        <div style={{ fontSize: 24, padding: 20, background: "#eee" }}>
          A{" "}
          <span
            style={{
              display: "inline-block",
              background: RED,
              color: "#fff",
              padding: 8,
              transform: "rotateY(50deg)",
            }}
          >
            turned
          </span>{" "}
          word
        </div>,
      ),
    ),
    css(
      "perspective holds what is placed in it",
      <div style={{ padding: 30, background: "#eee" }}>
        <div style={{ perspective: 300, height: 100, background: "#ccc" }}>
          {box("rotateX(40deg)", RED, {
            left: 10,
            top: 10,
            width: 60,
            height: 60,
          })}
        </div>
        <div style={{ ...together, height: 30, background: "#bbb" }}>
          {box("none", BLUE, { left: 100, top: 5, width: 60, height: 20 })}
        </div>
      </div>,
    ),
    css(
      "overflow and preserve-3d hold nothing",
      <div style={{ padding: 30, background: "#eee" }}>
        <div
          style={{
            ...together,
            overflow: "hidden",
            height: 60,
            background: "#ccc",
          }}
        >
          {box("none", RED, { left: 5, top: 5, width: 60, height: 60 })}
        </div>
      </div>,
    ),
    css(
      "perspective in perspective",
      stage(
        <div
          style={{
            ...together,
            perspective: 200,
            width: 260,
            height: 200,
            transform: "rotateY(20deg)",
          }}
        >
          {box("rotateY(30deg)", RED)}
          {box("translateZ(-100px)", BLUE)}
        </div>,
      ),
    ),
    css(
      "an outline and a list on a turned box",
      stage(
        <ul
          style={{
            margin: 40,
            background: "#eee",
            outline: `4px solid ${RED}`,
            transform: "rotateY(-40deg)",
          }}
        >
          <li>One</li>
          <li>Two</li>
        </ul>,
      ),
    ),
    failing(
      "a percentage towards the viewer",
      <div style={{ transform: "translateZ(10%)" }} />,
      /transform: "translateZ\(10%\)"/,
    ),
    failing(
      "a perspective from behind",
      <div style={{ perspective: "-10px" }} />,
      /perspective: "-10px"/,
    ),
    failing(
      "a rotation without an axis",
      <div style={{ transform: "rotate3d(1, 2, 30deg)" }} />,
      /rotate3d/,
    ),
  ],
};
export default css3d;
