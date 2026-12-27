import type { ReactElement } from "react";
import type { CanvasUnderTest } from "./canvases/canvas.ts";
import {
  PICTURE_TOLERANCE,
  centreOf,
  layoutDifferences,
  pictureDifference,
  within,
} from "./compare.ts";
import type { Layout, PictureDifference } from "./compare.ts";
import { IMAGES } from "./fixture.ts";
import type { CanvasFixture, Fixture } from "./fixture.ts";
import type { Picture } from "./pictures.ts";
import type { Reference } from "./reference-files.ts";

/**
 * How far a moving thing may be from its path, in pixels. Skia draws a shape on
 * quarters of a pixel, so it is never on it exactly.
 */
const PATH_TOLERANCE = 0.2;

export interface Verdict {
  passed: boolean;
  /** What is wrong, each on a line of its own. */
  problems: string[];
  /** How far off Chrome's picture `picture` is. */
  difference?: PictureDifference;
  picture?: Picture;
}

type Drawn = ReactElement | CanvasFixture["draw"];

async function draw(
  canvas: CanvasUnderTest,
  fixture: Fixture,
  drawn: Drawn,
  matrix?: number[],
): Promise<{ picture: Picture; layout?: Layout }> {
  const { width, height } = fixture;
  const on = await canvas.start(width, height, fixture.fonts);
  let layout: Layout | undefined;
  if (typeof drawn === "function") {
    await drawn(on.ctx, { ...on.env, width, height, images: IMAGES });
  } else {
    if (matrix) on.ctx.setTransform(new on.env.DOMMatrix(matrix));
    else layout = await on.measure?.(drawn);
    await on.render(drawn);
  }
  const data = on.pixels();
  if (data.length !== width * height * 4) {
    throw new Error(`gives ${data.length} bytes for ${width}x${height} pixels`);
  }
  return { picture: { width, height, data }, layout };
}

async function problemsOf(
  canvas: CanvasUnderTest,
  fixture: Fixture,
  reference: Reference | undefined,
): Promise<Omit<Verdict, "passed"> & { layoutDiffers?: boolean }> {
  switch (fixture.kind) {
    case "error":
      try {
        await draw(canvas, fixture, fixture.drawn);
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        return {
          problems: fixture.message.test(message)
            ? []
            : [
                `fails with "${message}", which doesn't match ${fixture.message}`,
              ],
        };
      }
      return { problems: ["draws without an error"] };

    case "motion": {
      const problems: string[] = [];
      let start: { x: number; y: number } | undefined;
      for (let frame = 0; frame < fixture.frames; frame++) {
        const { picture } = await draw(canvas, fixture, fixture.at(frame));
        const centre = centreOf(picture);
        start ??= centre;
        const moved = [centre.x - start.x, centre.y - start.y];
        const wanted = [frame * fixture.step.x, frame * fixture.step.y];
        if (
          !moved.every((at, i) => Math.abs(at - wanted[i]!) <= PATH_TOLERANCE)
        ) {
          const points = [moved, wanted].map((point) =>
            point.map((n) => n.toFixed(2)).join(),
          );
          problems.push(
            `has moved by ${points[0]} at frame ${frame}, not ${points[1]}`,
          );
        }
      }
      return { problems };
    }

    case "page":
    case "canvas": {
      if (!reference) return { problems: ["has no reference"] };
      const { picture, layout } = await draw(
        canvas,
        fixture,
        fixture.kind === "page" ? fixture.element : fixture.draw,
        fixture.kind === "page" ? fixture.matrix : undefined,
      );
      const moved =
        layout && reference.layout
          ? layoutDifferences(reference.layout, layout)
          : [];
      const difference = pictureDifference(reference.picture, picture);
      const problems = [...moved];
      if (!within(difference, PICTURE_TOLERANCE)) {
        const { worst, share } = difference;
        problems.push(
          `the picture is off by up to ${worst.toFixed()}, and in ${share.toFixed(1)}% of its squares`,
        );
      }
      return { problems, difference, picture, layoutDiffers: moved.length > 0 };
    }
  }
}

/** Whether `canvas` draws `fixture` as it should; `label` is its known name. */
export async function judge(
  canvas: CanvasUnderTest,
  label: string,
  fixture: Fixture,
  reference?: Reference,
): Promise<Verdict> {
  const known = canvas.known?.[label];
  let found;
  try {
    found = await problemsOf(canvas, fixture, reference);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    found = { problems: [`throws: ${message}`] };
  }
  const { layoutDiffers, ...verdict } = found;
  if (!known) return { ...verdict, passed: verdict.problems.length === 0 };
  if (verdict.problems.length === 0) {
    return {
      ...verdict,
      passed: false,
      problems: [`no longer differs: remove it from the known differences`],
    };
  }
  const { difference } = verdict;
  const passed =
    difference && known.picture
      ? within(difference, known.picture) &&
        (known.layout === true || !layoutDiffers)
      : !difference && !known.picture;
  return { ...verdict, passed };
}
