import { drawScene } from "@effing/canvas-native";
import type { CanvasRenderingContext2D } from "../context.ts";
import { reportMissing, reportTexts } from "./check.ts";
import { layOut } from "./scene.ts";
import type { SceneOptions } from "./scene.ts";
import type { JSXNode } from "./types.ts";

export interface RenderOptions extends Omit<SceneOptions, "width" | "height"> {
  /** What to lay out in, in pixels: the width of the canvas when it is left out. */
  width?: number;
  /** The same for the height. To draw at another scale, there is `ctx.scale`. */
  height?: number;
}

/**
 * Draws JSX on a canvas, laid out and painted as Chrome does.
 *
 * It starts at the origin of `ctx`, and goes under everything that is set
 * there: its matrix, which can turn it in 3D, clip, alpha, filter and shadow.
 * Nothing is drawn when something in it can't be: a style that doesn't exist,
 * a font that isn't there, an image that doesn't load. A character that no
 * font has is drawn as an empty box, which `effing render` reports.
 *
 * @example
 * ```tsx
 * const canvas = createCanvas(1080, 1080, { fonts });
 * await renderElement(canvas.getContext("2d"), <Card />);
 * const png = await canvas.encode("png");
 * ```
 */
export async function renderElement(
  ctx: CanvasRenderingContext2D,
  element: JSXNode,
  options: RenderOptions = {},
): Promise<void> {
  const { canvas } = ctx;
  const { width = canvas.width, height = canvas.height } = options;
  const size = { width, height };
  const scene = await layOut(element, canvas.fonts, { ...options, ...size });
  reportTexts(ctx, scene);
  reportMissing(canvas, () => scene.missingCharacters);
  drawScene(ctx, scene);
}

/**
 * @deprecated It is called `renderElement` now, as it doesn't need React. This
 * one takes React's `ReactNode` too, which can be a promise: that is an error.
 */
export const renderReactElement = renderElement as (
  ctx: CanvasRenderingContext2D,
  element: unknown,
  options?: RenderOptions,
) => Promise<void>;
