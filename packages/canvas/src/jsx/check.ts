import { checkTexts } from "@effing/canvas-native";
import type { CheckedText, Scene } from "@effing/canvas-native";
import type { Canvas } from "../canvas.ts";
import type { CanvasRenderingContext2D } from "../context.ts";

/**
 * Where `effing render` listens to how texts are placed: a function on
 * `globalThis` that gives the listener of what is being rendered, if anything
 * is. Only `@effing/dev` knows of it. The symbol is a global one, so that every
 * copy of this package finds it.
 */
const LISTENER = Symbol.for("effing.canvas.check");

type Listener = (texts: CheckedText[], canvas: Canvas) => void;

/** Tells who listens, if anyone does, how the texts of a scene will be drawn. */
export function reportTexts(ctx: CanvasRenderingContext2D, scene: Scene): void {
  const { [LISTENER]: findListener } = globalThis as {
    [LISTENER]?: () => Listener | undefined;
  };
  findListener?.()?.(checkTexts(ctx, scene), ctx.canvas);
}
