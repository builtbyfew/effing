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
import { textFindings } from "./texts";
import type { CheckedText } from "./texts";

/** What one run of an image or annie fn got wrong. */
export type FnReport = {
  kind: "image" | "annie";
  id: string;
  width: number;
  height: number;
  findings: Finding[];
};

// Canvas asks for the listener of the run its render is part of (see
// `@effing/canvas`'s `jsx/check.ts`); renders outside one get none.
const CHECK_LISTENER = Symbol.for("effing.canvas.check");
const runs = new AsyncLocalStorage<CheckedText[][]>();
function checkListener() {
  const renders = runs.getStore();
  if (!renders) return undefined;
  return (texts: CheckedText[]) => renders.push(texts);
}

/**
 * Wraps `loader` so that every run of an image or annie fn it loads reports,
 * once it has finished, what it got wrong: text its renders place badly, and
 * for an annie, frames in a format that is slow to encode or that FFS can't
 * read alongside the others. A run that fails or is abandoned isn't reported.
 */
export function reportingFnLoader(
  loader: FnModuleLoader,
  report: (report: FnReport) => void,
): FnModuleLoader {
  (globalThis as Record<symbol, unknown>)[CHECK_LISTENER] = checkListener;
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
      const renders: CheckedText[][] = [];
      const image = await runs.run(renders, () => runner(args));
      report({
        kind: "image",
        id,
        ...args.bounds,
        // An image fn's renders (it can make more than one) are told apart.
        findings: textFindings(
          renders.flatMap((texts, i) =>
            texts.map((text) => ({ ...text, path: `${i}:${text.path}` })),
          ),
        ),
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
      const renders: CheckedText[][] = [];
      // Each frame is drawn when it's asked for, so it's asked for in the
      // run's context.
      const iterator = runs.run(renders, () =>
        runner(args)[Symbol.asyncIterator](),
      );
      return (async function* () {
        const formats = new Set<string>();
        // Set while a frame is out with the consumer: if the consumer stops
        // there (the client went away), stop the fn's frames too.
        let taken = false;
        try {
          for (;;) {
            const next = await runs.run(renders, () => iterator.next());
            if (next.done) break;
            taken = true;
            formats.add(frameFormat(next.value));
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
          // An annie's frames draw the same texts over and over.
          findings: [
            ...frameFindings(formats),
            ...textFindings(renders.flat()),
          ],
        });
      })();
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
        `frames are PNG, which takes 8–20× longer to encode than QOI; encode them as "qoi" (or "jpeg" for photos) to render faster`,
      ),
    ];
  }
  return [];
}
