import type { CSSProperties, ReactNode } from "react";
import { IMAGES, page } from "../fixture.ts";
import type { FixtureGroup } from "../fixture.ts";
import { ROUND, SANS_FACES } from "../fonts.ts";

const url = (src: string) => `url("${src}")`;
const STRIPES =
  "repeating-linear-gradient(45deg, #ffb703 0 8px, #457b9d 8px 16px)";

/** Boxes of one size next to each other, one for each style. */
const swatches = (
  name: string,
  styles: CSSProperties[],
  size = 80,
  children?: ReactNode,
) =>
  page(
    name,
    [styles.length * (size + 20) + 20, size + 40],
    <div style={{ display: "flex", gap: 20, padding: 20 }}>
      {styles.map((style, i) => (
        <div
          key={i}
          style={{
            boxSizing: "border-box",
            width: size,
            height: size,
            ...style,
          }}
        >
          {children}
        </div>
      ))}
    </div>,
  );

const images = (
  name: string,
  styles: CSSProperties[],
  src = IMAGES.photo,
  frame: [number, number] = [90, 70],
) =>
  page(
    name,
    [styles.length * (frame[0] + 10) + 10, frame[1] + 20],
    <div style={{ display: "flex", gap: 10, padding: 10 }}>
      {styles.map((style, i) => (
        <img
          key={i}
          src={src}
          style={{
            width: frame[0],
            height: frame[1],
            background: "#ddd",
            ...style,
          }}
        />
      ))}
    </div>,
  );

const blend = (mode: CSSProperties["mixBlendMode"]) => (
  <div
    key={mode}
    style={{
      width: 60,
      height: 60,
      mixBlendMode: mode,
      background: "linear-gradient(#e63946, #ffb703 50%, #2a9d8f)",
    }}
  />
);

