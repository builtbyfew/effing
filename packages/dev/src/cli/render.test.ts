import { describe, expect, test } from "vitest";
import {
  defaultOutputPath,
  ffsRenderArgs,
  groupReports,
  runRender,
  targetUrl,
  placeReports,
  variantSlug,
} from "./render";

describe("groupReports", () => {
  test("groups runs by fn and size in a stable order, each finding once", () => {
    const at = (id: string, width: number, ...messages: string[]) => ({
      kind: "annie" as const,
      id,
      width,
      height: 100,
      findings: messages.map((message) => ({
        severity: "warning" as const,
        message,
      })),
    });
    const grouped = groupReports([
      at("b", 100, "z", "a"),
      at("a", 200, "x"),
      at("b", 100, "a", "m"),
      at("a", 100),
    ]);

    expect([...grouped]).toEqual([
      ["annie 'a' at 100×100", []],
      ["annie 'a' at 200×100", [{ severity: "warning", message: "x" }]],
      [
        "annie 'b' at 100×100",
        ["a", "m", "z"].map((message) => ({ severity: "warning", message })),
      ],
    ]);
  });

  test("orders numbers in findings by value", () => {
    const messages = ["layers[10] x", "layers[2] x", "layers[1] x"];
    const grouped = groupReports([
      {
        kind: "annie",
        id: "a",
        width: 100,
        height: 100,
        findings: messages.map((message) => ({ severity: "warning", message })),
      },
    ]);

    expect(grouped.get("annie 'a' at 100×100")!.map((f) => f.message)).toEqual([
      "layers[1] x",
      "layers[2] x",
      "layers[10] x",
    ]);
  });
});

