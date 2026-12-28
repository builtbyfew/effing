import { loadFonts as loadFontFiles } from "@effing/canvas";
import type { Fonts, FontSource } from "@effing/canvas";

export type { FontSource };

const loaded = new Map<string, Promise<Fonts>>();

/**
 * Loads fonts to give to `createCanvas`. It keeps them, so the next render
 * with the same ones doesn't have to wait.
 */
export function loadFonts(fonts: FontSource[]): Promise<Fonts> {
  const key = JSON.stringify(fonts);
  let loading = loaded.get(key);
  if (!loading) {
    loading = loadFontFiles(fonts);
    loaded.set(key, loading);
    // A download that failed is tried again the next time
    loading.catch(() => loaded.delete(key));
  }
  return loading;
}

// Google Fonts URLs - fetched from Google Fonts CSS2 API
const GOOGLE_FONTS_BASE = "https://fonts.gstatic.com/s";

/**
 * Inter Semi-Bold (600)
 */
export const interSemiBold: FontSource = {
  family: "Inter",
  src: `${GOOGLE_FONTS_BASE}/inter/v20/UcCO3FwrK3iLTeHuS_nVMrMxCp50SjIw2boKoduKmMEVuGKYMZg.ttf`,
  weight: 600,
};

/**
 * Inter Bold (700)
 */
export const interBold: FontSource = {
  family: "Inter",
  src: `${GOOGLE_FONTS_BASE}/inter/v20/UcCO3FwrK3iLTeHuS_nVMrMxCp50SjIw2boKoduKmMEVuFuYMZg.ttf`,
  weight: 700,
};

/**
 * Roboto Regular (400)
 */
export const robotoRegular: FontSource = {
  family: "Roboto",
  src: `${GOOGLE_FONTS_BASE}/roboto/v50/KFOMCnqEu92Fr1ME7kSn66aGLdTylUAMQXC89YmC2DPNWubEbWmT.ttf`,
  weight: 400,
};

/**
 * Roboto Bold (700)
 */
export const robotoBold: FontSource = {
  family: "Roboto",
  src: `${GOOGLE_FONTS_BASE}/roboto/v50/KFOMCnqEu92Fr1ME7kSn66aGLdTylUAMQXC89YmC2DPNWuYjammT.ttf`,
  weight: 700,
};

/**
 * Open Sans Regular (400)
 */
export const openSansRegular: FontSource = {
  family: "Open Sans",
  src: `${GOOGLE_FONTS_BASE}/opensans/v44/memSYaGs126MiZpBA-UvWbX2vVnXBbObj2OVZyOOSr4dVJWUgsjZ0C4n.ttf`,
  weight: 400,
};

/**
 * Open Sans Semi-Bold (600)
 */
export const openSansSemiBold: FontSource = {
  family: "Open Sans",
  src: `${GOOGLE_FONTS_BASE}/opensans/v44/memSYaGs126MiZpBA-UvWbX2vVnXBbObj2OVZyOOSr4dVJWUgsgH1y4n.ttf`,
  weight: 600,
};

/**
 * Open Sans Bold (700)
 */
export const openSansBold: FontSource = {
  family: "Open Sans",
  src: `${GOOGLE_FONTS_BASE}/opensans/v44/memSYaGs126MiZpBA-UvWbX2vVnXBbObj2OVZyOOSr4dVJWUgsg-1y4n.ttf`,
  weight: 700,
};
