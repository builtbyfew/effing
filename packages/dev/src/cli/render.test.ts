import { describe, expect, test } from "vitest";
import {
  defaultOutputPath,
  ffsRenderArgs,
  groupReports,
  runRender,
  targetUrl,
  unseenFrames,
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
});

describe("unseenFrames", () => {
  const base = "http://127.0.0.1:3839";
  const run = (url: string, frames: number) => ({
    kind: "annie" as const,
    id: "title",
    width: 1080,
    height: 1920,
    findings: [],
    url,
    frames,
  });

  test("flags annie layers that show fewer frames than their runs made", () => {
    expect(
      unseenFrames(
        [
          {
            at: "segments[0].layers[1]",
            source: `${base}/annie/a?x=1`,
            frames: 150,
          },
          {
            at: "segments[1].layers[1]",
            source: `${base}/annie/b`,
            frames: 90,
          },
          // Not served by this render.
          {
            at: "segments[2].layers[0]",
            source: "https://example.com/annie/a?x=1",
            frames: 1,
          },
        ],
        [run("/annie/a?x=1", 180), run("/annie/b", 90)],
        base,
      ),
    ).toEqual([
      {
        ...run("/annie/a?x=1", 180),
        findings: [
          {
            severity: "warning",
            message:
              "30 of its 180 frames never show: segments[0].layers[1] shows the first 150",
          },
        ],
      },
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
