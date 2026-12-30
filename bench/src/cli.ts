/**
 * Has agents build the briefs with a version of effing and scores what they
 * make: `bench run <name> --effing=0.53.1`, `bench compare <name> <name>`. See
 * README.md.
 */
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { briefs } from "../briefs/index.ts";
import { askAgent } from "./agent.ts";
import type { AgentRun } from "./agent.ts";
import type { Brief } from "./brief.ts";
import { check } from "./check.ts";
import type { Rendered } from "./check.ts";
import { ffmpegOf } from "./ffmpeg.ts";
import { serveFiles } from "./files.ts";
import { judgePrompt, readVerdict } from "./judge.ts";
import {
  closeProject,
  keepProject,
  makeTemplate,
  openProject,
  reopenProject,
} from "./project.ts";
import { report, reportDifference, valuesOf } from "./report.ts";
import type { Build } from "./report.ts";
import type { Builds, Check } from "./score.ts";

const HERE = dirname(fileURLToPath(import.meta.url));
const RUNS = resolve(HERE, "../runs");
const SCORES = resolve(HERE, "../scores");

const { values: options, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    effing: { type: "string" },
    model: { type: "string" },
    judge: { type: "string" },
    "without-guidance": { type: "boolean" },
    briefs: { type: "string" },
    reps: { type: "string", default: "1" },
    agents: { type: "string", default: "3" },
    "build-command": { type: "string" },
    "judge-command": { type: "string" },
  },
});
const [command, ...names] = positionals;
// They are names of folders and files here, and not paths to elsewhere
if (!names.every((name) => /^\w[\w.-]*$/.test(name))) {
  throw new Error(`Not a name: ${names.join(" ")}`);
}
// Has what still runs stopped, and what is temporary cleaned up
process.on("SIGINT", () => process.exit(130));
process.on("SIGTERM", () => process.exit(143));

function countOf(option: "reps" | "agents"): number {
  const count = Number(options[option]);
  if (Number.isInteger(count) && count > 0) return count;
  throw new Error(`--${option} must be 1 or more`);
}

const readJson = <T>(path: string) =>
  JSON.parse(readFileSync(path, "utf8")) as T;
const writeJson = (path: string, value: unknown) =>
  writeFileSync(path, JSON.stringify(value, null, 2) + "\n");

type Settings = {
  effing: string;
  model: string;
  judge: string;
  withoutGuidance: boolean;
};

/** One build of a brief, whose folder holds what is done of it. */
type Job = { brief: Brief; id: string; folder: string };

const SOLO =
  "Nobody can answer questions while you work, so decide what isn't said yourself, and finish it.";

async function run(name: string) {
  const folder = join(RUNS, name);
  const template = join(folder, "template");
  const reps = countOf("reps");
  const count = countOf("agents");
  const settings = settingsOf(folder, template);

  const ids = options.briefs?.split(",") ?? Object.keys(briefs);
  const jobs: Job[] = [];
  for (let rep = 1; rep <= reps; rep++) {
    for (const id of ids) {
      const brief = briefs[id];
      if (!brief) throw new Error(`There is no brief ${id}`);
      const job = { brief, id, folder: join(folder, id, String(rep)) };
      mkdirSync(job.folder, { recursive: true });
      jobs.push(job);
    }
  }

  const agents = limit(count);
  // A render takes every core, so more at once is hardly faster
  const renders = limit(1);
  const judges = limit(count);
  await Promise.all(
    jobs.map(async (job) => {
      const about = job.folder.slice(RUNS.length + 1);
      try {
        await agents(() => build(job, template, settings));
        await renders(() => measure(job, template));
        await judges(() => judge(job, settings));
        console.error(`${about} is done`);
      } catch (error) {
        // Left undone, so that running again picks it up
        console.error(`${about} failed: ${error}`);
        process.exitCode = 1;
      }
    }),
  );
  show(name);
}

/** What a run measures, which is settled when it is first started. */
function settingsOf(folder: string, template: string): Settings {
  const path = join(folder, "settings.json");
  const { effing, model, judge } = options;
  const withoutGuidance = options["without-guidance"];
  if (existsSync(path)) {
    const settings = readJson<Settings>(path);
    const asked = { effing, model, judge, withoutGuidance };
    for (const [name, value] of Object.entries(asked)) {
      const settled = settings[name as keyof Settings];
      if (value === undefined || value === settled) continue;
      throw new Error(`This run was started with ${name} ${settled}`);
    }
    return settings;
  }

  if (!effing) throw new Error("Which effing? Give --effing=0.53.1");
  const settings: Settings = {
    effing,
    model: model ?? "claude-sonnet-5-6",
    judge: judge ?? "claude-opus-5-6",
    withoutGuidance: withoutGuidance ?? false,
  };
  makeTemplate(template, effing, settings);
  writeJson(path, settings);
  return settings;
}

