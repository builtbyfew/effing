import { execFileSync } from "node:child_process";
import { mkdirSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { FPS } from "./brief.ts";
import type { Kind } from "./brief.ts";
import type { FFmpeg } from "./ffmpeg.ts";

/** What a render made, to measure. */
export type Output = {
  path: string;
  bytes: number;
  width: number;
  height: number;
  /** In seconds, 0 for an image. */
  duration: number;
  /** How often the photo that was asked for most was fetched. */
  photoFetches: number;
  /** One moment as RGBA pixels, row by row. The last frame if left out. */
  pixels: (at?: number) => Promise<Buffer>;
  /** The same for several moments, which takes hardly longer than for one. */
  pixelsOfAll: (at: number[]) => Promise<Buffer[]>;
  /** The loudest sample from `from` to `to` in dB, -Infinity for silence. */
  loudest: (from: number, to: number) => Promise<number>;
  /** Writes a picture of these moments, in rows. */
  sheet: (path: string, at?: number[]) => Promise<Sheet>;
};

export type Sheet = { at: number[]; columns: number };

export async function readOutput(
  kind: Kind,
  path: string,
  photoFetches: number,
  ffmpeg: FFmpeg,
): Promise<Output> {
  let input = ["-i", path];
  if (kind === "annie") {
    const folder = `${path}.frames`;
    mkdirSync(folder, { recursive: true });
    execFileSync("tar", ["-xf", path, "-C", folder]);
    const names = readdirSync(folder).sort();
    const codec = codecOf(readFileSync(join(folder, names[0] ?? "")));
    input = [
      ...["-f", "image2", "-c:v", codec, "-framerate", String(FPS)],
      ...["-i", join(folder, "frame_%05d")],
    ];
  }

  // Copies the frames to nowhere, which counts them: the length that a video
  // gives is that of its sound, which can be longer
  const { stderr } = await ffmpeg(
    ...input,
    ...["-map", "0:v:0", "-c", "copy", "-f", "null", "-"],
  );
  const [, width, height] = (/Video: .*?, (\d+)x(\d+)/.exec(stderr) ?? []).map(
    Number,
  );
  if (!width || !height) throw new Error(`No picture in ${path}`);
  const frames = Number([...stderr.matchAll(/frame=\s*(\d+)/g)].at(-1)?.[1]);
  const fps = kind === "effie" ? Number(/([\d.]+) fps/.exec(stderr)?.[1]) : FPS;
  const duration = kind === "image" ? 0 : frames / fps;

  /** Reads the frame that shows at `at`, by its number as seeking is vague. */
  const frameAt = (at: number) =>
    Math.min(Math.floor(at * fps + 1e-6), frames - 1);
  const only = (numbers: number[]) =>
    `select='${numbers.map((n) => `eq(n,${n})`).join("+")}'`;

  /** Every frame up to the last of these is read, so once for all of them. */
  async function pixelsOfAll(at: number[]) {
    const numbers = [...new Set(at.map(frameAt))].sort((a, b) => a - b);
    const { stdout } = await ffmpeg(
      ...input,
      ...["-vf", only(numbers), "-fps_mode", "passthrough"],
      ...["-frames:v", String(numbers.length)],
      ...["-pix_fmt", "rgba", "-f", "rawvideo", "-"],
    );
    const size = width! * height! * 4;
    return at.map((one) => {
      const start = numbers.indexOf(frameAt(one)) * size;
      return stdout.subarray(start, start + size);
    });
  }

  return {
    path,
    bytes: statSync(path).size,
    width,
    height,
    duration,
    photoFetches,
    pixels: async (at = Infinity) => (await pixelsOfAll([at]))[0]!,
    pixelsOfAll,
    async loudest(from, to) {
      const { stderr } = await ffmpeg(
        ...["-i", path, "-vn", "-af"],
        `atrim=${from}:${to},volumedetect`,
        ...["-f", "null", "-"],
      );
      const [, volume] = /max_volume: (-?[\d.]+) dB/.exec(stderr) ?? [];
      return volume === undefined ? -Infinity : Number(volume);
    },
    async sheet(to, at) {
      at ??=
        kind === "image" ? [0] : spread(duration, kind === "annie" ? 8 : 12);
      // The same frame twice would be one picture less than is told
      const numbers = [...new Set(at.map(frameAt))].sort((a, b) => a - b);
      const columns = Math.min(
        numbers.length,
        Math.ceil(Math.sqrt((numbers.length * height) / width)),
      );
      const rows = Math.ceil(numbers.length / columns);
      const scale = Math.min(
        1,
        SHEET / (columns * width),
        SHEET / (rows * height),
      );
      const size = [width, height].map((n) => 2 * Math.round((n * scale) / 2));
      await ffmpeg(
        ...input,
        ...["-filter_complex"],
        // What is see-through is put on grey
        `[0:v]${only(numbers)},scale=${size.join(":")},format=rgba,split[top][back];` +
          `[back]drawbox=color=0x808080:thickness=fill:replace=1[grey];` +
          `[grey][top]overlay,` +
          `tile=${columns}x${rows}:padding=12:color=0xff00ff`,
        ...["-frames:v", "1", "-update", "1", to],
      );
      return {
        at: numbers.map((n) => Math.round((n / fps) * 100) / 100),
        columns,
      };
    },
  };
}

/** How wide and high a sheet is at most: judges get larger ones scaled down. */
const SHEET = 1900;

function spread(end: number, count: number): number[] {
  return Array.from({ length: count }, (_, i) => (end * i) / (count - 1));
}

function codecOf(frame: Buffer): string {
  if (frame.subarray(0, 4).toString("latin1") === "qoif") return "qoi";
  return frame[0] === 0xff ? "mjpeg" : "png";
}
