import { Fragment } from "react";
import type { ReactElement, ReactNode } from "react";
import { IMAGES, page } from "../fixture.ts";
import type { FixtureGroup } from "../fixture.ts";
import { REGULAR, SANS } from "../fonts.ts";

const shapes = (name: string, children: ReactNode, viewBox = "0 0 100 60") =>
  page(
    name,
    [220, 140],
    <svg
      width={200}
      height={120}
      viewBox={viewBox}
      style={{ margin: 10, display: "block" }}
    >
      {children}
    </svg>,
  );

/** Each filter on a shape of its own, next to each other. */
const filters = (name: string, ...primitives: ReactElement[]) =>
  shapes(
    name,
    primitives.map((filter, i) => (
      <Fragment key={i}>
        <filter id={`filter-${i}`}>{filter}</filter>
        <g filter={`url(#filter-${i})`}>
          <rect x={4 + i * 33} y={14} width={25} height={25} fill="#e63946" />
          <circle
            id={`dot-${i}`}
            cx={22 + i * 33}
            cy={34}
            r={8}
            fill="#457b9d"
          />
        </g>
      </Fragment>
    )),
  );

const svg: FixtureGroup = {
  name: "svg",
  fixtures: [
    shapes(
      "shapes",
      <>
        <rect x={2} y={2} width={24} height={16} rx={4} fill="#e63946" />
        <circle cx={42} cy={12} r={10} fill="#457b9d" />
        <ellipse cx={74} cy={12} rx={16} ry={8} fill="#ffb703" />
        <line x1={4} y1={30} x2={40} y2={50} stroke="#000" strokeWidth={3} />
        <polyline
          points="50,30 60,50 70,30 80,50"
          fill="none"
          stroke="#2a9d8f"
          strokeWidth={3}
        />
        <polygon points="90,28 98,52 82,44" fill="#6d597a" />
      </>,
    ),
    shapes(
      "paths, with arcs and holes",
      <>
        <path d="M4 30a14 14 0 1 1 28 0v20h-28z" fill="#457b9d" />
        <path d="M40 10h30v30h-30zM48 18v14h14v-14z" fill="#e63946" />
        <path
          d="M75 10h20v30h-20zM80 15h10v20h-10z"
          fillRule="evenodd"
          fill="#2a9d8f"
        />
        <path
          d="M40 50C50 40 60 60 70 50S90 60 96 48"
          fill="none"
          stroke="#000"
        />
      </>,
    ),
    shapes(
      "strokes: caps, joins and dashes",
      <g fill="none" stroke="#1d3557" strokeWidth={6}>
        <path d="M10 10h30" strokeLinecap="round" />
        <path d="M10 22h30" strokeLinecap="square" />
        <path d="M54 24l10-14 10 14" strokeLinejoin="round" />
        <path d="M80 24l8-14 8 14" strokeLinejoin="bevel" />
        <path d="M10 40h80" strokeWidth={3} strokeDasharray="10 4 2 4" />
        <path
          d="M10 50h80"
          strokeWidth={3}
          strokeDasharray="0 6"
          strokeLinecap="round"
          strokeDashoffset={3}
        />
      </g>,
    ),
    shapes(
      "gradients",
      <>
        <defs>
          <linearGradient id="a" x1={0} y1={0} x2={1} y2={1}>
            <stop offset="0" stopColor="#e63946" />
            <stop offset="1" stopColor="#ffb703" stopOpacity={0.5} />
          </linearGradient>
          <radialGradient id="b" cx={0.3} cy={0.3} r={0.7}>
            <stop offset="10%" stopColor="#fff" />
            <stop offset="100%" stopColor="#457b9d" />
          </radialGradient>
          <linearGradient
            id="c"
            gradientUnits="userSpaceOnUse"
            x1={70}
            x2={80}
            spreadMethod="reflect"
          >
            <stop stopColor="#2a9d8f" />
            <stop offset="1" stopColor="#fff" />
          </linearGradient>
        </defs>
        <rect width={30} height={50} fill="url(#a)" />
        <circle cx={49} cy={25} r={16} fill="url(#b)" />
        <rect x={70} width={30} height={50} fill="url(#c)" />
      </>,
    ),
    shapes(
      "clip path and mask",
      <>
        <defs>
          <clipPath id="d">
            <circle cx={24} cy={28} r={20} />
          </clipPath>
          <mask id="e">
            <rect x={50} width={50} height={60} fill="#fff" />
            <circle cx={75} cy={28} r={12} fill="#000" />
          </mask>
        </defs>
        <rect width={48} height={50} fill="#e63946" clipPath="url(#d)" />
        <rect
          x={52}
          y={4}
          width={46}
          height={48}
          fill="#457b9d"
          mask="url(#e)"
        />
      </>,
    ),
    shapes(
      "groups: transforms and opacity",
      <>
        <g transform="translate(20 25) rotate(20) scale(1.2)" opacity={0.5}>
          <rect x={-10} y={-10} width={20} height={20} fill="#e63946" />
          <rect x={0} y={0} width={20} height={20} fill="#457b9d" />
        </g>
        <g fillOpacity={0.5} fill="#2a9d8f">
          <rect x={55} y={10} width={25} height={25} />
          <rect x={65} y={20} width={25} height={25} />
        </g>
      </>,
    ),
    shapes(
      "patterns, symbols and use",
      <>
        <defs>
          <pattern
            id="f"
            width={8}
            height={8}
            patternUnits="userSpaceOnUse"
            patternTransform="rotate(30)"
          >
            <rect width={4} height={8} fill="#ffb703" />
          </pattern>
          <symbol id="g" viewBox="0 0 10 10">
            <path d="M5 0l5 10H0z" />
          </symbol>
        </defs>
        <rect width={45} height={50} fill="url(#f)" stroke="#000" />
        <use href="#g" x={50} width={20} height={20} fill="#e63946" />
        <use href="#g" x={72} y={10} width={26} height={40} fill="#457b9d" />
      </>,
    ),
    shapes(
      "text",
      <>
        <text x={4} y={16} fontSize={14} fontFamily={SANS}>
          Start
        </text>
        <text
          x={50}
          y={34}
          fontSize={12}
          fontFamily={SANS}
          textAnchor="middle"
          fontWeight={700}
          fill="#e63946"
        >
          middle
        </text>
        <text x={96} y={54} fontSize={12} fontFamily={SANS} textAnchor="end">
          end <tspan fill="#457b9d">span</tspan>
        </text>
      </>,
    ),
    shapes(
      "the view box fitted by ratio",
      <>
        <rect width={50} height={50} fill="#ffb703" />
        <circle cx={25} cy={25} r={25} fill="#e63946" />
      </>,
      "0 0 50 50",
    ),
    page(
      "the view box stretched, sliced and aligned",
      [330, 80],
      <div style={{ display: "flex", gap: 10, padding: 10 }}>
        {["none", "xMinYMin slice", "xMaxYMax meet"].map((ratio) => (
          <svg
            key={ratio}
            width={90}
            height={60}
            viewBox="0 0 40 40"
            preserveAspectRatio={ratio}
            style={{ background: "#ddd" }}
          >
            <circle cx={20} cy={20} r={20} fill="#457b9d" />
          </svg>
        ))}
      </div>,
    ),
    page(
      "icons in a line, in the colour of the text",
      [240, 70],
      <div style={{ fontSize: 22, padding: 16, color: "#e63946" }}>
        <svg
          width="1em"
          height="1em"
          viewBox="0 0 24 24"
          fill="currentColor"
          style={{ verticalAlign: "-0.125em" }}
        >
          <path d="M12 2 2 12h3v10h6v-6h2v6h6V12h3z" />
        </svg>{" "}
        Four rooms{" "}
        <svg
          width={24}
          height={24}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={2}
        >
          <circle cx={12} cy={12} r={9} />
        </svg>
      </div>,
    ),
    page(
      "drawn beyond its box",
      [160, 110],
      <svg
        width={60}
        height={40}
        style={{ margin: 30, overflow: "visible", background: "#ddd" }}
      >
        <circle cx={60} cy={40} r={24} fill="#e63946" />
      </svg>,
    ),
    page(
      "cut off at its box",
      [160, 110],
      <svg width={60} height={40} style={{ margin: 30, background: "#ddd" }}>
        <circle cx={60} cy={40} r={24} fill="#e63946" />
      </svg>,
    ),
    page(
      "an SVG file as image and background",
      [330, 90],
      <div style={{ display: "flex", gap: 10, padding: 10 }}>
        <img src={IMAGES.logo} />
        <img
          src={IMAGES.logo}
          style={{
            width: 60,
            height: 60,
            background: "#ddd",
          }}
        />
        <div
          style={{
            width: 100,
            height: 60,
            background: `url("${IMAGES.logo}") 0 0 / 40px`,
          }}
        />
      </div>,
    ),
    page(
      "an SVG file, far larger than it is",
      [300, 180],
      <img src={IMAGES.logo} style={{ width: 300 }} />,
    ),
    page(
      "styled by its own style attributes",
      [140, 100],
      <svg
        width={120}
        height={80}
        style={{ margin: 10, filter: "drop-shadow(3px 3px 2px #0008)" }}
      >
        <rect
          width={60}
          height={40}
          style={{
            fill: "#2a9d8f",
            stroke: "#1d3557",
            strokeWidth: 4,
            opacity: 0.8,
            transform: "translate(20px, 10px) rotate(10deg)",
          }}
        />
      </svg>,
    ),
    shapes(
      "filters: blur, shadow and colour",
      <>
        <defs>
          <filter id="h">
            <feGaussianBlur stdDeviation={2} />
          </filter>
          <filter id="i">
            <feDropShadow dx={2} dy={2} stdDeviation={1} floodColor="#000" />
          </filter>
          <filter id="j">
            <feColorMatrix type="saturate" values="0" />
          </filter>
        </defs>
        <rect
          x={5}
          y={10}
          width={24}
          height={30}
          fill="#e63946"
          filter="url(#h)"
        />
        <rect
          x={38}
          y={10}
          width={24}
          height={30}
          fill="#ffb703"
          filter="url(#i)"
        />
        <rect
          x={72}
          y={10}
          width={24}
          height={30}
          fill="#457b9d"
          filter="url(#j)"
        />
      </>,
    ),
    filters(
      "filters: noise, and what it moves",
      <feTurbulence type="fractalNoise" baseFrequency={0.08} numOctaves={2} />,
      <>
        <feTurbulence type="turbulence" baseFrequency="0.05 0.1" seed={3} />
        <feComposite operator="in" in2="SourceGraphic" />
      </>,
      <>
        <feTurbulence type="turbulence" baseFrequency={0.05} result="noise" />
        <feDisplacementMap
          in="SourceGraphic"
          in2="noise"
          scale={12}
          xChannelSelector="R"
          yChannelSelector="G"
        />
      </>,
    ),
    filters(
      "filters: an outline, a glow and a duotone",
      <>
        <feMorphology in="SourceAlpha" operator="dilate" radius={2} />
        <feComposite operator="out" in2="SourceAlpha" />
      </>,
      <>
        <feFlood floodColor="#2a9d8f" floodOpacity={0.8} />
        <feComposite operator="in" in2="SourceGraphic" />
        <feGaussianBlur stdDeviation={3} result="glow" />
        <feMerge>
          <feMergeNode in="glow" />
          <feMergeNode in="SourceGraphic" />
        </feMerge>
      </>,
      <>
        <feColorMatrix type="saturate" values="0" />
        <feComponentTransfer colorInterpolationFilters="sRGB">
          <feFuncR type="table" tableValues="0.1 1" />
          <feFuncG type="table" tableValues="0.2 0.7" />
          <feFuncB type="table" tableValues="0.4 0.1" />
        </feComponentTransfer>
      </>,
    ),
    filters(
      "filters: relief, sharpening and tiles",
      <>
        <feGaussianBlur in="SourceAlpha" stdDeviation={3} />
        <feDiffuseLighting surfaceScale={4} lightingColor="#ffb703">
          <feDistantLight azimuth={225} elevation={50} />
        </feDiffuseLighting>
        <feComposite operator="in" in2="SourceGraphic" />
      </>,
      <feConvolveMatrix kernelMatrix="0 -1 0 -1 5 -1 0 -1 0" />,
      <>
        <feOffset dx={0} dy={0} x={84} y={25} width={7} height={7} />
        <feTile />
        <feBlend mode="multiply" in2="SourceGraphic" />
      </>,
    ),
    filters(
      "filters: pictures, and an element, where they are put",
      <feImage href={IMAGES.photo} x={8} y={20} width={20} height={20} />,
      <feImage
        href={IMAGES.photo}
        x={36}
        width={30}
        y={12}
        height={30}
        preserveAspectRatio="none"
      />,
      <>
        <feImage
          href="#dot-2"
          x={-14}
          y={-14}
          width={110}
          height={60}
          result="dot"
        />
        <feBlend in="SourceGraphic" in2="dot" mode="screen" />
      </>,
    ),
    filters(
      "filters: what a convolution sees past its edges",
      ...(["none", "duplicate", "wrap"] as const).map((edgeMode, i) => (
        <feConvolveMatrix
          key={edgeMode}
          order={5}
          kernelMatrix={Array(25).fill(1).join(" ")}
          edgeMode={edgeMode}
          x={6 + i * 33}
          y={16}
          width={21}
          height={21}
        />
      )),
    ),
    page(
      "letters in a made-up bold",
      [330, 160],
      <svg
        width={330}
        height={160}
        fontFamily={SANS}
        fontWeight={700}
        fontSize={36}
      >
        <linearGradient id="fade">
          <stop stopColor="#e63946" stopOpacity={0.6} />
          <stop offset={1} stopColor="#1d3557" stopOpacity={0.4} />
        </linearGradient>
        <clipPath id="letters">
          <text x={180} y={92}>
            Glass
          </text>
        </clipPath>
        <text x={10} y={42} fill="#1d3557" fillOpacity={0.4}>
          Glass
        </text>
        <text x={180} y={42} fill="url(#fade)">
          Glass
        </text>
        <text x={10} y={92} fill="#a8dadc" stroke="#e63946" strokeOpacity={0.6}>
          Glass
        </text>
        <rect
          x={170}
          y={60}
          width={150}
          height={40}
          fill="#2a9d8f"
          clipPath="url(#letters)"
        />
        <text x={10} y={142} fill="none" stroke="#6d597a">
          Glass
        </text>
        <text transform="translate(180 142) scale(4)" fontSize={9}>
          Glass
        </text>
      </svg>,
      { fonts: [REGULAR] },
    ),
    page(
      "a clip path in the style of the SVG that it is in",
      [120, 80],
      <svg width={120} height={80} style={{ clipPath: "url(#star)" }}>
        <clipPath id="star">
          <path d="M60 5 82 70 27 30H93L38 70Z" />
        </clipPath>
        <rect width={120} height={80} fill="#e63946" />
      </svg>,
    ),
    page(
      "sizes in attributes, also in units of the page",
      [200, 100],
      <div style={{ display: "flex", gap: 10, padding: 10 }}>
        {["25vw", "40", "0", "2em"].map((width) => (
          <svg
            key={width}
            width={width}
            height="50vh"
            viewBox="0 0 10 10"
            style={{ background: "#ffb703" }}
          >
            <circle cx={5} cy={5} r={5} fill="#457b9d" />
          </svg>
        ))}
      </div>,
    ),
  ],
};

export default svg;
