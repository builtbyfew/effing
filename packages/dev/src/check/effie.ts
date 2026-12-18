import { effieDataWithFilesSchema, snapEffieDataToFrames } from "@effing/effie";
import type { EffieAudio, EffieData, EffieSources } from "@effing/effie";
import { error, warning } from "./findings";
import type { Finding } from "./findings";

type Effie = EffieData<EffieSources<string>, string>;
type Layer = Effie["segments"][number]["layers"][number];

/** What `effing render` finds in an effie, and how long the video runs. */
export type EffieCheck = {
  findings: Finding[];
  /** The video's length in seconds, when the effie is valid. */
  duration?: number;
  /** Where it shows each source, in order, when the effie is valid. */
  shown?: ShownSource[];
};

/**
 * A source FFS fetches to render the effie (a background or a layer), with
 * `#` references resolved. For an annie layer that shows, `playedFrames` is
 * how many of its annie's frames play before the layer ends, counting from
 * the annie's first (at `delay`), so frames that play before the layer shows
 * from `from` count too.
 */
export type ShownSource = {
  at: string;
  source: string;
  playedFrames?: number;
};

/**
 * Checks an effie for compositions that FFS can't render, or renders in a way
 * that's likely not what was meant. Times are compared in frames, as FFS
 * snaps them (see `snapEffieDataToFrames`), so off-grid values aren't a
 * finding of their own.
 */
export function checkEffie(raw: unknown): EffieCheck {
  // Local files are allowed: `effing render --allow-local-files` renders them.
  const parsed = effieDataWithFilesSchema.safeParse(raw);
  if (!parsed.success) {
    return {
      findings: parsed.error.issues.map((issue) =>
        error(`${formatPath(issue.path)}${issue.message}`),
      ),
    };
  }
  const effie = snapEffieDataToFrames(parsed.data as Effie);
  const { fps, width, height, segments } = effie;
  const frames = (seconds: number) => Math.round(seconds * fps);
  const time = (frameCount: number) => `${round(frameCount / fps)}s`;
  const findings: Finding[] = [];
  const shown: ShownSource[] = [];
  const show = (at: string, source: string, playedFrames?: number) => {
    const resolved = source.startsWith("#")
      ? effie.sources?.[source.slice(1)]
      : source;
    if (resolved === undefined) return;
    shown.push({
      at,
      source: resolved,
      ...(playedFrames !== undefined && { playedFrames }),
    });
  };
  if ("source" in effie.background) show("background", effie.background.source);

  for (const [name, size] of [
    ["width", width],
    ["height", height],
  ] as const) {
    if (size % 2 !== 0) {
      findings.push(
        warning(
          `${name} ${size} isn't even: FFS rounds it down to ${Math.floor(size / 2) * 2} for H.264`,
        ),
      );
    }
  }

  if (segments[0]!.transition) {
    findings.push(
      warning(
        "segments[0].transition is ignored: the first segment has nothing to transition from",
      ),
    );
  }

  let totalFrames = 0;
  for (const [i, segment] of segments.entries()) {
    const at = `segments[${i}]`;
    const raw = parsed.data.segments[i]?.transition;
    if (i > 0 && raw && !segment.transition) {
      findings.push(
        warning(
          `${at}.transition (${raw.duration}s) is shorter than one frame at ${fps} fps, so FFS cuts instead`,
        ),
      );
    }
    const length = frames(segment.duration);
    const incoming = i > 0 ? frames(segment.transition?.duration ?? 0) : 0;
    const outgoing = frames(segments[i + 1]?.transition?.duration ?? 0);
    totalFrames += length - incoming;

    if (incoming + outgoing > length) {
      findings.push(
        warning(
          `${at}: its incoming (${time(incoming)}) and outgoing (${time(outgoing)}) transitions overlap in its ${time(length)}, so it's never on screen on its own`,
        ),
      );
    }

    if (segment.audio) {
      // Segment audio stops where the next transition starts.
      findings.push(
        ...checkAudio(
          `${at}.audio`,
          segment.audio,
          length - outgoing,
          fps,
          time,
        ),
      );
    }

    if (segment.background && "source" in segment.background) {
      show(`${at}.background`, segment.background.source);
    }

    for (const [j, layer] of segment.layers.entries()) {
      const checked = checkLayer(`${at}.layers[${j}]`, layer, {
        length,
        incoming,
        outgoing,
        frames,
        time,
        fps,
      });
      findings.push(...checked.findings);
      show(
        `${at}.layers[${j}]`,
        layer.source,
        layer.type === "animation" ? checked.contentFrames : undefined,
      );
    }
  }

  if (effie.audio) {
    findings.push(...checkAudio("audio", effie.audio, totalFrames, fps, time));
  }

  for (const name of unusedSources(effie)) {
    findings.push(warning(`sources["${name}"] is never used`));
  }

  return { findings, duration: round(totalFrames / fps), shown };
}

