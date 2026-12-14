import { z } from "zod";
import type { FnKind, FnModule } from "@effing/fn";

/** The preview a page or endpoint shows: the fn's props and its variant. */
export type PreviewProps = {
  /** The variant's props as written in the fn module (not parsed). */
  props: Record<string, unknown>;
  /** The props parsed by the fn's `propsSchema`, as the runner takes them. */
  parsed: unknown;
  /** The variant's name, or `undefined` for `previewProps`. */
  variant: string | undefined;
  /** Every variant the fn declares, in declaration order. */
  variants: string[];
};

/** The `?variant=` of a preview URL; an empty value means `previewProps`. */
export function variantFromUrl(url: string): string | undefined {
  return new URL(url).searchParams.get("variant") || undefined;
}

/**
 * The props to preview a fn with: its `previewProps`, or the entry of
 * `previewVariants` that `variant` names. Throws for a variant the fn doesn't
 * declare, and names the variant when its props don't match the fn's
 * `propsSchema`. Both are plain errors, so the dev server shows their message
 * on the preview pages as it does any other.
 */
export function previewProps(
  kind: FnKind,
  id: string,
  mod: Pick<
    FnModule<FnKind>,
    "propsSchema" | "previewProps" | "previewVariants"
  >,
  variant: string | undefined,
): PreviewProps {
  const declared = mod.previewVariants ?? {};
  const variants = Object.keys(declared);
  let props: object;
  if (variant === undefined) {
    props = mod.previewProps;
  } else if (Object.hasOwn(declared, variant)) {
    props = declared[variant]!;
  } else {
    const available = variants.length
      ? `Available: ${variants.join(", ")}.`
      : "It declares no previewVariants.";
    throw new Error(
      `${kind} '${id}' has no preview variant '${variant}'. ${available}`,
    );
  }
  const result = mod.propsSchema.safeParse(props);
  if (!result.success) {
    const name =
      variant === undefined ? "previewProps" : `previewVariants["${variant}"]`;
    throw new Error(
      `${name} does not adhere to the propsSchema:\n${z.prettifyError(result.error)}`,
    );
  }
  return {
    props: props as Record<string, unknown>,
    parsed: result.data,
    variant,
    variants,
  };
}

/** The query string of a preview URL, with `?variant=` only when set. */
export function previewQuery(
  bounds: { width: number; height: number },
  variant: string | undefined,
): string {
  const params = new URLSearchParams({
    w: String(bounds.width),
    h: String(bounds.height),
  });
  if (variant !== undefined) params.set("variant", variant);
  return params.toString();
}
