import { describe, expect, test } from "vitest";
import { z } from "zod";
import {
  previewProps,
  previewQuery,
  variantFromUrl,
} from "./preview-props.server";

const mod = {
  propsSchema: z.object({ name: z.string(), price: z.number().optional() }),
  previewProps: { name: "Ann", price: 3 },
  previewVariants: {
    "no-price": { name: "Ann" },
    "long-name": { name: "A".repeat(60), price: 3 },
    broken: { name: null },
  },
};

describe("previewProps", () => {
  test("without a variant uses previewProps and lists the variants", () => {
    expect(previewProps("image", "card", mod, undefined)).toEqual({
      props: { name: "Ann", price: 3 },
      parsed: { name: "Ann", price: 3 },
      variant: undefined,
      variants: ["no-price", "long-name", "broken"],
    });
  });

  test("a variant uses its own props", () => {
    const result = previewProps("image", "card", mod, "no-price");
    expect(result.props).toEqual({ name: "Ann" });
    expect(result.variant).toBe("no-price");
  });

  test("an unknown variant is an error that names the available ones", () => {
    expect(() => previewProps("image", "card", mod, "nope")).toThrow(
      "image 'card' has no preview variant 'nope'. Available: no-price, long-name, broken.",
    );
  });

  test("a variant name from Object.prototype is not a variant", () => {
    expect(() => previewProps("image", "card", mod, "toString")).toThrow(
      "no preview variant 'toString'",
    );
  });

  test("a fn without previewVariants has none", () => {
    const { previewVariants: _, ...plain } = mod;
    expect(previewProps("image", "card", plain, undefined).variants).toEqual(
      [],
    );
    expect(() => previewProps("image", "card", plain, "no-price")).toThrow(
      "image 'card' has no preview variant 'no-price'. It declares no previewVariants.",
    );
  });

  test("a variant that fails the schema is named in the error", () => {
    expect(() => previewProps("image", "card", mod, "broken")).toThrow(
      /^previewVariants\["broken"\] does not adhere to the propsSchema:\n.*name/s,
    );
  });
});

describe("variantFromUrl", () => {
  test("reads ?variant=, treating an empty one as none", () => {
    expect(variantFromUrl("http://x/p?w=1&variant=a+b")).toBe("a b");
    expect(variantFromUrl("http://x/p?variant=")).toBeUndefined();
    expect(variantFromUrl("http://x/p")).toBeUndefined();
  });
});

describe("previewQuery", () => {
  test("adds the variant only when set", () => {
    const bounds = { width: 1080, height: 1350 };
    expect(previewQuery(bounds, undefined)).toBe("w=1080&h=1350");
    expect(previewQuery(bounds, "long name")).toBe(
      "w=1080&h=1350&variant=long+name",
    );
  });
});
