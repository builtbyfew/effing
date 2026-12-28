import { readFileSync } from "node:fs";

/** A font file, with the fields of the `@font-face` rule that loads it. */
export interface FontFace {
  family: string;
  /** From here. */
  file: string;
  /** A weight, or for a variable font a range such as `"100 700"`. */
  weight?: string;
  style?: "normal" | "italic";
  unicodeRange?: string;
}

export const fontData = (face: FontFace) =>
  readFileSync(new URL(face.file, import.meta.url));

/**
 * Names no system has, so that a fixture can't pick up an installed font.
 * All faces are bundled, under the SIL Open Font License.
 */
export const SANS = "Suite Sans";

export const REGULAR: FontFace = {
  family: SANS,
  file: "assets/fonts/Arimo-Regular.woff",
  weight: "400",
  style: "normal",
};
export const BOLD: FontFace = {
  family: SANS,
  file: "assets/fonts/Arimo-Bold.woff",
  weight: "700",
  style: "normal",
};
export const ITALIC: FontFace = {
  family: SANS,
  file: "assets/fonts/Arimo-Italic.woff",
  weight: "400",
  style: "italic",
};
export const SANS_FACES = [REGULAR, BOLD, ITALIC];

/** A variable font, weights 100 to 700. */
export const MONO: FontFace = {
  family: "Suite Mono",
  file: "assets/fonts/RobotoMono-VariableFont_wght.ttf",
  weight: "100 700",
  style: "normal",
};
/** Basic Latin only, with a line gap. */
export const ROUND: FontFace = {
  family: "Suite Round",
  file: "assets/fonts/Poppins-Regular.woff",
  weight: "400",
  style: "normal",
};
export const HEBREW: FontFace = {
  family: "Suite Hebrew",
  file: "assets/fonts/NotoSansHebrew-Regular.woff",
  weight: "400",
  style: "normal",
};
export const THAI: FontFace = {
  family: "Suite Thai",
  file: "assets/fonts/NotoSansThai-Regular.woff",
  weight: "400",
  style: "normal",
};

export const ARABIC: FontFace = {
  family: "Suite Arabic",
  file: "assets/fonts/NotoSansArabic-Regular.woff",
  weight: "400",
  style: "normal",
};
/** Only the characters of one fixture. */
export const JAPANESE: FontFace = {
  family: "Suite Japanese",
  file: "assets/fonts/NotoSansJP-Regular.woff",
  weight: "400",
  style: "normal",
};
/** With OpenType features: figures of one width (tnum), arrows (calt). */
export const FEATURES: FontFace = {
  family: "Suite Features",
  file: "assets/fonts/Inter-Regular.woff",
  weight: "400",
  style: "normal",
};

/** "A" and "B", in colours of their own. Made from Arimo by `make.py`. */
export const COLORS: FontFace = {
  family: "Suite Colors",
  file: "assets/fonts/SuiteColors.woff",
  weight: "400",
  style: "normal",
};

/** The families of `faces`, in order, each once. */
export const familiesOf = (faces: FontFace[]) => [
  ...new Set(faces.map((face) => face.family)),
];
