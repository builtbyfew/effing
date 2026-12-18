import { spawn } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, describe, expect, test, vi } from "vitest";
import type { FnReport } from "../../check/report";
import { startDevServer, type DevServer } from "./host";

// Starts real dev servers on throwaway projects, so it needs @effing/dev
// built (the preview app, the app worker and the CLI live in dist/), as in CI.

const CLI = fileURLToPath(
  new URL("../../../dist/cli/index.js", import.meta.url),
);

const schema = `export const propsSchema = {
  safeParse: () => ({ success: true }),
  parse: (value: unknown) => value,
};
export const previewProps = {};
`;

// Transforms one prop and defaults another, as zod's .transform() and
// .default() would, so the fns' output shows whether they got parsed props.
const parsingSchema = `type Props = { label?: string; size?: number };
const parse = (value: Props) => ({
  ...value,
  label: String(value.label).toUpperCase(),
  size: value.size ?? 10,
});
export const propsSchema = {
  safeParse: (value: Props) => ({ success: true, data: parse(value) }),
  parse,
};
export const previewProps = { label: "preview" };
`;
const PARSED = { label: "PREVIEW", size: 10 };
// imageResponse only checks the magic bytes, so the props follow them.
const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

// The color fns wait a little before answering, so that requests made together
// overlap.
const FILES: Record<string, string> = {
  "tsconfig.json": `{ "compilerOptions": { "jsx": "react-jsx" } }\n`,
  "shared.ts": `export const COLOR = "red";\n`,
  "annies/color.fn.tsx": `${schema}
import { threadId } from "node:worker_threads";
import { COLOR } from "../shared";
export async function* runner() {
  await new Promise((resolve) => setTimeout(resolve, 50));
  yield Buffer.from(JSON.stringify({ color: COLOR, thread: threadId }));
}
`,
  "effies/color.fn.tsx": `${schema}
import { threadId } from "node:worker_threads";
import { COLOR } from "../shared";
export async function runner() {
  await new Promise((resolve) => setTimeout(resolve, 50));
  return { color: COLOR, thread: threadId, baseUrl: process.env.BASE_URL };
}
`,
  "annies/props.fn.tsx": `${parsingSchema}
export async function* runner({ props }: { props: object }) {
  yield Buffer.from(JSON.stringify(props));
}
`,
  "images/props.fn.tsx": `${parsingSchema}
export async function runner({ props }: { props: object }) {
  return Buffer.concat([
    Buffer.from(${JSON.stringify(PNG_SIGNATURE)}),
    Buffer.from(JSON.stringify(props)),
  ]);
}
`,
  "effies/props.fn.tsx": `${parsingSchema}
export async function runner({ props }: { props: object }) {
  return props;
}
`,
};

type Rendered = { color: string; thread: number; baseUrl?: string };

function writeProject(files: Record<string, string>): string {
  // realpath: on macOS the temp dir is behind a symlink, and the watcher
  // reports real paths.
  const dir = fs.realpathSync(
    fs.mkdtempSync(path.join(os.tmpdir(), "effing-host-")),
  );
  for (const [file, source] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(dir, file)), { recursive: true });
    fs.writeFileSync(path.join(dir, file), source);
  }
  return dir;
}

