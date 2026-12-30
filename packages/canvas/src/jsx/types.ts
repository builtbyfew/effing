import type { Properties, SvgProperties } from "csstype";
import type { STYLES } from "./styles.ts";

/** What can be drawn as JSX, or be in it. */
export type JSXNode =
  | JSXElement
  | Iterable<JSXNode>
  | string
  | number
  | bigint
  | boolean
  | null
  | undefined;

/** An element: `<Card title="Hi" />`. Those of React are the same. */
export interface JSXElement {
  // With `unknown`, React's types wouldn't take it for an element.
  /* eslint-disable @typescript-eslint/no-explicit-any */
  type: any;
  props: any;
  /* eslint-enable @typescript-eslint/no-explicit-any */
  key: string | null;
}

type Style = (typeof STYLES)[number];
type StyleValues = Properties<string | number>;

/**
 * The styles that the canvas draws, in camel case. A number is in pixels, where
 * a length can be.
 */
// An interface, as errors would spell a type out.
// eslint-disable-next-line @typescript-eslint/no-empty-object-type
export interface CSSProperties extends Pick<
  StyleValues,
  Extract<keyof StyleValues, Style | `Webkit${Capitalize<Style>}`>
> {}

interface HTMLProps {
  key?: Key;
  style?: CSSProperties;
  dir?: "ltr" | "rtl";
  hidden?: boolean;
  children?: JSXNode;
}

/** Of an element that can have nothing in it. */
interface EmptyProps extends HTMLProps {
  children?: never;
}

interface ImgProps extends EmptyProps {
  src: string;
  srcSet?: string;
  alt?: string;
  width?: number | string;
  height?: number | string;
}

interface OlProps extends HTMLProps {
  start?: number;
  reversed?: boolean;
  type?: "1" | "a" | "A" | "i" | "I";
}

interface LiProps extends HTMLProps {
  value?: number;
}

interface CellProps extends HTMLProps {
  colSpan?: number;
  rowSpan?: number;
}

type SVGStyles = SvgProperties<string | number>;

type SVGProps = Pick<SVGStyles, Extract<keyof SVGStyles, Style>> & {
  [Name in SVGAttribute]?: string | number;
} & {
  key?: Key;
  id?: string;
  /** For the rules of a `<style>` in the same `<svg>`. */
  className?: string;
  style?: CSSProperties;
  children?: JSXNode;
};

type Key = string | number | bigint | null;

type HTMLTag =
  // Blocks
  | "address"
  | "article"
  | "aside"
  | "blockquote"
  | "dd"
  | "div"
  | "dl"
  | "dt"
  | "figcaption"
  | "figure"
  | "footer"
  | "h1"
  | "h2"
  | "h3"
  | "h4"
  | "h5"
  | "h6"
  | "header"
  | "main"
  | "nav"
  | "p"
  | "pre"
  | "section"
  | "ul"
  // Text
  | "abbr"
  | "b"
  | "button"
  | "cite"
  | "code"
  | "del"
  | "em"
  | "i"
  | "ins"
  | "kbd"
  | "mark"
  | "s"
  | "samp"
  | "small"
  | "span"
  | "strong"
  | "sub"
  | "sup"
  | "time"
  | "u"
  | "var"
  // Tables
  | "caption"
  | "table"
  | "tbody"
  | "tfoot"
  | "thead"
  | "tr";

type SVGTag =
  | "circle"
  | "clipPath"
  | "defs"
  | "desc"
  | "ellipse"
  | "feBlend"
  | "feColorMatrix"
  | "feComponentTransfer"
  | "feComposite"
  | "feConvolveMatrix"
  | "feDiffuseLighting"
  | "feDisplacementMap"
  | "feDistantLight"
  | "feDropShadow"
  | "feFlood"
  | "feFuncA"
  | "feFuncB"
  | "feFuncG"
  | "feFuncR"
  | "feGaussianBlur"
  | "feImage"
  | "feMerge"
  | "feMergeNode"
  | "feMorphology"
  | "feOffset"
  | "fePointLight"
  | "feSpecularLighting"
  | "feSpotLight"
  | "feTile"
  | "feTurbulence"
  | "filter"
  | "g"
  | "image"
  | "line"
  | "linearGradient"
  | "marker"
  | "mask"
  | "path"
  | "pattern"
  | "polygon"
  | "polyline"
  | "radialGradient"
  | "rect"
  | "stop"
  | "style"
  | "svg"
  | "symbol"
  | "text"
  | "textPath"
  | "title"
  | "tspan"
  | "use";

/** Those that aren't styles as well, such as `fill`. */
type SVGAttribute =
  // Shapes and text
  | "cx"
  | "cy"
  | "d"
  | "dx"
  | "dy"
  | "height"
  | "href"
  | "lengthAdjust"
  | "pathLength"
  | "points"
  | "preserveAspectRatio"
  | "r"
  | "rotate"
  | "rx"
  | "ry"
  | "startOffset"
  | "textLength"
  | "transform"
  | "transformOrigin"
  | "viewBox"
  | "width"
  | "x"
  | "x1"
  | "x2"
  | "xlinkHref"
  | "xmlSpace"
  | "xmlns"
  | "xmlnsXlink"
  | "y"
  | "y1"
  | "y2"
  // Gradients, patterns, clips, masks and markers
  | "clipPathUnits"
  | "fr"
  | "fx"
  | "fy"
  | "gradientTransform"
  | "gradientUnits"
  | "markerHeight"
  | "markerUnits"
  | "markerWidth"
  | "maskContentUnits"
  | "maskType"
  | "maskUnits"
  | "offset"
  | "orient"
  | "patternContentUnits"
  | "patternTransform"
  | "patternUnits"
  | "refX"
  | "refY"
  | "spreadMethod"
  // Filters
  | "amplitude"
  | "azimuth"
  | "baseFrequency"
  | "bias"
  | "colorInterpolationFilters"
  | "diffuseConstant"
  | "divisor"
  | "edgeMode"
  | "elevation"
  | "exponent"
  | "filterUnits"
  | "in"
  | "in2"
  | "intercept"
  | "k1"
  | "k2"
  | "k3"
  | "k4"
  | "kernelMatrix"
  | "limitingConeAngle"
  | "mode"
  | "numOctaves"
  | "operator"
  | "order"
  | "pointsAtX"
  | "pointsAtY"
  | "pointsAtZ"
  | "preserveAlpha"
  | "primitiveUnits"
  | "radius"
  | "result"
  | "scale"
  | "seed"
  | "slope"
  | "specularConstant"
  | "specularExponent"
  | "stdDeviation"
  | "stitchTiles"
  | "surfaceScale"
  | "tableValues"
  | "targetX"
  | "targetY"
  | "type"
  | "values"
  | "xChannelSelector"
  | "yChannelSelector"
  | "z";

type Elements = Record<HTMLTag, HTMLProps> &
  Record<SVGTag, SVGProps> & {
    br: EmptyProps;
    hr: EmptyProps;
    img: ImgProps;
    li: LiProps;
    ol: OlProps;
    td: CellProps;
    th: CellProps;
  };

/** Where TypeScript looks up what JSX can be. */
// eslint-disable-next-line @typescript-eslint/no-namespace
export declare namespace JSX {
  type Element = JSXElement;
  /** A tag, or a component: a function that gives what to draw. */
  type ElementType = string | ((props: never) => JSXNode);
  interface ElementChildrenAttribute {
    children: unknown;
  }
  interface IntrinsicAttributes {
    key?: Key;
  }
  type IntrinsicElements = Elements;
}
