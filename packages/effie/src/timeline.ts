import type {
  EffieData,
  EffieLayer,
  EffieSegment,
  EffieSources,
} from "./types";

/** Where a segment sits in the film, for the layers in it. */
export type EffieTimelineSpan = {
  /** When the segment begins, in seconds of the film; its transition in starts here. */
  start: number;
  /** How long it lasts, in seconds, its transition in included. */
  duration: number;
  /** Its length in frames. */
  frameCount: number;
};

export type EffieTimelineSegment<S extends EffieSources> = Omit<
  EffieSegment<S>,
  "duration" | "layers"
> & {
  until: number;
  layers:
    | EffieLayer<S>[]
    | ((
        segment: EffieTimelineSpan,
      ) => EffieLayer<S>[] | Promise<EffieLayer<S>[]>);
};

export type EffieTimelineData<S extends EffieSources> = Omit<
  EffieData<S>,
  "fps" | "segments"
> & { segments: EffieTimelineSegment<S>[] };

export function effieTimeline({
  fps,
  bpm,
  firstBeat = 0,
}: {
  fps: number;
  bpm?: number;
  firstBeat?: number;
}) {
  const toFrame = (seconds: number) => Math.round(seconds * fps);
  const beats = (count: number) => {
    if (bpm === undefined) throw new Error("the timeline has no bpm");
    return (count * 60) / bpm;
  };
  return {
    beat: (n: number) => toFrame(firstBeat + beats(n)) / fps,
    beats,
    async effieData<S extends EffieSources>({
      segments,
      ...data
    }: EffieTimelineData<S>): Promise<EffieData<S>> {
      let cut = 0;
      const placed = segments.map(({ until, layers, ...segment }, i) => {
        const end = toFrame(until);
        if (!(end > cut)) {
          throw new Error(
            `segment ${i} runs until ${until} s, but the one before it already runs until ${cut / fps} s`,
          );
        }
        const lead =
          i > 0 && segment.transition
            ? toFrame(segment.transition.duration)
            : 0;
        const start = cut - lead;
        const frameCount = end - start;
        cut = end;
        return {
          segment,
          layers,
          span: { start: start / fps, duration: frameCount / fps, frameCount },
        };
      });
      return {
        ...data,
        fps,
        segments: await Promise.all(
          placed.map(async ({ segment, layers, span }, i) => ({
            ...segment,
            // Renderers ignore a transition into the first segment.
            ...(i === 0 ? { transition: undefined } : null),
            duration: span.duration,
            layers: typeof layers === "function" ? await layers(span) : layers,
          })),
        ),
      };
    },
  };
}
