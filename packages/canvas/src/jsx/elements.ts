import { inspect } from "node:util";
import { Fragment } from "./jsx-runtime.ts";
import type { JSXElement, JSXNode } from "./types.ts";

/** An element as the addon reads it, with its components run. */
export interface PlainElement {
  tag: string;
  style?: Record<string, string | number>;
  attrs?: Record<string, string>;
  children?: (string | PlainElement)[];
}

/** What `node` draws, in a list since a component can give several elements. */
export function flatten(node: JSXNode): NonNullable<PlainElement["children"]> {
  const children: NonNullable<PlainElement["children"]> = [];
  add(node, children, false);
  return children;
}

function add(
  node: JSXNode,
  to: NonNullable<PlainElement["children"]>,
  inSvg: boolean,
): void {
  if (node == null || typeof node === "boolean" || node === "") return;

  if (["string", "number", "bigint"].includes(typeof node)) {
    // Half of a surrogate pair is no character: U+FFFD, as in a browser.
    const text = String(node).toWellFormed();
    // Texts next to each other are one text, that can wrap anywhere.
    const last = to.length - 1;
    if (typeof to[last] === "string") to[last] += text;
    else to.push(text);
  } else if (isElement(node)) {
    const { type, props } = node;
    if (typeof type === "string") to.push(plain(type, props, inSvg));
    else if (type === Fragment) add(props.children, to, inSvg);
    else add(componentOf(type)(props), to, inSvg);
  } else if (typeof node === "object" && Symbol.iterator in node) {
    for (const child of node) add(child, to, inSvg);
  } else {
    throw new Error(
      `Can't draw this in JSX: ${Object.prototype.toString.call(node)}`,
    );
  }
}

type Props = Record<string, unknown> & { children?: JSXNode };
type Component = (props: Props) => JSXNode;

/** The elements of React 18, and those of React 19 and our own JSX. */
const ELEMENTS: unknown[] = [
  Symbol.for("react.element"),
  Symbol.for("react.transitional.element"),
];

function isElement(node: unknown): node is JSXElement & { props: Props } {
  return ELEMENTS.includes(Object(node).$$typeof);
}

/** The function in what React's `memo` and `forwardRef` make of one. */
function componentOf(type: unknown): Component {
  if (typeof type === "function" && !type.prototype?.isReactComponent) {
    return type as Component;
  }
  const { $$typeof: kind, ...wrapper } = Object(type);
  if (kind === Symbol.for("react.memo")) return componentOf(wrapper.type);
  if (kind === Symbol.for("react.forward_ref")) {
    return (props) => wrapper.render(props, props.ref ?? null);
  }
  throw new Error("Only elements and function components can be drawn");
}

function plain(tag: string, props: Props, inSvg: boolean): PlainElement {
  const isSvg = inSvg || tag === "svg";
  const { children, style, ...rest } = props;
  const element: PlainElement = { tag };

  const attrs = Object.entries(rest)
    .filter(([name, value]) => isAttribute(name, value))
    .map(([name, value]) => [
      isSvg ? svgAttribute(name) : (RENAMED[name] ?? name),
      value === true ? "" : String(value),
    ]);
  if (typeof (style ?? {}) !== "object") {
    throw new Error(`A style has to be an object: ${inspect(style)}`);
  }
  const styles = Object.entries(style ?? {}).filter(([name, value]) =>
    isStyle(name, value),
  );
  if (styles.length > 0) {
    if (!inSvg) element.style = Object.fromEntries(styles);
    // The drawing in an SVG has its styles in an attribute.
    if (isSvg) {
      const css = styles.map(
        ([name, value]) => `${kebab(name)}:${withUnit(name, value)}`,
      );
      attrs.push(["style", css.join(";")]);
    }
  }
  if (attrs.length > 0) element.attrs = Object.fromEntries(attrs);

  const inside: NonNullable<PlainElement["children"]> = [];
  add(children, inside, isSvg && tag !== "foreignObject");
  if (inside.length > 0) element.children = inside;
  return element;
}

/** Whether it is one that is drawn with, as a function or a `ref` isn't. */
function isAttribute(name: string, value: unknown): boolean {
  if (value == null || value === false || typeof value === "function") {
    return false;
  }
  if (typeof value !== "object") return true;
  if (name === "ref") return false;
  throw new Error(`Can't draw with an object as ${name}: ${inspect(value)}`);
}

/** Whether it is one that is there, as those that React leaves out aren't. */
function isStyle(name: string, value: unknown): boolean {
  if (value == null || typeof value === "boolean" || value === "") return false;
  if (typeof value === "string" || Number.isFinite(value)) return true;
  throw new Error(`Can't read the style ${name}: ${inspect(value)}`);
}

/** The numbers in the style of an SVG that aren't pixels. */
const UNITLESS = new Set(
  `fillOpacity floodOpacity fontWeight lineHeight opacity stopOpacity
  strokeDasharray strokeDashoffset strokeMiterlimit strokeOpacity
  strokeWidth`.split(/\s+/),
);

function withUnit(name: string, value: unknown): string {
  const isLength =
    typeof value === "number" && !UNITLESS.has(name) && !name.startsWith("--");
  return isLength ? `${value}px` : String(value);
}

const RENAMED: Record<string, string> = { className: "class", htmlFor: "for" };

/** The attributes of SVG that aren't kebab-case. */
const CAMEL_CASE = new Set(
  `baseFrequency clipPathUnits diffuseConstant edgeMode filterUnits
  gradientTransform gradientUnits kernelMatrix kernelUnitLength lengthAdjust
  limitingConeAngle markerHeight markerUnits markerWidth maskContentUnits
  maskUnits numOctaves pathLength patternContentUnits patternTransform
  patternUnits pointsAtX pointsAtY pointsAtZ preserveAlpha preserveAspectRatio
  primitiveUnits refX refY requiredExtensions specularConstant specularExponent
  spreadMethod startOffset stdDeviation stitchTiles surfaceScale systemLanguage
  tableValues targetX targetY textLength viewBox xChannelSelector
  yChannelSelector`.split(/\s+/),
);

/** Those that are in a namespace: `xlinkHref` is `xlink:href`. */
const NAMESPACED = /^(xlink|xml|xmlns)([A-Z])/;

function svgAttribute(name: string): string {
  if (CAMEL_CASE.has(name)) return name;
  if (NAMESPACED.test(name)) {
    return name.replace(
      NAMESPACED,
      (_, space, letter) => `${space}:${letter.toLowerCase()}`,
    );
  }
  return RENAMED[name] ?? kebab(name);
}

function kebab(name: string): string {
  if (name.startsWith("--")) return name;
  return name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);
}
