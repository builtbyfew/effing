import { describe, test, expect, vi, beforeEach } from "vitest";
import type { Request, Response } from "express";
import type { TransientStore } from "../storage";
import { storeKeys } from "../storage";
import type {
  ServerContext,
  VideoJob,
  ResolvedRenderJob,
  DeferredRenderJob,
} from "./shared";

vi.mock("../renderer", () => ({
  EffieRenderer: vi.fn(),
}));

vi.mock("../fetch", () => ({
  ffsFetch: vi.fn(),
}));

vi.mock("./caching", () => ({
  warmupSources: vi.fn(async () => {}),
  purgeCachedSources: vi.fn(async () => ({ purged: 0, total: 0 })),
}));

function mockRequest(params: Record<string, string> = {}): Request {
  return { params } as unknown as Request;
}

function mockResponse(options: { autoFinish?: boolean } = {}): Response & {
  statusCode: number;
  body: unknown;
  headers: Record<string, string>;
  ended: boolean;
  emitEvent: (event: string) => void;
} {
  const { autoFinish = true } = options;
  const handlers = new Map<string, Array<() => void>>();
  const res = {
    statusCode: 200,
    body: null as unknown,
    headers: {} as Record<string, string>,
    ended: false,
    status(code: number) {
      res.statusCode = code;
      return res;
    },
    json(data: unknown) {
      res.body = data;
      return res;
    },
    set(key: string, value: string) {
      res.headers[key] = value;
      return res;
    },
    setHeader(key: string, value: string) {
      res.headers[key] = value;
      return res;
    },
    removeHeader(key: string) {
      delete res.headers[key];
    },
    write: vi.fn(),
    end: vi.fn(() => {
      res.ended = true;
    }),
    flushHeaders: vi.fn(),
    pipe: vi.fn(),
    on: vi.fn((event: string, cb: () => void) => {
      handlers.set(event, [...(handlers.get(event) ?? []), cb]);
      if (event === "finish" && autoFinish) process.nextTick(cb);
      return res;
    }),
    off: vi.fn((event: string, cb: () => void) => {
      handlers.set(
        event,
        (handlers.get(event) ?? []).filter((handler) => handler !== cb),
      );
      return res;
    }),
    emitEvent(event: string) {
      for (const cb of handlers.get(event) ?? []) cb();
    },
    destroyed: false,
  };
  return res as unknown as Response & {
    statusCode: number;
    body: unknown;
    headers: Record<string, string>;
    ended: boolean;
    emitEvent: (event: string) => void;
  };
}

function mockContext(storeData: Record<string, unknown> = {}): ServerContext {
  return {
    transientStore: {
      ttlMs: 60 * 60 * 1000,
      getJson: vi.fn(
        async (key: string) => storeData[key] ?? null,
      ) as TransientStore["getJson"],
      putJson: vi.fn(async (key: string, data: unknown) => {
        storeData[key] = data;
      }),
      delete: vi.fn(async (key: string) => {
        delete storeData[key];
      }),
      put: vi.fn(),
      getStream: vi.fn(),
      exists: vi.fn(),
      existsMany: vi.fn(),
      close: vi.fn(),
    },
    baseUrl: "http://localhost:2000",
    skipValidation: true,
    warmupConcurrency: 4,
  };
}

function parseSSEEvents(res: ReturnType<typeof mockResponse>) {
  const events: Array<{ event: string; data: unknown }> = [];
  const writeMock = res.write as unknown as ReturnType<typeof vi.fn>;
  for (const call of writeMock.mock.calls) {
    const text = call[0] as string;
    const eventMatch = text.match(/^event: (.+)$/m);
    const dataMatch = text.match(/^data: (.+)$/m);
    if (eventMatch && dataMatch) {
      events.push({
        event: eventMatch[1],
        data: JSON.parse(dataMatch[1]),
      });
    }
  }
  return events;
}

