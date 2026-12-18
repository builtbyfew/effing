import { describe, expect, it } from "vitest";
import { checkEffie } from "./effie";

type Segment = Record<string, unknown>;

function effie(segments: Segment[], extra: Record<string, unknown> = {}) {
  return {
    width: 1080,
    height: 1080,
    fps: 30,
    cover: "https://example.com/cover.png",
    background: { type: "color", color: "black" },
    segments,
    ...extra,
  };
}

function layer(extra: Record<string, unknown> = {}) {
  return { type: "image", source: "https://example.com/a.png", ...extra };
}

function messages(raw: unknown): string[] {
  return checkEffie(raw).findings.map((f) => `${f.severity}: ${f.message}`);
}

describe("checkEffie", () => {
  it("passes a plain composition and reports its length", () => {
    const result = checkEffie(
      effie([
        { duration: 3, layers: [layer()] },
        {
          duration: 3,
          layers: [layer()],
          transition: { type: "fade", duration: 1 },
        },
      ]),
    );
    expect(result).toEqual({
      findings: [],
      duration: 5,
      shown: [
        { at: "segments[0].layers[0]", source: "https://example.com/a.png" },
        { at: "segments[1].layers[0]", source: "https://example.com/a.png" },
      ],
    });
  });

  it("reports schema errors with their path", () => {
    expect(
      messages(effie([{ duration: 3, layers: [{ type: "image" }] }])),
    ).toEqual([
      expect.stringMatching(/^error: segments\[0\]\.layers\[0\]\.source: /),
    ]);
  });

  it("flags odd dimensions", () => {
    expect(
      messages(effie([{ duration: 1, layers: [] }], { width: 1081 })),
    ).toEqual([
      "warning: width 1081 isn't even: FFS rounds it down to 1080 for H.264",
    ]);
  });

  it("flags a transition on the first segment", () => {
    expect(
      messages(
        effie([
          {
            duration: 1,
            layers: [],
            transition: { type: "fade", duration: 0.5 },
          },
        ]),
      ),
    ).toEqual([
      "warning: segments[0].transition is ignored: the first segment has nothing to transition from",
    ]);
  });

  it("flags a segment squeezed between two transitions", () => {
    const fade = { type: "fade", duration: 0.6 };
    expect(
      messages(
        effie([
          { duration: 2, layers: [] },
          { duration: 1, layers: [], transition: fade },
          { duration: 2, layers: [], transition: fade },
        ]),
      ),
    ).toEqual([
      "warning: segments[1]: its incoming (0.6s) and outgoing (0.6s) transitions overlap in its 1s, so it's never on screen on its own",
    ]);
  });

  it("doesn't flag back-to-back transitions that just fit", () => {
    const fade = { type: "fade", duration: 0.5 };
    expect(
      messages(
        effie([
          { duration: 2, layers: [] },
          { duration: 1, layers: [], transition: fade },
          { duration: 2, layers: [], transition: fade },
        ]),
      ),
    ).toEqual([]);
  });

  it("flags a negative delay and a delay past the segment", () => {
    expect(
      messages(
        effie([
          {
            duration: 2,
            layers: [layer({ delay: -0.5 }), layer({ delay: 2 })],
          },
        ]),
      ),
    ).toEqual([
      "error: segments[0].layers[0].delay (-0.5s) is negative: FFS stretches the segment's video, so it runs out of sync with its audio",
      "error: segments[0].layers[1].delay (2s) is at or past the end of its 2s segment, so the layer never shows",
    ]);
  });

  it("flags a layer that is never visible, in frames", () => {
    expect(
      messages(
        effie([
          {
            duration: 2,
            layers: [
              layer({ from: 1, until: 0.5 }),
              // One frame: shown.
              layer({ from: 1, until: 1 }),
            ],
          },
        ]),
      ),
    ).toEqual([
      "error: segments[0].layers[0] is never visible: it shows from 1s until 0.5s in a 2s segment",
    ]);
  });

  it("counts a layer's visibility from its delay", () => {
    expect(
      messages(
        effie([
          { duration: 3, layers: [layer({ from: 0, delay: 2, until: 1 })] },
        ]),
      ),
    ).toEqual([
      "error: segments[0].layers[0] is never visible: it shows from 0s until 1s, but its content only starts at 2s (delay)",
    ]);
  });

  it("flags a fade-in that never plays as an error", () => {
    expect(
      messages(
        effie([
          {
            duration: 2,
            layers: [
              layer({ effects: [{ type: "fade-in", start: 2, duration: 1 }] }),
            ],
          },
        ]),
      ),
    ).toEqual([
      "error: segments[0].layers[0].effects[0] never plays: it starts 2s into the layer, on or past the layer's last frame (1.967s), so the layer stays transparent",
    ]);
  });

  it("flags a fade-in that starts on the layer's last frame", () => {
    expect(
      messages(
        effie([
          {
            duration: 2,
            layers: [
              layer({
                effects: [{ type: "fade-in", start: 59 / 30, duration: 1 }],
              }),
            ],
          },
        ]),
      ),
    ).toEqual([
      "error: segments[0].layers[0].effects[0] never plays: it starts 1.967s into the layer, on or past the layer's last frame (1.967s), so the layer stays transparent",
    ]);
  });

  it("flags a fade-in that starts within half a frame of the layer's end", () => {
    const fadeIn = (start: number, duration = 1) =>
      messages(
        effie([
          {
            duration: 2,
            layers: [
              layer({ effects: [{ type: "fade-in", start, duration }] }),
            ],
          },
        ]),
      );
    const never =
      "error: segments[0].layers[0].effects[0] never plays: it starts 1.967s into the layer, on or past the layer's last frame (1.967s), so the layer stays transparent";
    expect(fadeIn(1.96)).toEqual([never]);
    expect(fadeIn(1.96, 0.2 / 30)).toEqual([never]);
    expect(fadeIn(1.95)).toEqual([never]);
    // Just under half a frame: FFmpeg truncates to microseconds, rounds down.
    expect(fadeIn(1.94999999)).toEqual([
      expect.stringMatching(/effects\[0\] is cut off/),
    ]);
    // Printed as 2.1399999999999997: FFmpeg truncates it to frame 53 of 55.
    expect(
      messages(
        effie(
          [
            {
              duration: 2.2,
              layers: [
                layer({
                  effects: [
                    { type: "fade-in", start: 0.01 + 2.13, duration: 0.5 },
                  ],
                }),
              ],
            },
          ],
          { fps: 25 },
        ),
      ),
    ).toEqual([expect.stringMatching(/effects\[0\] is cut off/)]);
    // 1.14 * 25 is a hair under 28.5 in floating point; FFmpeg rounds it up.
    expect(
      messages(
        effie(
          [
            {
              duration: 1.2,
              layers: [
                layer({
                  effects: [{ type: "fade-in", start: 1.14, duration: 0.5 }],
                }),
              ],
            },
          ],
          { fps: 25 },
        ),
      ),
    ).toEqual([
      "error: segments[0].layers[0].effects[0] never plays: it starts 1.16s into the layer, on or past the layer's last frame (1.16s), so the layer stays transparent",
    ]);
    expect(fadeIn(1.94)).toEqual([
      expect.stringMatching(/effects\[0\] is cut off/),
    ]);
  });

  it("flags effects that are over before the layer shows", () => {
    expect(
      messages(
        effie([
          {
            duration: 5,
            layers: [
              layer({
                from: 3,
                effects: [
                  { type: "fade-out", start: 0, duration: 1 },
                  { type: "fade-in", start: 0, duration: 1 },
                ],
              }),
            ],
          },
        ]),
      ),
    ).toEqual([
      "error: segments[0].layers[0].effects[0] is over before the layer shows: it ends 1s into the layer, which shows from 3s, so the layer stays transparent",
      "warning: segments[0].layers[0].effects[1] is over before the layer shows: it ends 1s into the layer, which shows from 3s",
    ]);
  });

  it("rounds a fade-out's end to a frame, as FFmpeg does", () => {
    const fadeOut = (start: number, duration: number) =>
      messages(
        effie(
          [
            {
              duration: 1,
              layers: [
                layer({
                  from: 0.04,
                  effects: [{ type: "fade-out", start, duration }],
                }),
              ],
            },
          ],
          { fps: 25 },
        ),
      );
    // Starts on frame 1 and ends on frame 2: frame 1 still shows.
    expect(fadeOut(0.02, 0.02)).toEqual([]);
    // A sub-frame fade still takes a frame: it ends on frame 2.
    expect(fadeOut(0.04, 0.01)).toEqual([]);
    // Ends on frame 1, the first frame the layer shows.
    expect(fadeOut(0, 0.04)).toEqual([
      "error: segments[0].layers[0].effects[0] is over before the layer shows: it ends 0.04s into the layer, which shows from 0.04s, so the layer stays transparent",
    ]);
  });

  it("times a fade-out by the frames FFmpeg puts it on", () => {
    const fadeOut = (start: number, duration: number) =>
      messages(
        effie(
          [
            {
              duration: 1,
              layers: [
                layer({ effects: [{ type: "fade-out", start, duration }] }),
              ],
            },
          ],
          { fps: 32 },
        ),
      );
    // Half a frame before the end: FFmpeg starts it on frame 32, past the
    // layer's last frame (31).
    expect(fadeOut(63 / 64, 1 / 64)).toEqual([
      "warning: segments[0].layers[0].effects[0] never plays: it starts 1s into the layer, after the layer is gone (1s)",
    ]);
    // Starts on frame 1 and takes 32 frames: one frame past the end, but
    // ending in time, is rounding; ending a frame late, or two frames past
    // the end, is cut off.
    expect(fadeOut(1 / 64, 63 / 64)).toEqual([]);
    expect(fadeOut(1 / 32, 1)).toEqual([
      "warning: segments[0].layers[0].effects[0] is cut off: it runs until 1.031s into the layer, but the layer is gone after 1s",
    ]);
    expect(fadeOut(2 / 32, 1)).toEqual([
      "warning: segments[0].layers[0].effects[0] is cut off: it runs until 1.063s into the layer, but the layer is gone after 1s",
    ]);
    // Starts on the last frame (31), where it changes nothing yet.
    expect(fadeOut(31 / 32, 1 / 32)).toEqual([
      "warning: segments[0].layers[0].effects[0] never plays: it starts 0.969s into the layer, on the layer's last frame",
    ]);
    // Ends exactly on the layer's end.
    expect(fadeOut(0.5, 0.5)).toEqual([]);
  });

  it("flags a negative fade start", () => {
    expect(
      messages(
        effie([
          {
            duration: 2,
            layers: [
              layer({
                effects: [{ type: "fade-in", start: -0.5, duration: 1 }],
              }),
            ],
          },
        ]),
      ),
    ).toEqual([
      "error: segments[0].layers[0].effects[0].start (-0.5s) is negative, which FFmpeg's fade rejects",
    ]);
  });

  it("flags effects without a duration", () => {
    expect(
      messages(
        effie([
          {
            duration: 2,
            layers: [
              layer({
                effects: [
                  { type: "saturate-in", start: 0, duration: 0 },
                  { type: "scroll", direction: "up", duration: 0, distance: 1 },
                  { type: "fade-out", start: 1, duration: 0 },
                ],
                motion: { type: "slide", direction: "left", duration: 0 },
              }),
            ],
          },
        ]),
      ),
    ).toEqual([
      "warning: segments[0].layers[0].effects[0] has no duration, so it doesn't animate",
      "error: segments[0].layers[0].effects[1] has no duration, so FFS can't render it",
      "error: segments[0].layers[0].effects[2] has no duration, which FFmpeg's fade takes as its default of 25 frames",
      "warning: segments[0].layers[0].motion has no duration, so it doesn't animate",
    ]);
  });

  it("flags effect times FFmpeg can't read", () => {
    expect(
      messages(
        effie([
          {
            duration: 2,
            layers: [
              layer({
                effects: [
                  { type: "fade-out", start: 1e-7, duration: 1 },
                  { type: "fade-in", start: 0, duration: 1e-7 },
                  // Saturation goes into an expression, which reads it.
                  { type: "saturate-in", start: 0.1 + 0.2 - 0.3, duration: 1 },
                ],
              }),
            ],
          },
        ]),
      ),
    ).toEqual([
      "error: segments[0].layers[0].effects[0].start (1e-7) can't be read by FFmpeg: round it",
      "error: segments[0].layers[0].effects[1].duration (1e-7) can't be read by FFmpeg: round it",
    ]);
  });

  it("flags a transition shorter than a frame", () => {
    expect(
      messages(
        effie([
          { duration: 2, layers: [layer()] },
          {
            duration: 2,
            layers: [layer()],
            transition: { type: "fade", duration: 0.01 },
          },
        ]),
      ),
    ).toEqual([
      "warning: segments[1].transition (0.01s) is shorter than one frame at 30 fps, so FFS cuts instead",
    ]);
  });

  it("flags layers that only show during a transition", () => {
    const fade = { type: "fade", duration: 1 };
    expect(
      messages(
        effie([
          { duration: 3, layers: [layer({ from: 2.5 })] },
          { duration: 3, layers: [layer({ until: 0.5 })], transition: fade },
        ]),
      ),
    ).toEqual([
      "warning: segments[0].layers[0] only shows while the next segment transitions in (the last 1s)",
      "warning: segments[1].layers[0] only shows while its segment transitions in (the first 1s)",
    ]);
  });

  it("flags an entry effect that plays entirely during the transition in", () => {
    const fade = { type: "fade", duration: 1 };
    expect(
      messages(
        effie([
          { duration: 3, layers: [] },
          {
            duration: 3,
            transition: fade,
            layers: [
              layer({
                effects: [{ type: "fade-in", start: 0, duration: 0.5 }],
              }),
              layer({
                delay: 0.5,
                effects: [{ type: "fade-in", start: 0, duration: 1 }],
              }),
            ],
          },
        ]),
      ),
    ).toEqual([
      "warning: segments[1].layers[0].effects[0] plays entirely while its segment transitions in (the first 1s), so it's hard to see",
    ]);
  });

  it("flags effects and motion that never play or are cut off", () => {
    expect(
      messages(
        effie([
          {
            duration: 4,
            layers: [
              layer({
                delay: 1,
                effects: [
                  { type: "fade-out", start: 3.5, duration: 0.5 },
                  { type: "fade-out", start: 2.5, duration: 1 },
                  { type: "fade-out", start: 2.5, duration: 0.5 },
                ],
                motion: { type: "bounce", start: 2.5 },
              }),
            ],
          },
        ]),
      ),
    ).toEqual([
      "warning: segments[0].layers[0].effects[0] never plays: it starts 3.5s into the layer, after the layer is gone (3s)",
      "warning: segments[0].layers[0].effects[1] is cut off: it runs until 3.5s into the layer, but the layer is gone after 3s",
      "warning: segments[0].layers[0].motion is cut off: it runs until 3.5s into the layer, but the layer is gone after 3s",
    ]);
  });

  it("flags a slide that leaves its layer off the frame", () => {
    const slide = (extra: Record<string, unknown>) =>
      layer({
        delay: 1,
        motion: { type: "slide", direction: "left", ...extra },
      });
    expect(
      messages(
        effie([
          {
            duration: 4,
            layers: [
              // Slides in after the layer is gone, or on its last frame.
              slide({ start: 3.5 }),
              slide({ start: 2.9667 }),
              // Slides out before the layer shows from 2s.
              { ...slide({ reverse: true, duration: 0.5 }), from: 2 },
              // Half the frame's width away: some of the layer shows.
              slide({ start: 3.5, distance: 0.5 }),
              // From 4 frame widths away, still 2 away on the last frame.
              slide({ start: 2.5, distance: 4 }),
              // Eased, 0.78 of a frame width away on the last frame.
              slide({ start: 2.5, easing: "ease-in" }),
              // Jumps at its start, after the layer is gone or before it
              // shows.
              slide({ start: 3.5, duration: 0 }),
              { ...slide({ reverse: true, duration: 0 }), from: 2 },
              // Starts on the layer's last frame once snapped to a frame, as
              // FFS snaps it.
              slide({ start: 2.96, duration: 0.03 }),
              // Snapped to the layer's first frame, it's over on the second, where
              // the layer first shows.
              {
                ...slide({ reverse: true, start: 0.01, duration: 0.03 }),
                from: 1 + 1 / 30,
              },
            ],
          },
        ]),
      ),
    ).toEqual([
      "warning: segments[0].layers[0].motion hasn't slid onto the frame by the layer's last frame (2.967s): a layer no bigger than the frame never shows",
      "warning: segments[0].layers[1].motion hasn't slid onto the frame by the layer's last frame (2.967s): a layer no bigger than the frame never shows",
      "warning: segments[0].layers[2].motion has slid off the frame by the time the layer shows (1s): a layer no bigger than the frame never shows",
      "warning: segments[0].layers[3].motion never plays: it starts 3.5s into the layer, after the layer is gone (3s)",
      "warning: segments[0].layers[4].motion hasn't slid onto the frame by the layer's last frame (2.967s): a layer no bigger than the frame never shows",
      "warning: segments[0].layers[5].motion is cut off: it runs until 3.5s into the layer, but the layer is gone after 3s",
      "warning: segments[0].layers[6].motion has no duration, so it doesn't animate",
      "warning: segments[0].layers[6].motion hasn't slid onto the frame by the layer's last frame (2.967s): a layer no bigger than the frame never shows",
      "warning: segments[0].layers[7].motion has no duration, so it doesn't animate",
      "warning: segments[0].layers[7].motion has slid off the frame by the time the layer shows (1s): a layer no bigger than the frame never shows",
      "warning: segments[0].layers[8].motion hasn't slid onto the frame by the layer's last frame (2.967s): a layer no bigger than the frame never shows",
      "warning: segments[0].layers[9].motion has slid off the frame by the time the layer shows (0.033s): a layer no bigger than the frame never shows",
    ]);
  });

  it("flags effects and motion with a negative duration", () => {
    expect(
      messages(
        effie([
          {
            duration: 4,
            layers: [
              layer({
                effects: [
                  { type: "fade-in", start: 0, duration: -1 },
                  { type: "saturate-in", start: 1, duration: -1 },
                ],
                motion: { type: "shake", duration: -1 },
              }),
            ],
          },
        ]),
      ),
    ).toEqual([
      "error: segments[0].layers[0].effects[0] has a negative duration (-1s), which FFmpeg's fade rejects",
      "warning: segments[0].layers[0].effects[1] has a negative duration (-1s), so it doesn't play as meant",
      "warning: segments[0].layers[0].motion has a negative duration (-1s), so it doesn't play as meant",
    ]);
  });

  it("flags a scroll that ends before its layer", () => {
    const scroll = (duration: number) => ({
      type: "scroll",
      direction: "left",
      distance: 0.2,
      duration,
    });
    expect(
      messages(
        effie([
          {
            duration: 4,
            layers: [
              layer({ effects: [scroll(2)] }),
              layer({ effects: [scroll(4)] }),
              // Lands on the layer's last frame.
              layer({ effects: [scroll(4 - 1 / 30)] }),
            ],
          },
        ]),
      ),
    ).toEqual([
      "warning: segments[0].layers[0].effects[0] scrolls for 2s but the layer lasts 4s from its delay, so it keeps scrolling past where it was meant to stop",
    ]);
  });

  it("flags audio fades longer than the audio plays", () => {
    const audio = (fadeIn: number, fadeOut: number) => ({
      source: "https://example.com/a.mp3",
      fadeIn,
      fadeOut,
    });
    expect(
      messages(
        effie(
          [
            // Plays 2s: the next transition starts 1s before its end.
            { duration: 3, layers: [], audio: audio(1, 1.5) },
            {
              duration: 3,
              layers: [],
              transition: { type: "fade", duration: 1 },
            },
          ],
          { audio: audio(2, 2) },
        ),
      ),
    ).toEqual([
      "warning: segments[0].audio fades in and out over 2.5s but plays for 2s",
    ]);
  });

  it("lists where it shows each source, and how many annie frames play", () => {
    const annie = (extra: Record<string, unknown> = {}) =>
      layer({
        type: "animation",
        source: "https://example.com/a.tar",
        ...extra,
      });
    const layers = (segments: Segment[], extra = {}) =>
      checkEffie(effie(segments, extra)).shown;

    expect(
      layers(
        [
          {
            duration: 3,
            layers: [annie(), annie({ delay: 1, until: 2.5 }), layer()],
          },
          {
            duration: 2,
            background: { type: "image", source: "#bg" },
            layers: [annie({ source: "#intro" })],
            transition: { type: "fade", duration: 1 },
          },
        ],
        {
          background: { type: "video", source: "https://example.com/bg.mp4" },
          sources: {
            intro: "https://example.com/intro.tar",
            bg: "https://example.com/bg.png",
          },
        },
      ),
    ).toEqual([
      { at: "background", source: "https://example.com/bg.mp4" },
      {
        at: "segments[0].layers[0]",
        source: "https://example.com/a.tar",
        playedFrames: 90,
      },
      // From its delay (1s) to its until (2.5s), both frames included.
      {
        at: "segments[0].layers[1]",
        source: "https://example.com/a.tar",
        playedFrames: 46,
      },
      { at: "segments[0].layers[2]", source: "https://example.com/a.png" },
      { at: "segments[1].background", source: "https://example.com/bg.png" },
      {
        at: "segments[1].layers[0]",
        source: "https://example.com/intro.tar",
        playedFrames: 60,
      },
    ]);
    // Frames that play before the layer shows from `from` count too, and
    // none play past the segment's end.
    expect(
      layers([
        { duration: 3, layers: [annie({ from: 2 }), annie({ until: 9 })] },
      ]),
    ).toEqual([
      {
        at: "segments[0].layers[0]",
        source: "https://example.com/a.tar",
        playedFrames: 90,
      },
      {
        at: "segments[0].layers[1]",
        source: "https://example.com/a.tar",
        playedFrames: 90,
      },
    ]);
    // A layer that never shows plays nothing.
    expect(
      layers([{ duration: 2, layers: [annie({ from: 1, until: 0.5 })] }]),
    ).toEqual([
      { at: "segments[0].layers[0]", source: "https://example.com/a.tar" },
    ]);
  });

  it("flags segment audio that a transition covers entirely", () => {
    expect(
      messages(
        effie([
          {
            duration: 1,
            layers: [layer()],
            audio: { source: "https://example.com/a.mp3" },
          },
          {
            duration: 1,
            layers: [layer()],
            transition: { type: "fade", duration: 1 },
          },
        ]),
      ),
    ).toContain(
      "warning: segments[0].audio never plays: the next transition covers its segment",
    );
  });

  it("flags unused sources", () => {
    expect(
      messages(
        effie([{ duration: 1, layers: [layer({ source: "#used" })] }], {
          sources: {
            used: "https://example.com/a.png",
            spare: "https://example.com/b.png",
          },
        }),
      ),
    ).toEqual(['warning: sources["spare"] is never used']);
  });
});
