import { execFile } from "node:child_process";
import { existsSync } from "node:fs";
import { join } from "node:path";

export type FFmpeg = (...args: string[]) => Promise<Ran>;
export type Ran = { stdout: Buffer; stderr: string };

/** The FFmpeg that comes with the effing packages of a project. */
export function ffmpegOf(project: string): FFmpeg {
  const folder = join(project, "node_modules/@effing/ffmpeg");
  const path = join(folder, "ffmpeg");
  if (!existsSync(path)) throw new Error(`No FFmpeg in ${folder}`);
  return (...args) =>
    new Promise((resolve, reject) => {
      execFile(
        path,
        ["-hide_banner", "-nostdin", "-y", ...args],
        { encoding: "buffer", maxBuffer: 2 ** 30 },
        (error, stdout, stderr) => {
          const said = stderr.toString();
          if (error) reject(new Error(`FFmpeg failed: ${said.slice(-2000)}`));
          else resolve({ stdout, stderr: said });
        },
      );
    });
}
