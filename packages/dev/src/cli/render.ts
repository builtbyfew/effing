import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import type { ReadableStream as WebReadableStream } from "node:stream/web";
import { signFnSegment } from "@effing/fn/server";
import type { FnKind } from "@effing/fn";
import { checkEffie } from "../check/effie";
import type { ShownSource } from "../check/effie";
import { warning } from "../check/findings";
import type { Finding } from "../check/findings";
import type { FnReport } from "../check/report";
import { loadConfig } from "../config/load";
import { DEFAULT_DEV } from "../config/schema";
import { startDevServer } from "../server/dev/host";
import { resolveBounds } from "./bounds";
import { applyDotenv, ensureSecretKey } from "./env";
import { parseProps } from "./props";

const FN_KINDS: readonly FnKind[] = ["image", "annie", "effie"] as const;

/**
 * How long an app worker may sit idle during a render before it's stopped.
 * FFS fetches an effie and then all of its sources at once, so a worker that
 * has served its share is done; stopping it returns its memory (its fn
 * modules, canvas and decoded images, often 100+ MB) while FFmpeg, the
 * render's biggest consumer, encodes.
 */
const RENDER_IDLE_WORKER_TIMEOUT = 500;

export type RenderOptions = {
  config?: string;
  output?: string;
  props?: string;
  variant?: string;
  width?: number;
  height?: number;
  resolution?: string;
  scale?: number;
  skipValidation?: boolean;
  allowLocalFiles?: boolean;
};

/** The `effing render` options that pass through to `ffs render`. */
export type EffieRenderOptions = Pick<
  RenderOptions,
  "scale" | "skipValidation" | "allowLocalFiles"
>;

type Bounds = { width: number; height: number };

/**
 * Pick an output filename for a render when `-o` wasn't given. Image fns
 * choose their own encoding at runtime, so the extension follows the
 * response's Content-Type rather than the kind alone.
 */
export function defaultOutputPath(
  kind: FnKind,
  id: string,
  contentType?: string | null,
): string {
  if (kind === "effie") return `${id}.mp4`;
  if (kind === "annie") return `${id}.tar`;
  // PNG, JPEG and QOI are the only types imageResponse will serve (it sniffs
  // the runner's bytes and rejects everything else) — extend both together.
  const type = (contentType ?? "").split(";", 1)[0].trim().toLowerCase();
  const extensions: Record<string, string> = {
    "image/png": ".png",
    "image/jpeg": ".jpg",
    "image/qoi": ".qoi",
  };
  const ext = extensions[type] ?? ".png";
  return `${id}${ext}`;
}

/**
 * The URL the artifact is rendered from. Without explicit props we use the
 * unsigned preview endpoints (pinned to the fn's `previewProps`, or to one of
 * its `previewVariants`); with `--props` we mint a signed segment, exactly
 * like `effing url` would.
 */
export async function targetUrl(
  baseUrl: string,
  kind: FnKind,
  id: string,
  props: Record<string, unknown> | undefined,
  bounds: Bounds,
  secretKey: string,
  variant?: string,
): Promise<string> {
  if (props === undefined) {
    const ext =
      kind === "image" ? ".bytes" : kind === "annie" ? ".tar" : ".json";
    const query = new URLSearchParams({
      w: String(bounds.width),
      h: String(bounds.height),
    });
    if (variant !== undefined) query.set("variant", variant);
    return `${baseUrl}/preview/${kind}/${id}${ext}?${query}`;
  }
  const segment = await signFnSegment({ id, props, bounds }, secretKey);
  return `${baseUrl}/${kind}/${segment}`;
}

