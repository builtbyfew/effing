import { execFile } from "node:child_process";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import type { Brief, Case } from "./brief.ts";
import type { FFmpeg } from "./ffmpeg.ts";
import type { FileServer } from "./files.ts";
import { readOutput } from "./output.ts";
import type { Sheet } from "./output.ts";
import type { Check } from "./score.ts";

/** A case that was rendered, for the judge to look at. */
export type Rendered = Sheet & {
  name: string;
  /** The file name of the sheet. */
  picture: string;
  width: number;
  height: number;
  props?: Record<string, unknown>;
};

/** Renders every case of a brief and checks what needs no judgement. */
export async function check(
  brief: Brief,
  project: string,
  folder: string,
  server: FileServer,
  ffmpeg: FFmpeg,
): Promise<{ checks: Check[]; rendered: Rendered[] }> {
  mkdirSync(folder, { recursive: true });
  const types = await run(project, "node_modules/.bin/tsc", ["--noEmit"]);
  const checks: Check[] = [
    {
      name: "passes the typecheck",
      passed: types.code === 0,
      ...(types.code !== 0 && { why: types.said.slice(0, 1000) }),
    },
  ];
  const rendered: Rendered[] = [];

  for (const one of brief.cases) {
    const add = (name: string, passed: boolean, why?: string) => {
      checks.push({ case: one.name, name, passed, ...(why && { why }) });
    };
    const path = join(
      folder,
      `${one.name}.${{ image: "png", annie: "tar", effie: "mp4" }[brief.kind]}`,
    );
    const props = one.props?.(server.files);

    const make = async () => {
      server.takeRequests();
      const { said } = await render(brief, one, project, path, props);
      const fetches = Math.max(0, ...server.takeRequests().values());
      try {
        return {
          said,
          output: await readOutput(brief.kind, path, fetches, ffmpeg),
        };
      } catch (error) {
        // Nothing was written, or only a part of it
        return { said: `${said}\n${error}` };
      }
    };
    let { said, output } = await make();
    // Once more, as fonts and photos come from the network
    if (!output) ({ said, output } = await make());

    add(
      "renders",
      output !== undefined,
      output ? undefined : said.slice(-1000),
    );
    for (const severity of ["error", "warning"] as const) {
      const found = findingsOf(said, severity).filter(
        (line) => !(brief.isPostedItself && HOLD.test(line)),
      );
      add(
        `has no ${severity}s that \`effing render\` reports`,
        output !== undefined && found.length === 0,
        found.join("\n"),
      );
    }

    if (output) {
      add(
        "has the size that was asked for",
        output.width === one.width && output.height === one.height,
        `${output.width}x${output.height}`,
      );
      const picture = `${one.name}.png`;
      rendered.push({
        name: one.name,
        picture,
        width: one.width,
        height: one.height,
        props,
        ...(await output.sheet(join(folder, `sheet-${picture}`), one.at)),
      });
    } else {
      add("has the size that was asked for", false);
    }
    for (const [name, measure] of Object.entries(one.measure ?? {})) {
      try {
        add(name, output !== undefined && (await measure(output)));
      } catch (error) {
        add(name, false, String(error)); // such as a video without sound
      }
    }
  }
  return { checks, rendered };
}

/** What the warning about a still end says. */
const HOLD = /cop(y|ies) of the one before (it|them), and can go/;

/** The errors or the warnings in what `effing render` says. */
export function findingsOf(
  said: string,
  severity: "error" | "warning",
): string[] {
  return said
    .split("\n")
    .filter((line) => line.trimStart().startsWith(`${severity}  `));
}

function render(
  { kind, id }: Brief,
  { width, height }: Case,
  project: string,
  path: string,
  props: Record<string, unknown> | undefined,
) {
  const size = ["--width", String(width), "--height", String(height)];
  return run(project, "node_modules/.bin/effing", [
    ...["render", kind, id, "--output", path, ...size],
    ...(props ? ["--props", JSON.stringify(props)] : []),
  ]);
}

function run(cwd: string, command: string, args: string[]) {
  return new Promise<{ code: number | null; said: string }>((resolve) => {
    execFile(
      join(cwd, command),
      args,
      { cwd, timeout: 10 * 60_000, maxBuffer: 2 ** 26 },
      (error, stdout, stderr) => {
        const code = error ? Number(error.code) || null : 0;
        resolve({ code, said: stdout + stderr });
      },
    );
  });
}
