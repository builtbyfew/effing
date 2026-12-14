import {
  createServer as createViteServer,
  createServerModuleRunner,
} from "vite";
import { initFnRuntime } from "@effing/fn";
import type { FnKind } from "@effing/fn";
import { createFlatUrlBuilder } from "@effing/fn/server";
import { check, claimStrayError } from "../check/run";
import type { CheckRequest, CheckResponse } from "../check/run";
import type { Finding } from "../check/findings";
import { loadConfig } from "../config/load";
import { DEFAULT_DEV, DEFAULT_RESOLUTIONS } from "../config/schema";
import type { Resolution } from "../config/schema";
import { FN_KINDS, resolveFns } from "../fns";
import { createFnLoader } from "../server/dev/fn-loader";
import { fnViteConfig } from "../server/dev/host";
import { resolveBaseUrl } from "./base-url";
import { applyDotenv, ensureSecretKey } from "./env";
import { parseProps } from "./props";

export type CheckOptions = {
  config?: string;
  props?: string;
  variant?: string;
  resolution?: string;
  json?: boolean;
};

type Fn = { kind: FnKind; id: string; named: boolean };

/** One preview of a fn at one size, and what checking it found. */
export type CheckedPreview = {
  preview: string;
  resolution: Resolution;
  findings: Finding[];
  duration?: number;
};

export type CheckedFn = { kind: FnKind; id: string; checks: CheckedPreview[] };

/** How many checks (a fn at one size) run at once. */
const CONCURRENCY = 4;

/**
 * `effing check [fn...]`: runs each fn with `default` (its previewProps) and
 * every preview variant, at every `dev.resolutions` size, and reports what
 * the renders get wrong. Returns whether anything was an error.
 */
export async function runCheck(
  names: string[],
  options: CheckOptions = {},
): Promise<boolean> {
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

  // With --json, stdout carries the report alone: whatever the project's
  // code logs, its config included, goes to stderr.
  const stdoutWrite = process.stdout.write.bind(process.stdout);
  if (options.json) {
    process.stdout.write = process.stderr.write.bind(
      process.stderr,
    ) as typeof process.stdout.write;
  }
  const cwd = process.cwd();
  const { config, configDir } = await loadConfig(cwd, options.config);
  applyDotenv(configDir);
  const { secretKey } = ensureSecretKey();

  const resolutions = pickResolutions(
    config.dev?.resolutions,
    options.resolution,
  );
  const resolved = await resolveFns(configDir, config);
  const fns = pickFns(resolved, names);
  if (props !== undefined && fns.length !== 1) {
    throw new Error("--props needs exactly one fn to check.");
  }

  // Fns run in this process, loaded through Vite as the dev server loads
  // them, but with no server: a check only needs to run them.
  const viteConfig = fnViteConfig(configDir);
  const vite = await createViteServer({
    ...viteConfig,
    // Nothing changes while a check runs.
    server: { ...viteConfig.server, watch: null },
  });
  const runner = createServerModuleRunner(vite.environments.ssr);
  // Fns run on this thread, so an error one raises without waiting for it
  // would end the process. Its check reports it instead.
  const onStray = (err: unknown) => {
    if (claimStrayError(err)) return;
    // Raised outside any running check: report it and fail, as Node would,
    // but still print the report.
    process.exitCode = 1;
    process.stderr.write(
      `error outside any fn's check: ${err instanceof Error ? (err.stack ?? err.message) : String(err)}\n`,
    );
  };
  process.on("unhandledRejection", onStray);
  process.on("uncaughtException", onStray);

  let checked: CheckedFn[];
  try {
    // Fn URLs (an effie's layers) point where `effing dev` would serve
    // them; a check doesn't fetch them itself.
    const host = config.dev?.host ?? DEFAULT_DEV.host;
    const port = config.dev?.port ?? DEFAULT_DEV.port;
    const base = resolveBaseUrl(process.env.BASE_URL, host, port);
    if (base.defaulted) process.env.BASE_URL = base.baseUrl;
    initFnRuntime({
      moduleLoader: createFnLoader(runner, () => resolved),
      urlBuilder: createFlatUrlBuilder({ baseUrl: base.baseUrl, secretKey }),
    });
    if (!options.json) {
      process.stderr.write(
        `checking ${fns.length} fn${fns.length === 1 ? "" : "s"}\n`,
      );
    }
    const request: Omit<CheckRequest, "width" | "height"> = {
      previews:
        options.variant === undefined ? "all" : { variant: options.variant },
      props,
    };
    // Every fn at every size. Drawing takes turns on this thread, but a few
    // run at once so that fns waiting on a fetch overlap their waits.
    const jobs = fns.flatMap((fn) =>
      resolutions.map((resolution) => ({ fn, resolution })),
    );
    const responses = await mapLimit(jobs, CONCURRENCY, ({ fn, resolution }) =>
      check(fn.kind, fn.id, {
        ...request,
        width: resolution.width,
        height: resolution.height,
      }).catch((err: unknown) =>
        err instanceof Error ? err : new Error(String(err)),
      ),
    );
    const perFn = resolutions.length;
    checked = fns.map((fn, i) =>
      collectChecks(
        fn,
        resolutions,
        responses.slice(i * perFn, (i + 1) * perFn),
        request,
        options.variant,
      ),
    );
  } finally {
    // Let a rejection raised just before this come in (see check/run.ts).
    await new Promise((resolve) => setImmediate(resolve));
    process.off("unhandledRejection", onStray);
    process.off("uncaughtException", onStray);
    await Promise.allSettled([runner.close(), vite.close()]);
    // As in `effing render`: time-box the process should a handle linger.
    setTimeout(() => process.exit(process.exitCode ?? 0), 2000).unref();
  }

  // Asked for one variant across the project: fns without it are skipped.
  const relevant = checked.filter((fn) => fn.checks.length > 0);
  if (relevant.length === 0) {
    throw new Error(`No fn has a preview variant '${options.variant}'.`);
  }
  stdoutWrite(
    options.json
      ? `${JSON.stringify(report(relevant), null, 2)}\n`
      : format(relevant),
  );
  return relevant.some((fn) =>
    fn.checks.some((c) => c.findings.some((f) => f.severity === "error")),
  );
}

