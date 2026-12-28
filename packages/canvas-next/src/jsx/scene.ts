import { Scene } from "@effing/canvas-native";
import type { Fonts, Image } from "@effing/canvas-native";
import type { ReactNode } from "react";
import { loadImage } from "../image.ts";
import { flatten } from "./elements.ts";
import type { PlainElement } from "./elements.ts";
import { emojiUrls } from "./emoji.ts";
import type { EmojiStyle } from "./emoji.ts";

/** Images that are loaded or on their way, by URL. */
export type ImageCache = Map<string, Promise<Image>>;

export interface SceneOptions {
  /** The size of the box to lay out in, in pixels. */
  width: number;
  height: number;
  /**
   * Where the pictures of emoji come from that no font has; `twemoji` when it
   * is left out. With `"none"` a font may draw ❤️ as the symbol ❤, and an emoji
   * that no font has at all is an error, as any other character is.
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
  const urlOf = style === "none" ? undefined : emojiUrls(style);
  if (![width, height].every((size) => size > 0 && size < Infinity)) {
    throw new Error(`Can't lay out in a box of ${width} by ${height} pixels`);
  }
  const page: PlainElement = {
    tag: "div",
    style: { width, height },
    children: flatten(element),
  };
  const inlineImages = nameInlineImages(page);
  const scene = new Scene(JSON.stringify(page), width, height, fonts);

  // Without pictures for them, `layOut` has the error.
  const emoji = urlOf ? scene.neededEmoji : [];
  await Promise.all([
    ...emoji.map(async (emoji) =>
      scene.addEmoji(emoji, await loadOnce(urlOf!(emoji), emojiCache)),
    ),
    ...scene.neededPictures.map(async (name) => {
      const url = inlineImages.get(name) ?? name;
      scene.addPicture(name, await loadOnce(url, imageCache, userAgent));
    }),
  ]);

  scene.layOut();
  return scene;
}

/** An attribute, or what is in a `url()`, that is an image in base64. */
const INLINE_IMAGE =
  /(^|url\(\s*["']?)(data:[\w/+.-]+;base64,[\w/+=]+)(?=$|["']?\s*\))/g;

/**
 * Gives the images that are in the elements themselves a short name, since the
 * addon would copy and compare their megabytes many times over. Those in an SVG
 * stay, as they are part of its drawing.
 */
function nameInlineImages(
  { tag, style = {}, attrs = {}, children = [] }: PlainElement,
  images = new Map<string, string>(),
): Map<string, string> {
  if (tag === "svg") return images;
  for (const values of [style, attrs]) {
    for (const [key, value] of Object.entries(values)) {
      if (typeof value !== "string" || value.length < 1000) continue;
      values[key] = value.replace(INLINE_IMAGE, (_, start, url) => {
        const name = `data:${images.size}`;
        images.set(name, url);
        return start + name;
      });
    }
  }
  for (const child of children) {
    if (typeof child !== "string") nameInlineImages(child, images);
  }
  return images;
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