function checkLayer(
  at: string,
  layer: Layer,
  segment: {
    length: number;
    incoming: number;
    outgoing: number;
    frames: (seconds: number) => number;
    time: (frames: number) => string;
    fps: number;
  },
): { findings: Finding[]; contentFrames?: number } {
  const { length, incoming, outgoing, frames, time, fps } = segment;
  const delay = layer.delay ?? 0;
  if (delay < 0) {
    return {
      findings: [
        error(
          `${at}.delay (${delay}s) is negative: FFS stretches the segment's video, so it runs out of sync with its audio`,
        ),
      ],
    };
  }
  const delayFrame = frames(delay);
  if (delayFrame >= length) {
    return {
      findings: [
        error(
          `${at}.delay (${delay}s) is at or past the end of its ${time(length)} segment, so the layer never shows`,
        ),
      ],
    };
  }

  // The layer shows from its `from` frame to its `until` frame, both
  // included, within the segment's frames; before `delay` it has no content.
  const fromFrame = frames(layer.from ?? delay);
  const untilFrame = frames(layer.until ?? length / fps);
  const first = Math.max(fromFrame, delayFrame, 0);
  const last = Math.min(untilFrame, length - 1);
  if (last < first) {
    const window = `it shows from ${time(fromFrame)} until ${time(untilFrame)}`;
    return {
      findings: [
        error(
          delayFrame > untilFrame && fromFrame <= untilFrame
            ? `${at} is never visible: ${window}, but its content only starts at ${time(delayFrame)} (delay)`
            : `${at} is never visible: ${window} in a ${time(length)} segment`,
        ),
      ],
    };
  }

  const findings: Finding[] = [];
  if (incoming > 0 && last < incoming) {
    findings.push(
      warning(
        `${at} only shows while its segment transitions in (the first ${time(incoming)})`,
      ),
    );
  } else if (outgoing > 0 && first >= length - outgoing) {
    findings.push(
      warning(
        `${at} only shows while the next segment transitions in (the last ${time(outgoing)})`,
      ),
    );
  }

  // Effects and motion run on the content's clock, which starts at `delay`,
  // and stop when the layer does.
  const contentEnd = last + 1 - delayFrame;
  const timed = [
    ...(layer.effects ?? []).map((effect, k) => {
      const end =
        effect.type === "scroll"
          ? effect.duration * fps
          : (effect.start + effect.duration) * fps;
      const fade = effect.type === "fade-in" || effect.type === "fade-out";
      // FFmpeg's fade starts and ends on whole frames, and is fully
      // transparent (in) or opaque (out) on the first: it takes at least one.
      const startFrame = fade ? ffmpegFrame(effect.start, fps) : 0;
      return {
        at: `${at}.effects[${k}]`,
        type: effect.type,
        duration: effect.duration,
        start: effect.type === "scroll" ? 0 : effect.start * fps,
        startFrame,
        end,
        endFrame: fade
          ? startFrame + Math.max(1, ffmpegFrame(effect.duration, fps))
          : end,
      };
    }),
    ...(layer.motion
      ? [
          {
            at: `${at}.motion`,
            type: "motion",
            duration: layer.motion.duration ?? 1,
            start: frames(layer.motion.start ?? 0),
            startFrame: frames(layer.motion.start ?? 0),
            end:
              frames(layer.motion.start ?? 0) +
              (layer.motion.duration ?? 1) * fps,
            endFrame:
              frames(layer.motion.start ?? 0) +
              (layer.motion.duration ?? 1) * fps,
          },
        ]
      : []),
  ];
  // FFS writes fade times into FFmpeg's fade filter as JavaScript prints
  // them, and its options can't be in exponent notation (1e-7) or start
  // before 0. (Saturation goes into an expression, which can.)
  for (const [k, effect] of (layer.effects ?? []).entries()) {
    if (effect.type !== "fade-in" && effect.type !== "fade-out") continue;
    if (effect.start < 0) {
      findings.push(
        error(
          `${at}.effects[${k}].start (${effect.start}s) is negative, which FFmpeg's fade rejects`,
        ),
      );
    }
    for (const key of ["start", "duration"] as const) {
      const printed = String(effect[key]);
      if (/e/i.test(printed)) {
        findings.push(
          error(
            `${at}.effects[${k}].${key} (${printed}) can't be read by FFmpeg: round it`,
          ),
        );
      }
    }
  }
  const half = 0.5;
  // The first frame the layer shows, on the content's clock.
  const shows = first - delayFrame;
  // A slide moves the layer a frame's width (or height) or more off the
  // frame: one sliding in may not have come onto it by the layer's last
  // frame, and one sliding out may be off it before the layer shows. A
  // layer wider than the frame (a pan) can still show.
  const slide = layer.motion?.type === "slide" ? layer.motion : undefined;
  const stuck = !slide
    ? undefined
    : slide.reverse
      ? slideOffset(slide, shows / fps, fps) >= 1
        ? `has slid off the frame by the time the layer shows (${time(shows)}): a layer no bigger than the frame never shows`
        : undefined
      : slideOffset(slide, (contentEnd - 1) / fps, fps) >= 1
        ? `hasn't slid onto the frame by the layer's last frame (${time(contentEnd - 1)}): a layer no bigger than the frame never shows`
        : undefined;
  for (const {
    at: where,
    type,
    duration,
    start,
    startFrame,
    end,
    endFrame,
  } of timed) {
    // A negative fade start is reported above: FFS can't render it at all.
    if ((type === "fade-in" || type === "fade-out") && start < 0) continue;
    if (duration < 0) {
      findings.push(
        type === "fade-in" || type === "fade-out"
          ? error(
              `${where} has a negative duration (${duration}s), which FFmpeg's fade rejects`,
            )
          : warning(
              `${where} has a negative duration (${duration}s), so it doesn't play as meant`,
            ),
      );
    } else if (duration === 0) {
      findings.push(
        type === "fade-in" || type === "fade-out"
          ? error(
              `${where} has no duration, which FFmpeg's fade takes as its default of 25 frames`,
            )
          : type === "scroll"
            ? error(`${where} has no duration, so FFS can't render it`)
            : warning(`${where} has no duration, so it doesn't animate`),
      );
    }
    if (type === "motion" && stuck) {
      // Only a warning: the layer's size isn't known here.
      findings.push(warning(`${where} ${stuck}`));
      continue;
    }
    if (duration <= 0) continue;
    if (type === "scroll") {
      // Frame n is n / end of the way, so it lands by the last frame.
      if (end < contentEnd - 1 - half) {
        findings.push(
          warning(
            `${where} scrolls for ${time(end)} but the layer lasts ${time(contentEnd)} from its delay, so it keeps scrolling past where it was meant to stop`,
          ),
        );
      }
      continue;
    }
    if (endFrame <= shows + 1e-6) {
      const before = `${where} is over before the layer shows: it ends ${time(endFrame)} into the layer, which shows from ${time(shows)}`;
      findings.push(
        // After a fade-out the layer is transparent: it never shows.
        type === "fade-out"
          ? error(`${before}, so the layer stays transparent`)
          : warning(before),
      );
      continue;
    }
    // A fade-in is fully transparent on the frame it starts on.
    if (type === "fade-in" && startFrame >= contentEnd - 1) {
      findings.push(
        error(
          `${where} never plays: it starts ${time(startFrame)} into the layer, on or past the layer's last frame (${time(contentEnd - 1)}), so the layer stays transparent`,
        ),
      );
      continue;
    }
    // A fade starts and ends on the whole frames FFmpeg puts it on, and
    // changes nothing on the first: one that starts on the layer's last
    // frame (a fade-in did above) never shows.
    const fade = type === "fade-in" || type === "fade-out";
    if (fade && startFrame === contentEnd - 1) {
      findings.push(
        warning(
          `${where} never plays: it starts ${time(startFrame)} into the layer, on the layer's last frame`,
        ),
      );
      continue;
    }
    const startAt = fade ? startFrame : start;
    if (startAt >= contentEnd) {
      const never = `${where} never plays: it starts ${time(startAt)} into the layer, after the layer is gone (${time(contentEnd)})`;
      findings.push(
        type === "saturate-in"
          ? warning(`${never}, so the layer stays desaturated`)
          : warning(never),
      );
      continue;
    }
    // A fade a frame over that ends in time is rounding: its start and its
    // duration each round to a frame of their own.
    if (
      fade
        ? endFrame > contentEnd + 1 ||
          (endFrame > contentEnd && end > contentEnd + half)
        : end > contentEnd + half
    ) {
      findings.push(
        warning(
          `${where} is cut off: it runs until ${time(fade ? endFrame : end)} into the layer, but the layer is gone after ${time(contentEnd)}`,
        ),
      );
      continue;
    }
    const entry =
      type === "fade-in" || type === "saturate-in" || type === "motion";
    if (
      entry &&
      incoming > 0 &&
      (fade
        ? delayFrame + endFrame <= incoming
        : delayFrame + end <= incoming + half)
    ) {
      findings.push(
        warning(
          `${where} plays entirely while its segment transitions in (the first ${time(incoming)}), so it's hard to see`,
        ),
      );
    }
  }
  return { findings, contentFrames: contentEnd };
}