/** One fn's checks, from its responses at each size (in `resolutions` order). */
function collectChecks(
  fn: Fn,
  resolutions: Resolution[],
  responses: (CheckResponse | Error)[],
  request: Omit<CheckRequest, "width" | "height">,
  variant: string | undefined,
): CheckedFn {
  const checks: CheckedPreview[] = [];
  for (const [i, resolution] of resolutions.entries()) {
    const response = responses[i]!;
    if (response instanceof Error) {
      checks.push({
        preview: request.props ? "props" : (variant ?? "all previews"),
        resolution,
        findings: [
          { severity: "error", message: `check failed: ${response.message}` },
        ],
      });
      continue;
    }
    if (
      variant !== undefined &&
      !response.variants.includes(variant) &&
      // A fn that failed to load reports that instead.
      response.results.length === 0
    ) {
      // Named on the command line: say it's missing. Otherwise skip the fn.
      if (!fn.named) return { kind: fn.kind, id: fn.id, checks };
      const available = response.variants.length
        ? `Available: ${response.variants.join(", ")}.`
        : "It declares no previewVariants.";
      throw new Error(
        `${fn.kind} '${fn.id}' has no preview variant '${variant}'. ${available}`,
      );
    }
    for (const result of response.results) {
      checks.push({ ...result, resolution });
    }
  }
  return { kind: fn.kind, id: fn.id, checks };
}

/**
 * The fns to check: all of them, or those named as `id` or `kind/id` (an id
 * alone matches it in every kind).
 */
export function pickFns(
  fns: Record<FnKind, { id: string }[]>,
  names: string[],
): Fn[] {
  const all = FN_KINDS.flatMap((kind) =>
    fns[kind].map(({ id }) => ({ kind, id })),
  );
  if (names.length === 0) {
    if (all.length === 0) throw new Error("This project has no fns.");
    return all.map((fn) => ({ ...fn, named: false }));
  }
  const picked: Fn[] = [];
  for (const name of names) {
    const slash = name.indexOf("/");
    const kind = slash === -1 ? undefined : name.slice(0, slash);
    const id = slash === -1 ? name : name.slice(slash + 1);
    const matches = all.filter(
      (fn) => fn.id === id && (kind === undefined || fn.kind === kind),
    );
    if (matches.length === 0) {
      throw new Error(
        `No fn '${name}'. Name one as <id> or <kind>/<id>, e.g. ${all[0] ? `${all[0].id} or ${all[0].kind}/${all[0].id}` : "image/cover"}.`,
      );
    }
    for (const match of matches) {
      if (!picked.some((p) => p.kind === match.kind && p.id === match.id)) {
        picked.push({ ...match, named: true });
      }
    }
  }
  return picked;
}

