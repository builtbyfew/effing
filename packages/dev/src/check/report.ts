import { AsyncLocalStorage } from "node:async_hooks";
import type {
  AnnieFnModule,
  FnKind,
  FnModule,
  FnModuleLoader,
  ImageFnModule,
} from "@effing/fn";
import { error, warning } from "./findings";
import type { Finding } from "./findings";
import { missingFindings, textFindings } from "./texts";
import type { CheckedRender, CheckedText, MissingCharacters } from "./texts";

/** What one run of an image or annie fn got wrong. */
export type FnReport = {
  kind: "image" | "annie";
  id: string;
  width: number;
  height: number;
  findings: Finding[];
  /** The path and query of the request the run served, if any. */
  url?: string;
  /** How many frames an annie run made. */
  frames?: number;
  /** How many of an annie run's last frames copy the one before them. */
  repeats?: number;
};

const requests = new AsyncLocalStorage<string>();

/**
 * Runs `handle` as serving the request for `url` (its path and query), so
 * that the runs it starts report it.
 */
export function servingRequest<T>(url: string | undefined, handle: () => T): T {
  return url === undefined ? handle() : requests.run(url, handle);
}

// Canvas asks for the listener of the run its render is part of (see
// `@effing/canvas`'s `jsx/check.ts`); renders outside one get none.
const CHECK_LISTENER = Symbol.for("effing.canvas.check");
const MISSING_LISTENER = Symbol.for("effing.canvas.missing");
type Run = { renders: CheckedRender[]; missing: MissingCharacters[] };
const newRun = (): Run => ({ renders: [], missing: [] });
const runs = new AsyncLocalStorage<Run>();
// Tween marks each frame's work (see `@effing/tween`), numbered in the order
// it starts, which is the frames' order within one tween: what the work
// renders is that frame's, a tween's run inside it included.
const FRAME_LISTENER = Symbol.for("effing.tween.frame");
const frames = new AsyncLocalStorage<number>();
let frameCount = 0;
function drawFrame<T>(work: () => Promise<T>): Promise<T> {
  return runs.getStore() && frames.getStore() === undefined
    ? frames.run(frameCount++, work)
    : work();
}

// Canvases by number, so that a run's renders don't keep their pixels.
const canvasIds = new WeakMap<object, number>();
let canvasCount = 0;
function checkListener() {
  const run = runs.getStore();
  if (!run) return undefined;
  return (texts: CheckedText[], canvas?: object) => {
    let id = canvas && canvasIds.get(canvas);
    if (canvas && id === undefined) {
      id = canvasCount++;
      canvasIds.set(canvas, id);
    }
    run.renders.push({ texts, canvas: id, frame: frames.getStore() });
  };
}

function missingListener() {
  const run = runs.getStore();
  if (!run) return undefined;
  return (
    characters: string[],
    canvas: { fonts: { families: string[] } },
    why?: "unloaded",
  ) => {
    run.missing.push({ characters, families: canvas.fonts.families, why });
  };
}

/**
 * Wraps `loader` so that every run of an image or annie fn it loads reports,
 * once it has finished, what it got wrong: text its renders place badly,
 * characters that no font has or whose font isn't loaded yet, and for an annie,
 * frames in a format that is slow to encode or that FFS can't read alongside
 * the others, and frames that only repeat the one before. A report also says
 * which request the run served (see `servingRequest`) and how many frames an
 * annie made. A run that fails or is abandoned isn't reported.
 */
export function reportingFnLoader(
  loader: FnModuleLoader,
  report: (report: FnReport) => void,
): FnModuleLoader {
  (globalThis as Record<symbol, unknown>)[CHECK_LISTENER] = checkListener;
  (globalThis as Record<symbol, unknown>)[MISSING_LISTENER] = missingListener;
  (globalThis as Record<symbol, unknown>)[FRAME_LISTENER] = drawFrame;
  return {
    ...loader,
    async loadModule<K extends FnKind>(kind: K, id: string) {
      const mod = await loader.loadModule(kind, id);
      const reported =
        kind === "image"
          ? reportingImage(mod as ImageFnModule, id, report)
          : kind === "annie"
            ? reportingAnnie(mod as AnnieFnModule, id, report)
            : mod;
      return reported as FnModule<K>;
    },
  };
}

