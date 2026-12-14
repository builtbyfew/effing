import { z } from "zod";
import type { FnKind, FnModule } from "@effing/fn";

/** The preview a page or endpoint shows: the fn's props and its variant. */
export type PreviewProps = {
  /** The props to preview, before `propsSchema` parses them. */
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
 * The props to preview a fn with: its `previewProps`, or those overridden
 * (shallowly) by the entry of `previewVariants` that `variant` names, where a
 * prop the variant sets to `undefined` is left out. Throws for a variant the fn doesn't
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
    props = Object.fromEntries(
      Object.entries({ ...mod.previewProps, ...declared[variant] }).filter(
        ([, value]) => value !== undefined,
      ),
    );
  } else {
    const available = variants.length
      ? `Available: ${variants.join(", ")}.`
      : "It declares no previewVariants.";
    throw new Error(
      `${kind} '${id}' has no preview variant '${variant}'. ${available}`,
    );
  }
  // The type requires a schema, but an untyped effie module can leave it out,
  // as the signed `/effie/:segment` endpoint allows.
  if (!mod.propsSchema) {
    return {
      props: props as Record<string, unknown>,
      parsed: props,
      variant,
      variants,
    };
  }
  const result = mod.propsSchema.safeParse(props);
  if (!result.success) {
    const name =
      variant === undefined
        ? "previewProps"
        : `previewVariants["${variant}"] on top of previewProps`;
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