/** A dev server with `workers` on a throwaway project, for one describe. */
function useProject(workers: number) {
  let dir: string;
  let server: DevServer;
  let base: string;
  // What the runs report: every run does, as `effing render` asks for.
  const reports: FnReport[] = [];

  beforeAll(async () => {
    dir = writeProject(FILES);
    vi.stubEnv("SECRET_KEY", "host-test-secret");
    server = await startDevServer({
      configDir: dir,
      config: {
        project: "host-test",
        images: "images/*.fn.tsx",
        annies: "annies/*.fn.tsx",
        effies: "effies/*.fn.tsx",
        dev: { workers },
      },
      host: "127.0.0.1",
      port: 4987,
      report: (report) => reports.push(report),
    });
    base = `http://127.0.0.1:${server.port}`;
    vi.stubEnv("BASE_URL", base);
  }, 30_000);

  afterAll(async () => {
    await server?.close();
    vi.unstubAllEnvs();
    fs.rmSync(dir, { recursive: true, force: true });
  });

  // The fns answer with JSON: `T` is its shape, `Rendered` for the color fns.

  /** The annie's only frame. */
  const annie = async <T = Rendered>(id = "color"): Promise<T> => {
    const response = await fetch(`${base}/preview/annie/${id}.tar?w=10&h=10`);
    expect(response.status).toBe(200);
    const tar = Buffer.from(await response.arrayBuffer());
    const size = parseInt(tar.subarray(124, 136).toString(), 8);
    return JSON.parse(tar.subarray(512, 512 + size).toString()) as T;
  };

  const effie = async <T = Rendered>(id = "color"): Promise<T> => {
    const response = await fetch(`${base}/preview/effie/${id}.json?w=10&h=10`);
    expect(response.status).toBe(200);
    return (await response.json()) as T;
  };

  /** What follows the image's PNG signature. */
  const image = async <T>(id: string): Promise<T> => {
    const response = await fetch(`${base}/preview/image/${id}.bytes?w=10&h=10`);
    expect(response.status).toBe(200);
    const bytes = Buffer.from(await response.arrayBuffer());
    return JSON.parse(bytes.subarray(PNG_SIGNATURE.length).toString()) as T;
  };

  // Requested together, so with workers they go to different ones: the
  // second finds the first worker busy.
  const both = async (): Promise<[Rendered, Rendered]> => {
    const [a, e] = await Promise.all([annie(), effie()]);
    if (workers > 0) expect(a.thread).not.toBe(e.thread);
    return [a, e];
  };

  const editShared = async (color: string) => {
    // Vite's watcher (chokidar) drops a change to a path that comes within
    // 50ms of the previous one, and Linux reports edits fast enough for the
    // previous test's edit to be that close.
    await new Promise((resolve) => setTimeout(resolve, 200));
    fs.writeFileSync(
      path.join(dir, "shared.ts"),
      `export const COLOR = "${color}";\n`,
    );
  };

  /** What the runs reported since the last call. */
  const reported = async () => {
    await server.reported();
    return reports.splice(0);
  };

  return { base: () => base, annie, effie, image, both, editShared, reported };
}

// Longer than the polls below; the first render also spawns the workers and
// transforms every module cold.
describe.each([2, 0])(
  "startDevServer with workers: %i",
  { timeout: 20_000 },
  (workers) => {
    const project = useProject(workers);

    if (workers > 0) {
      test("serves concurrent requests on different workers", async () => {
        const [a, e] = await project.both();
        expect([a.color, e.color]).toEqual(["red", "red"]);
        expect(a.thread).not.toBe(0);
        expect(e.thread).not.toBe(0);
      });
    }

    test("reports each run with the request it served", async () => {
      await project.reported();
      await project.annie();
      await project.image("props");
      expect(await project.reported()).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            kind: "annie",
            id: "color",
            url: "/preview/annie/color.tar?w=10&h=10",
            frames: 1,
          }),
          expect.objectContaining({
            kind: "image",
            id: "props",
            url: "/preview/image/props.bytes?w=10&h=10",
          }),
        ]),
      );
    });

    test("renders previews with the parsed props", async () => {
      // As the signed URLs, and so the final video, render them.
      type Parsed = typeof PARSED;
      expect.soft(await project.annie<Parsed>("props")).toEqual(PARSED);
      expect.soft(await project.image<Parsed>("props")).toEqual(PARSED);
      expect.soft(await project.effie<Parsed>("props")).toEqual(PARSED);
      // The effie page renders the effie in its loader, whose data React
      // Router's single fetch serves (turbo-stream encoded) at `.data`.
      const page = await fetch(
        `${project.base()}/preview/effie/props.data?w=10&h=10`,
      );
      expect(page.status).toBe(200);
      expect.soft(await page.text()).toContain(`"${PARSED.label}"`);
    });

    test("sees env vars set after the server started", async () => {
      // As `effing render` sets BASE_URL once the server is listening.
      const base = project.base();
      await project.effie(); // a worker is running, if any
      process.env.BASE_URL = `${base}/changed`;
      try {
        expect((await project.effie()).baseUrl).toBe(`${base}/changed`);
      } finally {
        process.env.BASE_URL = base;
      }
    });

    test("picks up an edit to an imported module", async () => {
      await project.editShared("blue");
      // With workers, a lone request goes to the first worker, which fetches
      // the edited module first; the second worker must not keep its old copy.
      await expect
        .poll(async () => (await project.annie()).color, { timeout: 10_000 })
        .toBe("blue");
      const [a, e] = await project.both();
      expect([a.color, e.color]).toEqual(["blue", "blue"]);

      await project.editShared("green");
      await expect
        .poll(async () => (await project.effie()).color, { timeout: 10_000 })
        .toBe("green");
      const [a2, e2] = await project.both();
      expect([a2.color, e2.color]).toEqual(["green", "green"]);
    });
  },
);

