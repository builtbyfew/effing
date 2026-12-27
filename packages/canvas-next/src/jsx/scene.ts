import { Scene } from "@effing/canvas-native";
import type { Fonts, Image } from "@effing/canvas-native";
import type { ReactNode } from "react";
import { loadImage } from "../image.ts";
import { flatten } from "./elements.ts";
import type { PlainElement } from "./elements.ts";
import { loadEmoji } from "./emoji.ts";
import type { EmojiStyle } from "./emoji.ts";

export interface SceneOptions {
  /**
   * The size to lay out in; the size of the canvas when it is left out. Set it
   * to draw at another scale, with `ctx.scale(2, 2)` say.
   */
  width?: number;
  height?: number;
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
  imageCache?: Map<string, Promise<Image>>;
  /** The User-Agent to ask servers for images with. */
  userAgent?: string;
}

/** Lays JSX out in a box of `width` by `height`, with every picture it needs. */
export async function layOut(
  element: ReactNode,
  fonts: Fonts,
  options: SceneOptions & { width: number; height: number },
): Promise<Scene> {
  const { width, height, emoji: emojiStyle = "twemoji" } = options;
  const page: PlainElement = {
    tag: "div",
    style: { width, height },
    children: flatten(element),
  };
  const scene = new Scene(JSON.stringify(page), width, height, fonts);

  const emoji = scene.missingEmoji;
  if (emojiStyle === "none") {
    if (emoji.length > 0) throw new Error(`No font has ${emoji.join(" ")}`);
  } else {
    const pictures = emoji.map((one) => loadEmoji(emojiStyle, one));
    (await Promise.all(pictures)).forEach((picture, i) =>
      scene.addEmoji(emoji[i]!, picture),
    );
  }

  const urls = scene.missingPictures;
  const images = urls.map((url) => cached(url, options));
  (await Promise.all(images)).forEach((image, i) =>
    scene.addPicture(urls[i]!, image),
  );

  scene.layOut();
  return scene;
}

function cached(
  url: string,
  { imageCache = new Map(), userAgent }: SceneOptions,
): Promise<Image> {
  const known = imageCache.get(url);
  if (known) return known;

  const image = loadImage(url, { userAgent });
  imageCache.set(url, image);
  // Another try may do better.
  image.catch(() => imageCache.delete(url));
  return image;
}