const paint: FixtureGroup = {
  name: "paint",
  fixtures: [
    swatches(
      "colours in every notation",
      [
        "tomato",
        "#0a08",
        "rgb(69 123 157 / 50%)",
        "hsl(200deg 80% 40%)",
        "oklch(0.7 0.15 150)",
        "color-mix(in srgb, red 30%, blue)",
      ].map((background) => ({ background })),
      50,
    ),
    swatches(
      "linear gradients",
      [
        "linear-gradient(#e63946, #457b9d)",
        "linear-gradient(60deg, #e63946, #ffb703 30%, #457b9d)",
        "linear-gradient(30deg, #000 20%, #fff 20% 40%, #2a9d8f)",
        "linear-gradient(90deg, rgba(230, 57, 70, 0), #e63946)",
      ].map((backgroundImage) => ({ backgroundImage })),
    ),
    swatches(
      "radial and conic gradients",
      [
        "radial-gradient(#ffb703, #e63946)",
        "radial-gradient(circle at 20% 30%, #fff, #457b9d 60%)",
        "radial-gradient(ellipse closest-side, #000 50%, #fff)",
        "conic-gradient(from 45deg, #e63946, #ffb703, #2a9d8f, #e63946)",
        "conic-gradient(#457b9d 25%, #fff 0 50%, #457b9d 0 75%, #fff 0)",
      ].map((backgroundImage) => ({ backgroundImage })),
    ),
    swatches(
      "repeating gradients",
      [
        STRIPES,
        "repeating-radial-gradient(circle, #457b9d 0 5px, #fff 5px 10px)",
        "repeating-conic-gradient(#e63946 0 15deg, #fff 15deg 30deg)",
      ].map((backgroundImage) => ({ backgroundImage })),
    ),
    swatches("gradients mixed in another colour space", [
      { background: "linear-gradient(90deg in oklch, #e63946, #457b9d)" },
      { background: "linear-gradient(90deg in oklab, #ffb703, #1d3557)" },
    ]),
    swatches(
      "background sizes",
      ["cover", "contain", "30px 20px", "50% auto", "auto"].map(
        (backgroundSize) => ({
          backgroundImage: url(IMAGES.photo),
          backgroundSize,
          backgroundColor: "#ddd",
        }),
      ),
    ),
    swatches(
      "background positions and repeats",
      [
        { backgroundPosition: "center", backgroundRepeat: "no-repeat" },
        {
          backgroundPosition: "right 5px bottom 5px",
          backgroundRepeat: "no-repeat",
        },
        { backgroundRepeat: "space" },
        { backgroundRepeat: "round" },
        { backgroundRepeat: "repeat-x", backgroundPosition: "0 50%" },
      ].map((style) => ({
        backgroundImage: url(IMAGES.photo),
        backgroundSize: "36px 24px",
        backgroundColor: "#ddd",
        ...style,
      })),
    ),
    swatches(
      "a few pixels as a large background, once and repeated",
      [
        "center / contain no-repeat",
        "10px 10px / 60px 60px repeat-x",
        "10px 10px / 60px 60px",
      ].map((rest) => ({ background: `${url(IMAGES.pixels)} ${rest}, #ddd` })),
    ),
    swatches(
      "background origin and clip",
      (["border-box", "padding-box", "content-box"] as const).map((area) => ({
        border: "10px solid rgba(29, 53, 87, 0.4)",
        padding: 10,
        background: STRIPES,
        backgroundOrigin: area,
        backgroundClip: area,
      })),
    ),
    swatches("several backgrounds", [
      {
        background: `${url(IMAGES.ring)} center / 60px no-repeat, linear-gradient(#ffb703, #e63946)`,
      },
      {
        background: `linear-gradient(transparent, rgba(0, 0, 0, 0.8)), ${url(IMAGES.photo)} center / cover`,
      },
    ]),
    swatches("backgrounds blended together", [
      {
        background: `linear-gradient(#e63946, #457b9d), ${url(IMAGES.photo)} center / cover`,
        backgroundBlendMode: "multiply",
      },
      {
        background: `#ffb703 ${url(IMAGES.photo)} center / cover`,
        backgroundBlendMode: "luminosity",
      },
    ]),
    page(
      "a gradient in letters",
      [280, 90],
      <div style={{ fontSize: 56, fontWeight: 700, padding: 10 }}>
        <span
          style={{
            backgroundImage:
              "linear-gradient(90deg, #e63946, #ffb703, #2a9d8f)",
            backgroundClip: "text",
            color: "transparent",
          }}
        >
          Gradient
        </span>
      </div>,
    ),
    page(
      "a photo in letters",
      [280, 100],
      <div
        style={{
          width: 260,
          fontSize: 72,
          lineHeight: "100px",
          fontWeight: 700,
          background: `${url(IMAGES.photo)} center / cover`,
          backgroundClip: "text",
          color: "transparent",
        }}
      >
        PHOTO
      </div>,
    ),

    swatches(
      "border styles",
      (["solid", "dashed", "dotted", "double"] as const).map((style) => ({
        border: `6px ${style} #457b9d`,
      })),
    ),
    swatches("borders of different sides", [
      { borderLeft: "12px solid #e63946", borderTop: "4px solid #457b9d" },
      {
        borderWidth: "4px 8px 12px 16px",
        borderStyle: "solid",
        borderColor: "#e63946 #ffb703 #2a9d8f #457b9d",
      },
      { borderBottom: "6px solid #1d3557" },
    ]),
    swatches(
      "rounded corners",
      [
        { borderRadius: 12 },
        { borderRadius: "50%" },
        { borderRadius: 999, height: 40 },
        { borderRadius: "40px 0 10px 20px" },
        { borderRadius: "60px 20px / 20px 60px" },
      ].map((style) => ({ background: "#457b9d", ...style })),
    ),
    swatches(
      "rounded borders",
      [
        { border: "8px solid #e63946", borderRadius: 20 },
        { border: "3px dashed #e63946", borderRadius: 20 },
        {
          borderWidth: "2px 10px",
          borderStyle: "solid",
          borderColor: "#e63946",
          borderRadius: 30,
        },
        { border: "6px solid rgba(230, 57, 70, 0.5)", borderRadius: "50%" },
      ].map((style) => ({ background: "#ffe3a3", ...style })),
    ),
    swatches(
      "outlines",
      [
        { outline: "4px solid #e63946" },
        { outline: "3px dashed #457b9d", outlineOffset: 5 },
        { outline: "4px solid #2a9d8f", borderRadius: 20 },
      ].map((style) => ({ background: "#eee", ...style })),
    ),
    swatches("a triangle made of borders", [
      {
        width: 0,
        height: 0,
        borderLeft: "40px solid transparent",
        borderRight: "40px solid transparent",
        borderBottom: "70px solid #e63946",
      },
    ]),

    swatches(
      "shadows",
      [
        "6px 6px 0 #457b9d",
        "0 6px 16px rgba(0, 0, 0, 0.4)",
        "0 0 0 6px #ffb703",
        "0 14px 10px -10px #000",
        "0 0 12px 4px #e63946",
      ].map((boxShadow) => ({ boxShadow, background: "#fff" })),
    ),
    swatches(
      "shadows of rounded boxes",
      [
        { borderRadius: 20, boxShadow: "0 8px 14px rgba(0, 0, 0, 0.5)" },
        { borderRadius: "50%", boxShadow: "8px 8px 0 4px #ffb703" },
        { borderRadius: 20, boxShadow: "0 0 0 2px #fff, 0 0 0 6px #e63946" },
      ].map((style) => ({ background: "#457b9d", ...style })),
    ),
    swatches(
      "inset shadows",
      [
        "inset 0 0 14px #000",
        "inset 8px 8px 0 #e63946",
        "inset 0 -20px 20px -10px #457b9d, 0 4px 8px #0006",
      ].map((boxShadow) => ({
        boxShadow,
        background: "#ffe3a3",
        borderRadius: 14,
      })),
    ),
    swatches("a shadow doesn't show through its box", [
      {
        background: "rgba(255, 255, 255, 0.3)",
        boxShadow: "0 0 10px 6px #e63946",
      },
    ]),

    images(
      "object fit",
      (["fill", "contain", "cover", "none", "scale-down"] as const).map(
        (objectFit) => ({ objectFit }),
      ),
      IMAGES.photo,
      [90, 90],
    ),
    images(
      "object position",
      ["left top", "right bottom", "25% 75%"].map((objectPosition) => ({
        objectFit: "cover",
        width: 50,
        objectPosition,
      })),
    ),
    images(
      "a photo stored on its side",
      [{ objectFit: "contain" }, {}],
      IMAGES.rotated,
    ),
    images("rounded and bordered images", [
      { borderRadius: 16 },
      {
        borderRadius: "50%",
        objectFit: "cover",
        border: "4px solid #e63946",
        boxSizing: "border-box",
      },
      { padding: 8, boxSizing: "border-box" },
    ]),
    images("a transparent PNG", [{ background: STRIPES }], IMAGES.ring),
    images("a transparent WebP", [{ background: STRIPES }], IMAGES.webp),
    images(
      "hard pixels, scaled up",
      [{ imageRendering: "pixelated" }, {}],
      IMAGES.pixels,
      [80, 80],
    ),
    page(
      "an image at its own size, and sized by one side",
      [380, 180],
      <div style={{ display: "flex", alignItems: "flex-start", gap: 6 }}>
        <img src={IMAGES.photo} />
        <img src={IMAGES.photo} width={60} />
        <img src={IMAGES.photo} style={{ height: 40 }} />
      </div>,
    ),
    page(
      "images much smaller than they are",
      [370, 170],
      <div style={{ display: "flex", alignItems: "flex-start", gap: 6 }}>
        <img src={IMAGES.photo} width={37} />
        <img src={IMAGES.wall} width={200} />
        <img src={IMAGES.wall} width={70} />
        <img src={IMAGES.wall} width={30} />
      </div>,
    ),

    swatches(
      "opacity of a group",
      [{ opacity: 0.5, background: "#457b9d", padding: 20 }],
      90,
      <div
        style={{ width: 60, height: 60, background: "#e63946", marginTop: 20 }}
      />,
    ),
    swatches(
      "clip paths",
      [
        "circle(40%)",
        "ellipse(40px 20px at 50% 30%)",
        "polygon(50% 0, 100% 100%, 0 70%)",
        "inset(10px 20px round 12px)",
        'path("M0 40 Q40 0 80 40 T80 80 L0 80 Z")',
      ].map((clipPath) => ({
        clipPath,
        background: STRIPES,
        border: "6px solid #1d3557",
      })),
    ),
    swatches(
      "masks",
      [
        { maskImage: "linear-gradient(#000, transparent)" },
        { maskImage: "radial-gradient(circle, transparent 30%, #000 31%)" },
        { maskImage: url(IMAGES.ring), maskSize: "contain" },
        { maskImage: url(IMAGES.ring), maskSize: "40px 40px" },
      ].map((style) => ({ background: STRIPES, ...style })),
    ),
    swatches(
      "masks put together",
      [
        {
          maskImage:
            "linear-gradient(90deg, #000, transparent), linear-gradient(#000, transparent)",
          maskComposite: "intersect",
        },
        {
          maskImage: `${url(IMAGES.ring)}, linear-gradient(#000, #000)`,
          maskSize: "100%",
          maskComposite: "exclude",
        },
        {
          maskImage:
            "linear-gradient(90deg, #000, transparent), linear-gradient(#000, #000)",
          maskComposite: "intersect",
          maskClip: "content-box, border-box",
          padding: 15,
          boxSizing: "border-box" as const,
          borderRadius: 24,
        },
      ].map((style) => ({ background: STRIPES, ...style })),
    ),
    images(
      "filters",
      [
        "blur(4px)",
        "grayscale(1)",
        "brightness(1.4) contrast(0.8)",
        "sepia(0.8) saturate(2)",
        "hue-rotate(120deg)",
        "invert(1)",
      ].map((filter) => ({ filter })),
    ),
    page(
      "drop shadow follows the shape",
      [260, 120],
      <div style={{ display: "flex", gap: 20, padding: 10 }}>
        <img
          src={IMAGES.ring}
          style={{ width: 90, filter: "drop-shadow(6px 6px 4px #1d3557)" }}
        />
        <div
          style={{
            fontSize: 44,
            fontWeight: 700,
            color: "#e63946",
            filter: "drop-shadow(3px 3px 0 #ffb703)",
          }}
        >
          Text
        </div>
      </div>,
    ),
    page(
      "a blurred panel over a photo",
      [240, 160],
      <div style={{ height: 160, background: url(IMAGES.photo) }}>
        <div
          style={{
            position: "absolute",
            left: 30,
            top: 50,
            width: 180,
            height: 70,
            borderRadius: 16,
            backdropFilter: "blur(8px)",
            background: "rgba(255, 255, 255, 0.3)",
          }}
        />
      </div>,
    ),
    page(
      "blurs that end at the edges of their box and of the page",
      [220, 120],
      <div
        style={{
          height: 120,
          background:
            "linear-gradient(90deg, #1d3557 0 70px, #ffb703 0 150px, #e63946 0)",
        }}
      >
        {[
          { left: 75, top: 10, width: 90, height: 45 },
          { left: 145, top: 65, width: 75, height: 55 },
          { left: 25, top: 65, width: 80, height: 40, rotate: "20deg" },
        ].map((place) => (
          <div
            key={place.left}
            style={{
              position: "absolute",
              backdropFilter: "blur(10px)",
              ...place,
            }}
          />
        ))}
      </div>,
    ),
    page(
      "panels that filter what is below them, and are see-through, masked or filtered",
      [330, 295],
      <div
        style={{
          height: 295,
          background:
            "linear-gradient(90deg, #1d3557 0 55px, #ffb703 0 165px, #e63946 0 275px, #1d3557 0)",
        }}
      >
        {[
          { opacity: 0.5, background: "white" },
          {
            opacity: 0.6,
            background: "rgba(255, 255, 255, 0.4)",
            boxShadow: "0 6px 10px black",
          },
          { filter: "invert(1)", background: "rgba(200, 220, 255, 0.5)" },
          {
            background: "white",
            maskImage: "linear-gradient(transparent, black)",
          },
          {
            opacity: 0.6,
            rotate: "20deg",
            background: "rgba(200, 220, 255, 0.5)",
          },
          { mixBlendMode: "multiply" as const, background: "#a8dadc" },
          {
            filter: "drop-shadow(5px 5px 0 black)",
            background: "rgba(255, 255, 255, 0.5)",
          },
          { filter: "blur(3px)", opacity: 0.7, background: "#a8dadc" },
          {
            filter: "hue-rotate(120deg) drop-shadow(5px 5px 0 black)",
            maskImage: "linear-gradient(transparent, black)",
          },
        ].map((style, i) => (
          <div
            key={i}
            style={{
              position: "absolute",
              // Chrome has them on whole pixels.
              left: 15.4 + (i % 3) * 110,
              top: 19.6 + Math.floor(i / 3) * 95,
              width: 80,
              height: 65,
              borderRadius: 12,
              backdropFilter: "blur(6px)",
              ...style,
            }}
          >
            <div
              style={{
                position: "absolute",
                left: 45,
                top: 45,
                width: 45,
                height: 30,
                background: "#2a9d8f",
              }}
            />
          </div>
        ))}
      </div>,
    ),
    page(
      "blend modes",
      [430, 150],
      <div
        style={{
          height: 150,
          display: "flex",
          flexWrap: "wrap",
          gap: 9,
          padding: 9,
          boxSizing: "border-box",
          isolation: "isolate",
          background: "linear-gradient(90deg, #457b9d, #ffe3a3)",
        }}
      >
        {(
          [
            "normal",
            "multiply",
            "screen",
            "overlay",
            "darken",
            "lighten",
            "color-dodge",
            "color-burn",
            "hard-light",
            "soft-light",
            "difference",
            "exclusion",
          ] as const
        ).map(blend)}
      </div>,
    ),
    page(
      "blend modes by hue, saturation, colour and lightness",
      [290, 80],
      <div
        style={{
          height: 80,
          display: "flex",
          gap: 10,
          padding: 10,
          boxSizing: "border-box",
          isolation: "isolate",
          background: "linear-gradient(90deg, #457b9d, #ffe3a3)",
        }}
      >
        {(["hue", "saturation", "color", "luminosity"] as const).map(blend)}
      </div>,
    ),
    page(
      "a blend stays in its isolated group",
      [160, 100],
      <div style={{ height: 100, background: "#ffb703" }}>
        <div style={{ isolation: "isolate", padding: 20 }}>
          <div
            style={{
              width: 80,
              height: 60,
              background: "#457b9d",
              mixBlendMode: "multiply",
            }}
          />
        </div>
      </div>,
    ),

    swatches(
      "2D transforms",
      [
        "rotate(20deg)",
        "scale(0.7, 1.2)",
        "skewX(15deg)",
        "translate(10%, -10px) rotate(-8deg)",
        "matrix(1, 0.2, -0.2, 0.8, 4, 0)",
      ].map((transform) => ({ transform, background: STRIPES })),
    ),
    swatches(
      "transform origin and the separate properties",
      [
        { transform: "rotate(20deg)", transformOrigin: "50% 100%" },
        { transform: "scale(0.5)", transformOrigin: "100% 100%" },
        { rotate: "15deg", scale: "0.8", translate: "4px 6px" },
      ].map((style) => ({ background: STRIPES, ...style })),
    ),
    page(
      "rotated text, image and border",
      [240, 190],
      <div
        style={{
          position: "absolute",
          left: 50,
          top: 35,
          width: 130,
          padding: 8,
          transform: "rotate(-12deg)",
          border: "3px solid #1d3557",
          borderRadius: 10,
          fontSize: 18,
          background: "#ffe3a3",
        }}
      >
        <img src={IMAGES.photo} style={{ width: "100%", display: "block" }} />
        For sale
      </div>,
    ),
    page(
      "a clipped box that is turned",
      [180, 140],
      <div
        style={{
          margin: 30,
          width: 110,
          height: 70,
          overflow: "hidden",
          borderRadius: 18,
          transform: "rotate(15deg)",
          background: "#ddd",
        }}
      >
        <img
          src={IMAGES.photo}
          style={{
            width: 160,
            transform: "rotate(-15deg) translate(-20px, -10px)",
          }}
        />
      </div>,
    ),
    page(
      "boxes on fractions of a pixel",
      [160, 90],
      <div>
        {[0.25, 0.5, 0.75].map((x, i) => (
          <div
            key={x}
            style={{
              position: "absolute",
              left: 10 + i * 50 + x,
              top: 10 + x,
              width: 30.5,
              height: 60.3,
              background: "#457b9d",
            }}
          />
        ))}
      </div>,
    ),
    page(
      "hairlines",
      [160, 80],
      <div style={{ padding: 10 }}>
        {[0.5, 1, 1.5, 2].map((height) => (
          <div
            key={height}
            style={{ height, marginBottom: 12, background: "#000" }}
          />
        ))}
      </div>,
    ),
    page(
      "text on a filled line",
      [260, 70],
      <div style={{ padding: 14, fontSize: 26, fontFamily: ROUND.family }}>
        <mark>marked</mark> and{" "}
        <span style={{ background: "#2a9d8f", color: "#fff" }}>filled</span>
      </div>,
      { fonts: [...SANS_FACES, ROUND] },
    ),
  ],
};

export default paint;
