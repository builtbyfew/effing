import { describe, expect, test } from "vitest";
import { z } from "zod";
import { previewProps, variantFromUrl } from "./preview-props.server";

const mod = {
  propsSchema: z.object({ name: z.string(), price: z.number().optional() }),
  previewProps: { name: "Ann", price: 3 },
  previewVariants: {
    "no-price": { price: undefined },
    "long-name": { name: "A".repeat(60) },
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

  test("a variant overrides only the props it sets", () => {
    const result = previewProps("image", "card", mod, "long-name");
    expect(result.props).toEqual({ name: "A".repeat(60), price: 3 });
    expect(result.variant).toBe("long-name");
  });

  test("a prop a variant sets to undefined is left out", () => {
    const { props, parsed } = previewProps("image", "card", mod, "no-price");
    expect(props).toStrictEqual({ name: "Ann" });
    expect(parsed).toStrictEqual({ name: "Ann" });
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
      /^previewVariants\["broken"\] on top of previewProps does not adhere to the propsSchema:\n.*name/s,
    );
  });
});

test("a fn without a propsSchema previews its props unparsed", () => {
  const { propsSchema: _, ...schemaless } = mod;
  expect(
    previewProps(
      "effie",
      "video",
      schemaless as unknown as typeof mod,
      "broken",
    ).parsed,
  ).toEqual({ name: null, price: 3 });
});

describe("variantFromUrl", () => {
  test("reads ?variant=, treating an empty one as none", () => {
    expect(variantFromUrl("http://x/p?w=1&variant=a+b")).toBe("a b");
    expect(variantFromUrl("http://x/p?variant=")).toBeUndefined();
    expect(variantFromUrl("http://x/p")).toBeUndefined();
  });
});
