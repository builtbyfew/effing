import { readFileSync } from "node:fs";

/** A font file, with the fields of the `@font-face` rule that loads it. */
export interface FontFace {
  family: string;
  file: string;
  /** A weight, or for a variable font a range such as `"100 700"`. */
  weight?: string;
  style?: "normal" | "italic";
  unicodeRange?: string;
}

const FONT_FILES = new URL("../comparison/_helpers/fonts/", import.meta.url);

export const fontData = (face: FontFace) =>
  readFileSync(new URL(face.file, FONT_FILES));

/**
 * Names no system has, so that a fixture can't pick up an installed font.
 * All faces are bundled, under the SIL Open Font License.
 */
export const SANS = "Suite Sans";

export const REGULAR: FontFace = {
  family: SANS,
  file: "LiberationSans-Regular.woff",
  weight: "400",
  style: "normal",
};
export const BOLD: FontFace = {
  family: SANS,
  file: "LiberationSans-Bold.woff",
  weight: "700",
  style: "normal",
};
export const ITALIC: FontFace = {
  family: SANS,
  file: "LiberationSans-Italic.woff",
  weight: "400",
  style: "italic",
};
export const SANS_FACES = [REGULAR, BOLD, ITALIC];

/** A variable font, weights 100 to 700. */
export const MONO: FontFace = {
  family: "Suite Mono",
  file: "RobotoMono-VariableFont_wght.ttf",
  weight: "100 700",
  style: "normal",
};
/** Basic Latin only, with a line gap. */
export const ROUND: FontFace = {
  family: "Suite Round",
  file: "Poppins-Regular.woff",
  weight: "400",
  style: "normal",
};
export const HEBREW: FontFace = {
  family: "Suite Hebrew",
  file: "NotoSansHebrew-Regular.woff",
  weight: "400",
  style: "normal",
};
export const THAI: FontFace = {
  family: "Suite Thai",
  file: "NotoSansThai-Regular.woff",
  weight: "400",
  style: "normal",
};

/** The families of `faces`, in order, each once. */
export const familiesOf = (faces: FontFace[]) => [
  ...new Set(faces.map((face) => face.family)),
];
