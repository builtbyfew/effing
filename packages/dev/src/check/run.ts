import { AsyncLocalStorage } from "node:async_hooks";
import { z } from "zod";
import { fnModule } from "@effing/fn";
import type {
  AnnieFnModule,
  EffieFnModule,
  FnKind,
  FnModule,
  ImageFnModule,
} from "@effing/fn";
import { validateBounds } from "@effing/fn/server";
import { previewProps } from "../server/dev/app/preview-props.server";
import { checkEffie } from "./effie";
import { error } from "./findings";
import type { Finding } from "./findings";
import { textFindings } from "./texts";
import type { CheckedText } from "./texts";

/** What to check of one fn, at one size. */
export type CheckRequest = {
  width: number;
  height: number;
  /**
   * Which previews to check: every one (`default` and each variant), or one
   * variant by name. Ignored with `props`.
   */
  previews: "all" | { variant: string };
  /** Props to check instead of the previews. */
  props?: Record<string, unknown>;
};

/** The checks of one fn at one size. */
export type CheckResponse = {
  /** The fn's variant names. */
  variants: string[];
  results: CheckResult[];
};

export type CheckResult = {
  /** `default`, a variant's name, or `props` for `--props`. */
  preview: string;
  findings: Finding[];
  /** An effie's length in seconds. */
  duration?: number;
};

// Canvas asks for the listener of the check its render runs in (see
// `@effing/canvas`'s `jsx/check.ts`); renders outside a check get none.
const CHECK_LISTENER = Symbol.for("effing.canvas.check");
type Drawn = {
  renders: CheckedText[][];
  skippedEncoding: boolean;
  /** Errors the fn raised but didn't wait for (see `claimStrayError`). */
  stray: unknown[];
  done: boolean;
  /** Whether canvases report texts and skip encoding: not in an effie. */
  draws: boolean;
};
const drawnTexts = new AsyncLocalStorage<Drawn>();
function checkListener() {
  const drawn = drawnTexts.getStore();
  if (!drawn?.draws) return undefined;
  return Object.assign((texts: CheckedText[]) => drawn.renders.push(texts), {
    skippedEncoding: () => {
      drawn.skippedEncoding = true;
    },
  });
}

/**
 * Hands an error that nothing awaited (an unhandled rejection, or a throw in
 * a timer) to the check whose fn raised it, which then reports it. Returns
 * false when no running check claims it.
 */
export function claimStrayError(err: unknown): boolean {
  const drawn = drawnTexts.getStore();
  if (!drawn || drawn.done) return false;
  drawn.stray.push(err);
  return true;
}

/**
 * Checks one fn at one size: runs it with each preview asked for and reports
 * what each render gets wrong. Several can run at once.
 */
export async function check(
  kind: FnKind,
  id: string,
  request: CheckRequest,
): Promise<CheckResponse> {
  // Installed by the first check, so canvases elsewhere never ask.
  (globalThis as Record<symbol, unknown>)[CHECK_LISTENER] = checkListener;
  let mod: FnModule<FnKind>;
  try {
    mod = await fnModule(kind, id);
  } catch (err) {
    return {
      variants: [],
      results: [
        {
          preview: request.props ? "props" : "default",
          findings: [error(`couldn't load: ${message(err)}`)],
        },
      ],
    };
  }
  const bounds = validateBounds({
    width: request.width,
    height: request.height,
  });
  const variants = Object.keys(mod.previewVariants ?? {});

  let previews: { preview: string; props: () => unknown }[];
  if (request.props !== undefined) {
    const props = request.props;
    previews = [{ preview: "props", props: () => parseProps(mod, props) }];
  } else if (request.previews === "all") {
    // A variant named "default" would be checked under previewProps' label;
    // it's reported below instead.
    const named = variants.filter((variant) => variant !== "default");
    previews = [undefined, ...named].map((variant) => ({
      preview: variant ?? "default",
      props: () => previewProps(kind, id, mod, variant).parsed,
    }));
  } else {
    const { variant } = request.previews;
    // A variant named "default" is reported below instead.
    previews =
      variants.includes(variant) && variant !== "default"
        ? [
            {
              preview: variant,
              props: () => previewProps(kind, id, mod, variant).parsed,
            },
          ]
        : [];
  }

  const results: CheckResult[] = [];
  if (
    request.props === undefined &&
    (request.previews === "all" || request.previews.variant === "default") &&
    variants.includes("default")
  ) {
    // "default" names previewProps here and in the dev page's props picker.
    results.push({
      preview: "default",
      findings: [
        error(
          `previewVariants has a variant named "default", the name that stands for previewProps; rename it`,
        ),
      ],
    });
  }
  for (const { preview, props } of previews) {
    try {
      results.push({ preview, ...(await run(kind, mod, props(), bounds)) });
    } catch (err) {
      results.push({
        preview,
        findings: [error(`couldn't run: ${message(err)}`)],
      });
    }
  }
  return { variants, results };
}

