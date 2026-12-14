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
import { checkEffie } from "../../../check/effie";
import { error } from "../../../check/findings";
import type { Finding } from "../../../check/findings";
import { textFindings } from "../../../check/texts";
import type { CheckedText } from "../../../check/texts";
import { ensureFnRuntime } from "./fn.server";
import { previewProps } from "./preview-props.server";

/** What the CLI asks the check endpoint for. */
export const checkRequestSchema = z.object({
  width: z.number(),
  height: z.number(),
  /**
   * Which previews to check: every one (`default` and each variant), or one
   * variant by name. Ignored with `props`.
   */
  previews: z.union([
    z.literal("all"),
    z.object({ variant: z.string().min(1) }),
  ]),
  /** Props to check instead of the previews. */
  props: z.record(z.string(), z.unknown()).optional(),
});
export type CheckRequest = z.infer<typeof checkRequestSchema>;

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
type Drawn = { renders: CheckedText[][]; skippedEncoding: boolean };
const drawnTexts = new AsyncLocalStorage<Drawn>();
(globalThis as Record<symbol, unknown>)[CHECK_LISTENER] = () => {
  const drawn = drawnTexts.getStore();
  return (
    drawn &&
    Object.assign((texts: CheckedText[]) => drawn.renders.push(texts), {
      skippedEncoding: () => {
        drawn.skippedEncoding = true;
      },
    })
  );
};

export async function check(
  kind: FnKind,
  id: string,
  request: CheckRequest,
): Promise<CheckResponse> {
  ensureFnRuntime();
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
  if (kind === "effie") {
    const effie = await (mod as EffieFnModule).runner({ props, bounds });
    return checkEffie(effie);
  }
  const drawn: Drawn = { renders: [], skippedEncoding: false };
  try {
    await drawnTexts.run(drawn, async () => {
      if (kind === "image") {
        await (mod as ImageFnModule).runner({ props, bounds });
      } else {
        const frames = (mod as AnnieFnModule).runner({ props, bounds });
        for await (const frame of frames) void frame;
      }
    });
  } catch (err) {
    // Canvases encode to an empty buffer during a check, so a fn that reads
    // its own encoded bytes fails on them. That can't be told apart from an
    // ordinary bug, so the hint says it might be the cause.
    if (!drawn.skippedEncoding) throw err;
    throw new Error(
      `${message(err)} (note: effing check skips encoding, so canvases encode to empty buffers; if this fn reads its own encoded image, that is why it fails here)`,
      { cause: err },
    );
  }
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