describe.each([2, 0])(
  "prewarm with workers: %i",
  { timeout: 20_000 },
  (workers) => {
    let dir: string;
    let server: DevServer;

    beforeAll(async () => {
      // An fn that records which thread imported it, and what BASE_URL it
      // saw, and one that fails to import.
      dir = writeProject({
        ...FILES,
        "annies/marker.fn.tsx": `${schema}
import fs from "node:fs";
import { threadId } from "node:worker_threads";
fs.appendFileSync(
  new URL("./imported.txt", import.meta.url),
  JSON.stringify({ thread: threadId, baseUrl: process.env.BASE_URL }) + "\\n",
);
export async function* runner() {}
`,
        "annies/broken.fn.tsx": `${schema}
throw new Error("broken at import");
export async function* runner() {}
`,
      });
      vi.stubEnv("SECRET_KEY", "host-test-secret");
      server = await startDevServer({
        configDir: dir,
        config: {
          project: "host-test",
          annies: "annies/*.fn.tsx",
          effies: "effies/*.fn.tsx",
          dev: { workers },
        },
        host: "127.0.0.1",
        port: 4987,
      });
      vi.stubEnv("BASE_URL", `http://127.0.0.1:${server.port}`);
    }, 30_000);

    afterAll(async () => {
      await server?.close();
      vi.unstubAllEnvs();
      fs.rmSync(dir, { recursive: true, force: true });
    });

    test("imports every fn before any request, and still serves", async () => {
      const base = `http://127.0.0.1:${server.port}`;
      server.prewarm();
      const imported = path.join(dir, "annies/imported.txt");
      // Half the pool of 2 workers is one; without workers, this thread.
      await expect
        .poll(
          () => fs.existsSync(imported) && fs.readFileSync(imported, "utf8"),
        )
        .toBeTruthy();
      const lines = fs
        .readFileSync(imported, "utf8")
        .trim()
        .split("\n")
        .map((line) => JSON.parse(line) as { thread: number; baseUrl: string });
      expect(lines).toHaveLength(1);
      expect(lines[0].baseUrl).toBe(base);
      if (workers === 0) expect(lines[0].thread).toBe(0);
      else expect(lines[0].thread).not.toBe(0);

      // The broken fn fails its own request only. (Not on this thread: the
      // preview app it imports keeps the fn runtime of the first in-process
      // server of this test file, whose runner is closed by now.)
      if (workers === 0) return;
      const broken = await fetch(`${base}/preview/annie/broken.tar?w=10&h=10`);
      expect(broken.ok).toBe(false);
      const effie = await fetch(`${base}/preview/effie/color.json?w=10&h=10`);
      expect(effie.status).toBe(200);
    });
  },
);

describe("effing dev", () => {
  test("exits when it fails to start", { timeout: 20_000 }, async () => {
    // A port that's taken, which fails startup once Vite is running.
    const taken = http.createServer();
    await new Promise<void>((resolve) =>
      taken.listen(0, "127.0.0.1", () => resolve()),
    );
    const { port } = taken.address() as { port: number };
    const dir = writeProject({
      "effing.config.ts": `export default { project: "host-test" };\n`,
    });
    const cli = spawn(
      process.execPath,
      [CLI, "dev", "--port", String(port), "--no-ffs"],
      { cwd: dir, stdio: ["ignore", "ignore", "pipe"] },
    );
    let stderr = "";
    cli.stderr.on("data", (chunk: Buffer) => (stderr += chunk.toString()));
    try {
      // Without cleanup, Vite's watcher keeps the process running.
      const code = await new Promise<number | null>((resolve) => {
        const timer = setTimeout(() => resolve(null), 10_000);
        cli.on("exit", (exitCode) => {
          clearTimeout(timer);
          resolve(exitCode);
        });
      });
      expect(stderr).toContain("already in use");
      expect(code).toBe(1);
    } finally {
      cli.kill();
      taken.close();
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
