import { z } from "zod";
import { tween, easeOutQuad } from "@effing/tween";
import { createCanvas, loadImage } from "@effing/canvas";
import type { RunnerArgs, AnnieRunnerReturn } from "@effing/fn";

export const propsSchema = z.object({
  imageUrl: z.url(),
  frameCount: z.number().int().min(1).optional(),
  zoomLevel: z.number().optional(),
  // From 0 to 1 (black), for text over the photo
  darkness: z.number().min(0).max(1).optional(),
});

export type PhotoZoomProps = z.infer<typeof propsSchema>;

export const previewProps: PhotoZoomProps = {
  imageUrl: "https://static.effing.dev/picsum/1080/1080/coffee.jpg",
  frameCount: 120,
  zoomLevel: 0.2,
};

export async function* runner({
  props: { imageUrl, frameCount = 90, zoomLevel = 0.2, darkness = 0 },
  bounds: { width, height },
}: RunnerArgs<PhotoZoomProps>): AnnieRunnerReturn {
  // Fetch and decode the source image
  const image = await loadImage(imageUrl);

  // Cover-crop the source to the target aspect ratio before zooming
  const targetAspect = width / height;
  const imageAspect = image.width / image.height;
  const baseW =
    imageAspect > targetAspect ? image.height * targetAspect : image.width;
  const baseH =
    imageAspect > targetAspect ? image.height : image.width / targetAspect;

  // Generate frames with zoom effect
  yield* tween(frameCount, async ({ lower: p }) => {
    const zoomValue = 1 + zoomLevel * easeOutQuad(p);

    // Source rectangle shrinks toward center as zoom increases
    const sw = baseW / zoomValue;
    const sh = baseH / zoomValue;
    const sx = (image.width - sw) / 2;
    const sy = (image.height - sh) / 2;

    const canvas = createCanvas(width, height);
    const ctx = canvas.getContext("2d");
    ctx.drawImage(image, sx, sy, sw, sh, 0, 0, width, height);
    ctx.fillStyle = `rgba(0, 0, 0, ${darkness})`;
    ctx.fillRect(0, 0, width, height);

    return canvas.encode("jpeg");
  });
}
