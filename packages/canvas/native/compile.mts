/**
 * Compiles the addon: `pnpm compile [--release] [--target=…]`.
 *
 * What it is made from besides `src` is fetched into `third-party` first: the
 * source of Takumi, with the changes in `patches`, and Skia's headers and
 * compiled library. All of it is pinned here, and only fetched again when a
 * pin or a patch is another one. See README.md.
 */
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";
import { parseArgs } from "node:util";

const TAKUMI = {
  repository: "https://github.com/kane50613/takumi",
  commit: "586130004635cd36614587c76b9a1539b56037e3",
  files: ["/Cargo.toml", "/LICENSE*", "/takumi-core/"],
};

/** The Skia that @napi-rs/canvas is built with, as it publishes it. */
const SKIA = {
  repository: "https://github.com/google/skia",
  commit: "37e919d8669ebe4a8912dcef03db14b9b55f70c7",
  files: ["/LICENSE", "/include/", "/modules/skcms/"],
  release:
    "https://github.com/Brooooooklyn/canvas/releases/download/skia-37e919d8-366c8569",
};

interface Target {
  /** The oldest glibc that it is to run on. */
  glibc?: string;
  /**
   * The oldest macOS. Compiled by Zig, the addon shares a few things with the
   * C++ library of the system, and the one of macOS 11 is too old for that.
   */
  macos?: string;
  library: string;
  sha256: string;
}

const TARGETS: Record<string, Target> = {
  "x86_64-unknown-linux-gnu": {
    glibc: "2.28",
    library: "libskia-linux-x64-gnu.a",
    sha256: "6570096da24b2bde153f240dc246b04ac950cdb905898769f09304658a967528",
  },
  "x86_64-unknown-linux-musl": {
    library: "libskia-linux-x64-musl.a",
    sha256: "1c82a87f9dab73c1d0e9e128e83c45318fe2481ec357df83a207def68d6cae03",
  },
  "aarch64-unknown-linux-gnu": {
    glibc: "2.28",
    library: "libskia-linux-aarch64-gnu.a",
    sha256: "3c207b3eac4c526f27fb5bbeb48febb633339fd46781dafa9a029c73059f4c7c",
  },
  "aarch64-unknown-linux-musl": {
    library: "libskia-linux-aarch64-musl.a",
    sha256: "e69d49fca2cb936bd9b8eb04b5ad06384d1bb63c89c186c5cd507749d5c31669",
  },
  "aarch64-apple-darwin": {
    macos: "12.0",
    library: "libskia-darwin-aarch64.a",
    sha256: "6e18654cf71c7c25d080f5c829b15faf96522938ef09f7f9ebc67a2428c15549",
  },
};

const HERE = import.meta.dirname;

const { values: options } = parseArgs({
  options: {
    release: { type: "boolean", default: false },
    target: { type: "string", default: hostTarget() },
  },
});
const target = TARGETS[options.target];
if (!target) {
  const targets = Object.keys(TARGETS).join(", ");
  throw new Error(`There is no target ${options.target}, only ${targets}`);
}

await fetchTakumi();
await fetchSkiaHeaders();
await fetchSkiaLibrary(options.target, target);
compile(options.target, target, options.release);

async function fetchTakumi() {
  const patches = readdirSync(join(HERE, "patches"))
    .filter((name) => name.endsWith(".patch"))
    .sort()
    .map((name) => join(HERE, "patches", name));
  const hashes = patches.map((patch) => sha256(readFileSync(patch)));

  await once("takumi", { ...TAKUMI, hashes }, (folder) => {
    checkOut(TAKUMI, folder);
    run("git", ["apply", ...patches], folder);
  });
}

async function fetchSkiaHeaders() {
  await once("skia", SKIA, (folder) => checkOut(SKIA, folder));
}

async function fetchSkiaLibrary(
  name: string,
  { library, sha256: pin }: Target,
) {
  const url = `${SKIA.release}/${library}`;
  await once(`skia-library/${name}`, { url, pin }, async (folder) => {
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`Can't get ${library}: ${response.status}`);
    }
    const file = Buffer.from(await response.arrayBuffer());
    if (sha256(file) !== pin) {
      throw new Error(`${library} isn't the file that is pinned`);
    }
    writeFileSync(join(folder, "libskia.a"), file);
  });
}

function compile(name: string, { glibc, macos }: Target, release: boolean) {
  const args = ["build", "--platform"];
  if (release) args.push("--release");
  // Zig's compiler knows every Linux, and macOS for those without a Mac, and it
  // has libc++, the C++ library that this Skia was compiled with.
  if (!macos || process.platform !== "darwin") args.push("--cross-compile");
  if (macos) process.env.MACOSX_DEPLOYMENT_TARGET = macos;
  args.push("--target", glibc ? `${name}.${glibc}` : name);
  run("napi", args, HERE);
}

/** Fills a folder of `third-party`, unless it is of these pins already. */
async function once(
  name: string,
  pins: object,
  fill: (folder: string) => void | Promise<void>,
) {
  const folder = join(HERE, "third-party", name);
  const stamp = join(folder, "pins.json");
  const version = JSON.stringify(pins, null, 2);
  if (existsSync(stamp) && readFileSync(stamp, "utf8") === version) return;

  rmSync(folder, { recursive: true, force: true });
  mkdirSync(folder, { recursive: true });
  await fill(folder);
  writeFileSync(stamp, version);
}

/** Gets those files of a repository as they are in one commit. */
function checkOut(
  source: { repository: string; commit: string; files: string[] },
  folder: string,
) {
  const git = (...args: string[]) => run("git", args, folder);
  git("init", "--quiet");
  git("remote", "add", "origin", source.repository);
  git("sparse-checkout", "set", "--no-cone", ...source.files);
  git(
    "fetch",
    "--quiet",
    "--depth=1",
    "--filter=blob:none",
    "origin",
    source.commit,
  );
  git("-c", "advice.detachedHead=false", "checkout", "--quiet", source.commit);
}

function run(command: string, args: string[], folder: string) {
  execFileSync(command, args, { cwd: folder, stdio: "inherit" });
}

function sha256(data: Buffer): string {
  return createHash("sha256").update(data).digest("hex");
}

function hostTarget(): string {
  const cpu = process.arch === "arm64" ? "aarch64" : "x86_64";
  if (process.platform === "darwin") return `${cpu}-apple-darwin`;
  const { header } = process.report.getReport() as {
    header: { glibcVersionRuntime?: string };
  };
  return `${cpu}-unknown-linux-${header.glibcVersionRuntime ? "gnu" : "musl"}`;
}