export async function runRender(
  kind: string,
  id: string,
  options: RenderOptions = {},
): Promise<void> {
  if (!FN_KINDS.includes(kind as FnKind)) {
    throw new Error(
      `Invalid kind '${kind}'. Expected one of: ${FN_KINDS.join(", ")}.`,
    );
  }
  if (!id) {
    throw new Error("Missing fn id.");
  }
  if (kind !== "effie") {
    if (options.scale !== undefined) {
      throw new Error("--scale only applies to effie renders.");
    }
    if (options.skipValidation) {
      throw new Error("--skip-validation only applies to effie renders.");
    }
    if (options.allowLocalFiles) {
      throw new Error("--allow-local-files only applies to effie renders.");
    }
  }
  if (
    options.scale !== undefined &&
    (!Number.isFinite(options.scale) || options.scale <= 0)
  ) {
    throw new Error(`--scale must be a positive number.`);
  }
  if (options.variant !== undefined) {
    if (options.props !== undefined) {
      throw new Error("--variant cannot be combined with --props.");
    }
    if (options.variant === "") {
      throw new Error("--variant needs a variant name.");
    }
  }
  const props =
    options.props === undefined ? undefined : parseProps(options.props);

  const cwd = process.cwd();
  const { config, configDir } = await loadConfig(cwd, options.config);
  applyDotenv(configDir);

  const { secretKey } = ensureSecretKey();

  const bounds: Bounds = resolveBounds(config.dev?.resolutions, options);
  // Checked before the server starts, so a missing FFS is reported before
  // prewarming imports (and runs) every fn.
  const ffsBin = kind === "effie" ? resolveFfsBin(configDir) : undefined;

  // Never strict: we don't care which port we get, and walking up keeps us
  // clear of a dev server already running on the configured port.
  const host = DEFAULT_DEV.host;
  // What each image and annie run got wrong: the fn rendered, or the layers
  // of the effie rendered.
  const reports: FnReport[] = [];
  const server = await startDevServer({
    configDir,
    config,
    host,
    port: config.dev?.port ?? DEFAULT_DEV.port,
    strictPort: false,
    idleWorkerTimeout: RENDER_IDLE_WORKER_TIMEOUT,
    report: (report) => reports.push(report),
  });

  try {
    // Sources inside the composition must resolve against the ephemeral
    // server, so BASE_URL points there regardless of what .env says.
    const baseUrl = `http://${host}:${server.port}`;
    process.env.BASE_URL = baseUrl;
    // FFS fetches the effie and then all of its layers at once, so get app
    // workers going (and their fns loaded) while it starts up.
    if (kind === "effie") server.prewarm();

    const url = await targetUrl(
      baseUrl,
      kind as FnKind,
      id,
      props,
      bounds,
      secretKey,
      options.variant,
    );

    process.stderr.write(
      `rendering ${kind} '${id}' via ephemeral dev server at ${baseUrl}\n`,
    );

    // A variant gets its own default filename, so rendering several of them
    // doesn't overwrite one file. A name with no ASCII letters or digits to
    // slug (e.g. "日本語") is spelled out in hex rather than dropped.
    const name =
      options.variant === undefined
        ? id
        : `${id}-${variantSlug(options.variant)}`;
    let output: string;
    let errors = 0;
    // Where the effie shows each source, to tell which runs it asked for.
    let shown: ShownSource[] = [];
    try {
      if (ffsBin !== undefined) {
        output = options.output ?? defaultOutputPath("effie", name);
        // The effie is checked before FFS starts on it, and FFS renders the
        // JSON that was checked, so the fn runs once.
        const effie = await fetchEffie(url);
        const checked = checkEffie(effie);
        shown = checked.shown ?? [];
        if (!options.skipValidation) {
          const { findings, duration } = checked;
          const length = duration === undefined ? "" : ` (${duration}s)`;
          errors += printFindings(`effie '${id}'${length}`, findings);
          if (errors > 0) {
            throw new Error(
              "Not rendering an effie with errors (--skip-validation renders it anyway).",
            );
          }
        }
        await withJsonFile(effie, `${name}.json`, (file) =>
          renderEffie(ffsBin, configDir, file, output, options),
        );
      } else {
        output = await download(url, kind as FnKind, name, options.output);
      }
      process.stderr.write(`wrote ${output}\n`);
    } finally {
      // Also when the render failed: what the runs that finished got wrong
      // (an effie's layers, say) may be why.
      await server.reported();
      const placed = placeReports(shown, reports, baseUrl);
      for (const [fn, findings] of groupReports(
        placed.reports,
        placed.unreported,
      )) {
        errors += printFindings(fn, findings);
      }
    }
    if (errors > 0) process.exitCode = 1;
  } finally {
    await server.close();
    // Same belt-and-suspenders as `effing dev`'s shutdown: everything is
    // closed by now, so a lingering handle (keep-alive socket, watcher
    // straggler) should time-box the process instead of hanging the CLI.
    setTimeout(() => process.exit(process.exitCode ?? 0), 2000).unref();
  }
}

/** A variant name as a filename part: its ASCII letters and digits, else hex. */
export function variantSlug(variant: string): string {
  const slug = variant.replace(/[^a-zA-Z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  return slug || Buffer.from(variant).toString("hex");
}

async function download(
  url: string,
  kind: FnKind,
  name: string,
  output: string | undefined,
): Promise<string> {
  const response = await fetch(url);
  if (!response.ok || response.body === null) {
    throw new Error(
      `Render failed: ${response.status} ${response.statusText}${await errorDetail(response)}`,
    );
  }
  const outPath =
    output ??
    defaultOutputPath(kind, name, response.headers.get("content-type"));
  await pipeline(
    Readable.fromWeb(response.body as WebReadableStream),
    fs.createWriteStream(outPath),
  );
  return outPath;
}

async function fetchEffie(url: string): Promise<unknown> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(
      `Render failed: ${response.status} ${response.statusText}${await errorDetail(response)}`,
    );
  }
  return response.json();
}

