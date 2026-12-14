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
const drawnTexts = new AsyncLocalStorage<CheckedText[]>();
(globalThis as Record<symbol, unknown>)[CHECK_LISTENER] = () => {
  const texts = drawnTexts.getStore();
  return texts && ((drawn: CheckedText[]) => texts.push(...drawn));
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
    previews = [undefined, ...variants].map((variant) => ({
      preview: variant ?? "default",
      props: () => previewProps(kind, id, mod, variant).parsed,
    }));
  } else {
    const { variant } = request.previews;
    previews = variants.includes(variant)
      ? [
          {
            preview: variant,
            props: () => previewProps(kind, id, mod, variant).parsed,
          },
        ]
      : [];
  }

  const results: CheckResult[] = [];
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
  const texts: CheckedText[] = [];
  await drawnTexts.run(texts, async () => {
    if (kind === "image") {
      await (mod as ImageFnModule).runner({ props, bounds });
    } else {
      const frames = (mod as AnnieFnModule).runner({ props, bounds });
      for await (const frame of frames) void frame;
    }
  });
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
