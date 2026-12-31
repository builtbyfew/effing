import { Scene } from "@effing/canvas-native";
import type { Image } from "@effing/canvas-native";
import type { Fonts } from "../fonts.ts";
import { loadImage } from "../image.ts";
import { isNotFound } from "../read.ts";
import { flatten } from "./elements.ts";
import type { PlainElement } from "./elements.ts";
import { emojiUrls } from "./emoji.ts";
import type { EmojiStyle } from "./emoji.ts";
import type { JSXNode } from "./types.ts";

/** Images that are loaded or on their way, by URL. */
export type ImageCache = Map<string, Promise<Image>>;

export interface SceneOptions {
  /** The size of the box to lay out in, in pixels. */
  width: number;
  height: number;
  /**
   * Where the pictures of emoji come from that no font has; `twemoji` when it
   * is left out, and also for the emoji that another set lacks. One that isn't
   * there either is an empty box, as any other character that no font has. With
   * `"none"` they all are, and a font may draw ❤️ as the symbol ❤.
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

/** Lays JSX out in a box of `width` by `height`, with what it needs loaded. */
export async function layOut(
  element: JSXNode,
  fonts: Fonts,
  options: SceneOptions,
): Promise<Scene> {
  const { width, height, userAgent } = options;
  const { emoji: style = "twemoji", imageCache = new Map() } = options;
  const urlsOf = style === "none" ? undefined : emojiSets(style);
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
  await loadNeeded(fonts, scene);

  const emoji = urlsOf ? scene.neededEmoji : [];
  await Promise.all([
    ...emoji.map(async (emoji) => {
      const picture = await loadEmoji(urlsOf!.map((urlOf) => urlOf(emoji)));
      if (picture) scene.addEmoji(emoji, picture);
    }),
    ...scene.neededPictures.map(async (name) => {
      const url = inlineImages.get(name) ?? name;
      scene.addPicture(name, await loadOnce(url, imageCache, userAgent));
    }),
  ]);
  await loadNeeded(fonts, scene);

  scene.layOut();
  return scene;
}

/** A font that lacks a character after all leaves it to the next one. */
async function loadNeeded(fonts: Fonts, scene: Scene): Promise<void> {
  for (;;) {
    const needed = scene.neededFonts();
    if (needed.length === 0) return;
    await fonts.fetch(needed);
  }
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

/** Where to look for an emoji: in its set, and then in the most complete one. */
const emojiSets = (style: EmojiStyle) =>
  [...new Set<EmojiStyle>([style, "twemoji"])].map(emojiUrls);

/** The pictures of emoji are the same whoever asks for them. */
const emojiCache: ImageCache = new Map();

/**
 * Those that aren't there, as an animation needs the same ones in every frame.
 * There is no end to what isn't an emoji, so it starts over at some point.
 */
const missingEmoji = new Set<string>();
const MOST_MISSING = 1000;

/** The first picture that there is, if there is any. */
async function loadEmoji(urls: string[]): Promise<Image | undefined> {
  for (const url of urls) {
    if (missingEmoji.has(url)) continue;
    try {
      return await loadOnce(url, emojiCache);
    } catch (error) {
      if (!isNotFound(error)) throw error;
      if (missingEmoji.size >= MOST_MISSING) missingEmoji.clear();
      missingEmoji.add(url);
    }
  }
}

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