describe("streamRenderVideo", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.resetModules();
  });

  test("returns 404 when video job does not exist", async () => {
    const { streamRenderVideo } = await import("./rendering");

    const req = mockRequest({ id: "nonexistent-id" });
    const res = mockResponse();
    const ctx = mockContext();

    await streamRenderVideo(req, res, ctx);

    expect(res.statusCode).toBe(404);
    expect(res.body).toEqual({
      error: "Video not found or expired",
      code: "NOT_FOUND",
    });
  });

  test("serves video when video job exists", async () => {
    const { Readable } = await import("stream");

    const videoJob: VideoJob = {
      effie: {
        width: 1080,
        height: 1080,
        fps: 30,
        cover: "https://example.com/cover.png",
        background: { type: "color", color: "#000000" },
        segments: [],
        sources: {},
      },
      scale: 1,
    };

    const jobId = "test-video-id";
    const storeData: Record<string, unknown> = {
      [storeKeys.videoJob(jobId)]: videoJob,
    };

    const mockVideoStream = new Readable({ read() {} });
    mockVideoStream.pipe = vi.fn();

    const mockRenderer = {
      render: vi.fn().mockResolvedValue(mockVideoStream),
      close: vi.fn(),
    };

    const { EffieRenderer } = await import("../renderer");
    vi.mocked(EffieRenderer).mockImplementation(function () {
      return mockRenderer as unknown as InstanceType<typeof EffieRenderer>;
    });

    const { streamRenderVideo } = await import("./rendering");

    const req = mockRequest({ id: jobId });
    const res = mockResponse();
    const ctx = mockContext(storeData);

    await streamRenderVideo(req, res, ctx);

    expect(res.headers["Content-Type"]).toBe("video/mp4");
    expect(mockVideoStream.pipe).toHaveBeenCalledWith(res);
    // Video job should be deleted (one-time use)
    expect(ctx.transientStore.delete).toHaveBeenCalledWith(
      storeKeys.videoJob(jobId),
    );
  });

  test("closes the renderer when the client aborts mid-stream", async () => {
    const { Readable } = await import("stream");

    const videoJob: VideoJob = {
      effie: {
        width: 1080,
        height: 1080,
        fps: 30,
        cover: "https://example.com/cover.png",
        background: { type: "color", color: "#000000" },
        segments: [],
        sources: {},
      },
      scale: 1,
    };

    const jobId = "aborted-video-id";
    const storeData: Record<string, unknown> = {
      [storeKeys.videoJob(jobId)]: videoJob,
    };

    const mockVideoStream = new Readable({ read() {} });
    mockVideoStream.pipe = vi.fn();

    const mockRenderer = {
      render: vi.fn().mockResolvedValue(mockVideoStream),
      close: vi.fn(),
    };

    const { EffieRenderer } = await import("../renderer");
    vi.mocked(EffieRenderer).mockImplementation(function () {
      return mockRenderer as unknown as InstanceType<typeof EffieRenderer>;
    });

    const { streamRenderVideo } = await import("./rendering");

    const req = mockRequest({ id: jobId });
    // "finish" never fires: the client disconnects before the download ends.
    const res = mockResponse({ autoFinish: false });
    const ctx = mockContext(storeData);

    const handled = streamRenderVideo(req, res, ctx);

    // Wait for the handler to start piping, then simulate the client abort.
    await vi.waitFor(() => {
      expect(mockVideoStream.pipe).toHaveBeenCalledWith(res);
    });
    res.emitEvent("close");
    await handled;

    expect(mockVideoStream.destroyed).toBe(true);
    expect(mockRenderer.close).toHaveBeenCalledOnce();
  });

  test("local direct-stream fires onRenderComplete", async () => {
    const { Readable } = await import("stream");

    const videoJob: VideoJob = {
      effie: {
        width: 1080,
        height: 1080,
        fps: 30,
        cover: "https://example.com/cover.png",
        background: { type: "color", color: "#000000" },
        segments: [],
        sources: {},
      },
      scale: 1,
    };

    const jobId = "local-render-complete-id";
    const storeData: Record<string, unknown> = {
      [storeKeys.videoJob(jobId)]: videoJob,
    };

    const mockVideoStream = new Readable({ read() {} });
    mockVideoStream.pipe = vi.fn();

    const mockRenderer = {
      render: vi.fn().mockResolvedValue(mockVideoStream),
      close: vi.fn(),
    };

    const { EffieRenderer } = await import("../renderer");
    vi.mocked(EffieRenderer).mockImplementation(function () {
      return mockRenderer as unknown as InstanceType<typeof EffieRenderer>;
    });

    const { streamRenderVideo } = await import("./rendering");

    const req = mockRequest({ id: jobId });
    const res = mockResponse();
    const ctx = mockContext(storeData);
    ctx.onRenderComplete = vi.fn();

    await streamRenderVideo(req, res, ctx);

    expect(ctx.onRenderComplete).toHaveBeenCalledOnce();
    expect(ctx.onRenderComplete).toHaveBeenCalledWith({
      effie: videoJob.effie,
      metadata: undefined,
      wallClockTime: expect.any(Number),
    });
    const arg = vi.mocked(ctx.onRenderComplete).mock.calls[0][0];
    expect(arg.wallClockTime).toBeGreaterThan(0);
  });

  test("backend proxy fires onRenderComplete", async () => {
    const videoJob: VideoJob = {
      effie: {
        width: 1080,
        height: 1080,
        fps: 30,
        cover: "https://example.com/cover.png",
        background: { type: "color", color: "#000000" },
        segments: [],
        sources: {},
      },
      scale: 1,
    };

    const jobId = "backend-render-complete-id";
    const storeData: Record<string, unknown> = {
      [storeKeys.videoJob(jobId)]: videoJob,
    };

    const { ffsFetch } = await import("../fetch");
    vi.mocked(ffsFetch).mockResolvedValue({
      ok: true,
      headers: new Headers({
        "content-type": "video/mp4",
        "content-length": "1234",
      }),
      body: {
        getReader: () => ({
          read: vi.fn().mockResolvedValue({ done: true, value: undefined }),
          releaseLock: vi.fn(),
          cancel: vi.fn(),
        }),
      },
    } as unknown as Awaited<ReturnType<typeof ffsFetch>>);

    const { streamRenderVideo } = await import("./rendering");

    const req = mockRequest({ id: jobId });
    const res = mockResponse();
    const ctx = mockContext(storeData);
    ctx.renderBackendResolver = () => ({
      baseUrl: "http://backend:3000",
    });
    ctx.onRenderComplete = vi.fn();

    await streamRenderVideo(req, res, ctx);

    expect(ctx.onRenderComplete).toHaveBeenCalledOnce();
    expect(ctx.onRenderComplete).toHaveBeenCalledWith({
      effie: videoJob.effie,
      metadata: undefined,
      wallClockTime: expect.any(Number),
    });
    const arg = vi.mocked(ctx.onRenderComplete).mock.calls[0][0];
    expect(arg.wallClockTime).toBeGreaterThan(0);
  });

  test.each([
    { status: 500, code: "INTERNAL_ERROR", reported: true },
    // A second request for a video whose render already started.
    { status: 404, code: "NOT_FOUND", reported: false },
  ])(
    "backend answering $status is passed on, reported: $reported",
    async ({ status, code, reported }) => {
      const videoJob: VideoJob = {
        effie: {
          width: 1080,
          height: 1080,
          fps: 30,
          cover: "https://example.com/cover.png",
          background: { type: "color", color: "#000000" },
          segments: [],
          sources: {},
        },
        scale: 1,
        metadata: { tenantId: "tenant" },
      };
      const jobId = "backend-error-status-id";

      const { ffsFetch } = await import("../fetch");
      vi.mocked(ffsFetch).mockResolvedValue({
        ok: false,
        status,
        json: async () => ({ error: "No video", code }),
      } as unknown as Awaited<ReturnType<typeof ffsFetch>>);

      const { streamRenderVideo } = await import("./rendering");

      const res = mockResponse();
      const ctx = mockContext({ [storeKeys.videoJob(jobId)]: videoJob });
      ctx.renderBackendResolver = () => ({ baseUrl: "http://backend:3000" });
      ctx.onRenderComplete = vi.fn();
      ctx.onRenderError = vi.fn();

      await streamRenderVideo(mockRequest({ id: jobId }), res, ctx);

      expect(res.statusCode).toBe(status);
      expect(res.body).toEqual({ error: "No video", code });
      expect(ctx.onRenderComplete).not.toHaveBeenCalled();
      if (reported) {
        expect(ctx.onRenderError).toHaveBeenCalledExactlyOnceWith({
          error: expect.objectContaining({ message: "No video" }),
          code,
          effie: videoJob.effie,
          metadata: videoJob.metadata,
        });
      } else {
        expect(ctx.onRenderError).not.toHaveBeenCalled();
      }
    },
  );

  test("onRenderComplete error is caught and does not crash the handler", async () => {
    const { Readable } = await import("stream");

    const videoJob: VideoJob = {
      effie: {
        width: 1080,
        height: 1080,
        fps: 30,
        cover: "https://example.com/cover.png",
        background: { type: "color", color: "#000000" },
        segments: [],
        sources: {},
      },
      scale: 1,
    };

    const jobId = "hook-error-id";
    const storeData: Record<string, unknown> = {
      [storeKeys.videoJob(jobId)]: videoJob,
    };

    const mockVideoStream = new Readable({ read() {} });
    mockVideoStream.pipe = vi.fn();

    const mockRenderer = {
      render: vi.fn().mockResolvedValue(mockVideoStream),
      close: vi.fn(),
    };

    const { EffieRenderer } = await import("../renderer");
    vi.mocked(EffieRenderer).mockImplementation(function () {
      return mockRenderer as unknown as InstanceType<typeof EffieRenderer>;
    });

    const { streamRenderVideo } = await import("./rendering");

    const req = mockRequest({ id: jobId });
    const res = mockResponse();
    const ctx = mockContext(storeData);
    ctx.onRenderComplete = vi.fn().mockRejectedValue(new Error("hook boom"));

    const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    await expect(streamRenderVideo(req, res, ctx)).resolves.toBeUndefined();

    expect(res.headers["Content-Type"]).toBe("video/mp4");
    expect(consoleSpy).toHaveBeenCalledWith(
      "onRenderComplete hook error:",
      expect.any(Error),
    );
    consoleSpy.mockRestore();
  });

  test("reports a source that failed mid-body as a fetch failure", async () => {
    const { FetchBodyError } = await import("./errors");
    const jobId = "source-body-failure-id";
    const url = "https://example.com/anim.tar";
    const mockRenderer = {
      render: vi
        .fn()
        .mockRejectedValue(
          new FetchBodyError(url, 200, new TypeError("terminated")),
        ),
      close: vi.fn(),
    };
    const { EffieRenderer } = await import("../renderer");
    vi.mocked(EffieRenderer).mockImplementation(function () {
      return mockRenderer as unknown as InstanceType<typeof EffieRenderer>;
    });
    const { streamRenderVideo } = await import("./rendering");

    const res = mockResponse();
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      await streamRenderVideo(
        mockRequest({ id: jobId }),
        res,
        mockContext({
          [storeKeys.videoJob(jobId)]: {
            effie: {
              width: 1080,
              height: 1080,
              fps: 30,
              cover: "https://example.com/cover.png",
              background: { type: "color", color: "#000000" },
              segments: [],
              sources: {},
            },
            scale: 1,
          } satisfies VideoJob,
        }),
      );
    } finally {
      error.mockRestore();
    }

    expect(res.statusCode).toBe(422);
    expect(res.body).toEqual({
      error: `Failed to fetch ${url}: response body failed: terminated`,
      code: "FETCH_FAILED",
    });
  });

  test("does not delete video job when proxying to render backend", async () => {
    const videoJob: VideoJob = {
      effie: {
        width: 1080,
        height: 1080,
        fps: 30,
        cover: "https://example.com/cover.png",
        background: { type: "color", color: "#000000" },
        segments: [],
        sources: {},
      },
      scale: 1,
    };

    const jobId = "backend-proxy-id";
    const storeData: Record<string, unknown> = {
      [storeKeys.videoJob(jobId)]: videoJob,
    };

    // Mock ffsFetch to return a fake binary response for the backend proxy
    const { ffsFetch } = await import("../fetch");
    vi.mocked(ffsFetch).mockResolvedValue({
      ok: true,
      headers: new Headers({
        "content-type": "video/mp4",
        "content-length": "1234",
      }),
      body: {
        getReader: () => ({
          read: vi.fn().mockResolvedValue({ done: true, value: undefined }),
          releaseLock: vi.fn(),
          cancel: vi.fn(),
        }),
      },
    } as unknown as Awaited<ReturnType<typeof ffsFetch>>);

    const { streamRenderVideo } = await import("./rendering");

    const req = mockRequest({ id: jobId });
    const res = mockResponse();
    const ctx = mockContext(storeData);
    ctx.renderBackendResolver = () => ({
      baseUrl: "http://backend:3000",
    });

    await streamRenderVideo(req, res, ctx);

    // Should NOT have deleted the video job — the backend handles deletion
    expect(ctx.transientStore.delete).not.toHaveBeenCalled();
    // The backend only answers once it has rendered the video's first part
    expect(ffsFetch).toHaveBeenCalledWith(
      `http://backend:3000/render/${jobId}/video`,
      expect.objectContaining({
        headersTimeout: 1_200_000,
        bodyTimeout: 1_200_000,
      }),
    );
  });
});

