import { describe, expect, it } from "vitest";
import { format, pickFns, pickResolutions } from "./check";
import type { CheckedFn } from "./check";

const fns = {
  image: [{ id: "card" }, { id: "promo" }],
  annie: [{ id: "promo" }],
  effie: [],
};

describe("pickFns", () => {
  it("picks every fn when none is named", () => {
    expect(pickFns(fns, [])).toEqual([
      { kind: "image", id: "card", named: false },
      { kind: "image", id: "promo", named: false },
      { kind: "annie", id: "promo", named: false },
    ]);
  });

  it("matches an id in every kind, or one kind with kind/id", () => {
    expect(pickFns(fns, ["promo"]).map((f) => f.kind)).toEqual([
      "image",
      "annie",
    ]);
    expect(pickFns(fns, ["annie/promo", "promo"])).toEqual([
      { kind: "annie", id: "promo", named: true },
      { kind: "image", id: "promo", named: true },
    ]);
  });

  it("rejects an unknown fn", () => {
    expect(() => pickFns(fns, ["effie/card"])).toThrow("No fn 'effie/card'");
  });
});

describe("pickResolutions", () => {
  const presets = [
    { width: 100, height: 100, label: "1:1" },
    { width: 90, height: 160, label: "9:16" },
  ];

  it("picks every preset, or the one named", () => {
    expect(pickResolutions(presets, undefined)).toEqual(presets);
    expect(pickResolutions(presets, "9:16")).toEqual([presets[1]]);
    expect(() => pickResolutions(presets, "4:5")).toThrow(
      "Unknown resolution '4:5'. Available: 1:1, 9:16.",
    );
  });
});

describe("format", () => {
  const square = { width: 100, height: 100, label: "1:1" };
  const tall = { width: 90, height: 160, label: "9:16" };
  const overflow = {
    severity: "error" as const,
    message: 'text runs 4px past the right edge of the frame: "Hi"',
  };

  it("lists a finding once with where it happens, and sums up", () => {
    const checked: CheckedFn[] = [
      {
        kind: "image",
        id: "card",
        checks: [
          { preview: "default", resolution: square, findings: [] },
          { preview: "default", resolution: tall, findings: [] },
          { preview: "long", resolution: square, findings: [overflow] },
          { preview: "long", resolution: tall, findings: [overflow] },
        ],
      },
      {
        kind: "effie",
        id: "promo",
        checks: [
          {
            preview: "default",
            resolution: square,
            findings: [],
            duration: 12.5,
          },
        ],
      },
    ];
    expect(format(checked)).toBe(
      [
        "card  image",
        '  long · 1:1, 9:16  error    text runs 4px past the right edge of the frame: "Hi"',
        "promo  effie  12.5s  ok",
        "1 error, 0 warnings in 1 of 2 fns",
        "",
      ].join("\n"),
    );
  });
});
