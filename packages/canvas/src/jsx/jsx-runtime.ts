import type { JSXElement, JSXNode } from "./types.ts";

export type { JSX } from "./types.ts";

/**
 * What the compiler turns JSX into, in a project that has
 * `"jsxImportSource": "@effing/canvas"` in its `tsconfig.json`. An element is
 * the same as one of React 19, so that either can be in the other.
 */
export function jsx(type: unknown, props: object, key?: unknown): JSXElement {
  // The key of a spread, as in `<Card {...card} />`, is among the props.
  const { key: last = key, ...rest }: { key?: unknown } = props;
  const element = {
    $$typeof: Symbol.for("react.transitional.element"),
    type,
    props: rest,
    key: last === undefined ? null : String(last),
  };
  return element;
}

/** For several children, which React tells apart to warn about keys. */
export { jsx as jsxs };

/**
 * What the compiler has to use for an element with a `key` after a spread, as
 * `<Card {...card} key={card.id} />`. It imports this from the package itself.
 */
export function createElement(
  type: unknown,
  props: object | null,
  ...children: JSXNode[]
): JSXElement {
  if (children.length === 0) return jsx(type, props ?? {});
  return jsx(type, {
    ...props,
    children: children.length === 1 ? children[0] : children,
  });
}

/** `<>…</>`: elements next to each other, without one around them. */
export const Fragment = Symbol.for("react.fragment") as unknown as (props: {
  children?: JSXNode;
}) => JSXNode;