describe("video job gating", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.resetModules();
  });

  test("video job is not in store after createRenderJob", async () => {
    const { createRenderJob } = await import("./rendering");

    const storeData: Record<string, unknown> = {};
    const ctx = mockContext(storeData);

    const effie = {
      width: 1080,
      height: 1080,
      fps: 30,
      cover: "https://example.com/cover.png",
      background: { type: "color" as const, color: "#000000" },
      segments: [
        {
          layers: [
            {
              type: "image" as const,
              source: "#bg",
              x: 0,
              y: 0,
              width: 1080,
              height: 1080,
              startFrame: 0,
              endFrame: 30,
            },
          ],
        },
      ],
      sources: {
        bg: "https://example.com/bg.png",
      },
    };

    const req = {
      body: { effie, scale: 1 },
    } as unknown as Request;
    const res = mockResponse();

    await createRenderJob(req, res, ctx);

    expect(res.statusCode).toBe(200);
    const responseBody = res.body as { id: string; progressUrl: string };
    expect(responseBody.id).toBeDefined();
    expect(responseBody.progressUrl).toContain("/render/");
    expect(responseBody.progressUrl).toContain("/progress");

    // Verify no video job exists yet
    const videoJobKey = storeKeys.videoJob(responseBody.id);
    expect(storeData[videoJobKey]).toBeUndefined();

    // But render job should exist with kind: "resolved"
    const renderJobKey = storeKeys.renderJob(responseBody.id);
    expect(storeData[renderJobKey]).toBeDefined();
    expect((storeData[renderJobKey] as ResolvedRenderJob).kind).toBe(
      "resolved",
    );
  });

  test("URL effie stores DeferredRenderJob without calling ffsFetch", async () => {
    const { ffsFetch } = await import("../fetch");
    const { createRenderJob } = await import("./rendering");

    const storeData: Record<string, unknown> = {};
    const ctx = mockContext(storeData);

    const req = {
      body: { effie: "https://example.com/effie.json", scale: 2 },
    } as unknown as Request;
    const res = mockResponse();

    await createRenderJob(req, res, ctx);

    expect(res.statusCode).toBe(200);
    const responseBody = res.body as { id: string; progressUrl: string };
    expect(responseBody.id).toBeDefined();

    // ffsFetch should NOT have been called
    expect(ffsFetch).not.toHaveBeenCalled();

    // Render job should be deferred
    const renderJobKey = storeKeys.renderJob(responseBody.id);
    const job = storeData[renderJobKey] as DeferredRenderJob;
    expect(job.kind).toBe("deferred");
    expect(job.effieUrl).toBe("https://example.com/effie.json");
    expect(job.scale).toBe(2);

    // No warmup job should exist (deferred)
    const warmupJobKey = storeKeys.warmupJob(job.warmupJobId);
    expect(storeData[warmupJobKey]).toBeUndefined();
  });
});

