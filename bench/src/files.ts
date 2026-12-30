import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { PHOTOS } from "./brief.ts";
import type { Files } from "./brief.ts";
import type { FFmpeg } from "./ffmpeg.ts";

export type FileServer = {
  files: Files;
  /** How often each URL was asked for since the last call. */
  takeRequests: () => Map<string, number>;
  close: () => void;
};

/**
 * Serves the photos and the music the cases use, and counts the requests: a fn
 * that fetches its photo again for every frame shows no other sign of it than
 * being slow.
 */
export async function serveFiles(ffmpeg: FFmpeg): Promise<FileServer> {
  // Now, as a download that fails later looks like a fn that does
  const photos = new Map(
    await Promise.all(
      Object.entries(PHOTOS).map(async ([name, url]) => {
        const response = await fetch(url);
        if (!response.ok) throw new Error(`${url}: ${response.status}`);
        return [name, Buffer.from(await response.arrayBuffer())] as const;
      }),
    ),
  );
  const folder = mkdtempSync(join(tmpdir(), "files-"));
  const made = new Map<string, Promise<{ type: string; bytes: Buffer }>>();
  let requests = new Map<string, number>();

  async function photo(name: string, size: string | null) {
    const bytes = photos.get(name);
    if (!bytes) throw new Error(`There is no photo ${name}`);
    if (!size) return { type: "image/jpeg", bytes };
    const [width, height] = size.split("x");
    const path = join(folder, `${name}.jpg`);
    writeFileSync(path, bytes);
    const { stdout } = await ffmpeg(
      ...["-i", path, "-vf"],
      `scale=${width}:${height}:force_original_aspect_ratio=increase,crop=${width}:${height}`,
      ...["-frames:v", "1", "-q:v", "2", "-f", "mjpeg", "-"],
    );
    return { type: "image/jpeg", bytes: stdout };
  }

  async function music() {
    const { stdout } = await ffmpeg(
      ...["-f", "lavfi", "-i", "sine=frequency=220:duration=40"],
      ...["-af", "volume=6dB", "-c:a", "aac", "-f", "adts", "-"],
    );
    return { type: "audio/aac", bytes: stdout };
  }

  const server = createServer((request, response) => {
    const url = new URL(request.url ?? "/", base);
    requests.set(url.href, (requests.get(url.href) ?? 0) + 1);
    let file = made.get(url.href);
    if (!file) {
      const name = url.pathname.slice(1).split(".")[0]!;
      file =
        name === "music" ? music() : photo(name, url.searchParams.get("size"));
      made.set(url.href, file);
    }
    file.then(
      ({ type, bytes }) => {
        response.setHeader("content-type", type);
        response.setHeader("content-length", bytes.length);
        response.end(bytes);
      },
      (error: unknown) => {
        console.error(error);
        response.statusCode = 404;
        response.end();
      },
    );
  });
  await new Promise<void>((resolve) => {
    server.listen(0, "127.0.0.1", resolve);
  });
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;

  return {
    files: {
      photo: (name, size) =>
        `${base}/${name}.jpg${size ? `?size=${size.width}x${size.height}` : ""}`,
      music: () => `${base}/music.aac`,
    },
    takeRequests() {
      const taken = requests;
      requests = new Map();
      return taken;
    },
    close() {
      server.close();
      rmSync(folder, { recursive: true, force: true });
    },
  };
}
