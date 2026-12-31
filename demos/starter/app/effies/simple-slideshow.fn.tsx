import { z } from "zod";
import { effieData, effieSegment } from "@effing/effie";
import { fnUrl } from "@effing/fn";
import type { RunnerArgs, EffieRunnerReturn } from "@effing/fn";
import type { PhotoZoomProps } from "~/annies/photo-zoom.fn";
import type { TextTypewriterProps } from "~/annies/text-typewriter.fn";
import type { SimpleSlideshowCoverProps } from "~/images/simple-slideshow-cover.fn";

export const propsSchema = z.object({
  slides: z.array(
    z.object({
      text: z.string(),
      imageUrl: z.url(),
      // Long enough for the text, which shows after 1s, to fade out.
      duration: z.number().min(2),
    }),
  ),
});

type SimpleSlideshowProps = z.infer<typeof propsSchema>;

export const previewProps: SimpleSlideshowProps = {
  slides: [
    {
      text: "How effing awesome is this?",
      imageUrl: "https://static.effing.dev/picsum/1080/1920/water.jpg",
      duration: 6,
    },
    {
      text: "Create beautiful videos 🤩",
      imageUrl: "https://static.effing.dev/picsum/1080/1920/road.jpg",
      duration: 5,
    },
    {
      text: "With total ease 😎",
      imageUrl: "https://static.effing.dev/picsum/1080/1920/sky.jpg",
      duration: 4,
    },
  ],
};

// How much darker the photos are, to have the white text stand out: at 0.45 its
// contrast is over 3:1 on any photo, also a white one.
const PHOTO_DARKNESS = 0.45;

export async function runner({
  props: { slides },
  bounds: { width, height },
}: RunnerArgs<SimpleSlideshowProps>): EffieRunnerReturn {
  const cover = await fnUrl(
    "image",
    "simple-slideshow-cover",
    {
      imageUrl: slides[0].imageUrl,
      darkness: PHOTO_DARKNESS,
      text: slides[0].text,
      fontSize: Math.round(width * 0.06),
      fontColor: "#ffffff",
    } satisfies SimpleSlideshowCoverProps,
    { width, height },
  );

  return effieData({
    width,
    height,
    fps: 30,
    cover,
    background: { type: "color", color: "black" },
    segments: await Promise.all(
      slides.map(async (slide, i) => {
        const direction = (["left", "right"] as const)[i % 2];
        // The text types, then its cursor blinks until the slide ends: it
        // shows from its `delay` (1s), so for all but the first second.
        const shownFrameCount = Math.round((slide.duration - 1) * 30);
        const typingFrameCount = Math.max(
          1,
          Math.min(slide.text.length * 3, 60, shownFrameCount),
        );
        const blinkingFrameCount = Math.max(
          0,
          shownFrameCount - typingFrameCount,
        );

        return effieSegment({
          duration: slide.duration,
          transition:
            i > 0
              ? {
                  type: "slide",
                  direction,
                  duration: 1,
                }
              : undefined,
          layers: [
            {
              type: "animation",
              source: await fnUrl(
                "annie",
                "photo-zoom",
                {
                  imageUrl: slide.imageUrl,
                  frameCount: Math.round(slide.duration * 30),
                  zoomLevel: 0.2,
                  darkness: PHOTO_DARKNESS,
                } satisfies PhotoZoomProps,
                { width: width * 1.2, height },
              ),
              effects: [
                {
                  type: "scroll",
                  direction,
                  duration: slide.duration,
                  distance: 0.2,
                },
              ],
            },
            {
              type: "animation",
              source: await fnUrl(
                "annie",
                "text-typewriter",
                {
                  text: slide.text,
                  fontSize: Math.round(width * 0.06),
                  fontColor: "#ffffff",
                  typingFrameCount,
                  blinkingFrameCount,
                  horizontalAlignment: "center",
                  verticalAlignment: "center",
                } satisfies TextTypewriterProps,
                { width, height },
              ),
              delay: 1,
              effects:
                i === slides.length - 1
                  ? [
                      {
                        type: "fade-out",
                        duration: 0.5,
                        // Effect times count from the content's start,
                        // `delay` (1s) into the segment.
                        start: slide.duration - 1 - 0.5,
                      },
                    ]
                  : undefined,
            },
          ],
        });
      }),
    ),
  });
}