/**
 * How far a slide has moved its layer at a time on the layer's content clock,
 * in frame widths (or heights), as FFS moves it: from its start, snapped to a
 * frame, by the eased share of its distance, all at once when it has no
 * duration.
 */
function slideOffset(
  motion: Extract<NonNullable<Layer["motion"]>, { type: "slide" }>,
  seconds: number,
  fps: number,
): number {
  const start = Math.round((motion.start ?? 0) * fps) / fps;
  const duration = motion.duration ?? 1;
  const t = (seconds - start) / duration;
  const progress =
    seconds < start
      ? 0
      : seconds >= start + duration
        ? 1
        : motion.easing === "ease-in"
          ? t ** 2
          : motion.easing === "ease-out"
            ? 1 - (1 - t) ** 2
            : motion.easing === "ease-in-out"
              ? t < 0.5
                ? 2 * t ** 2
                : 1 - (-2 * t + 2) ** 2 / 2
              : t;
  const distance = Math.abs(motion.distance ?? 1);
  return distance * (motion.reverse ? progress : 1 - progress);
}

/**
 * The frame FFmpeg starts a fade on. FFS writes the time as JavaScript prints
 * it (`st=1.14`); FFmpeg drops the digits past microseconds and rounds to a
 * frame, half up. Parsing the printed digits avoids floating-point error
 * (1.14 * 1e6 is 1139999.9999999998).
 */
