import { z } from "zod";
import {
  interBold,
  loadFonts,
  openSansBold,
  robotoBold,
  type FontSource,
} from "~/fonts";
import { tween } from "@effing/tween";
import { createCanvas, renderReactElement } from "@effing/canvas";
import type { RunnerArgs, AnnieRunnerReturn } from "@effing/fn";

export const propsSchema = z.object({
  text: z.string(),
  fontSize: z.number().int().min(1),
  fontFamily: z.enum(["Inter", "Roboto", "Open Sans"]).optional(),
  fontColor: z.string().optional(),
  typingFrameCount: z.number().int().min(1).optional(),
  blinkingFrameCount: z.number().int().min(0).optional(),
  horizontalAlignment: z.enum(["left", "center", "right"]).optional(),
  verticalAlignment: z.enum(["top", "center", "bottom"]).optional(),
});

export type TextTypewriterProps = z.infer<typeof propsSchema>;

const fontsByFamily: Record<
  NonNullable<TextTypewriterProps["fontFamily"]>,
  FontSource
> = {
  Inter: interBold,
  Roboto: robotoBold,
  "Open Sans": openSansBold,
};

export const previewProps: TextTypewriterProps = {
  text: "Hello World!",
  fontSize: 72,
  fontFamily: "Inter",
  fontColor: "#ffffff",
  horizontalAlignment: "center",
  verticalAlignment: "center",
};

export async function* runner({
  props: {
    text,
    fontSize,
    fontFamily = "Inter",
    fontColor = "#ffffff",
    typingFrameCount,
    blinkingFrameCount = 60,
    horizontalAlignment = "center",
    verticalAlignment = "center",
  },
  bounds: { width, height },
}: RunnerArgs<TextTypewriterProps>): AnnieRunnerReturn {
  const fonts = await loadFonts([fontsByFamily[fontFamily]]);

  // The characters as a reader sees them: an emoji takes several places in the
  // string, and half of one can't be drawn
  const characters = Array.from(
    new Intl.Segmenter().segment(text),
    ({ segment }) => segment,
  );

  if (!typingFrameCount) {
    typingFrameCount = characters.length * 3;
  }

  // Typing phase — sample at the frame's end so the final frame (upper = 1)
  // shows the full text even when blinkingFrameCount is 0
  yield* tween(typingFrameCount, async ({ upper: p }) => {
    const charsShown = Math.floor(p * characters.length);
    const textToShow = characters.slice(0, charsShown).join("");
    const canvas = createCanvas(width, height, { fonts });
    const ctx = canvas.getContext("2d");
    await renderReactElement(
      ctx,
      <TextTypewriterOverlay
        text={textToShow}
        fontSize={fontSize}
        fontFamily={fontFamily}
        fontColor={fontColor}
        horizontalAlignment={horizontalAlignment}
        verticalAlignment={verticalAlignment}
        cursorShown={true}
      />,
    );
    // QOI suits text on transparency: lossless with alpha, like PNG, but
    // much faster to encode (see "Choosing a Frame Format" in the docs)
    return canvas.encode("qoi");
  });

  // Blinking cursor phase, up to blinkingFrameCount frames: the cursor turns
  // on and off every fifth of them. It stops on the cursor's last turn: FFS
  // holds an annie's last frame until its layer ends, so frames after it
  // would only repeat it.
  const cursorShownAt = (frame: number) =>
    Math.floor((frame * 5) / blinkingFrameCount) % 2 === 1;
  let frameCount = blinkingFrameCount;
  while (
    frameCount > 1 &&
    cursorShownAt(frameCount - 1) === cursorShownAt(frameCount - 2)
  ) {
    frameCount--;
  }
  yield* tween(frameCount, async (_, frame) => {
    const cursorShown = cursorShownAt(frame);
    const canvas = createCanvas(width, height, { fonts });
    const ctx = canvas.getContext("2d");
    await renderReactElement(
      ctx,
      <TextTypewriterOverlay
        text={text}
        fontSize={fontSize}
        fontFamily={fontFamily}
        fontColor={fontColor}
        horizontalAlignment={horizontalAlignment}
        verticalAlignment={verticalAlignment}
        cursorShown={cursorShown}
      />,
    );
    return canvas.encode("qoi");
  });
}

export function TextTypewriterOverlay({
  text,
  fontFamily = "Inter",
  fontSize,
  fontColor = "#ffffff",
  horizontalAlignment = "center",
  verticalAlignment = "center",
  cursorShown,
}: {
  text: string;
  fontFamily?: string;
  fontSize: number;
  fontColor?: string;
  horizontalAlignment?: "left" | "center" | "right";
  verticalAlignment?: "top" | "center" | "bottom";
  cursorShown: boolean;
}) {
  return (
    <div
      style={{
        display: "flex",
        position: "absolute",
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        alignItems: { top: "flex-start", center: "center", bottom: "flex-end" }[
          verticalAlignment
        ],
        justifyContent: {
          left: "flex-start",
          center: "center",
          right: "flex-end",
        }[horizontalAlignment],
        padding: 40,
      }}
    >
      <div
        style={{
          fontFamily,
          fontSize: fontSize,
          fontWeight: "bold",
          color: fontColor,
          display: "flex",
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "center",
          textAlign: horizontalAlignment,
          whiteSpace: "nowrap",
        }}
      >
        {text}
        <span
          style={{
            height: fontSize,
            width: 3,
            display: "block",
            backgroundColor: fontColor,
            marginLeft: 4,
            verticalAlign: "middle",
            opacity: Number(cursorShown),
          }}
        />
      </div>
    </div>
  );
}