/** Runs `use` with `data` written to a JSON file named `name`. */
async function withJsonFile<T>(
  data: unknown,
  name: string,
  use: (file: string) => Promise<T>,
): Promise<T> {
  const dir = await fs.promises.mkdtemp(path.join(os.tmpdir(), "effing-"));
  try {
    const file = path.join(dir, name);
    await fs.promises.writeFile(file, JSON.stringify(data));
    return await use(file);
  } finally {
    await fs.promises.rm(dir, { recursive: true, force: true });
  }
}

/** A run, or a finding of it, with where an effie shows what it rendered. */
export type Placed<T> = T & { at?: string[] };

/**
 * Tells where an effie shows what each run rendered: FFS asks for each
 * source it shows, so a run's request URL says which places (layers and
 * backgrounds) it was for; one fn at one size can serve several. Also adds
 * a finding for an annie layer that ends before its annie's frames do,
 * leaving out frames that only copy the one before them (they get a finding
 * of their own) and going by the layer that plays the annie furthest.
 * `unreported` lists the places served here that no run reported for (it
 * failed, say), so which fn they show is unknown.
 */
export function placeReports(
  shown: ShownSource[],
  reports: FnReport[],
  baseUrl: string,
): { reports: Placed<FnReport>[]; unreported: string[] } {
  const origin = new URL(baseUrl).origin;
  const byUrl = new Map<string, ShownSource[]>();
  for (const place of shown) {
    // FFS would fail to fetch it; that error says more than a finding.
    if (!URL.canParse(place.source, baseUrl)) continue;
    const url = new URL(place.source, baseUrl);
    if (url.origin !== origin) continue;
    // As the request asks for it: path and query, even an empty one.
    url.hash = "";
    url.username = "";
    url.password = "";
    const key = url.href.slice(origin.length);
    byUrl.set(key, [...(byUrl.get(key) ?? []), place]);
  }
  const placed = reports.map((run): Placed<FnReport> => {
    const places = run.url === undefined ? undefined : byUrl.get(run.url);
    if (places === undefined) return run;
    const at = places.map((place) => place.at);
    const findings: Placed<Finding>[] = run.findings.map((finding) => ({
      ...finding,
      at,
    }));
    let furthest: { at: string; playedFrames: number } | undefined;
    for (const { at, playedFrames } of places) {
      if (playedFrames === undefined) continue;
      if (!furthest || playedFrames > furthest.playedFrames) {
        furthest = { at, playedFrames };
      }
    }
    if (run.kind === "annie" && run.frames !== undefined && furthest) {
      const { at, playedFrames } = furthest;
      const repeats = run.repeats ?? 0;
      const made = run.frames - repeats;
      if (made > playedFrames) {
        const copies =
          repeats === 0
            ? ""
            : ` (not counting the ${repeats} ${repeats === 1 ? "copy" : "copies"} at its end)`;
        findings.push(
          warning(
            `${at} ends after frame ${playedFrames} of the annie's ${made}${copies}, so ${made - playedFrames} never show`,
          ),
        );
      }
    }
    return { ...run, at, findings };
  });
  const urls = new Set(reports.map((run) => run.url));
  const unreported = [...byUrl]
    .filter(([url]) => !urls.has(url))
    .flatMap(([, places]) => places.map((place) => place.at));
  return { reports: placed, unreported };
}

/**
 * The findings of each fn at each size, from all of its runs: an effie can
 * use one fn in several places, with different props. A finding that only
 * some of those runs got starts with the places they were for. When some
 * places' runs never reported (`unreported`), whether a finding holds for
 * all of a fn's places can't be told, so every placed finding names its places.
 */
