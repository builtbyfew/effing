import { describe, expect, test, vi } from "vitest";
import { fnModule } from "@effing/fn";
import type { FnModule } from "@effing/fn";
import { check, claimStrayError } from "./run";

vi.mock("@effing/fn", () => ({ fnModule: vi.fn() }));

type Listener = ((texts: unknown[]) => void) & {
  skippedEncoding?: () => void;
};
const checkListener = () =>
  (
    (globalThis as Record<symbol, unknown>)[
      Symbol.for("effing.canvas.check")
    ] as () => Listener | undefined
  )();

/** An image fn whose runner does `body` inside the check. */
function imageFn(body: () => void, previewVariants?: Record<string, object>) {
  vi.mocked(fnModule).mockResolvedValue({
    previewProps: {},
    previewVariants,
    runner: async () => {
      body();
      return new Uint8Array();
    },
  } as unknown as FnModule<"image">);
}

const request = { width: 100, height: 100, previews: "all" as const };

async function couldntRun(): Promise<string> {
  const { results } = await check("image", "card", request);
  expect(results).toHaveLength(1);
  const [finding] = results[0].findings;
  return finding.message;
}

describe("check", () => {
  test("a failure after a skipped encoding notes that encoding was skipped", async () => {
    imageFn(() => {
      checkListener()?.skippedEncoding?.();
      throw new Error("Unsupported image type");
    });
    const message = await couldntRun();
    expect(message).toMatch(/^couldn't run: Unsupported image type \(note:/);
    expect(message).toContain("effing check skips encoding");
  });

  test("a failure without a skipped encoding is reported as is", async () => {
    imageFn(() => {
      throw new Error("boom");
    });
    expect(await couldntRun()).toBe("couldn't run: boom");
  });

  test("a skipped encoding in one preview doesn't mark the next", async () => {
    let calls = 0;
    imageFn(
      () => {
        if (calls++ === 0) checkListener()?.skippedEncoding?.();
        else throw new Error("boom");
      },
      { other: {} },
    );
    const { results } = await check("image", "card", request);
    expect(results.map((r) => r.findings.map((f) => f.message))).toEqual([
      [],
      ["couldn't run: boom"],
    ]);
  });

  test("an error the fn didn't wait for fails its check", async () => {
    imageFn(() => {
      expect(claimStrayError(new Error("late fetch"))).toBe(true);
    });
    expect(await couldntRun()).toBe(
      "couldn't run: a promise it didn't wait for failed: late fetch",
    );
  });

  test("a rejection raised just before the fn returns fails its check", async () => {
    // Stand in for the CLI's handler; vitest's own would fail the run.
    const others = process.listeners("unhandledRejection");
    process.removeAllListeners("unhandledRejection");
    process.on("unhandledRejection", claimStrayError);
    try {
      vi.mocked(fnModule).mockResolvedValue({
        previewProps: {},
        runner: () => {
          void Promise.reject(new Error("x"));
          return new Uint8Array(1);
        },
      } as unknown as FnModule<"image">);
      expect(await couldntRun()).toBe(
        "couldn't run: a promise it didn't wait for failed: x",
      );
    } finally {
      process.off("unhandledRejection", claimStrayError);
      for (const l of others) process.on("unhandledRejection", l);
    }
  });

  test("a check that ended claims no later errors", async () => {
    let claimed: boolean | undefined;
    imageFn(() => {
      setImmediate(() =>
        setImmediate(() => {
          claimed = claimStrayError(new Error("late"));
        }),
      );
    });
    const { results } = await check("image", "card", request);
    expect(results[0].findings).toEqual([]);
    await new Promise((resolve) => setImmediate(resolve));
    await new Promise((resolve) => setImmediate(resolve));
    expect(claimed).toBe(false);
  });

  test("an annie's frames are taken a turn of the event loop apart", async () => {
    const order: string[] = [];
    vi.mocked(fnModule).mockResolvedValue({
      previewProps: {},
      // Frames that are ready at once, as with a synchronous encode.
      runner: async function* () {
        for (let i = 0; i < 2; i++) {
          setImmediate(() => order.push(`event loop ${i}`));
          order.push(`frame ${i}`);
          yield new Uint8Array();
        }
      },
    } as unknown as FnModule<"annie">);
    await check("annie", "intro", request);
    expect(order).toEqual([
      "frame 0",
      "event loop 0",
      "frame 1",
      "event loop 1",
    ]);
  });

  test("an effie's canvases aren't listened to", async () => {
    let listener: unknown = "unset";
    vi.mocked(fnModule).mockResolvedValue({
      previewProps: {},
      runner: async () => {
        listener = checkListener();
        return { width: 100, height: 100, fps: 25, segments: [] };
      },
    } as unknown as FnModule<"effie">);
    await check("effie", "video", request);
    expect(listener).toBeUndefined();
  });

  test("no check claims an error outside one", () => {
    expect(claimStrayError(new Error("stray"))).toBe(false);
  });

  test("no listener outside a check", () => {
    expect(checkListener()).toBeUndefined();
  });
});
