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
 * @deprecated Use `ctx.renderJsx(element, options)`, which draws the same. This
 * one takes React's `ReactNode` too, which can be a promise: that is an error.
 */
export async function renderReactElement(
  ctx: CanvasRenderingContext2D,
  element: unknown,
  options?: RenderOptions,
): Promise<void> {
  await ctx.renderJsx(element as JSXNode, options);
}