describe("placeReports", () => {
  const base = "http://127.0.0.1:3839";
  const run = (
    url: string | undefined,
    frames?: number,
    repeats = 0,
    ...messages: string[]
  ) => ({
    kind: frames === undefined ? ("image" as const) : ("annie" as const),
    id: "title",
    width: 1080,
    height: 1920,
    findings: messages.map((message) => ({
      severity: "warning" as const,
      message,
    })),
    url,
    ...(frames !== undefined && { frames, repeats }),
  });
  const place = (at: string, source: string, playedFrames?: number) => ({
    at,
    source,
    ...(playedFrames !== undefined && { playedFrames }),
  });
  // What render prints for each fn, findings in order.
  const printed = (
    shown: ReturnType<typeof place>[],
    runs: ReturnType<typeof run>[],
  ) => {
    const placed = placeReports(shown, runs, base);
    return [...groupReports(placed.reports, placed.unreported).values()].map(
      (findings) => findings.map((f) => f.message),
    );
  };

  test("tells which places a run was for, by its request URL", () => {
    const placed = placeReports(
      [
        place("background", `${base}/image/a?x=1`),
        place("segments[1].layers[0]", "/image/a?x=1"),
        place("segments[1].layers[1]", `${base}/annie/b`, 60),
        // FFS asks for it as written, empty query and all, without its
        // fragment or credentials.
        place("segments[2].layers[0]", `${base}/image/q?#top`),
        place("segments[2].layers[1]", `${base}/image/q?#`),
        place("segments[2].layers[2]", "http://u:p@127.0.0.1:3839/image/r#"),
        // No run reported for it.
        place("segments[2].layers[3]", "/image/failed"),
        // Not this server's, or not a URL FFS could fetch.
        place("segments[3].layers[0]", "https://example.com/image/c"),
        place("segments[3].layers[1]", "http://"),
        place("segments[3].layers[2]", "http://[bad"),
      ],
      [
        run("/image/a?x=1"),
        run("/annie/b", 60),
        run("/image/q?"),
        run("/image/r"),
        run("/image/c"),
        run(undefined),
      ],
      base,
    );

    expect(placed.reports.map((r) => r.at)).toEqual([
      ["background", "segments[1].layers[0]"],
      ["segments[1].layers[1]"],
      ["segments[2].layers[0]", "segments[2].layers[1]"],
      ["segments[2].layers[2]"],
      undefined,
      undefined,
    ]);
    expect(placed.unreported).toEqual(["segments[2].layers[3]"]);
  });

  test("names the places a finding holds for, unless it holds for all", () => {
    const a = (n: number) =>
      place(`segments[${n}].layers[0]`, `/annie/a?n=${n}`);
    const runs = [1, 2, 3, 10, 11].map((n) =>
      run(`/annie/a?n=${n}`, 1, 0, "frames are PNG"),
    );
    runs[0]!.findings.push({ severity: "warning", message: "text overflows" });
    runs[3]!.findings.push({ severity: "warning", message: "text overflows" });
    runs
      .slice(1)
      .forEach((r) =>
        r.findings.push({ severity: "warning", message: "text is clipped" }),
      );

    expect(printed([1, 2, 3, 10, 11].map(a), runs)).toEqual([
      [
        "frames are PNG",
        "segments[2].layers[0], segments[3].layers[0], segments[10].layers[0] and 1 more: text is clipped",
        "segments[1].layers[0], segments[10].layers[0]: text overflows",
      ],
    ]);
  });

  test("names the places while some places' runs never reported", () => {
    const shown = [
      place("segments[0].layers[0]", "/image/a?n=0"),
      place("segments[1].layers[0]", "/image/a?n=1"),
    ];
    const runs = [run("/image/a?n=0", undefined, 0, "text overflows")];
    // The other run failed: maybe it would have overflowed too, maybe not.
    expect(printed(shown, runs)).toEqual([
      ["segments[0].layers[0]: text overflows"],
    ]);
    // A run that reported clean, though no place asked for it.
    expect(printed(shown.slice(0, 1), [...runs, run("/image/a?n=2")])).toEqual([
      ["segments[0].layers[0]: text overflows"],
    ]);
  });

  test("counts a run that repeats a finding once", () => {
    expect(
      printed(
        [
          place("segments[0].layers[0]", "/image/a?n=0"),
          place("segments[1].layers[0]", "/image/a?n=1"),
        ],
        [
          run("/image/a?n=0", undefined, 0, "text overflows", "text overflows"),
          run("/image/a?n=1"),
        ],
      ),
    ).toEqual([["segments[0].layers[0]: text overflows"]]);
  });

  test("names no places for a finding of a run no place asked for", () => {
    expect(
      printed(
        [
          place("segments[0].layers[0]", "/image/a"),
          place("segments[1].layers[0]", "/image/b"),
        ],
        [
          run("/image/a", undefined, 0, "text overflows"),
          run("/image/c", undefined, 0, "text overflows"),
          run("/image/b"),
        ],
      ),
    ).toEqual([["text overflows"]]);
  });

  test("flags annie layers that end before their annie's frames do", () => {
    expect(
      printed(
        [
          place("segments[0].layers[1]", `${base}/annie/a`, 150),
          place("segments[1].layers[1]", `${base}/annie/b`, 90),
          // An image fn at an annie layer's URL has no frames to count.
          place("segments[2].layers[1]", `${base}/image/c`, 1),
        ],
        [run("/annie/a", 180), run("/annie/b", 90), run("/image/c")],
      ),
    ).toEqual([
      [
        "segments[0].layers[1] ends after frame 150 of the annie's 180, so 30 never show",
      ],
      [],
    ]);
  });

  test("doesn't count frames that copy the one before them", () => {
    const shown = [place("segments[0].layers[1]", `${base}/annie/a`, 150)];
    expect(printed(shown, [run("/annie/a", 180, 30)])).toEqual([[]]);
    expect(printed(shown, [run("/annie/a", 180, 20)])).toEqual([
      [
        "segments[0].layers[1] ends after frame 150 of the annie's 160 (not counting the 20 copies at its end), so 10 never show",
      ],
    ]);
    expect(printed(shown, [run("/annie/a", 152, 1)])).toEqual([
      [
        "segments[0].layers[1] ends after frame 150 of the annie's 151 (not counting the 1 copy at its end), so 1 never show",
      ],
    ]);
  });

  test("goes by the layer that plays an annie furthest", () => {
    const a = `${base}/annie/a`;
    const runs = [run("/annie/a", 180)];
    expect(
      printed(
        [
          place("segments[0].layers[0]", a, 180),
          place("segments[1].layers[0]", a, 60),
        ],
        runs,
      ),
    ).toEqual([[]]);
    expect(
      printed(
        [
          place("segments[0].layers[0]", a, 60),
          place("segments[1].layers[0]", a, 120),
          // Never shows, so plays nothing.
          place("segments[2].layers[0]", a),
        ],
        runs,
      ),
    ).toEqual([
      [
        "segments[1].layers[0] ends after frame 120 of the annie's 180, so 60 never show",
      ],
    ]);
  });
});

describe("variantSlug", () => {
  test("keeps ASCII letters and digits, dashing the rest", () => {
    expect(variantSlug("long name")).toBe("long-name");
    expect(variantSlug("--a/b&c--")).toBe("a-b-c");
  });

  test("spells out a name with nothing to slug in hex", () => {
    expect(variantSlug("!")).toBe("21");
    expect(variantSlug("日本")).toBe("e697a5e69cac");
  });
});

