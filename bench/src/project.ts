import { execFileSync } from "node:child_process";
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { basename, join, resolve } from "node:path";

const run = (command: string, args: string[], cwd: string) =>
  execFileSync(command, args, { cwd, stdio: ["ignore", "ignore", "inherit"] });

/**
 * Makes a new project with a version of effing, as a user would: a release
 * from npm, or the packages of a checkout, which must be built.
 */
export function makeTemplate(
  template: string,
  effing: string,
  { withoutGuidance }: { withoutGuidance: boolean },
) {
  const parent = resolve(template, "..");
  mkdirSync(parent, { recursive: true });
  // One that wasn't finished
  rmSync(template, { recursive: true, force: true });
  const isRelease = /^\d+\.\d+\.\d+/.test(effing);
  if (isRelease) {
    run(
      "npx",
      ["--yes", `@effing/create@${effing}`, basename(template)],
      parent,
    );
  } else {
    if (!existsSync(join(effing, "packages"))) {
      throw new Error(`${effing} isn't a version or a checkout of effing`);
    }
    const create = join(resolve(effing), "packages/create/dist/index.js");
    run("node", [create, basename(template)], parent);
  }

  // Exactly this version: the starter takes later patches too
  const packed = isRelease ? undefined : pack(resolve(effing), template);
  const path = join(template, "package.json");
  const json = JSON.parse(readFileSync(path, "utf8")) as Record<
    string,
    Record<string, string>
  >;
  for (const field of ["dependencies", "devDependencies"]) {
    for (const name of Object.keys(json[field] ?? {})) {
      if (!name.startsWith("@effing/")) continue;
      json[field]![name] = packed ? packed[name]! : effing;
    }
  }
  if (packed) json.overrides = packed;
  writeFileSync(path, JSON.stringify(json, null, 2) + "\n");

  if (withoutGuidance) {
    for (const name of ["AGENTS.md", "CLAUDE.md", "GUIDE.md"]) {
      rmSync(join(template, name), { force: true });
    }
    for (const kind of ["images", "annies", "effies"]) {
      const folder = join(template, "app", kind);
      rmSync(folder, { recursive: true, force: true });
      mkdirSync(folder, { recursive: true });
    }
  }
  install(template);
}

const install = (project: string) =>
  run("npm", ["install", "--no-audit", "--no-fund"], project);

/** Where a project has the packages of a checkout. */
const PACKED = "packages";

/**
 * Packs the packages of a checkout into a project and gives their files by
 * name. The addon of the canvas isn't one of them: that is the published one.
 */
function pack(checkout: string, project: string): Record<string, string> {
  const folder = join(project, PACKED);
  mkdirSync(folder, { recursive: true });
  const packages: Record<string, string> = {};
  for (const directory of readdirSync(join(checkout, "packages"))) {
    const path = join(checkout, "packages", directory);
    if (!existsSync(join(path, "package.json"))) continue;
    const { name, version } = JSON.parse(
      readFileSync(join(path, "package.json"), "utf8"),
    ) as { name: string; version: string };
    if (!name.startsWith("@effing/")) continue;
    run("pnpm", ["pack", "--pack-destination", folder], path);
    const file = `${name.slice(1).replace("/", "-")}-${version}.tgz`;
    packages[name] = `file:${PACKED}/${file}`;
  }
  return packages;
}

const copy = (from: string, to: string) =>
  cpSync(from, to, { recursive: true, verbatimSymlinks: true });

const opened = new Set<string>();
process.on("exit", () => opened.forEach(closeProject));

/**
 * Copies a template to a folder of its own outside of the repository, from
 * where an agent can't easily find the briefs or what others made of them.
 */
export function openProject(template: string): string {
  const project = join(mkdtempSync(join(tmpdir(), "effing-")), "my-videos");
  opened.add(project);
  copy(template, project);
  return project;
}

/** What of a project isn't kept, as the template has it. */
const NOT_KEPT = ["node_modules", PACKED];

export function keepProject(project: string, folder: string) {
  const left = NOT_KEPT.map((name) => join(project, name));
  rmSync(folder, { recursive: true, force: true });
  cpSync(project, folder, {
    recursive: true,
    filter: (path) => !left.includes(path),
  });
}

/** Opens a project that was kept, with the packages that it needs. */
export function reopenProject(template: string, kept: string): string {
  const project = openProject(kept);
  for (const name of NOT_KEPT) {
    if (existsSync(join(template, name))) {
      copy(join(template, name), join(project, name));
    }
  }
  const [before, after] = [template, project].map((folder) =>
    readFileSync(join(folder, "package.json"), "utf8"),
  );
  if (before !== after) install(project);
  return project;
}

export function closeProject(project: string) {
  opened.delete(project);
  rmSync(resolve(project, ".."), { recursive: true, force: true });
}