describe("streamRenderProgress with deferred jobs", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.resetModules();
  });

  test("resolves deferred job, emits effie:fetching/effie:fetched", async () => {
    const { ffsFetch } = await import("../fetch");

    const effieData = {
      width: 1080,
      height: 1080,
      fps: 30,
      cover: "https://example.com/cover.png",
      background: { type: "color" as const, color: "#000000" },
      segments: [
        {
          layers: [
            {
              type: "image" as const,
              source: "#bg",
              x: 0,
              y: 0,
              width: 1080,
              height: 1080,
              startFrame: 0,
              endFrame: 30,
            },
          ],
        },
      ],
      sources: { bg: "https://example.com/bg.png" },
    };

    vi.mocked(ffsFetch).mockResolvedValue({
      ok: true,
      json: vi.fn().mockResolvedValue(effieData),
    } as unknown as Awaited<ReturnType<typeof ffsFetch>>);

    const jobId = "deferred-job-id";
    const warmupJobId = "deferred-warmup-id";
    const storeData: Record<string, unknown> = {
      [storeKeys.renderJob(jobId)]: {
        kind: "deferred",
        effieUrl: "https://example.com/effie.json",
        scale: 1,
        warmupJobId,
        createdAt: Date.now(),
      } satisfies DeferredRenderJob,
    };

    const { streamRenderProgress } = await import("./rendering");

    const req = mockRequest({ id: jobId });
    const res = mockResponse();
    const ctx = mockContext(storeData);

    await streamRenderProgress(req, res, ctx);

    const events = parseSSEEvents(res);

    // Should have emitted effie:fetching and effie:fetched
    expect(events.find((e) => e.event === "effie:fetching")).toEqual({
      event: "effie:fetching",
      data: { url: "https://example.com/effie.json" },
    });
    expect(events.find((e) => e.event === "effie:fetched")).toEqual({
      event: "effie:fetched",
      data: { url: "https://example.com/effie.json" },
    });

    // Should have stored a warmup job after resolving
    const warmupJobKey = storeKeys.warmupJob(warmupJobId);
    expect(ctx.transientStore.putJson).toHaveBeenCalledWith(
      warmupJobKey,
      expect.objectContaining({ sources: expect.any(Array) }),
      ctx.transientStore.ttlMs,
    );

    // Should have ended with ready (non-upload mode)
    expect(events.find((e) => e.event === "ready")).toBeDefined();
  });

  test("non-upload progress path does not fire onRenderComplete", async () => {
    const { ffsFetch } = await import("../fetch");

    const effieData = {
      width: 1080,
      height: 1080,
      fps: 30,
      cover: "https://example.com/cover.png",
      background: { type: "color" as const, color: "#000000" },
      segments: [
        {
          layers: [
            {
              type: "image" as const,
              source: "#bg",
              x: 0,
              y: 0,
              width: 1080,
              height: 1080,
              startFrame: 0,
              endFrame: 30,
            },
          ],
        },
      ],
      sources: { bg: "https://example.com/bg.png" },
    };

    vi.mocked(ffsFetch).mockResolvedValue({
      ok: true,
      json: vi.fn().mockResolvedValue(effieData),
    } as unknown as Awaited<ReturnType<typeof ffsFetch>>);

    const jobId = "no-render-complete-id";
    const warmupJobId = "no-render-warmup-id";
    const storeData: Record<string, unknown> = {
      [storeKeys.renderJob(jobId)]: {
        kind: "deferred",
        effieUrl: "https://example.com/effie.json",
        scale: 1,
        warmupJobId,
        createdAt: Date.now(),
      } satisfies DeferredRenderJob,
    };

    const { streamRenderProgress } = await import("./rendering");

    const req = mockRequest({ id: jobId });
    const res = mockResponse();
    const ctx = mockContext(storeData);
    ctx.onRenderComplete = vi.fn();

    await streamRenderProgress(req, res, ctx);

    const events = parseSSEEvents(res);
    expect(events.find((e) => e.event === "ready")).toBeDefined();
    expect(ctx.onRenderComplete).not.toHaveBeenCalled();
  });

  test("deferred fetch failure emits SSE error with phase effie", async () => {
    const { ffsFetch } = await import("../fetch");

    vi.mocked(ffsFetch).mockRejectedValue(new Error("Network error"));

    const jobId = "deferred-fail-id";
    const storeData: Record<string, unknown> = {
      [storeKeys.renderJob(jobId)]: {
        kind: "deferred",
        effieUrl: "https://example.com/bad.json",
        scale: 1,
        warmupJobId: "unused-warmup-id",
        createdAt: Date.now(),
      } satisfies DeferredRenderJob,
    };

    const { streamRenderProgress } = await import("./rendering");

    const req = mockRequest({ id: jobId });
    const res = mockResponse();
    const ctx = mockContext(storeData);

    await streamRenderProgress(req, res, ctx);

    const events = parseSSEEvents(res);

    const errorEvent = events.find((e) => e.event === "error");
    expect(errorEvent).toBeDefined();
    expect(errorEvent!.data).toEqual({
      phase: "effie",
      message: expect.stringContaining("https://example.com/bad.json"),
      code: "FETCH_FAILED",
    });
  });
});

