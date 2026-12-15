import { EventEmitter } from "node:events";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { loadConfig } from "../config/load";
import { startDevServer } from "../server/dev/host";
import type { StartDevServerOptions } from "../server/dev/host";
import type { FnReport } from "../check/report";
import { runRender } from "./render";

vi.mock("node:child_process", () => ({ spawn: vi.fn() }));

vi.mock("../config/load", () => ({ loadConfig: vi.fn() }));

// What BASE_URL was when the workers were prewarmed: fns read it.
const prewarmedWith = vi.hoisted(() => [] as (string | undefined)[]);
// What the fns' runs report, once render asks for their reports.
const runReports = vi.hoisted(() => [] as FnReport[]);

vi.mock("../server/dev/host", () => ({
  startDevServer: vi.fn(async (options: StartDevServerOptions) => ({
    port: 3839,
    prewarm: vi.fn(() => prewarmedWith.push(process.env.BASE_URL)),
    reported: vi.fn(async () => {
      for (const report of runReports) options.report?.(report);
    }),
    close: vi.fn(),
  })),
}));

vi.mock("./env", () => ({
  applyDotenv: vi.fn(),
  ensureSecretKey: vi.fn(() => ({ secretKey: "secret", generated: true })),
}));

const EFFIE = {
  width: 1080,
  height: 1080,
  fps: 30,
  cover: "https://example.com/cover.png",
  background: { type: "color", color: "black" },
  segments: [
    {
      duration: 3,
      layers: [{ type: "image", source: "https://example.com/a.png" }],
    },
  ],
};

