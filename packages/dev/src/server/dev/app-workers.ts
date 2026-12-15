import http from "node:http";
import { pipeline } from "node:stream";
import { SHARE_ENV, Worker } from "node:worker_threads";
import type { Resolution } from "../../config/schema";
import type { FnReport } from "../../check/report";
import type { ResolvedFns } from "../../fns";

/** The dev app, served on this thread or on worker threads. */
export type DevApp = {
  handle(req: http.IncomingMessage, res: http.ServerResponse): void;
  /** Make every module runner re-fetch `file` on its next import. */
  invalidate(file: string): void;
  /** Pass on the fns after one was added or removed. */
  setFns(fns: ResolvedFns): void;
  /**
   * Get ready for a burst of requests: start workers now and import every fn
   * in them, instead of on the first requests.
   */
  prewarm(): void;
  /** Resolves once every run that has finished has reported. */
  reported(): Promise<void>;
  close(): Promise<void>;
};

/** What an app worker starts with (see app-worker.ts). */
export type AppWorkerData = {
  buildDir: string;
  fns: ResolvedFns;
  resolutions: Resolution[];
  project: string;
  /** Import every fn once ready, before any request asks for one. */
  preload?: boolean;
  /** Report what each run of an image or annie fn gets wrong. */
  report?: boolean;
};

/** A reply to a worker's Vite module runner request. */
export type InvokeResult = { result: unknown } | { error: unknown };

export type ToAppWorker =
  | { type: "invoke-result"; id: number; result: InvokeResult }
  | { type: "invalidate"; file: string }
  | { type: "fns"; fns: ResolvedFns }
  | { type: "reported"; id: number };

export type FromAppWorker =
  | { type: "ready"; port: number }
  | { type: "invoke"; id: number; payload: unknown }
  | { type: "report"; report: FnReport }
  /** Answers `reported`, after every report the worker sent before. */
  | { type: "reported"; id: number };

export type AppWorkersOptions = {
  /** Upper bound on worker threads, spawned on demand. */
  size: number;
  /** Path of the worker entry (`app-worker.js`). */
  workerFile: string;
  /** Start data for a new worker, taken when it's spawned. */
  data: () => AppWorkerData;
  /**
   * Answers a worker's Vite module runner request — in the dev server, the
   * SSR environment's `hot.handleInvoke`, so workers share its transforms.
   */
  invoke: (payload: unknown) => Promise<InvokeResult>;
  /**
   * Stop a worker once it has been idle (ready, with no request in flight)
   * for this many ms, which frees its memory; a later request starts a new
   * one. Unset, workers live until `close()`.
   */
  idleTimeout?: number;
  /** Takes the reports of workers started with `report` (see AppWorkerData). */
  report?: (report: FnReport) => void;
};

type Slot = {
  worker: Worker;
  port: Promise<number>;
  inFlight: number;
  /** Stops the worker when it fires; only set while the worker is idle. */
  idleTimer?: NodeJS.Timeout;
  /** Stopped for being idle, not because it failed. */
  retired?: boolean;
};

/**
 * Serves the dev app on worker threads, so requests (e.g. the annies of one
 * effie, which FFS fetches all at once) render in parallel instead of taking
 * turns on one thread. Each worker serves the app on a loopback port of its
 * own, and requests are proxied to it.
 *
 * Workers are spawned lazily, up to `size`. A request goes to an idle worker,
 * else a new one, else the one with the fewest requests in flight. Workers
 * serve requests concurrently, so an fn that fetches another fn from this
 * server never waits for a free worker. With `idleTimeout`, a worker that has
 * been idle that long is stopped.
 */