describe("streamRenderProgress with upload", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.resetModules();
  });

  const effie = {
    width: 1080,
    height: 1080,
    fps: 30,
    cover: "https://example.com/cover.png" as const,
    background: { type: "color" as const, color: "#000000" },
    segments: [],
    sources: {},
  };

  function resolvedUploadJob(jobId: string): Record<string, unknown> {
    return {
      [storeKeys.renderJob(jobId)]: {
        kind: "resolved",
        effie,
        sources: [],
        scale: 1,
        upload: { videoUrl: "https://s3.example.com/video.mp4" },
        purge: false,
        warmupJobId: `${jobId}-warmup`,
        createdAt: Date.now(),
      } satisfies ResolvedRenderJob,
    };
  }

  /**
   * Mock ffsFetch so PUT uploads are recorded with their fully drained body
   * (proving multi-chunk streams arrive intact) and the file path behind the
   * streamed body. Pass a non-ok `result` to simulate a failing upload while
   * still capturing the temp-file path.
   */
  async function mockPutCapture(
    result: { ok: boolean; status?: number; statusText?: string } = {
      ok: true,
    },
  ) {
    const { ffsFetch } = await import("../fetch");
    const putCalls: Array<{
      url: string;
      headers: Record<string, string>;
      bodyPath: string;
      content: Buffer;
    }> = [];
    vi.mocked(ffsFetch).mockImplementation(async (url, options) => {
      if (options?.method === "PUT") {
        const body = options.body as unknown as import("fs").ReadStream;
        const received: Buffer[] = [];
        for await (const chunk of body) {
          received.push(Buffer.from(chunk as Uint8Array));
        }
        putCalls.push({
          url,
          headers: options.headers ?? {},
          bodyPath: String(body.path),
          content: Buffer.concat(received),
        });
      }
      return result as unknown as Awaited<ReturnType<typeof ffsFetch>>;
    });
    return putCalls;
  }

  test("local render streams to a temp file and uploads with exact Content-Length", async () => {
    const { Readable } = await import("stream");
    const os = await import("os");
    const { existsSync } = await import("fs");

    // Multiple chunks: the upload must receive all of them, in order,
    // without the handler concatenating the whole video in memory.
    const chunks = [
      Buffer.from("mp4 "),
      Buffer.from("video "),
      Buffer.from("data"),
    ];
    const totalBytes = chunks.reduce((sum, chunk) => sum + chunk.length, 0);

    const mockRenderer = {
      render: vi.fn().mockResolvedValue(Readable.from(chunks)),
      close: vi.fn(),
    };
    const { EffieRenderer } = await import("../renderer");
    vi.mocked(EffieRenderer).mockImplementation(function () {
      return mockRenderer as unknown as InstanceType<typeof EffieRenderer>;
    });

    const putCalls = await mockPutCapture();

    const jobId = "local-upload-id";
    const storeData = resolvedUploadJob(jobId);

    const { streamRenderProgress } = await import("./rendering");

    const req = mockRequest({ id: jobId });
    const res = mockResponse();
    const ctx = mockContext(storeData);

    await streamRenderProgress(req, res, ctx);

    const events = parseSSEEvents(res);
    expect(events.find((e) => e.event === "error")).toBeUndefined();
    expect(events.find((e) => e.event === "render:complete")).toBeDefined();
    expect(events.find((e) => e.event === "complete")).toBeDefined();

    expect(putCalls).toHaveLength(1);
    const put = putCalls[0];
    expect(put.url).toBe("https://s3.example.com/video.mp4");
    expect(put.headers["Content-Type"]).toBe("video/mp4");
    expect(put.headers["Content-Length"]).toBe(totalBytes.toString());
    expect(put.content).toEqual(Buffer.concat(chunks));

    // The video went through a uniquely named temp file that is removed
    // once the upload finishes.
    expect(put.bodyPath.startsWith(os.tmpdir())).toBe(true);
    expect(put.bodyPath).toMatch(/ffs-upload-.+\.mp4$/);
    expect(existsSync(put.bodyPath)).toBe(false);

    expect(mockRenderer.close).toHaveBeenCalledOnce();
  });

  test.each([
    ["PNG", [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], "image/png"],
    ["JPEG", [0xff, 0xd8, 0xff, 0xe0], "image/jpeg"],
    [
      "QOI",
      [0x71, 0x6f, 0x69, 0x66, 0, 0, 0, 1, 0, 0, 0, 1, 4, 0],
      "image/qoi",
    ],
  ])(
    "uploads a %s cover with the Content-Type sniffed from its bytes",
    async (_, magic, contentType) => {
      const { Readable } = await import("stream");
      const mockRenderer = {
        render: vi.fn(async () => Readable.from([Buffer.from("mp4")])),
        close: vi.fn(),
      };
      const { EffieRenderer } = await import("../renderer");
      vi.mocked(EffieRenderer).mockImplementation(function () {
        return mockRenderer as unknown as InstanceType<typeof EffieRenderer>;
      });

      const cover = Buffer.from([...magic, 1, 2, 3]);
      const { ffsFetch } = await import("../fetch");
      const coverPuts: Array<{
        headers: Record<string, string>;
        body: unknown;
      }> = [];
      vi.mocked(ffsFetch).mockImplementation(async (url, options) => {
        if (url === "https://example.com/cover") {
          // The response claims PNG; the bytes decide.
          return new Response(cover, {
            headers: { "Content-Type": "image/png" },
          }) as unknown as Awaited<ReturnType<typeof ffsFetch>>;
        }
        if (options?.method === "PUT" && url.endsWith("/cover")) {
          coverPuts.push({
            headers: options.headers ?? {},
            body: options.body,
          });
        } else if (options?.method === "PUT") {
          // Drain the video's file stream, so its temp file can go.
          for await (const chunk of options.body as AsyncIterable<unknown>) {
            void chunk;
          }
        }
        return { ok: true } as unknown as Awaited<ReturnType<typeof ffsFetch>>;
      });

      // An HTTP cover and a data URL cover, both claiming to be PNG.
      const coverSources = [
        "https://example.com/cover",
        `data:image/png;base64,${cover.toString("base64")}`,
      ];
      for (const [i, coverSource] of coverSources.entries()) {
        const jobId = `cover-upload-${i}`;
        const storeData = {
          [storeKeys.renderJob(jobId)]: {
            kind: "resolved",
            effie: { ...effie, cover: coverSource as typeof effie.cover },
            sources: [],
            scale: 1,
            upload: {
              videoUrl: "https://s3.example.com/video.mp4",
              coverUrl: "https://s3.example.com/cover",
            },
            purge: false,
            warmupJobId: `${jobId}-warmup`,
            createdAt: Date.now(),
          } satisfies ResolvedRenderJob,
        };
        const { streamRenderProgress } = await import("./rendering");
        const res = mockResponse();
        await streamRenderProgress(
          mockRequest({ id: jobId }),
          res,
          mockContext(storeData),
        );
        const events = parseSSEEvents(res);
        expect(events.find((e) => e.event === "error")).toBeUndefined();
        expect(events.find((e) => e.event === "complete")).toBeDefined();
      }

      expect(coverPuts).toHaveLength(coverSources.length);
      for (const put of coverPuts) {
        expect(put.headers["Content-Type"]).toBe(contentType);
        expect(put.headers["Content-Length"]).toBe(cover.length.toString());
        expect(Buffer.from(put.body as Buffer)).toEqual(cover);
      }
    },
  );

  test("reports a source that failed mid-body as a fetch failure", async () => {
    const { FetchBodyError } = await import("./errors");
    const url = "https://example.com/anim.tar";
    const mockRenderer = {
      render: vi
        .fn()
        .mockRejectedValue(
          new FetchBodyError(url, 200, new TypeError("terminated")),
        ),
      close: vi.fn(),
    };
    const { EffieRenderer } = await import("../renderer");
    vi.mocked(EffieRenderer).mockImplementation(function () {
      return mockRenderer as unknown as InstanceType<typeof EffieRenderer>;
    });

    const jobId = "source-body-failure-upload-id";
    const { streamRenderProgress } = await import("./rendering");
    const res = mockResponse();
    await streamRenderProgress(
      mockRequest({ id: jobId }),
      res,
      mockContext(resolvedUploadJob(jobId)),
    );

    const events = parseSSEEvents(res);
    expect(events.find((e) => e.event === "error")?.data).toEqual({
      phase: "upload",
      message: `Failed to fetch ${url}: response body failed: terminated`,
      code: "FETCH_FAILED",
    });
  });

  test("reports a warmup backend whose stream fails as a backend failure", async () => {
    const { ffsFetch } = await import("../fetch");
    vi.mocked(ffsFetch).mockResolvedValue({
      ok: true,
      body: new ReadableStream<Uint8Array>({
        start(controller) {
          controller.enqueue(
            new TextEncoder().encode(`event: start\ndata: {"total":1}\n\n`),
          );
        },
        // Once the event is read, the connection drops.
        pull(controller) {
          controller.error(new TypeError("terminated"));
        },
      }),
    } as unknown as Awaited<ReturnType<typeof ffsFetch>>);

    const jobId = "warmup-backend-failure-id";
    const { streamRenderProgress } = await import("./rendering");
    const res = mockResponse();
    const ctx = mockContext(resolvedUploadJob(jobId));
    ctx.warmupBackendResolver = () => ({ baseUrl: "http://backend:3000" });
    await streamRenderProgress(mockRequest({ id: jobId }), res, ctx);

    expect(parseSSEEvents(res)).toEqual([
      { event: "warmup:start", data: { total: 1 } },
      {
        event: "error",
        data: {
          phase: "warmup",
          message: "Backend stream failed: terminated",
          code: "BACKEND_FAILED",
        },
      },
    ]);
  });

  test("backend render streams the fetched video to a temp file before uploading", async () => {
    const { Readable } = await import("stream");
    const os = await import("os");
    const { existsSync } = await import("fs");

    const chunks = [
      Buffer.from("backend "),
      Buffer.from("video "),
      Buffer.from("bytes"),
    ];
    const totalBytes = chunks.reduce((sum, chunk) => sum + chunk.length, 0);

    const { ffsFetch } = await import("../fetch");
    const putCalls = await mockPutCapture();
    // First call fetches the video from the render backend; keep the PUT
    // behavior from mockPutCapture for the upload that follows.
    vi.mocked(ffsFetch).mockImplementationOnce(
      async () =>
        ({
          ok: true,
          body: Readable.toWeb(Readable.from(chunks)),
        }) as unknown as Awaited<ReturnType<typeof ffsFetch>>,
    );

    const jobId = "backend-upload-id";
    const storeData = resolvedUploadJob(jobId);

    const { streamRenderProgress } = await import("./rendering");

    const req = mockRequest({ id: jobId });
    const res = mockResponse();
    const ctx = mockContext(storeData);
    ctx.renderBackendResolver = () => ({ baseUrl: "http://backend:3000" });

    await streamRenderProgress(req, res, ctx);

    const events = parseSSEEvents(res);
    expect(events.find((e) => e.event === "error")).toBeUndefined();
    expect(events.find((e) => e.event === "render:complete")).toBeDefined();
    expect(events.find((e) => e.event === "complete")).toBeDefined();

    // The backend only answers once it has rendered the video's first part
    expect(ffsFetch).toHaveBeenCalledWith(
      `http://backend:3000/render/${jobId}/video`,
      expect.objectContaining({
        headersTimeout: 1_200_000,
        bodyTimeout: 1_200_000,
      }),
    );

    expect(putCalls).toHaveLength(1);
    const put = putCalls[0];
    expect(put.url).toBe("https://s3.example.com/video.mp4");
    expect(put.headers["Content-Type"]).toBe("video/mp4");
    expect(put.headers["Content-Length"]).toBe(totalBytes.toString());
    expect(put.content).toEqual(Buffer.concat(chunks));

    expect(put.bodyPath.startsWith(os.tmpdir())).toBe(true);
    expect(put.bodyPath).toMatch(/ffs-upload-.+\.mp4$/);
    expect(existsSync(put.bodyPath)).toBe(false);
  });

  test("removes the temp file when the video upload fails", async () => {
    const { Readable } = await import("stream");
    const { existsSync } = await import("fs");

    const mockRenderer = {
      render: vi
        .fn()
        .mockResolvedValue(Readable.from([Buffer.from("mp4 video data")])),
      close: vi.fn(),
    };
    const { EffieRenderer } = await import("../renderer");
    vi.mocked(EffieRenderer).mockImplementation(function () {
      return mockRenderer as unknown as InstanceType<typeof EffieRenderer>;
    });

    const putCalls = await mockPutCapture({
      ok: false,
      status: 403,
      statusText: "Forbidden",
    });

    const jobId = "failed-upload-id";
    const storeData = resolvedUploadJob(jobId);

    const { streamRenderProgress } = await import("./rendering");

    const req = mockRequest({ id: jobId });
    const res = mockResponse();
    const ctx = mockContext(storeData);

    await streamRenderProgress(req, res, ctx);

    const events = parseSSEEvents(res);
    const errorEvent = events.find((e) => e.event === "error");
    expect(errorEvent).toBeDefined();
    expect((errorEvent?.data as { message: string }).message).toContain(
      "Failed to upload rendered video",
    );
    expect(events.find((e) => e.event === "complete")).toBeUndefined();

    // The temp file is cleaned up even though the upload failed, and the
    // renderer is still closed.
    expect(putCalls).toHaveLength(1);
    expect(existsSync(putCalls[0].bodyPath)).toBe(false);
    expect(mockRenderer.close).toHaveBeenCalledOnce();
  });

  test("removes the temp file when the backend video stream fails mid-transfer", async () => {
    const { Readable } = await import("stream");
    const os = await import("os");
    const { readdirSync } = await import("fs");

    const listTempFiles = () =>
      new Set(
        readdirSync(os.tmpdir()).filter((name) =>
          /^ffs-upload-.+\.mp4$/.test(name),
        ),
      );
    const tempFilesBefore = listTempFiles();

    // The backend response body errors partway through, so the temp path
    // never reaches the PUT — the upload must not happen and the partially
    // written file must be removed.
    async function* failingBody() {
      yield Buffer.from("partial ");
      throw new Error("backend stream aborted");
    }

    const { ffsFetch } = await import("../fetch");
    const putCalls = await mockPutCapture();
    vi.mocked(ffsFetch).mockImplementationOnce(
      async () =>
        ({
          ok: true,
          body: Readable.toWeb(Readable.from(failingBody())),
        }) as unknown as Awaited<ReturnType<typeof ffsFetch>>,
    );

    const jobId = "backend-stream-failure-id";
    const storeData = resolvedUploadJob(jobId);

    const { streamRenderProgress } = await import("./rendering");

    const req = mockRequest({ id: jobId });
    const res = mockResponse();
    const ctx = mockContext(storeData);
    ctx.renderBackendResolver = () => ({ baseUrl: "http://backend:3000" });

    await streamRenderProgress(req, res, ctx);

    const events = parseSSEEvents(res);
    const errorEvent = events.find((e) => e.event === "error");
    expect(errorEvent).toBeDefined();
    expect((errorEvent?.data as { message: string }).message).toContain(
      "backend stream aborted",
    );

    expect(putCalls).toHaveLength(0);
    // No ffs-upload temp file left behind by this test.
    const leftovers = [...listTempFiles()].filter(
      (name) => !tempFilesBefore.has(name),
    );
    expect(leftovers).toEqual([]);
  });
});

