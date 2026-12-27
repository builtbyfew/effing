import { IMAGES, motion } from "../fixture.ts";
import type { FixtureGroup } from "../fixture.ts";
import { SANS } from "../fonts.ts";

const TENTH = 0.1;

const group: FixtureGroup = {
  name: "motion",
  fixtures: [
    motion(
      "JSX text moved by a transform",
      [160, 50],
      { x: TENTH, y: 0 },
      (frame) => (
        <div
          style={{
            padding: 10,
            fontSize: 20,
            transform: `translateX(${frame * TENTH}px)`,
          }}
        >
          Moving
        </div>
      ),
    ),
    motion(
      "JSX text sinking by a transform",
      [160, 50],
      { x: 0, y: TENTH },
      (frame) => (
        <div
          style={{
            padding: 10,
            fontSize: 20,
            transform: `translateY(${frame * TENTH}px)`,
          }}
        >
          Moving
        </div>
      ),
    ),
    motion(
      "JSX text on its way both ways",
      [160, 50],
      { x: TENTH, y: TENTH / 2 },
      (frame) => (
        <div
          style={{
            padding: 10,
            fontSize: 20,
            fontWeight: 700,
            transform: `translate(${frame * TENTH}px, ${(frame * TENTH) / 2}px)`,
          }}
        >
          Moving
        </div>
      ),
    ),
    motion(
      "an image moved by a transform",
      [140, 80],
      { x: TENTH, y: TENTH },
      (frame) => (
        <img
          src={IMAGES.photo}
          style={{
            width: 90,
            margin: 10,
            transform: `translate(${frame * TENTH}px, ${frame * TENTH}px)`,
          }}
        />
      ),
    ),
    motion(
      "a rounded box moved by a transform",
      [140, 80],
      { x: TENTH, y: 0 },
      (frame) => (
        <div
          style={{
            width: 90,
            height: 40,
            margin: 10,
            borderRadius: 12,
            background: "#457b9d",
            transform: `translateX(${frame * TENTH}px)`,
          }}
        />
      ),
    ),
    // From the top left corner, a zoom moves the centre as well.
    motion(
      "an image zoomed by a transform",
      [140, 100],
      { x: TENTH, y: (TENTH * 2) / 3 },
      (frame) => (
        <img
          src={IMAGES.photo}
          style={{
            display: "block",
            width: 90,
            transformOrigin: "0 0",
            transform: `scale(${1 + (frame * TENTH) / 45})`,
          }}
        />
      ),
    ),
    motion(
      "fillText at a fraction of a pixel",
      [160, 50],
      { x: TENTH, y: TENTH },
      (frame) => {
        const x = 10 + frame * TENTH;
        return (ctx) => {
          ctx.font = `20px "${SANS}"`;
          ctx.fillText("Moving", x, 20 + x);
        };
      },
    ),
    motion(
      "fillText under a translated context",
      [160, 50],
      { x: TENTH, y: 0 },
      (frame) => (ctx) => {
        ctx.translate(frame * TENTH, 0);
        ctx.font = `20px "${SANS}"`;
        ctx.fillText("Moving", 10, 30);
      },
    ),
    motion(
      "drawImage at a fraction of a pixel",
      [140, 80],
      { x: TENTH, y: TENTH },
      (frame) =>
        async (ctx, { loadImage, images }) => {
          ctx.drawImage(
            await loadImage(images.photo),
            10 + frame * TENTH,
            10 + frame * TENTH,
            90,
            60,
          );
        },
    ),
  ],
};

export default group;