export function createAppWorkers(options: AppWorkersOptions): DevApp {
  const slots: Slot[] = [];
  const agent = new http.Agent({ keepAlive: true });
  let closed = false;
  let nextReported = 0;
  const pendingReported = new Map<number, () => void>();

  const spawn = (preload = false): Slot => {
    // SHARE_ENV: fns read process.env, and BASE_URL is set after the server
    // starts (by `effing render`), so a copy taken at spawn could be stale.
    const worker = new Worker(options.workerFile, {
      env: SHARE_ENV,
      workerData: { ...options.data(), preload } satisfies AppWorkerData,
    });
    const {
      promise: port,
      resolve: ready,
      reject: failed,
    } = Promise.withResolvers<number>();
    port.catch(() => {}); // reported to the requests waiting on it
    const slot: Slot = { worker, port, inFlight: 0 };
    // A worker started ahead of requests (or whose request went away while
    // it started) is idle once ready.
    port.then(
      () => idleSoon(slot),
      () => {},
    );

    worker.on("message", (msg: FromAppWorker) => {
      if (msg.type === "ready") {
        ready(msg.port);
        return;
      }
      if (msg.type === "report") {
        options.report?.(msg.report);
        return;
      }
      if (msg.type === "reported") {
        pendingReported.get(msg.id)?.();
        return;
      }
      void options
        .invoke(msg.payload)
        .catch((err: unknown) => ({ error: plainError(err) }))
        .then((result) => {
          try {
            post(worker, { type: "invoke-result", id: msg.id, result });
          } catch {
            // Vite spreads an error's own fields into its reply, and some
            // can't be cloned; keep its name, message and stack.
            const error =
              "error" in result
                ? result.error
                : new Error("Vite's reply could not be sent to the worker");
            post(worker, {
              type: "invoke-result",
              id: msg.id,
              result: { error: plainError(error) },
            });
          }
        });
    });

    // A worker that stops (an uncaught error in an fn, say) takes its
    // in-flight requests down with it, as their connections close. Drop it,
    // so later requests go to a new one.
    let stopped = false;
    const stop = (err: unknown) => {
      if (stopped) return;
      stopped = true;
      const index = slots.indexOf(slot);
      if (index !== -1) slots.splice(index, 1);
      clearTimeout(slot.idleTimer);
      failed(err);
      if (!closed && !slot.retired) console.error("App worker stopped:", err);
    };
    worker.on("error", stop);
    worker.on("exit", (code) =>
      stop(new Error(`app worker exited with code ${code}`)),
    );

    slots.push(slot);
    return slot;
  };

  // With an idle timeout, a worker that has no request in flight for that
  // long is stopped. The clock starts once the pool has served a request, so
  // workers started ahead of the first one (see `prewarm`) wait for it.
  let served = false;
  const idleSoon = (slot: Slot, restart = false): void => {
    const timeout = options.idleTimeout;
    if (timeout === undefined || closed || !served) return;
    if (slot.inFlight > 0 || !slots.includes(slot)) return;
    if (slot.idleTimer && !restart) return;
    clearTimeout(slot.idleTimer);
    slot.idleTimer = setTimeout(() => {
      slot.idleTimer = undefined;
      // Out of the pool first, so no request can pick it any more, and its
      // exit isn't reported as a failure.
      slot.retired = true;
      const index = slots.indexOf(slot);
      if (index !== -1) slots.splice(index, 1);
      void slot.worker.terminate();
    }, timeout);
    // Stopping workers must not keep the process alive.
    slot.idleTimer.unref();
  };

  const acquire = (): Slot => {
    const idle = slots.find((s) => s.inFlight === 0);
    if (idle) return idle;
    if (slots.length < options.size) return spawn();
    return slots.reduce((a, b) => (b.inFlight < a.inFlight ? b : a));
  };

  return {
    handle(req, res) {
      if (closed) {
        res.writeHead(503, { "Content-Type": "text/plain; charset=utf-8" });
        res.end("the dev server is closing");
        return;
      }
      const slot = acquire();
      slot.inFlight++;
      clearTimeout(slot.idleTimer);
      slot.idleTimer = undefined;
      res.on("close", () => {
        slot.inFlight--;
        served = true;
        idleSoon(slot, true);
        // Also starts the clock for workers that haven't served yet.
        for (const s of slots) idleSoon(s);
      });
      slot.port.then(
        (port) => proxy(req, res, port, agent),
        (err: unknown) => fail(res, err),
      );
    },
    invalidate(file) {
      for (const s of slots) post(s.worker, { type: "invalidate", file });
    },
    setFns(fns) {
      for (const s of slots) post(s.worker, { type: "fns", fns });
    },
    prewarm() {
      if (closed) return;
      // Half the pool: a render's first requests (its effie, then its first
      // layers) find a worker ready, and the rest start on demand as before.
      // Warming them all would load every fn in workers that a small effie
      // never uses, and on a machine with few cores they would compete with
      // the ones it does.
      const count = Math.ceil(options.size / 2);
      while (slots.length < count) spawn(true);
    },
    async reported() {
      // A worker sends a run's report before the run's response ends, but
      // over another channel, so ask each one to confirm it has sent them
      // all. A worker that stops has sent its reports already: it stops
      // only when idle, or by failing, and a failed run doesn't report.
      await Promise.all(
        slots.map(
          (slot) =>
            new Promise<void>((resolve) => {
              const id = nextReported++;
              const done = () => {
                pendingReported.delete(id);
                slot.worker.off("exit", done);
                resolve();
              };
              pendingReported.set(id, done);
              slot.worker.once("exit", done);
              slot.port.then(
                () => post(slot.worker, { type: "reported", id }),
                done,
              );
            }),
        ),
      );
    },
    async close() {
      closed = true;
      for (const s of slots) clearTimeout(s.idleTimer);
      agent.destroy();
      await Promise.all(slots.map((s) => s.worker.terminate()));
      slots.length = 0;
    },
  };
}

