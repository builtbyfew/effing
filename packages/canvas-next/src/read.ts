import { readFile } from "node:fs/promises";

/** Where a file is: a URL, which can be a `data:` one, a path, or its bytes. */
export type FileSource = string | URL | Uint8Array | ArrayBuffer;

export async function read(
  source: FileSource,
  request?: RequestInit,
): Promise<Uint8Array> {
  if (source instanceof ArrayBuffer) return new Uint8Array(source);
  if (source instanceof Uint8Array) return source;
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
  if (!response.ok) {
    throw new Error(`${response.status} ${response.statusText}`.trim());
  }
  return new Uint8Array(await response.arrayBuffer());
}

/** What to call a source in an error. */
export function nameOf(source: FileSource): string {
  if (typeof source !== "string" && !(source instanceof URL)) return "a file";
  const place = String(source);
  return place.length > 200 ? `${place.slice(0, 60)}…` : place;
}
