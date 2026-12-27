import type { Image } from "@effing/canvas-native";
import { loadImage } from "../image.ts";

/** Who drew the emoji. */
export type EmojiStyle =
  "twemoji" | "openmoji" | "blobmoji" | "noto" | "fluent" | "fluentFlat";

const FE0F = "\uFE0F";
const ZWJ = "\u200D";
const KEYCAP = "\u20E3";

const CDN = "https://cdn.jsdelivr.net";

/** Where a style has an emoji, written in full. */
const URLS: Record<EmojiStyle, (emoji: string) => string> = {
  twemoji: (emoji) =>
    `https://cdnjs.cloudflare.com/ajax/libs/twemoji/16.0.1/svg/${twemojiName(emoji)}.svg`,
  openmoji: (emoji) =>
    `${CDN}/npm/@svgmoji/openmoji@2.0.0/svg/${svgmojiName(emoji)}.svg`,
  blobmoji: (emoji) =>
    `${CDN}/npm/@svgmoji/blob@2.0.0/svg/${svgmojiName(emoji)}.svg`,
  noto: (emoji) =>
    `${CDN}/gh/svgmoji/svgmoji/packages/svgmoji__noto/svg/${svgmojiName(emoji)}.svg`,
  fluent: (emoji) =>
    `${CDN}/gh/shuding/fluentui-emoji-unicode/assets/${encodeURIComponent(emoji)}_color.svg`,
  fluentFlat: (emoji) =>
    `${CDN}/gh/shuding/fluentui-emoji-unicode/assets/${encodeURIComponent(emoji)}_flat.svg`,
};

const loaded = new Map<string, Promise<Image>>();

/** Loads the picture of one emoji, once. */
export function loadEmoji(style: EmojiStyle, emoji: string): Promise<Image> {
  const url = emojiUrl(style, emoji);
  const known = loaded.get(url);
  if (known) return known;

  const image = loadImage(url).catch((cause: Error) => {
    loaded.delete(url);
    throw new Error(
      `There is no ${style} picture of ${emoji}: ${cause.message}`,
    );
  });
  loaded.set(url, image);
  return image;
}

export function emojiUrl(style: EmojiStyle, emoji: string): string {
  return URLS[style](inFull(emoji));
}

/**
 * An emoji with U+FE0F after each part that is a text by default, unless a
 * skin tone follows: ❤️, the 🏳️ in 🏳️‍🌈, the 1️ in 1️⃣. Any style names its
 * pictures after that.
 */
function inFull(emoji: string): string {
  return emoji
    .replaceAll(FE0F, "")
    .split(ZWJ)
    .map((part) =>
      part.replace(
        /^(?!\p{Emoji_Presentation})[\p{Emoji}\p{Extended_Pictographic}](?!\p{Emoji_Modifier})/u,
        `$&${FE0F}`,
      ),
    )
    .join(ZWJ);
}

const hex = (emoji: string, digits = 0) =>
  Array.from(emoji, (character) =>
    character.codePointAt(0)!.toString(16).padStart(digits, "0"),
  ).join("-");

/** Has U+FE0F only in what is joined, and not in the one 👁️‍🗨️. */
function twemojiName(emoji: string): string {
  const name = hex(emoji.includes(ZWJ) ? emoji : emoji.replaceAll(FE0F, ""));
  return name === "1f441-fe0f-200d-1f5e8-fe0f" ? "1f441-200d-1f5e8" : name;
}

/** Has U+FE0F only in what is joined and in keycaps. */
function svgmojiName(emoji: string): string {
  const keeps = emoji.includes(ZWJ) || emoji.includes(KEYCAP);
  return hex(keeps ? emoji : emoji.replaceAll(FE0F, ""), 4).toUpperCase();
}