export function groupReports(
  reports: Placed<FnReport>[],
  unreported: string[] = [],
): Map<string, Finding[]> {
  type Merged = Placed<Finding> & { runs: number };
  const groups = new Map<string, { runs: number; findings: Merged[] }>();
  // Runs report as they finish, which differs from render to render.
  reports = reports.toSorted(
    (a, b) =>
      compare(a.kind, b.kind) ||
      compare(a.id, b.id) ||
      a.width - b.width ||
      a.height - b.height,
  );
  for (const { kind, id, width, height, findings } of reports) {
    const fn = `${kind} '${id}' at ${width}×${height}`;
    const group = groups.get(fn) ?? { runs: 0, findings: [] };
    groups.set(fn, group);
    group.runs++;
    // A run that repeats a finding (a text in two renders) counts once.
    const counted = new Set<Merged>();
    for (const finding of findings as Placed<Finding>[]) {
      let same = group.findings.find(
        (f) => f.severity === finding.severity && f.message === finding.message,
      );
      if (!same) {
        same = { ...finding, runs: 0 };
        group.findings.push(same);
      } else if (same.at) {
        // Also found by a run no place asked for: it isn't about places.
        same.at = finding.at && [...new Set([...same.at, ...finding.at])];
      }
      if (!counted.has(same)) same.runs++;
      counted.add(same);
    }
  }
  const grouped = new Map<string, Finding[]>();
  for (const [fn, group] of groups) {
    const findings = group.findings
      .map(({ at, runs, ...finding }) => ({
        finding,
        at: at && (runs < group.runs || unreported.length > 0) ? at : [],
      }))
      .toSorted(
        (a, b) =>
          compare(a.finding.message, b.finding.message) ||
          compare(places(a.at), places(b.at)),
      )
      .map(({ finding, at }) =>
        at.length > 0
          ? { ...finding, message: `${places(at)}: ${finding.message}` }
          : finding,
      );
    grouped.set(fn, findings);
  }
  return grouped;
}

/** Names up to three places, and counts the rest. */
function places(at: string[]): string {
  const sorted = at.toSorted(compare);
  if (sorted.length <= 3) return sorted.join(", ");
  return `${sorted.slice(0, 3).join(", ")} and ${sorted.length - 3} more`;
}

// A fixed locale orders strings the same way on every machine, unlike
// localeCompare; numeric puts layers[2] before layers[10].
const collator = new Intl.Collator("en", { numeric: true });

/** Orders strings the same way on every machine, numbers by value. */
function compare(a: string, b: string): number {
  // The collator ties "a01" and "a1"; code units break the tie.
  return collator.compare(a, b) || (a < b ? -1 : a > b ? 1 : 0);
}

/** Prints what was found in `fn`, if anything; returns how many errors. */
function printFindings(fn: string, findings: Finding[]): number {
  if (findings.length === 0) return 0;
  const sorted = [
    ...findings.filter((f) => f.severity === "error"),
    ...findings.filter((f) => f.severity !== "error"),
  ];
  const lines = sorted.map(
    (f) =>
      `  ${f.severity.padEnd(7)}  ${f.message.replace(/\n/g, "\n           ")}`,
  );
  process.stderr.write(`${fn}:\n${lines.join("\n")}\n`);
  return findings.filter((f) => f.severity === "error").length;
}

async function errorDetail(response: Response): Promise<string> {
  try {
    const text = (await response.text()).trim();
    if (!text) return "";
    return `\n${text.slice(0, 500)}`;
  } catch {
    return "";
  }
}

/**
 * The arguments for the `ffs render` invocation behind an effie render.
 * Options are only passed when they change ffs's defaults.
 */
export function ffsRenderArgs(
  input: string,
  output: string,
  options: EffieRenderOptions = {},
): string[] {
  const args = ["render", input, output];
  if (options.scale !== undefined && options.scale !== 1) {
    args.push("--scale", String(options.scale));
  }
  if (options.skipValidation) args.push("--skip-validation");
  if (options.allowLocalFiles) args.push("--allow-local-files");
  return args;
}

/**
 * The project-local `ffs` bin — the same discovery the FFS sidecar in
 * `effing dev` uses. Keeps @effing/dev free of a hard dependency on
 * @effing/ffs (and its ffmpeg baggage).
 */
function resolveFfsBin(configDir: string): string {
  const ffsBin = path.resolve(configDir, "node_modules/.bin/ffs");
  if (!fs.existsSync(ffsBin)) {
    throw new Error(
      "Rendering an effie requires the @effing/ffs package — install it in " +
        "this project first (e.g. `pnpm add -D @effing/ffs`).",
    );
  }
  return ffsBin;
}

/** Render an effie (a URL or JSON file) by delegating to `ffs render`. */
async function renderEffie(
  ffsBin: string,
  configDir: string,
  input: string,
  output: string,
  options: EffieRenderOptions,
): Promise<void> {
  const env = { ...process.env };
  // Every source in the composition points at the ephemeral loopback server;
  // don't let FFS's SSRF protection (on when NODE_ENV=production) block them.
  env.FFS_ALLOW_PRIVATE_NETWORKS ??= "true";

  const child = spawn(ffsBin, ffsRenderArgs(input, output, options), {
    cwd: configDir,
    stdio: "inherit",
    env,
  });
  const code = await new Promise<number>((resolve, reject) => {
    child.on("error", reject);
    child.on("close", (c) => resolve(c ?? 1));
  });
  if (code !== 0) {
    throw new Error(`ffs render exited with code ${code}`);
  }
}
