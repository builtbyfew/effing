import { z } from "zod";
import type { RunnerArgs, ImageRunnerReturn } from "@effing/fn";
import { createCanvas } from "@effing/canvas";
import { loadFonts, interSemiBold } from "~/fonts";
import { TextTypewriterOverlay } from "~/annies/text-typewriter.fn";

export const propsSchema = z.object({
  imageUrl: z.url(),
  // From 0 to 1 (black), so that the text can be read on any photo
  darkness: z.number().min(0).max(1).optional(),
  text: z.string(),
  fontSize: z.number().int().min(1),
  fontColor: z.string().optional(),
});

export type SimpleSlideshowCoverProps = z.infer<typeof propsSchema>;

export const previewProps: SimpleSlideshowCoverProps = {
  imageUrl: "https://static.effing.dev/picsum/1080/1920/plants.jpg",
  darkness: 0.45,
  text: "Hello World!",
  fontSize: 64,
};

export async function runner({
  props: { imageUrl, darkness = 0, text, fontSize, fontColor = "#ffffff" },
  bounds: { width, height },
}: RunnerArgs<SimpleSlideshowCoverProps>): ImageRunnerReturn {
  const fonts = await loadFonts([interSemiBold]);

  const canvas = createCanvas(width, height, { fonts });
  const ctx = canvas.getContext("2d");
  const shade = `rgba(0, 0, 0, ${darkness})`;
  await ctx.renderJsx(
    <div
      style={{
        width,
        height,
        position: "relative",
        backgroundImage: `linear-gradient(${shade}, ${shade}), url("${imageUrl}")`,
      }}
    >
      <TextTypewriterOverlay
        text={text}
        fontSize={fontSize}
        fontColor={fontColor}
        horizontalAlignment="center"
        verticalAlignment="center"
        cursorShown={false}
      />
    </div>,
  );

  return canvas.encode("jpeg");
}
