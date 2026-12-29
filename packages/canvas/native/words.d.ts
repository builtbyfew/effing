// What can be one of a few words, most of them the properties of a context.

export type ImageFormat = "png" | "jpeg" | "qoi";
export type LineCap = "butt" | "round" | "square";
export type LineJoin = "miter" | "round" | "bevel";
export type SmoothingQuality = "low" | "medium" | "high";
export type TextAlign = "start" | "end" | "left" | "right" | "center";
export type TextBaseline =
  "alphabetic" | "top" | "hanging" | "middle" | "ideographic" | "bottom";
export type Direction = "ltr" | "rtl";
export type FontKerning = "auto" | "normal" | "none";
export type Repetition = "" | "repeat" | "repeat-x" | "repeat-y" | "no-repeat";
export type CompositeOperation =
  | "source-over"
  | "source-in"
  | "source-out"
  | "source-atop"
  | "destination-over"
  | "destination-in"
  | "destination-out"
  | "destination-atop"
  | "lighter"
  | "copy"
  | "xor"
  | "multiply"
  | "screen"
  | "overlay"
  | "darken"
  | "lighten"
  | "color-dodge"
  | "color-burn"
  | "hard-light"
  | "soft-light"
  | "difference"
  | "exclusion"
  | "hue"
  | "saturation"
  | "color"
  | "luminosity";