describe("streamRenderVideo failing mid-stream", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.resetModules();
  });

  const videoJob: VideoJob = {
    effie: {
      width: 1080,
      height: 1080,
      fps: 30,
      cover: "https://example.com/cover.png",
      background: { type: "color", color: "#000000" },
      segments: [],
      sources: {},
    },
    scale: 1,
  };

  /** Serve streamRenderVideo over a real socket and check a fetch of it. */
  async function withVideo(
    ctx: ServerContext,
    jobId: string,
    check: (response: globalThis.Response) => Promise<void>,
  ) {
    const http = await import("http");
    const { default: express } = await import("express");
    const { streamRenderVideo } = await import("./rendering");
    const app = express();
    app.get("/render/:id/video", (req, res) => {
      void streamRenderVideo(req, res, ctx);
    });
    const server = http.createServer(app);
    await new Promise<void>((resolve) =>
      server.listen(0, "127.0.0.1", () => resolve()),
    );
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      const { port } = server.address() as { port: number };
      await check(
        await fetch(`http://127.0.0.1:${port}/render/${jobId}/video`),
      );
      expect(error).toHaveBeenCalledWith(
        "Error streaming video:",
        expect.any(Error),
      );
    } finally {
      error.mockRestore();
      server.closeAllConnections();
      server.close();
    }
  }

  /**
   * Fetch the video, calling `fail` once the client has the headers and the
   * first bytes: the client must then see the response fail, not end cleanly
   * as a short video.
   */
  async function fetchVideo(
    ctx: ServerContext,
    jobId: string,
    fail: () => void,
  ) {
    await withVideo(ctx, jobId, async (response) => {
      expect(response.status).toBe(200);
      const reader = response.body!.getReader();
      expect((await reader.read()).done).toBe(false);
      fail();
      await expect(
        (async () => {
          while (!(await reader.read()).done);
        })(),
      ).rejects.toThrow();
    });
  }

  test("answers with an uncached error when ffmpeg fails before its first output", async () => {
    const { PassThrough } = await import("stream");
    const jobId = "early-failure-id";

    const videoStream = new PassThrough();
    const mockRenderer = {
      render: vi.fn(async () => {
        setImmediate(() =>
          videoStream.destroy(new Error("ffmpeg exited with code 1")),
        );
        return videoStream;
      }),
      close: vi.fn(),
    };
    const { EffieRenderer } = await import("../renderer");
    vi.mocked(EffieRenderer).mockImplementation(function () {
      return mockRenderer as unknown as InstanceType<typeof EffieRenderer>;
    });

    await withVideo(
      mockContext({ [storeKeys.videoJob(jobId)]: videoJob }),
      jobId,
      async (response) => {
        expect(response.status).toBe(500);
        expect(response.headers.get("Cache-Control")).toBeNull();
        expect(response.headers.get("Content-Type")).toMatch(
          /^application\/json/,
        );
        expect(await response.json()).toMatchObject({ code: "INTERNAL_ERROR" });
      },
    );
  });

  test("aborts the response when ffmpeg fails partway", async () => {
    const { PassThrough } = await import("stream");
    const jobId = "local-failure-id";

    // As FFmpegRunner's output when ffmpeg exits non-zero partway through.
    const videoStream = new PassThrough();
    videoStream.write(Buffer.alloc(1024));
    const mockRenderer = {
      render: vi.fn().mockResolvedValue(videoStream),
      close: vi.fn(),
    };
    const { EffieRenderer } = await import("../renderer");
    vi.mocked(EffieRenderer).mockImplementation(function () {
      return mockRenderer as unknown as InstanceType<typeof EffieRenderer>;
    });

    await fetchVideo(
      mockContext({ [storeKeys.videoJob(jobId)]: videoJob }),
      jobId,
      () => videoStream.destroy(new Error("ffmpeg exited with code 1")),
    );
    expect(mockRenderer.close).toHaveBeenCalledOnce();
  });

  test("aborts the response when the render backend fails partway", async () => {
    const jobId = "backend-failure-id";

    // Not a body that fails on a timer: erroring a ReadableStream drops the
    // chunks it still holds, so on a slow runner the handler could see the
    // error before the first chunk and (rightly) answer 500.
    let body!: ReadableStreamDefaultController<Uint8Array>;
    const { ffsFetch } = await import("../fetch");
    vi.mocked(ffsFetch).mockResolvedValue({
      ok: true,
      headers: new Headers({ "content-type": "video/mp4" }),
      body: new ReadableStream<Uint8Array>({
        start(controller) {
          body = controller;
          controller.enqueue(new Uint8Array(1024));
        },
      }),
    } as unknown as Awaited<ReturnType<typeof ffsFetch>>);

    const ctx = mockContext({ [storeKeys.videoJob(jobId)]: videoJob });
    ctx.renderBackendResolver = () => ({ baseUrl: "http://backend:3000" });
    await fetchVideo(ctx, jobId, () =>
      body.error(new Error("backend stream aborted")),
    );
  });
});