async function build(
  { brief, folder }: Job,
  template: string,
  settings: Settings,
) {
  if (existsSync(join(folder, "build.json"))) return;
  const project = openProject(template);
  try {
    const { said: _, ...spent } = await askAgent({
      folder: project,
      prompt: `${brief.prompt}\n\n${SOLO}`,
      model: settings.model,
      tools: ["Bash", "Read", "Write", "Edit", "Glob", "Grep"],
      log: join(folder, "build.log"),
      command: options["build-command"],
      minutes: 60,
    });
    keepProject(project, join(folder, "app"));
    writeJson(join(folder, "build.json"), spent);
  } finally {
    closeProject(project);
  }
}

type Checked = { checks: Check[]; rendered: Rendered[] };

async function measure({ brief, folder }: Job, template: string) {
  if (existsSync(join(folder, "checks.json"))) return;
  const project = reopenProject(template, join(folder, "app"));
  try {
    const ffmpeg = ffmpegOf(template);
    const server = await serveFiles(ffmpeg);
    try {
      const output = join(folder, "output");
      rmSync(output, { recursive: true, force: true });
      const checked = await check(brief, project, output, server, ffmpeg);
      writeJson(join(folder, "checks.json"), checked satisfies Checked);
    } finally {
      server.close();
    }
  } finally {
    closeProject(project);
  }
}

async function judge({ brief, folder }: Job, settings: Settings) {
  if (existsSync(join(folder, "verdict.json"))) return;
  const { rendered } = readJson<Checked>(join(folder, "checks.json"));
  let checks: Check[];
  if (rendered.length === 0) {
    checks = readVerdict(brief, [], "{}");
  } else {
    // A folder with nothing but the pictures, so that nothing tells whose they are
    const pictures = mkdtempSync(join(tmpdir(), "pictures-"));
    for (const { picture } of rendered) {
      cpSync(
        join(folder, "output", `sheet-${picture}`),
        join(pictures, picture),
      );
    }
    try {
      const { said } = await askAgent({
        folder: pictures,
        prompt: judgePrompt(brief, rendered),
        model: settings.judge,
        tools: ["Read"],
        log: join(folder, "verdict.log"),
        command: options["judge-command"],
        minutes: 20,
      });
      checks = readVerdict(brief, rendered, said);
    } finally {
      rmSync(pictures, { recursive: true, force: true });
    }
  }
  writeJson(join(folder, "verdict.json"), checks);
}

/** Lets `count` of what it's given run at once. */
function limit(count: number) {
  const waiting: (() => void)[] = [];
  let running = 0;
  return async <T>(work: () => Promise<T>): Promise<T> => {
    if (running < count) running++;
    else await new Promise<void>((resolve) => waiting.push(resolve));
    try {
      return await work();
    } finally {
      const next = waiting.shift();
      if (next) next();
      else running--;
    }
  };
}

/** Everything of a run that is done, and the names of what isn't. */
function buildsOf(name: string) {
  const folder = join(RUNS, name);
  if (!existsSync(folder)) throw new Error(`There is no run ${name}`);
  const undone: string[] = [];
  const builds: Record<string, Build[]> = {};
  for (const id of Object.keys(briefs)) {
    for (let rep = 1; existsSync(join(folder, id, String(rep))); rep++) {
      const path = (file: string) => join(folder, id, String(rep), file);
      if (!existsSync(path("verdict.json"))) {
        undone.push(`${id}/${rep}`);
        continue;
      }
      const { checks } = readJson<Checked>(path("checks.json"));
      (builds[id] ??= []).push({
        checks: [...checks, ...readJson<Check[]>(path("verdict.json"))],
        spent: readJson<Omit<AgentRun, "said">>(path("build.json")),
      });
    }
  }
  if (undone.length > 0) {
    console.error(
      `Not done in ${name}, and left out of the score: ${undone.join(", ")}`,
    );
  }
  return { builds, undone };
}

function show(name: string) {
  const { builds } = buildsOf(name);
  if (Object.keys(builds).length > 0) console.log(report(builds));
}

/** What is kept of a run in git. */
type Kept = Settings & { builds: Builds };

/** Keeps the values of a run under the name of a release. */
function keep(name: string, release: string) {
  const settings = readJson<Settings>(join(RUNS, name, "settings.json"));
  const { builds, undone } = buildsOf(name);
  if (undone.length > 0) throw new Error(`${name} isn't done`);
  mkdirSync(SCORES, { recursive: true });
  writeJson(join(SCORES, `${release}.json`), {
    ...settings,
    builds: valuesOf(builds),
  } satisfies Kept);
}

/** The values of a run, or those that were kept of a release. */
function valuesFrom(name: string): Builds {
  const kept = join(SCORES, `${name}.json`);
  return existsSync(kept)
    ? readJson<Kept>(kept).builds
    : valuesOf(buildsOf(name).builds);
}

if (command === "run" && names[0]) await run(names[0]);
else if (command === "show" && names[0]) show(names[0]);
else if (command === "keep" && names[0] && names[1]) keep(names[0], names[1]);
else if (command === "compare" && names[0] && names[1]) {
  console.log(reportDifference(valuesFrom(names[0]), valuesFrom(names[1])));
} else {
  console.error(
    "bench run <name>, bench show <name>, bench keep <name> <release> or bench compare <a> <b>",
  );
  process.exitCode = 1;
}
