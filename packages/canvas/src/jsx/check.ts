import { checkTexts } from "@effing/canvas-native";
import type { CheckedText, Scene } from "@effing/canvas-native";
import type { Canvas } from "../canvas.ts";
import type { CanvasRenderingContext2D } from "../context.ts";

/**
 * Where `effing render` listens to how texts are placed, and to which
 * characters no font has, or none that is loaded: functions on `globalThis`
 * that give the listener of what is being rendered, if anything is. Only
 * `@effing/dev` knows of them. The symbols are global ones, so that every copy
 * of this package finds them.
 */
const TEXTS = Symbol.for("effing.canvas.check");
const MISSING = Symbol.for("effing.canvas.missing");

interface Listeners {
  [TEXTS]?: () => ((texts: CheckedText[], canvas: Canvas) => void) | undefined;
  [MISSING]?: () =>
    | ((
        characters: string[],
        canvas: Pick<Canvas, "fonts">,
        why?: "unloaded",
      ) => void)
    | undefined;
}

/** The canvas that the drawings on another one end up on, when they do. */
const wholes = new WeakMap<Canvas, Canvas>();

/** Has the texts on `part` count as those of `whole`, which it is drawn for. */
export function reportAsPartOf(whole: Canvas, part: Canvas): void {
  wholes.set(part, wholes.get(whole) ?? whole);
}

/** Tells who listens, if anyone does, how the texts of a scene will be drawn. */
export function reportTexts(ctx: CanvasRenderingContext2D, scene: Scene): void {
  const listen = (globalThis as Listeners)[TEXTS]?.();
  listen?.(checkTexts(ctx, scene), wholes.get(ctx.canvas) ?? ctx.canvas);
}

/** The same for the characters that no font has, if there are any. */
export function reportMissing(canvas: Canvas, find: () => string[]): void {
  const listen = (globalThis as Listeners)[MISSING]?.();
  if (!listen) return;
  const characters = find();
  if (characters.length > 0) listen(characters, canvas);
}

/** The same for those that a font has which wasn't loaded in time. */
export function reportUnloaded(
  canvas: Pick<Canvas, "fonts">,
  find: () => string[],
): void {
  const listen = (globalThis as Listeners)[MISSING]?.();
  if (!listen) return;
  const characters = find();
  if (characters.length > 0) listen(characters, canvas, "unloaded");
}
