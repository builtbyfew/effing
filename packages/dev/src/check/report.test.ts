import { describe, expect, it } from "vitest";
import type { FnKind, FnModule, FnModuleLoader } from "@effing/fn";
import { reportingFnLoader, servingRequest } from "./report";
import type { FnReport } from "./report";
import type { CheckedText } from "./texts";

const LISTENER = Symbol.for("effing.canvas.check");

/**
 * What canvas does as a render ends: hand its texts, and the canvas it drew
 * on, to the run's listener.
 */
function draw(...texts: CheckedText[]): void {
  drawOn({}, ...texts);
}

function drawOn(canvas: object, ...texts: CheckedText[]): void {
  const current = (globalThis as Record<symbol, unknown>)[LISTENER] as
    | (() => ((texts: CheckedText[], canvas: object) => void) | undefined)
    | undefined;
  current?.()?.(texts, canvas);
}

/** What canvas does when it draws characters that none of its fonts has. */
function drawMissing(families: string[], ...characters: string[]): void {
  const current = (globalThis as Record<symbol, unknown>)[
    Symbol.for("effing.canvas.missing")
  ] as () => ((characters: string[], canvas: object) => void) | undefined;
  current()?.(characters, { fonts: { families } });
}

const overflowing: CheckedText = {
  path: "div[0]>text[0]",
  text: "Too long",
  status: "problem",
  problems: [
    {
      kind: "overflow",
      edge: "right",
      px: 12,
    },
  ],
};

const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0, 0]);
const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0, 0]);
const QOI = Buffer.from("qoif\0\0");
// Another QOI frame, with other pixels.
const QOI2 = Buffer.from("qoif\0\x01");

const bounds = { width: 100, height: 50 };

function loaderOf(modules: Partial<Record<FnKind, unknown>>): FnModuleLoader {
  return {
    loadModule: async <K extends FnKind>(kind: K) =>
      ({
        propsSchema: undefined,
        previewProps: {},
        ...(modules[kind] as object),
      }) as unknown as FnModule<K>,
    listModules: () => [],
    hasModule: () => true,
  };
}

function reporting(modules: Partial<Record<FnKind, unknown>>) {
  const reports: FnReport[] = [];
  const loader = reportingFnLoader(loaderOf(modules), (r) => reports.push(r));
  return { loader, reports };
}

async function* framesOf(...frames: Buffer[]) {
  for (const frame of frames) {
    await new Promise((resolve) => setImmediate(resolve));
    draw(overflowing);
    yield frame;
  }
}

