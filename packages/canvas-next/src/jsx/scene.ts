import { Scene } from "@effing/canvas-native";
import type { Fonts, Image } from "@effing/canvas-native";
import type { ReactNode } from "react";
import { loadImage } from "../image.ts";
import { flatten } from "./elements.ts";
import type { PlainElement } from "./elements.ts";
import { emojiUrl } from "./emoji.ts";
import type { EmojiStyle } from "./emoji.ts";

/** Images that are loaded or on their way, by URL. */
export type ImageCache = Map<string, Promise<Image>>;

export interface SceneOptions {
  /** The size of the box to lay out in, in pixels. */
  width: number;
  height: number;
  /**
   * Where the pictures of emoji come from that no font has; `twemoji` when it
   * is left out. With `"none"` such an emoji is an error, as any other
   * character is that no font has.
   */
  emoji?: EmojiStyle | "none";
  /**
   * Keeps the images of `<img>` and `url()`, by URL. Give the frames of an
   * animation the same `new Map()`, and they load each image once.
   */
  imageCache?: ImageCache;
  /** The User-Agent to ask servers for images with. */
  userAgent?: string;
}

/** Lays JSX out in a box of `width` by `height`, with every picture it needs. */
export async function layOut(
  element: ReactNode,
  fonts: Fonts,
  options: SceneOptions,
): Promise<Scene> {
  const { width, height, userAgent } = options;
  const { emoji: style = "twemoji", imageCache = new Map() } = options;
  if (!(width > 0 && height > 0)) {
    throw new Error(`Can't lay out in a box of ${width} by ${height} pixels`);
  }
  const page: PlainElement = {
    tag: "div",
    style: { width, height },
    children: flatten(element),
  };
  const scene = new Scene(JSON.stringify(page), width, height, fonts);

  // Without pictures for them, `layOut` has the error.
  const emoji = style === "none" ? [] : scene.neededEmoji;
  await Promise.all([
    ...emoji.map(async (emoji) => {
      const url = emojiUrl(style as EmojiStyle, emoji);
      scene.addEmoji(emoji, await loadOnce(url, emojiCache));
    }),
    ...scene.neededPictures.map(async (url) =>
      scene.addPicture(url, await loadOnce(url, imageCache, userAgent)),
    ),
  ]);

  scene.layOut();
  return scene;
}

/** The pictures of emoji are the same whoever asks for them. */
const emojiCache: ImageCache = new Map();

function loadOnce(
  url: string,
  cache: ImageCache,
  userAgent?: string,
): Promise<Image> {
  const known = cache.get(url);
  if (known) return known;

  const image = loadImage(url, { userAgent });
  cache.set(url, image);
  // Another try may do better.
  image.catch(() => cache.delete(url));
  return image;
}
