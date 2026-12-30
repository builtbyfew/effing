import { error } from "./findings";
import type { Finding } from "./findings";

/**
 * How `@effing/canvas` reports a text it drew during a check (see its
 * `jsx/check.ts`; this is a private protocol between the two packages).
 */
export type CheckedText = {
  path: string;
  text: string;
  status: "clean" | "problem" | "hidden";
  problems: {
    kind: "overflow" | "clipped" | "off-frame";
    edge: "top" | "right" | "bottom" | "left";
    px: number;
  }[];
};

type Problem = CheckedText["problems"][number];

/**
 * A render's texts, which canvas it drew them on, if canvas says (any value
 * that's the same for the same canvas), and which frame it's for, if tween
 * says (frames' numbers grow in their order).
 */
export type CheckedRender = {
  texts: CheckedText[];
  canvas?: unknown;
  frame?: number;
};

/**
 * Findings for the texts the renders of a fn draw, in the order it drew them,
 * for `frames` frames: one per text and kind of problem. A text is told apart
 * by where it is in the element tree, not by what it says, which can change
 * from frame to frame (a counter, a typewriter).
 *
 * An image is one frame. An annie often moves a text into or out of view on
 * purpose, so its texts are only judged on its last frame, which FFS holds
 * until the layer ends: the renders for the last `@effing/tween` frame that
 * renders anything, or, for an annie whose last render isn't for a tween
 * frame, those onto the canvas of its last render (see lastOnCanvas). A
 * text out of view there is only reported when it's never in view at all.
 * It's quoted as it's drawn there, and the finding says it's on the last
 * frame.
 */
export function textFindings(
  renders: CheckedRender[],
  frames: number,
): Finding[] {
  if (frames === 0) return [];
  // Tween says which frame a render is for, if it's drawn in a frame's work.
  const last =
    renders.at(-1)?.frame === undefined
      ? lastOnCanvas(renders, frames)
      : lastFrame(renders);
  const byPath = new Map<string, CheckedText[]>();
  for (const text of last.flatMap((render) => render.texts)) {
    const seen = byPath.get(text.path);
    if (seen) seen.push(text);
    else byPath.set(text.path, [text]);
  }

  // Texts that show on some frame: out of view on the last, they've gone.
  const shown = new Set(
    renders
      .flatMap((render) => render.texts)
      .filter((text) => text.status !== "hidden")
      .map((text) => text.path),
  );
  // An annie's texts are judged on its last frame, which the finding says.
  const held = frames > 1 ? " (last frame)" : "";
  const findings: Finding[] = [];
  for (const [path, judged] of byPath) {
    if (judged.every((text) => text.status === "hidden")) {
      if (shown.has(path)) continue;
      // Never visible at all: drawn entirely outside the frame or a clip.
      const text = judged.at(-1)!;
      const { kind, edge } = text.problems[0] ?? {
        kind: "off-frame",
        edge: "bottom",
      };
      findings.push(
        error(
          kind === "off-frame"
            ? `text is drawn entirely past the ${edge} edge of the frame: ${quote(text.text)}`
            : `text is entirely cut off at the ${edge} by overflow: hidden: ${quote(text.text)}`,
        ),
      );
      continue;
    }
    const worst = new Map<
      Problem["kind"],
      { problem: Problem; text: string }
    >();
    for (const { status, problems, text } of judged) {
      if (status !== "problem") continue;
      for (const problem of problems) {
        const seen = worst.get(problem.kind);
        if (!seen || problem.px > seen.problem.px) {
          worst.set(problem.kind, { problem, text });
        }
      }
    }
    for (const [kind, { problem, text }] of worst) {
      const { edge, px } = problem;
      const quoted = quote(text);
      const what =
        kind === "overflow"
          ? `text spills out of the elements it's in by ${px}px at the ${edge}`
          : kind === "clipped"
            ? `text is cut off ${px}px at the ${edge} by overflow: hidden`
            : `text runs ${px}px past the ${edge} edge of the frame`;
      findings.push(error(`${what}${held}: ${quoted}`));
    }
  }
  return findings;
}

/** Characters that no font of the canvas has, or none that was loaded in time. */
export interface MissingCharacters {
  characters: string[];
  families: string[];
  /** When a font has them, but it wasn't loaded in time. */
  why?: "unloaded";
}

/** One finding per set of fonts: a box is wrong on any frame. */
export function missingFindings(missing: MissingCharacters[]): Finding[] {
  const byFonts = new Map<string, Set<string>>();
  const unloaded = new Set<string>();
  for (const { characters, families, why } of missing) {
    if (why === "unloaded") {
      for (const character of characters) unloaded.add(character);
      continue;
    }
    const fonts = families.join(", ");
    const known = byFonts.get(fonts) ?? new Set();
    byFonts.set(fonts, known);
    for (const character of characters) known.add(character);
  }
  const findings = Array.from(byFonts, ([fonts, characters]) =>
    error(`no font of the canvas (${fonts}) has the ${boxes(characters)}`),
  );
  if (unloaded.size > 0) {
    findings.push(
      error(
        `the font isn't loaded yet for the ${listed(unloaded)}: \`await fonts.load(text)\` before anything but JSX measures or draws it`,
      ),
    );
  }
  return findings;
}

function boxes(characters: Set<string>): string {
  return characters.size === 1
    ? `${listed(characters)}, which is drawn as an empty box`
    : `${listed(characters)}, which are drawn as empty boxes`;
}

function listed(characters: Set<string>): string {
  const [first, ...more] = Array.from(characters, named);
  const rest =
    more.length > 4 ? [...more.slice(0, 3), `${more.length - 3} more`] : more;
  return rest.length === 0
    ? `character ${first}`
    : `characters ${[first, ...rest.slice(0, -1)].join(", ")} and ${rest.at(-1)}`;
}

function named(character: string): string {
  const [codePoint, ...others] = Array.from(character, (part) =>
    part.codePointAt(0)!.toString(16).toUpperCase().padStart(4, "0"),
  );
  const quoted = JSON.stringify(character);
  // An emoji can be made of several.
  return others.length === 0 ? `${quoted} (U+${codePoint})` : quoted;
}

/**
 * The renders of an annie's last frame, when tween doesn't say which frame
 * each is for: those onto the canvas of its last render, as an annie draws
 * each frame on a canvas of its own. With fewer canvases than frames, so one
 * draws several, its last renders, as many as it makes per frame (rounded
 * down).
 */
function lastOnCanvas(
  renders: CheckedRender[],
  frames: number,
): CheckedRender[] {
  const canvas = renders.at(-1)?.canvas;
  const onCanvas = renders.filter((render) => render.canvas === canvas);
  // Fewer canvases than frames: some canvas draws several frames.
  const canvases = new Set(renders.map((render) => render.canvas)).size;
  return canvases < frames
    ? onCanvas.slice(-Math.max(1, Math.floor(onCanvas.length / frames)))
    : onCanvas;
}

/** The renders for the last tween frame that renders anything. */
function lastFrame(renders: CheckedRender[]): CheckedRender[] {
  const frame = renders.reduce(
    (last, render) => Math.max(last, render.frame ?? -Infinity),
    -Infinity,
  );
  return renders.filter((render) => render.frame === frame);
}

function quote(text: string): string {
  const collapsed = text.replace(/\s+/g, " ").trim();
  const short =
    collapsed.length > 60 ? `${collapsed.slice(0, 59).trimEnd()}…` : collapsed;
  return JSON.stringify(short);
}