describe("reportingFnLoader", () => {
  it("reports the texts an image run placed badly, once it's done", async () => {
    const { loader, reports } = reporting({
      image: {
        runner: async () => {
          await new Promise((resolve) => setImmediate(resolve));
          draw(overflowing);
          return PNG;
        },
      },
    });
    const mod = await loader.loadModule("image", "card");

    expect(await mod.runner({ props: {}, bounds })).toBe(PNG);
    expect(reports).toEqual([
      {
        kind: "image",
        id: "card",
        width: 100,
        height: 50,
        findings: [
          {
            severity: "error",
            message: `text spills out of the elements it's in by 12px at the right: "Too long"`,
          },
        ],
      },
    ]);
  });

  it("reports a missing character once, on whichever frame it is", async () => {
    const { loader, reports } = reporting({
      image: {
        runner: async () => {
          drawMissing(["Inter"], "中");
          drawMissing(["Roboto"], "中");
          return PNG;
        },
      },
      annie: {
        runner: async function* () {
          drawMissing(["Inter"], "中");
          yield QOI;
          drawMissing(["Inter"], "中", "✔");
          yield QOI2;
          yield QOI;
        },
      },
    });
    const image = await loader.loadModule("image", "card");
    await image.runner({ props: {}, bounds });
    const annie = await loader.loadModule("annie", "title");
    for await (const frame of annie.runner({ props: {}, bounds })) void frame;

    const messages = reports.map(({ findings }) =>
      findings.map((finding) => finding.message),
    );
    expect(messages).toEqual([
      [
        expect.stringMatching(/\(Inter\) has the character "中"/),
        expect.stringMatching(/\(Roboto\) has the character "中"/),
      ],
      [expect.stringMatching(/\(Inter\) has the characters "中".* and "✔"/)],
    ]);
  });

  it("gives a render outside any run no listener", () => {
    reporting({});
    const current = (globalThis as Record<symbol, unknown>)[
      LISTENER
    ] as () => unknown;
    expect(current()).toBeUndefined();
  });

  it("reports an annie run once its last frame is taken", async () => {
    const { loader, reports } = reporting({
      annie: { runner: () => framesOf(QOI, QOI2) },
    });
    const mod = await loader.loadModule("annie", "title");
    const frames: Buffer[] = [];
    for await (const frame of mod.runner({ props: {}, bounds })) {
      expect(reports).toEqual([]);
      frames.push(frame);
    }

    expect(frames).toEqual([QOI, QOI2]);
    // The same text in every frame is one finding.
    expect(reports.map((r) => r.findings)).toEqual([
      [
        {
          severity: "error",
          message: `text spills out of the elements it's in by 12px at the right (last frame): "Too long"`,
        },
      ],
    ]);
  });

  it("suggests QOI for PNG frames", async () => {
    const { loader, reports } = reporting({
      annie: { runner: () => framesOf(PNG, PNG) },
    });
    const mod = await loader.loadModule("annie", "title");
    for await (const frame of mod.runner({ props: {}, bounds })) void frame;

    expect(reports[0]!.findings[0]).toEqual({
      severity: "warning",
      message: expect.stringMatching(/^frames are PNG.*"qoi"/),
    });
  });

  it("flags frames in more than one format", async () => {
    const { loader, reports } = reporting({
      annie: { runner: () => framesOf(PNG, JPEG) },
    });
    const mod = await loader.loadModule("annie", "title");
    for await (const frame of mod.runner({ props: {}, bounds })) void frame;

    expect(reports[0]!.findings[0]).toEqual({
      severity: "error",
      message: expect.stringMatching(/^frames mix PNG and JPEG/),
    });
  });

  it("flags last frames that copy the one before them", async () => {
    const { loader, reports } = reporting({
      annie: { runner: () => framesOf(QOI, QOI2, QOI2, QOI2) },
    });
    const mod = await loader.loadModule("annie", "title");
    for await (const frame of mod.runner({ props: {}, bounds })) void frame;

    expect(reports[0]!.frames).toBe(4);
    expect(reports[0]!.findings[0]).toEqual({
      severity: "warning",
      message:
        "the last 2 frames are copies of the one before them, and can go: FFS holds an annie's last frame until its layer ends. Make fewer frames, or have untilStill of @effing/annie leave the copies out",
    });
  });

  it("says so when only the last frame copies the one before", async () => {
    const { loader, reports } = reporting({
      annie: { runner: () => framesOf(QOI, QOI2, QOI2) },
    });
    const mod = await loader.loadModule("annie", "title");
    for await (const frame of mod.runner({ props: {}, bounds })) void frame;

    expect(reports[0]).toMatchObject({ frames: 3, repeats: 1 });
    expect(reports[0]!.findings[0]!.message).toMatch(
      /^the last frame is a copy of the one before it, and can go/,
    );
  });

  it("doesn't flag a copy that isn't at the end, or a single frame", async () => {
    for (const frames of [[QOI, QOI, QOI2], [QOI]]) {
      const { loader, reports } = reporting({
        annie: { runner: () => framesOf(...frames) },
      });
      const mod = await loader.loadModule("annie", "title");
      for await (const frame of mod.runner({ props: {}, bounds })) void frame;

      expect(reports[0]).toMatchObject({ frames: frames.length, repeats: 0 });
      expect(reports[0]!.findings.map((f) => f.message)).toEqual([
        expect.stringMatching(/^text spills out/),
      ]);
    }
  });

  it("flags an annie whose frames never change", async () => {
    const { loader, reports } = reporting({
      annie: { runner: () => framesOf(QOI, QOI, QOI) },
    });
    const mod = await loader.loadModule("annie", "title");
    for await (const frame of mod.runner({ props: {}, bounds })) void frame;

    expect(reports[0]!.findings[0]).toEqual({
      severity: "warning",
      message: "all 3 frames are the same: an image fn would draw it once",
    });
  });

  it("reports the request a run serves", async () => {
    const { loader, reports } = reporting({
      annie: { runner: () => framesOf(QOI) },
    });
    const mod = await loader.loadModule("annie", "title");
    const frames = servingRequest("/annie/abc?x=1", () =>
      mod.runner({ props: {}, bounds }),
    );
    for await (const frame of frames) void frame;

    expect(reports[0]).toMatchObject({ url: "/annie/abc?x=1", frames: 1 });
  });

  it("lists every format of frames in more than two", async () => {
    const { loader, reports } = reporting({
      annie: { runner: () => framesOf(PNG, JPEG, QOI) },
    });
    const mod = await loader.loadModule("annie", "title");
    for await (const frame of mod.runner({ props: {}, bounds })) void frame;

    expect(reports[0]!.findings[0]!.message).toMatch(
      /^frames mix PNG, JPEG and QOI; FFS needs every frame of an annie in one format$/,
    );
  });

  it("doesn't report an annie run that's abandoned, and stops its frames", async () => {
    let stopped = false;
    const { loader, reports } = reporting({
      annie: {
        runner: async function* () {
          try {
            yield QOI;
            yield QOI;
          } finally {
            stopped = true;
          }
        },
      },
    });
    const mod = await loader.loadModule("annie", "title");
    for await (const frame of mod.runner({ props: {}, bounds })) {
      void frame;
      break;
    }

    expect(stopped).toBe(true);
    expect(reports).toEqual([]);
  });

  it("keeps the texts of runs at the same time apart", async () => {
    const clean: CheckedText = {
      ...overflowing,
      status: "clean",
      problems: [],
    };
    const { loader, reports } = reporting({
      image: {
        runner: async ({ props }: { props: { bad: boolean } }) => {
          await new Promise((resolve) => setImmediate(resolve));
          draw(props.bad ? overflowing : clean);
          return PNG;
        },
      },
    });
    const mod = await loader.loadModule("image", "card");
    await Promise.all([
      mod.runner({ props: { bad: true }, bounds }),
      mod.runner({ props: { bad: false }, bounds: { width: 1, height: 1 } }),
    ]);

    expect(reports.map((r) => [r.width, r.findings.length]).sort()).toEqual([
      [1, 0],
      [100, 1],
    ]);
  });

  it("reports what frames drawn ahead of being asked for drew", async () => {
    // Like tween, which starts drawing the next frames while one is out.
    const drawFrame = async (frame: Buffer) => {
      await new Promise((resolve) => setImmediate(resolve));
      draw(overflowing);
      return frame;
    };
    const { loader, reports } = reporting({
      annie: {
        runner: async function* () {
          const ahead = [drawFrame(QOI), drawFrame(QOI2), drawFrame(QOI)];
          for (const frame of ahead) yield await frame;
        },
      },
    });
    const mod = await loader.loadModule("annie", "title");
    for await (const frame of mod.runner({ props: {}, bounds })) void frame;

    expect(reports[0]!.findings).toHaveLength(1);
  });

  it("judges texts on the canvas of the last frame", async () => {
    // Two frames drawn side by side, a background then an overlay on each:
    // the last frame's background overflows, the frame before's overlay is
    // drawn last but one, and frames held again aren't drawn.
    const clean: CheckedText = {
      ...overflowing,
      status: "clean",
      problems: [],
    };
    const { loader, reports } = reporting({
      annie: {
        runner: async function* () {
          const [first, last] = [{}, {}];
          drawOn(first, clean);
          drawOn(last, overflowing);
          drawOn(first, { ...overflowing, path: "x" });
          drawOn(last, { ...clean, path: "x" });
          yield QOI;
          yield QOI2;
          yield QOI2;
        },
      },
    });
    const mod = await loader.loadModule("annie", "title");
    for await (const frame of mod.runner({ props: {}, bounds })) void frame;

    expect(reports[0]!.findings.map((f) => f.message)).toEqual([
      expect.stringMatching(/^the last frame is a copy/),
      expect.stringMatching(/^text spills out/),
    ]);
  });

  it("judges texts on the last frame tween drew", async () => {
    // Tween's frames drawn side by side, the last one's work done first.
    const frame = Symbol.for("effing.tween.frame");
    const clean: CheckedText = {
      ...overflowing,
      status: "clean",
      problems: [],
    };
    const { loader, reports } = reporting({
      annie: {
        runner: async function* () {
          const work = (
            globalThis as Record<
              symbol,
              (work: () => Promise<Buffer>) => Promise<Buffer>
            >
          )[frame]!;
          const drawn = [
            work(async () => {
              await new Promise((resolve) => setTimeout(resolve, 20));
              draw({ ...overflowing, text: "Early" });
              return QOI;
            }),
            work(async () => {
              draw(clean);
              return QOI2;
            }),
          ];
          for (const frame of drawn) yield await frame;
        },
      },
    });
    const mod = await loader.loadModule("annie", "title");
    for await (const frame of mod.runner({ props: {}, bounds })) void frame;

    expect(reports[0]!.findings).toEqual([]);
  });

  it("counts a tween's run inside a frame's work as that frame's", async () => {
    const frame = Symbol.for("effing.tween.frame");
    const { loader, reports } = reporting({
      annie: {
        runner: async function* () {
          const work = (
            globalThis as Record<
              symbol,
              (work: () => Promise<unknown>) => Promise<unknown>
            >
          )[frame]!;
          // The last frame overflows, and runs a tween of its own.
          yield await work(async () => QOI);
          yield await work(async () => {
            draw(overflowing);
            await work(async () =>
              draw({
                ...overflowing,
                status: "clean",
                problems: [],
                path: "x",
              }),
            );
            return QOI2;
          });
        },
      },
    });
    const mod = await loader.loadModule("annie", "title");
    for await (const frame of mod.runner({ props: {}, bounds })) void frame;

    expect(reports[0]!.findings.map((f) => f.message)).toEqual([
      expect.stringMatching(/^text spills out/),
    ]);
  });

  it("doesn't judge what's drawn after the last frame", async () => {
    const { loader, reports } = reporting({
      annie: {
        runner: async function* () {
          yield QOI;
          draw(overflowing);
          drawMissing(["Inter"], "中");
        },
      },
    });
    const mod = await loader.loadModule("annie", "title");
    for await (const frame of mod.runner({ props: {}, bounds })) void frame;

    expect(reports[0]!.findings).toEqual([]);
  });

  it("doesn't report an annie run that fails midway", async () => {
    const { loader, reports } = reporting({
      annie: {
        runner: async function* () {
          yield QOI;
          throw new Error("boom");
        },
      },
    });
    const mod = await loader.loadModule("annie", "title");
    const frames = mod.runner({ props: {}, bounds });

    await expect(async () => {
      for await (const frame of frames) void frame;
    }).rejects.toThrow("boom");
    expect(reports).toEqual([]);
  });

  it("doesn't report a run that fails", async () => {
    const { loader, reports } = reporting({
      image: {
        runner: async () => {
          draw(overflowing);
          throw new Error("boom");
        },
      },
    });
    const mod = await loader.loadModule("image", "card");

    await expect(mod.runner({ props: {}, bounds })).rejects.toThrow("boom");
    expect(reports).toEqual([]);
  });

  it("leaves effies as they are", async () => {
    const runner = async () => ({});
    const { loader } = reporting({ effie: { runner } });
    expect((await loader.loadModule("effie", "video")).runner).toBe(runner);
  });
});