async function run(
  kind: FnKind,
  mod: FnModule<FnKind>,
  props: unknown,
  bounds: { width: number; height: number },
): Promise<Omit<CheckResult, "preview">> {
  const drawn: Drawn = {
    renders: [],
    skippedEncoding: false,
    stray: [],
    done: false,
    draws: kind !== "effie",
  };
  let effie: unknown;
  try {
    await drawnTexts.run(drawn, async () => {
      if (kind === "effie") {
        effie = await (mod as EffieFnModule).runner({ props, bounds });
      } else if (kind === "image") {
        await (mod as ImageFnModule).runner({ props, bounds });
      } else {
        const frames = (mod as AnnieFnModule).runner({ props, bounds });
        for await (const frame of frames) {
          void frame;
          // Take frames as a renderer does, a turn of the event loop apart.
          // Node frees the native memory of canvases a fn no longer uses only
          // from the event loop, and frames that are ready at once (a
          // synchronous encode, say) would otherwise all follow each other
          // without it ever running.
          await new Promise((resolve) => setImmediate(resolve));
        }
      }
    });
    // An unhandled rejection is only reported once the microtasks queued
    // with it have run, so let it come in before looking.
    await new Promise((resolve) => setImmediate(resolve));
    if (drawn.stray.length > 0) {
      throw new Error(
        `a promise it didn't wait for failed: ${message(drawn.stray[0])}`,
      );
    }
  } catch (err) {
    // A fn that threw may have raised stray errors just before: let them
    // come in to this check (where the throw is what's reported) rather
    // than show up outside any check.
    await new Promise((resolve) => setImmediate(resolve));
    // Canvases encode to an empty buffer during a check, so a fn that reads
    // its own encoded bytes fails on them. That can't be told apart from an
    // ordinary bug, so the hint says it might be the cause.
    if (!drawn.skippedEncoding) throw err;
    throw new Error(
      `${message(err)} (note: effing check skips encoding, so canvases encode to empty buffers; if this fn reads its own encoded image, that is why it fails here)`,
      { cause: err },
    );
  } finally {
    drawn.done = true;
  }
  if (kind === "effie") return checkEffie(effie);
  const { renders } = drawn;
  // An annie's frames draw the same texts over and over; an image fn's
  // renders (it can make more than one) are told apart. (An annie that
  // renders more than once per frame has its renders grouped together.)
  const texts =
    kind === "annie"
      ? renders.flat()
      : renders.flatMap((drawn, i) =>
          drawn.map((text) => ({ ...text, path: `${i}:${text.path}` })),
        );
  return { findings: textFindings(texts) };
}

function parseProps(
  mod: FnModule<FnKind>,
  props: Record<string, unknown>,
): unknown {
  if (!mod.propsSchema) return props;
  const result = mod.propsSchema.safeParse(props);
  if (!result.success) {
    throw new Error(
      `props do not adhere to the propsSchema:\n${z.prettifyError(result.error)}`,
    );
  }
  return result.data;
}

function message(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}