describe("runRender for effies", () => {
  let configDir: string;
  // The effie the fn returns, and the one FFS was handed.
  let served: unknown;
  let rendered: unknown;
  let ffsExitCode: number;

  beforeEach(() => {
    // renderEffie looks for the project-local ffs bin before spawning it.
    configDir = fs.mkdtempSync(path.join(os.tmpdir(), "effing-render-"));
    fs.mkdirSync(path.join(configDir, "node_modules/.bin"), {
      recursive: true,
    });
    fs.writeFileSync(path.join(configDir, "node_modules/.bin/ffs"), "");
    vi.mocked(loadConfig).mockResolvedValue({
      config: { project: "test" },
      configDir,
    } as Awaited<ReturnType<typeof loadConfig>>);
    served = EFFIE;
    rendered = undefined;
    ffsExitCode = 0;
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(JSON.stringify(served))),
    );
    vi.mocked(spawn).mockImplementation((_bin, args) => {
      // The JSON file is gone once the render is over.
      const input = (args as string[])[1];
      rendered = JSON.parse(fs.readFileSync(input, "utf8"));
      const child = new EventEmitter();
      setImmediate(() => child.emit("close", ffsExitCode));
      return child as ReturnType<typeof spawn>;
    });
    vi.spyOn(process.stderr, "write").mockReturnValue(true);
    // runRender schedules a process.exit to time-box lingering handles.
    vi.useFakeTimers({ toFake: ["setTimeout"] });
    vi.stubEnv("BASE_URL", undefined);
    prewarmedWith.length = 0;
    runReports.length = 0;
    process.exitCode = undefined;
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    process.exitCode = undefined;
    vi.restoreAllMocks();
    vi.clearAllMocks();
    fs.rmSync(configDir, { recursive: true, force: true });
  });

  test("renders a variant to its own default file", async () => {
    await runRender("effie", "video", { variant: "no price" });

    expect(fetch).toHaveBeenCalledWith(
      expect.stringMatching(
        /\/preview\/effie\/video\.json\?.*&variant=no\+price$/,
      ),
    );
    const [, args] = vi.mocked(spawn).mock.calls[0];
    expect(args).toEqual([
      "render",
      expect.stringMatching(/\/video-no-price\.json$/),
      "video-no-price.mp4",
    ]);
  });

  test("hands FFS the effie it checked", async () => {
    await runRender("effie", "video", { output: "out.mp4" });

    expect(fetch).toHaveBeenCalledOnce();
    expect(rendered).toEqual(EFFIE);
  });

  test("doesn't start FFS on an effie with errors", async () => {
    served = { ...EFFIE, segments: [] };

    await expect(
      runRender("effie", "video", { output: "out.mp4" }),
    ).rejects.toThrow(/Not rendering an effie with errors/);
    expect(spawn).not.toHaveBeenCalled();
  });

  test("renders an effie with errors anyway with --skip-validation", async () => {
    served = { ...EFFIE, segments: [] };

    await runRender("effie", "video", {
      output: "out.mp4",
      skipValidation: true,
    });
    expect(rendered).toEqual(served);
  });

  test("renders an effie with only warnings, and doesn't fail on them", async () => {
    const write = vi.mocked(process.stderr.write);
    served = { ...EFFIE, width: 1081 };
    runReports.push({
      kind: "annie",
      id: "title",
      width: 1081,
      height: 1080,
      findings: [{ severity: "warning", message: "frames are PNG" }],
    });

    await runRender("effie", "video", { output: "out.mp4" });

    expect(rendered).toEqual(served);
    const printed = write.mock.calls.map(([chunk]) => String(chunk)).join("");
    expect(printed).toMatch(/effie 'video' \(3s\):\n {2}warning {2}width/);
    expect(printed).toContain(
      "annie 'title' at 1081×1080:\n  warning  frames are PNG\n",
    );
    expect(process.exitCode).toBeUndefined();
  });

  test("reports what its layers' runs got wrong when FFS fails", async () => {
    const write = vi.mocked(process.stderr.write);
    ffsExitCode = 1;
    runReports.push({
      kind: "annie",
      id: "title",
      width: 1080,
      height: 1080,
      findings: [{ severity: "error", message: "frames mix PNG and QOI" }],
    });

    await expect(
      runRender("effie", "video", { output: "out.mp4" }),
    ).rejects.toThrow("ffs render exited with code 1");
    const printed = write.mock.calls.map(([chunk]) => String(chunk)).join("");
    expect(printed).toContain("frames mix PNG and QOI");
  });

  test("reports what its layers' runs got wrong, and fails on errors", async () => {
    const write = vi.mocked(process.stderr.write);
    runReports.push(
      {
        kind: "annie",
        id: "title",
        width: 1080,
        height: 1080,
        findings: [{ severity: "error", message: "text overflows" }],
      },
      {
        kind: "annie",
        id: "title",
        width: 1080,
        height: 1080,
        findings: [{ severity: "error", message: "text overflows" }],
      },
    );

    await runRender("effie", "video", { output: "out.mp4" });

    const printed = write.mock.calls.map(([chunk]) => String(chunk)).join("");
    expect(printed).toContain(
      "annie 'title' at 1080×1080:\n  error    text overflows\n",
    );
    expect(printed.match(/text overflows/g)).toHaveLength(1);
    expect(process.exitCode).toBe(1);
  });

  test("tells which layers its runs were for, also with --skip-validation", async () => {
    const write = vi.mocked(process.stderr.write);
    served = {
      ...EFFIE,
      segments: [
        {
          duration: 3,
          layers: [
            {
              type: "animation",
              source: "http://127.0.0.1:3839/annie/title?p=1",
            },
          ],
        },
        // An error, rendered anyway.
        { duration: 1, layers: [] },
      ],
    };
    runReports.push({
      kind: "annie",
      id: "title",
      width: 1080,
      height: 1080,
      findings: [
        { severity: "warning", message: "frames are PNG, which takes long" },
      ],
      url: "/annie/title?p=1",
      frames: 120,
      repeats: 0,
    });

    await runRender("effie", "video", {
      output: "out.mp4",
      skipValidation: true,
    });

    const printed = write.mock.calls.map(([chunk]) => String(chunk)).join("");
    expect(printed).toContain(
      "annie 'title' at 1080×1080:\n" +
        "  warning  frames are PNG, which takes long\n" +
        "  warning  segments[0].layers[0] ends after frame 90 of the annie's 120, so 30 never show\n",
    );
    expect(printed).not.toContain("error");
  });

  test("names no layers for an effie it can't read", async () => {
    const write = vi.mocked(process.stderr.write);
    served = { ...EFFIE, fps: "fast" };
    runReports.push({
      kind: "annie",
      id: "title",
      width: 1080,
      height: 1080,
      findings: [{ severity: "warning", message: "frames are PNG" }],
      url: "/annie/title",
      frames: 120,
      repeats: 0,
    });

    await runRender("effie", "video", {
      output: "out.mp4",
      skipValidation: true,
    });

    const printed = write.mock.calls.map(([chunk]) => String(chunk)).join("");
    expect(printed).toContain(
      "annie 'title' at 1080×1080:\n  warning  frames are PNG\n",
    );
  });

  test("refuses --variant with --props", async () => {
    await expect(
      runRender("effie", "video", { variant: "long", props: "{}" }),
    ).rejects.toThrow("--variant cannot be combined with --props.");
    expect(spawn).not.toHaveBeenCalled();
  });

  test("passes its options through to ffs render", async () => {
    await runRender("effie", "video", {
      output: "out.mp4",
      scale: 0.5,
      skipValidation: true,
      allowLocalFiles: true,
    });

    expect(spawn).toHaveBeenCalledOnce();
    const [bin, args] = vi.mocked(spawn).mock.calls[0];
    expect(bin).toBe(path.join(configDir, "node_modules/.bin/ffs"));
    expect(args).toEqual([
      "render",
      expect.stringMatching(/\/video\.json$/),
      "out.mp4",
      "--scale",
      "0.5",
      "--skip-validation",
      "--allow-local-files",
    ]);
  });

  test("prewarms the app workers once BASE_URL points at the server", async () => {
    await runRender("effie", "video", { output: "out.mp4" });

    expect(prewarmedWith).toEqual(["http://127.0.0.1:3839"]);
  });

  test("stops app workers once idle", async () => {
    await runRender("effie", "video", { output: "out.mp4" });
    expect(startDevServer).toHaveBeenCalledWith(
      expect.objectContaining({ idleWorkerTimeout: expect.any(Number) }),
    );
  });

  test("reports a missing ffs before starting (and prewarming) the server", async () => {
    fs.rmSync(path.join(configDir, "node_modules/.bin/ffs"));

    await expect(
      runRender("effie", "video", { output: "out.mp4" }),
    ).rejects.toThrow(/requires the @effing\/ffs package/);

    expect(startDevServer).not.toHaveBeenCalled();
    expect(prewarmedWith).toEqual([]);
  });
});