function ffmpegFrame(seconds: number, fps: number): number {
  const printed = String(seconds);
  const [whole = "0", fraction = ""] = printed.split(".");
  const us = /e/i.test(printed)
    ? Math.trunc(seconds * 1e6)
    : Math.sign(seconds) *
      (Math.abs(Number(whole)) * 1e6 +
        Number(fraction.slice(0, 6).padEnd(6, "0")));
  return Math.floor((us * fps) / 1e6 + 0.5);
}

function checkAudio(
  at: string,
  audio: EffieAudio<EffieSources<string>, string>,
  playFrames: number,
  fps: number,
  time: (frames: number) => string,
): Finding[] {
  if (playFrames <= 0) {
    return [
      warning(`${at} never plays: the next transition covers its segment`),
    ];
  }
  const fades = (audio.fadeIn ?? 0) + (audio.fadeOut ?? 0);
  if (fades * fps > playFrames + 0.5) {
    return [
      warning(
        `${at} fades in and out over ${round(fades)}s but plays for ${time(playFrames)}`,
      ),
    ];
  }
  return [];
}

function unusedSources(effie: Effie): string[] {
  const used = new Set<string>();
  const use = (source: string | undefined) => {
    if (source?.startsWith("#")) used.add(source.slice(1));
  };
  const useBackground = (background: Effie["background"] | undefined) => {
    if (background && background.type !== "color") use(background.source);
  };
  useBackground(effie.background);
  use(effie.audio?.source);
  for (const segment of effie.segments) {
    useBackground(segment.background);
    use(segment.audio?.source);
    for (const layer of segment.layers) use(layer.source);
  }
  return Object.keys(effie.sources ?? {}).filter((name) => !used.has(name));
}

function formatPath(path: PropertyKey[]): string {
  if (path.length === 0) return "";
  const formatted = path
    .map((key, i) =>
      typeof key === "number"
        ? `[${key}]`
        : `${i > 0 ? "." : ""}${String(key)}`,
    )
    .join("");
  return `${formatted}: `;
}

function round(seconds: number): number {
  return Math.round(seconds * 1000) / 1000;
}