function reportingImage(
  mod: ImageFnModule,
  id: string,
  report: (report: FnReport) => void,
): ImageFnModule {
  const { runner } = mod;
  return {
    ...mod,
    runner: async (args) => {
      const run = newRun();
      const image = await runs.run(run, () => runner(args));
      report({
        kind: "image",
        id,
        ...args.bounds,
        url: requests.getStore(),
        // One frame, of every render the fn makes, told apart.
        findings: [
          ...missingFindings(run.missing),
          ...textFindings(
            [
              {
                texts: run.renders.flatMap(({ texts }, i) =>
                  texts.map((text) => ({ ...text, path: `${i}:${text.path}` })),
                ),
              },
            ],
            1,
          ),
        ],
      });
      return image;
    },
  };
}

function reportingAnnie(
  mod: AnnieFnModule,
  id: string,
  report: (report: FnReport) => void,
): AnnieFnModule {
  const { runner } = mod;
  return {
    ...mod,
    runner: (args) => {
      const run = newRun();
      const { renders, missing } = run;
      // Each frame is drawn when it's asked for, so it's asked for in the
      // run's context.
      const iterator = runs.run(run, () =>
        runner(args)[Symbol.asyncIterator](),
      );
      const url = requests.getStore();
      return (async function* () {
        const formats = new Set<string>();
        const sameness = frameSameness();
        // Frames drawn for the occasion, not yielded again as they were.
        let fresh = 0;
        let previous: Uint8Array | undefined;
        // Set while a frame is out with the consumer: if the consumer stops
        // there (the client went away), stop the fn's frames too.
        let taken = false;
        try {
          for (;;) {
            const [drawn, missed] = [renders.length, missing.length];
            const next = await runs.run(run, () => iterator.next());
            // What's drawn after the last frame is on none.
            if (next.done) {
              renders.length = drawn;
              missing.length = missed;
              break;
            }
            taken = true;
            formats.add(frameFormat(next.value));
            sameness.add(next.value);
            if (next.value !== previous) fresh++;
            previous = next.value;
            yield next.value;
            taken = false;
          }
        } finally {
          if (taken) await iterator.return?.();
        }
        report({
          kind: "annie",
          id,
          ...args.bounds,
          url,
          frames: sameness.frames,
          repeats: sameness.repeats,
          findings: [
            ...frameFindings(formats),
            ...sameness.findings(),
            ...missingFindings(missing),
            ...textFindings(renders, fresh),
          ],
        });
      })();
    },
  };
}

/**
 * Counts an annie's frames, and how many at the end repeat the one before
 * them, comparing their bytes (an encoder makes the same bytes from the same
 * pixels).
 */
function frameSameness() {
  let frames = 0;
  let repeats = 0;
  let previous: Uint8Array | undefined;
  return {
    get frames() {
      return frames;
    },
    get repeats() {
      return repeats;
    },
    add(frame: Uint8Array) {
      frames++;
      repeats =
        previous && Buffer.compare(previous, frame) === 0 ? repeats + 1 : 0;
      previous = frame;
    },
    findings(): Finding[] {
      if (frames > 1 && repeats === frames - 1) {
        return [
          warning(
            `all ${frames} frames are the same: an image fn would draw it once`,
          ),
        ];
      }
      if (repeats > 0) {
        const copies =
          repeats === 1
            ? "the last frame is a copy of the one before it"
            : `the last ${repeats} frames are copies of the one before them`;
        return [
          warning(
            `${copies}, and can go: FFS holds an annie's last frame until its layer ends. Make fewer frames, or have untilStill of @effing/annie leave the copies out`,
          ),
        ];
      }
      return [];
    },
  };
}

function frameFormat(frame: Uint8Array): string {
  const starts = (...bytes: number[]) => bytes.every((b, i) => frame[i] === b);
  if (starts(0x89, 0x50, 0x4e, 0x47)) return "PNG";
  if (starts(0xff, 0xd8, 0xff)) return "JPEG";
  if (starts(0x71, 0x6f, 0x69, 0x66)) return "QOI";
  return "other";
}

function frameFindings(formats: Set<string>): Finding[] {
  const known = [...formats].filter((format) => format !== "other");
  if (known.length > 1) {
    return [
      error(
        `frames mix ${known.slice(0, -1).join(", ")} and ${known.at(-1)}; FFS needs every frame of an annie in one format`,
      ),
    ];
  }
  if (known[0] === "PNG") {
    return [
      warning(
        `frames are PNG, which takes several times longer to encode than QOI; encode them as "qoi" (or "jpeg" for photos) to render faster`,
      ),
    ];
  }
  return [];
}
