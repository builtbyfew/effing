import type { ReactElement } from "react";
import { IMAGES, page } from "../fixture.ts";
import type { FixtureGroup } from "../fixture.ts";
import {
  perspective,
  rotateX,
  rotateY,
  rotateZ,
  scale,
  transform,
  translate,
} from "../matrix.ts";

const WIDTH = 260;
const HEIGHT = 200;

/** `element` on a 260x200 page, turned about the page's centre. */
const turned = (name: string, element: ReactElement, ...turns: number[][]) =>
  page(name, [WIDTH, HEIGHT], element, {
    matrix: transform(
      translate(WIDTH / 2, HEIGHT / 2),
      perspective(500),
      ...turns,
      translate(-WIDTH / 2, -HEIGHT / 2),
    ),
  });

const card = (
  <div
    style={{
      position: "absolute",
      inset: 30,
      borderRadius: 18,
      padding: 16,
      background: "#1d3557",
      color: "#fff",
      boxShadow: "0 10px 20px rgba(0, 0, 0, 0.4)",
    }}
  >
    <div style={{ fontSize: 24, fontWeight: 700 }}>Open house</div>
    <div style={{ fontSize: 15, marginTop: 6 }}>
      Saturday from two until five, no appointment needed
    </div>
  </div>
);
const photo = (
  <img
    src={IMAGES.photo}
    style={{
      position: "absolute",
      left: 30,
      top: 35,
      width: 200,
      borderRadius: 14,
    }}
  />
);

const smallPictures = (
  <div style={{ display: "flex", gap: 20, padding: "60px 45px" }}>
    <img src={IMAGES.wall} width={75} />
    <img src={IMAGES.wall} width={75} style={{ borderRadius: 14 }} />
  </div>
);

const threeD: FixtureGroup = {
  name: "3d",
  fixtures: [
    turned("a card turned to the side", card, rotateY(38)),
    turned("a card leaning back", card, rotateX(50)),
    turned(
      "a card turned three ways",
      card,
      rotateX(20),
      rotateY(-30),
      rotateZ(8),
    ),
    turned("a photo turned to the side", photo, rotateY(-50)),
    turned(
      "large text",
      <div
        style={{
          fontSize: 60,
          fontWeight: 700,
          lineHeight: "200px",
          textAlign: "center",
          color: "#e63946",
        }}
      >
        SOLD
      </div>,
      rotateY(55),
    ),
    turned("nearer to the viewer", card, translate(0, 0, 120), rotateY(15)),
    turned(
      "a clipped photo",
      <div
        style={{
          position: "absolute",
          inset: 40,
          overflow: "hidden",
          borderRadius: 40,
        }}
      >
        <img src={IMAGES.photo} style={{ width: 240 }} />
      </div>,
      rotateY(35),
    ),
    turned("pictures much smaller than they are", smallPictures, rotateY(35)),
    turned(
      "blur and opacity inside",
      <div style={{ position: "absolute", inset: 30, background: "#ffe3a3" }}>
        <div
          style={{
            width: 80,
            height: 80,
            margin: 20,
            background: "#e63946",
            filter: "blur(6px)",
          }}
        />
        <div style={{ position: "absolute", left: 90, top: 40, opacity: 0.5 }}>
          <div style={{ width: 60, height: 60, background: "#457b9d" }} />
          <div
            style={{
              width: 60,
              height: 60,
              marginTop: -30,
              marginLeft: 30,
              background: "#2a9d8f",
            }}
          />
        </div>
      </div>,
      rotateY(35),
    ),
    turned(
      "a gradient",
      <div
        style={{
          position: "absolute",
          inset: 30,
          background: "linear-gradient(90deg, #e63946, #ffb703, #2a9d8f)",
        }}
      />,
      rotateY(60),
    ),
    turned("mirrored, seen from behind", card, rotateY(150)),
    page("made smaller and turned, flat", [WIDTH, HEIGHT], card, {
      matrix: transform(
        translate(130, 100),
        rotateZ(20),
        scale(0.8),
        translate(-130, -100),
      ),
    }),
  ],
};

export default threeD;
