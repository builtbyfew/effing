import type { Output } from "./output.ts";

export type Kind = "image" | "annie" | "effie";

/**
 * Something to build with effing, as a user would ask for it, and the props it
 * is then tried with, which the agent that builds it never sees.
 */
export type Brief = {
  /** The id of the fn to build, which the prompt names too. */
  id: string;
  kind: Kind;
  /**
   * What the agent is asked for. It names the props, as the cases need them,
   * and what they are for, but not what usually goes wrong.
   */
  prompt: string;
  /**
   * An annie that is posted by itself, so that nothing holds its last frame:
   * `effing render` warns about copies of it, which are right here.
   */
  isPostedItself?: true;
  cases: Case[];
};

export type Case = {
  name: string;
  /** Leave out to render the fn's own `previewProps`. */
  props?: (files: Files) => Record<string, unknown>;
  width: number;
  height: number;
  /** What must be true of the pictures, one thing each, for the judge. */
  expect: string[];
  /** What can be measured, by name. */
  measure?: Record<string, (output: Output) => boolean | Promise<boolean>>;
  /**
   * Which moments the judge gets to see, in seconds. Spread over the whole
   * output if left out.
   */
  at?: number[];
};

/** Gives the URL of a file for the props, see `files.ts`. */
export type Files = {
  photo: (name: PhotoName, size?: { width: number; height: number }) => string;
  /** 40 seconds of a steady tone. */
  music: () => string;
};

export type PhotoName = "coffee" | "plants" | "road" | "sea" | "sky" | "water";

export const PHOTOS: Record<PhotoName, string> = {
  coffee: "https://static.effing.dev/picsum/1080/1080/coffee.jpg",
  plants: "https://static.effing.dev/picsum/1080/1920/plants.jpg",
  road: "https://static.effing.dev/picsum/1080/1920/road.jpg",
  sea: "https://static.effing.dev/picsum/1080/1920/sea.jpg",
  sky: "https://static.effing.dev/picsum/1080/1920/sky.jpg",
  water: "https://static.effing.dev/picsum/1080/1920/water.jpg",
};

/** An fps every brief with moving pictures asks for. */
export const FPS = 30;
