import { readFile } from "node:fs/promises";
import { inspect } from "node:util";

/** Where a file is: a URL, which can be a `data:` one, a path, or its bytes. */
export type FileSource = string | URL | ArrayBufferView | ArrayBuffer;

/** What a server answers when it won't give a file. */
class Refusal extends Error {
  constructor(
    readonly status: number,
    statusText: string,
  ) {
    super(`${status} ${statusText}`.trim());
  }
}

/** Whether `read` failed because the server says that there is no such file. */
export function isNotFound(error: unknown): boolean {
  const { cause } = error as Error;
  return cause instanceof Refusal && cause.status === 404;
}

export async function read(
  source: FileSource,
  request?: RequestInit,
): Promise<Uint8Array> {
  if (source instanceof ArrayBuffer) return new Uint8Array(source);
  if (ArrayBuffer.isView(source)) {
    const { buffer, byteOffset, byteLength } = source;
    return new Uint8Array(buffer, byteOffset, byteLength);
  }
  if (typeof source !== "string" && !(source instanceof URL)) {
    throw new Error(`This isn't a URL, a path or bytes: ${inspect(source)}`);
  }
  try {
    return await get(String(source), request);
  } catch (error) {
    // Why a `fetch` failed is in the cause of its error.
    const { message, cause } = error as Error;
    const why =
      cause instanceof Error ? `${message}: ${cause.message}` : message;
    throw new Error(`Can't get ${nameOf(source)}: ${why}`, { cause: error });
  }
}

async function get(place: string, request?: RequestInit): Promise<Uint8Array> {
  if (/^file:/i.test(place)) return readFile(new URL(place));
  if (!/^(https?|data):/i.test(place)) return readFile(place);

  const response = await fetch(place, request);
  if (!response.ok) throw new Refusal(response.status, response.statusText);
  return new Uint8Array(await response.arrayBuffer());
}

/** What to call a source in an error. */
export function nameOf(source: FileSource): string {
  if (typeof source !== "string" && !(source instanceof URL)) return "a file";
  const place = String(source);
  return place.length > 200 ? `${place.slice(0, 60)}…` : place;
}