describe("defaultOutputPath", () => {
  test("effie renders to mp4", () => {
    expect(defaultOutputPath("effie", "my-video")).toBe("my-video.mp4");
  });

  test("annie renders to tar", () => {
    expect(defaultOutputPath("annie", "my-animation")).toBe("my-animation.tar");
  });

  test("image extension follows content type", () => {
    expect(defaultOutputPath("image", "cover", "image/jpeg")).toBe("cover.jpg");
    expect(defaultOutputPath("image", "cover", "image/png")).toBe("cover.png");
    expect(defaultOutputPath("image", "cover", "image/qoi")).toBe("cover.qoi");
  });

  test("image content type with charset parameter still matches", () => {
    expect(
      defaultOutputPath("image", "cover", "image/jpeg; charset=binary"),
    ).toBe("cover.jpg");
  });

  test("image falls back to png for unknown or missing content type", () => {
    expect(defaultOutputPath("image", "cover")).toBe("cover.png");
    expect(
      defaultOutputPath("image", "cover", "application/octet-stream"),
    ).toBe("cover.png");
  });
});

describe("targetUrl", () => {
  const base = "http://127.0.0.1:3839";
  const bounds = { width: 1080, height: 1920 };

  test("without props uses the unsigned preview endpoint per kind", async () => {
    await expect(
      targetUrl(base, "image", "cover", undefined, bounds, "secret"),
    ).resolves.toBe(`${base}/preview/image/cover.bytes?w=1080&h=1920`);
    await expect(
      targetUrl(base, "annie", "anim", undefined, bounds, "secret"),
    ).resolves.toBe(`${base}/preview/annie/anim.tar?w=1080&h=1920`);
    await expect(
      targetUrl(base, "effie", "video", undefined, bounds, "secret"),
    ).resolves.toBe(`${base}/preview/effie/video.json?w=1080&h=1920`);
  });

  test("a variant picks one of the fn's previewVariants", async () => {
    await expect(
      targetUrl(base, "image", "cover", undefined, bounds, "secret", "long"),
    ).resolves.toBe(
      `${base}/preview/image/cover.bytes?w=1080&h=1920&variant=long`,
    );
    await expect(
      targetUrl(base, "effie", "video", undefined, bounds, "secret", "a b&c"),
    ).resolves.toBe(
      `${base}/preview/effie/video.json?w=1080&h=1920&variant=a+b%26c`,
    );
  });

  test("with props mints a signed segment", async () => {
    const url = await targetUrl(
      base,
      "effie",
      "video",
      { title: "hi" },
      bounds,
      "secret",
    );
    expect(url).toMatch(new RegExp(`^${base}/effie/[^/?]+$`));
  });
});

describe("ffsRenderArgs", () => {
  const url = "http://127.0.0.1:3839/preview/effie/video.json?w=1080&h=1920";

  test("passes only url and output by default", () => {
    expect(ffsRenderArgs(url, "out.mp4")).toEqual(["render", url, "out.mp4"]);
    expect(
      ffsRenderArgs(url, "out.mp4", {
        scale: 1,
        skipValidation: false,
        allowLocalFiles: false,
      }),
    ).toEqual(["render", url, "out.mp4"]);
  });

  test("passes --scale when it isn't 1", () => {
    expect(ffsRenderArgs(url, "out.mp4", { scale: 0.5 })).toEqual([
      "render",
      url,
      "out.mp4",
      "--scale",
      "0.5",
    ]);
  });

  test("passes --skip-validation when given", () => {
    expect(ffsRenderArgs(url, "out.mp4", { skipValidation: true })).toEqual([
      "render",
      url,
      "out.mp4",
      "--skip-validation",
    ]);
  });

  test("passes --allow-local-files when given", () => {
    expect(ffsRenderArgs(url, "out.mp4", { allowLocalFiles: true })).toEqual([
      "render",
      url,
      "out.mp4",
      "--allow-local-files",
    ]);
  });
});

describe("runRender", () => {
  test.each([
    ["--scale", { scale: 2 }],
    ["--skip-validation", { skipValidation: true }],
    ["--allow-local-files", { allowLocalFiles: true }],
  ])("rejects %s for non-effie kinds", async (flag, options) => {
    for (const kind of ["image", "annie"]) {
      await expect(runRender(kind, "cover", options)).rejects.toThrow(
        `${flag} only applies to effie renders.`,
      );
    }
  });
});
