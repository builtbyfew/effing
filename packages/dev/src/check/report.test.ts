import { describe, expect, it } from "vitest";
import type { FnKind, FnModule, FnModuleLoader } from "@effing/fn";
import { reportingFnLoader } from "./report";
import type { FnReport } from "./report";
import type { CheckedText } from "./texts";

const LISTENER = Symbol.for("effing.canvas.check");

/** What canvas does as a render ends: hand its texts to the run's listener. */
function draw(...texts: CheckedText[]): void {
  const current = (globalThis as Record<symbol, unknown>)[LISTENER] as
    (() => ((texts: CheckedText[]) => void) | undefined) | undefined;
  current?.()?.(texts);
}

const overflowing: CheckedText = {
  path: "div[0]>text[0]",
  text: "Too long",
  status: "problem",
  problems: [{ kind: "overflow", edge: "right", px: 12 }],
};

const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0, 0]);
const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0, 0]);
const QOI = Buffer.from("qoif\0\0");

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
            message: 'text overflows its box by 12px at the right: "Too long"',
          },
        ],
      },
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
      annie: { runner: () => framesOf(QOI, QOI) },
    });
    const mod = await loader.loadModule("annie", "title");
    const frames: Buffer[] = [];
    for await (const frame of mod.runner({ props: {}, bounds })) {
      expect(reports).toEqual([]);
      frames.push(frame);
    }

    expect(frames).toEqual([QOI, QOI]);
    // The same text in every frame is one finding.
    expect(reports.map((r) => r.findings)).toEqual([
      [
        {
          severity: "error",
          message: 'text overflows its box by 12px at the right: "Too long"',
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
