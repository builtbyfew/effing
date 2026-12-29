import { describe, expect, it } from "vitest";
import { emojiUrls } from "./emoji.ts";
import type { EmojiStyle } from "./emoji.ts";

/** The names that each style has its pictures under. */
const nameOf = (style: EmojiStyle, emoji: string) =>
  emojiUrls(style)(emoji).split("/").at(-1);

describe("emojiUrls", () => {
  it.each([
    ["🏡", "1f3e1.svg", "1F3E1.svg"],
    ["❤️", "2764.svg", "2764.svg"],
    ["❤", "2764.svg", "2764.svg"],
    ["1️⃣", "31-20e3.svg", "0031-FE0F-20E3.svg"],
    ["🇧🇪", "1f1e7-1f1ea.svg", "1F1E7-1F1EA.svg"],
    ["👍🏽", "1f44d-1f3fd.svg", "1F44D-1F3FD.svg"],
    ["☝🏽", "261d-1f3fd.svg", "261D-1F3FD.svg"],
    ["🏳️‍🌈", "1f3f3-fe0f-200d-1f308.svg", "1F3F3-FE0F-200D-1F308.svg"],
    ["🏳‍🌈", "1f3f3-fe0f-200d-1f308.svg", "1F3F3-FE0F-200D-1F308.svg"],
    ["👁️‍🗨️", "1f441-200d-1f5e8.svg", "1F441-FE0F-200D-1F5E8-FE0F.svg"],
  ])("names %s as Twemoji and OpenMoji do", (emoji, twemoji, openmoji) => {
    expect(nameOf("twemoji", emoji)).toBe(twemoji);
    expect(nameOf("openmoji", emoji)).toBe(openmoji);
  });

  it("names Fluent emoji by themselves", () => {
    expect(nameOf("fluent", "❤")).toBe(`${encodeURIComponent("❤️")}_color.svg`);
  });

  it("says which styles there are", () => {
    expect(() => emojiUrls("apple" as EmojiStyle)).toThrow("only twemoji");
  });
});
