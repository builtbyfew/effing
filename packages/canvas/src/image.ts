import { Image } from "@effing/canvas-native";
import { nameOf, read } from "./read.ts";
import type { FileSource } from "./read.ts";

export interface LoadImageOptions {
  /** The User-Agent to ask a server for the image with. */
  userAgent?: string;
}

/** Loads a PNG, JPEG, WebP or SVG image, from a URL, a path or its bytes. */
export async function loadImage(
  source: FileSource,
  { userAgent }: LoadImageOptions = {},
): Promise<Image> {
  const headers =
    userAgent === undefined ? undefined : { "User-Agent": userAgent };
  const file = await read(source, { headers });
  try {
    return Image.decode(file);
  } catch (cause) {
    throw new Error(
      `Can't read ${nameOf(source)}: ${(cause as Error).message}`,
      { cause },
    );
  }
}