// Headers that describe one connection, not the message, so they don't carry
// over from the client's connection to the worker's or back.
const HOP_BY_HOP = [
  "connection",
  "keep-alive",
  "proxy-connection",
  "te",
  "trailer",
  "transfer-encoding",
  "upgrade",
];

function forwardable(
  headers: http.IncomingHttpHeaders,
): http.OutgoingHttpHeaders {
  const out: http.OutgoingHttpHeaders = { ...headers };
  for (const h of HOP_BY_HOP) delete out[h];
  return out;
}

function proxy(
  req: http.IncomingMessage,
  res: http.ServerResponse,
  port: number,
  agent: http.Agent,
): void {
  // The client may have gone while the worker was starting.
  if (res.closed) return;
  const upstream = http.request(
    {
      host: "127.0.0.1",
      port,
      method: req.method,
      path: req.url,
      headers: forwardable(req.headers),
      agent,
    },
    (response) => {
      res.writeHead(
        response.statusCode ?? 502,
        response.statusMessage,
        forwardable(response.headers),
      );
      // Ends the response early if the worker stops mid-stream.
      pipeline(response, res, () => {});
    },
  );
  upstream.on("error", (err) => fail(res, err));
  // The client went away (e.g. FFS aborted): abort the worker's request too,
  // so the fn stops rendering.
  res.on("close", () => {
    if (!res.writableFinished) upstream.destroy();
  });
  // Not pipeline(): on an upstream error it would destroy `req`, and with it
  // the socket `fail` replies on.
  req.pipe(upstream);
}

function fail(res: http.ServerResponse, err: unknown): void {
  if (res.closed) return;
  if (res.headersSent) {
    res.destroy();
    return;
  }
  res.writeHead(502, { "Content-Type": "text/plain; charset=utf-8" });
  res.end(`app worker failed: ${plainError(err).message}`);
}

function plainError(err: unknown): {
  name: string;
  message: string;
  stack?: string;
} {
  const e = (err ?? {}) as {
    name?: unknown;
    message?: unknown;
    stack?: unknown;
  };
  return {
    name: String(e.name ?? "Error"),
    message: String(e.message ?? err),
    stack: typeof e.stack === "string" ? e.stack : undefined,
  };
}

function post(worker: Worker, msg: ToAppWorker): void {
  worker.postMessage(msg);
}
