import type { CanvasRenderingContext2D } from "../context.ts";
import type { SceneOptions } from "./scene.ts";
import type { JSXNode } from "./types.ts";

export interface RenderOptions extends Omit<SceneOptions, "width" | "height"> {
  /** What to lay out in, in pixels: the width of the canvas when it is left out. */
  width?: number;
  /** The same for the height. To draw at another scale, there is `ctx.scale`. */
  height?: number;
}

/**
 * @deprecated It is a method now, `ctx.renderJsx`, as it doesn't need React.
 * This one takes React's `ReactNode` too, which can be a promise: that is an
 * error.
 */
export function renderReactElement(
  ctx: CanvasRenderingContext2D,
  element: unknown,
  options?: RenderOptions,
): Promise<void> {
  return ctx.renderJsx(element as JSXNode, options);
}