/** Every `dev.resolutions` preset, or the one `--resolution` names. */
export function pickResolutions(
  resolutions: Resolution[] | undefined,
  label: string | undefined,
): Resolution[] {
  const presets = resolutions?.length ? resolutions : DEFAULT_RESOLUTIONS;
  if (label === undefined) return presets;
  const preset = presets.find((r) => r.label === label);
  if (!preset) {
    throw new Error(
      `Unknown resolution '${label}'. Available: ${presets.map((r) => r.label).join(", ")}.`,
    );
  }
  return [preset];
}

/**
 * The human-readable report: each fn, then its findings like a linter's. A
 * finding repeated across previews and sizes is listed once, with where.
 */
export function format(fns: CheckedFn[]): string {
  const lines: string[] = [];
  let errors = 0;
  let warnings = 0;
  let failing = 0;
  for (const fn of fns) {
    const grouped = new Map<
      string,
      { finding: Finding; previews: string[]; sizes: string[]; pairs: string[] }
    >();
    for (const check of fn.checks) {
      for (const finding of check.findings) {
        const key = `${finding.severity}\0${finding.message}`;
        const group = grouped.get(key) ?? {
          finding,
          previews: [],
          sizes: [],
          pairs: [],
        };
        if (!group.previews.includes(check.preview)) {
          group.previews.push(check.preview);
        }
        if (!group.sizes.includes(check.resolution.label)) {
          group.sizes.push(check.resolution.label);
        }
        const pair = `${check.preview} · ${check.resolution.label}`;
        if (!group.pairs.includes(pair)) group.pairs.push(pair);
        grouped.set(key, group);
      }
    }
    const durations = [
      ...new Set(
        fn.checks.flatMap((c) =>
          c.duration === undefined ? [] : [c.duration],
        ),
      ),
    ].sort((a, b) => a - b);
    const length =
      durations.length === 0
        ? ""
        : durations.length === 1
          ? `  ${durations[0]}s`
          : `  ${durations[0]}–${durations.at(-1)}s`;
    lines.push(
      `${fn.id}  ${fn.kind}${length}${grouped.size === 0 ? "  ok" : ""}`,
    );
    if (grouped.size > 0) failing++;
    const entries = [...grouped.values()].map((group) => ({
      finding: group.finding,
      // Every preview at every size: say so in one go.
      where:
        group.pairs.length === group.previews.length * group.sizes.length
          ? `${group.previews.join(", ")} · ${group.sizes.join(", ")}`
          : group.pairs.join(", "),
    }));
    const width = Math.max(0, ...entries.map((e) => e.where.length));
    for (const { finding, where } of entries) {
      if (finding.severity === "error") errors++;
      else warnings++;
      lines.push(
        `  ${where.padEnd(width)}  ${finding.severity.padEnd(7)}  ${finding.message.replace(/\n/g, "\n    ")}`,
      );
    }
  }
  lines.push(
    `${count(errors, "error")}, ${count(warnings, "warning")} in ${failing} of ${count(fns.length, "fn")}`,
  );
  return `${lines.join("\n")}\n`;
}

/** The `--json` report. */
export function report(fns: CheckedFn[]) {
  const all = fns.flatMap((fn) => fn.checks.flatMap((c) => c.findings));
  return {
    errors: all.filter((f) => f.severity === "error").length,
    warnings: all.filter((f) => f.severity === "warning").length,
    fns,
  };
}

function count(n: number, noun: string): string {
  return `${n} ${noun}${n === 1 ? "" : "s"}`;
}

async function mapLimit<T, R>(
  items: T[],
  limit: number,
  fn: (item: T) => Promise<R>,
): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let next = 0;
  const workers = Array.from(
    { length: Math.min(limit, items.length) },
    async () => {
      while (next < items.length) {
        const i = next++;
        results[i] = await fn(items[i]!);
      }
    },
  );
  await Promise.all(workers);
  return results;
}
