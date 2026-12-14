import { createHash } from "node:crypto";
import fs from "node:fs";
import { createRequire } from "node:module";

const require_ = createRequire(import.meta.url);
const { version } = require_("../../package.json") as { version: string };

/**
 * What an `effing dev` server answers to on `/__effing/project`, so that
 * `effing check` can tell it serves the same project, from the same config
 * file, with the same `@effing/dev`. A hash, so the server doesn't hand out
 * the project's path.
 */
export function projectId(configPath: string): string {
  let real = configPath;
  try {
    real = fs.realpathSync(configPath);
  } catch {
    // Keep the path as given.
  }
  return createHash("sha256")
    .update(`${version}\0${real}`)
    .digest("hex")
    .slice(0, 32);
}
