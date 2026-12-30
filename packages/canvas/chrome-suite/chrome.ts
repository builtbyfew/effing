import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";
import type { Page } from "playwright-core";
import { renderToStaticMarkup } from "react-dom/server";
import type { Layout } from "./compare.ts";
import { IMAGES } from "./fixture.ts";
import type { CanvasFixture, PageFixture } from "./fixture.ts";
import { familiesOf, fontData } from "./fonts.ts";
import { fromPng, shrink, toPng } from "./pictures.ts";
import type { Picture } from "./pictures.ts";

const pageScript = readFileSync(
  new URL("./page.browser.js", import.meta.url),
  "utf8",
);

/**
 * The page a fixture is drawn on: its fonts, and a body of its size without
 * margins. Everything else is as Chrome has it.
 */
function pageOf(fixture: PageFixture | CanvasFixture, body: string): string {
  const faces = fixture.fonts.map(
    (face) => `@font-face {
      font-family: "${face.family}";
      src: url(data:font;base64,${fontData(face).toString("base64")});
      ${face.weight ? `font-weight: ${face.weight};` : ""}
      ${face.style ? `font-style: ${face.style};` : ""}
      ${face.unicodeRange ? `unicode-range: ${face.unicodeRange};` : ""}
    }`,
  );
  const families = familiesOf(fixture.fonts).map((name) => `"${name}"`);
  const matrix = fixture.kind === "page" && fixture.matrix;
  return `<!doctype html>
    <meta charset="utf-8">
    <style>
      ${faces.join("\n")}
      body {
        margin: 0;
        width: ${fixture.width}px;
        height: ${fixture.height}px;
        font-family: ${families.join(", ")};
        ${matrix ? `transform: matrix3d(${matrix.join(", ")}); transform-origin: 0 0;` : ""}
      }
    </style>
    <body>${body}</body>`;
}

async function drawOnCanvas(page: Page, fixture: CanvasFixture) {
  await page.evaluate(
    async ({ draw, width, height, images }) => {
      const run = new Function(`return (${draw})`)() as CanvasFixture["draw"];
      const createCanvas = (width: number, height: number) =>
        Object.assign(document.createElement("canvas"), { width, height });
      const canvas = createCanvas(width, height);
      canvas.style.display = "block";
      document.body.append(canvas);
      await run(canvas.getContext("2d")!, {
        width,
        height,
        images,
        createCanvas,
        Path2D,
        DOMMatrix,
        async loadImage(src) {
          const image = new Image();
          image.src = src;
          await image.decode();
          return image;
        },
      });
    },
    {
      draw: String(fixture.draw),
      width: fixture.width,
      height: fixture.height,
      images: IMAGES,
    },
  );
}

/**
 * Chrome turns a picture of the page in 3D, so it blurs what is drawn. It is
 * given one this many times larger, and what it shows is made smaller again.
 */
const FINE = 4;

/**
 * Chrome fills in for a missing character or font with whatever it has. What
 * a drawing says (see `page.browser.js`) is put on the page for this.
 */
async function refuseInstalledFonts(page: Page, name: string) {
  await page.evaluate(() =>
    (window as unknown as { __showDrawnText(): void }).__showDrawnText(),
  );
  const session = await page.context().newCDPSession(page);
  await session.send("DOM.enable");
  await session.send("CSS.enable");
  const { root } = await session.send("DOM.getDocument");
  const { nodeIds } = await session.send("DOM.querySelectorAll", {
    nodeId: root.nodeId,
    selector: "body, body *",
  });
  for (const nodeId of nodeIds) {
    const { fonts } = await session.send("CSS.getPlatformFontsForNode", {
      nodeId,
    });
    const installed = fonts.find((font) => !font.isCustomFont);
    if (installed) {
      throw new Error(
        `"${name}" needs a character or font it isn't given: Chrome uses ${installed.familyName}`,
      );
    }
  }
  await session.detach();
}

export interface ChromeResult {
  picture: Picture;
  png: Buffer;
  /** Nothing for a drawing, which has no layout. */
  layout?: Layout;
}

export interface Chrome {
  render(fixture: PageFixture | CanvasFixture): Promise<ChromeResult>;
  close(): Promise<void>;
}

/** The one Chrome that makes the references. */
const CHROME_VERSION = "156.0.8078.4";
/** Where the `chrome:install` script puts it. */
const CHROME = fileURLToPath(
  new URL(
    `../node_modules/.cache/chrome/chrome-headless-shell/linux-${CHROME_VERSION}/chrome-headless-shell-linux64/chrome-headless-shell`,
    import.meta.url,
  ),
);

export async function openChrome(): Promise<Chrome> {
  if (!existsSync(CHROME)) {
    throw new Error(
      `The references are made with Chrome ${CHROME_VERSION} on Linux: run chrome:install there first. See chrome-suite/README.md`,
    );
  }
  const browser = await chromium.launch({
    executablePath: CHROME,
    args: [
      // Letters keep their own shape and width, as on a phone or a Mac, instead
      // of being fitted to whole pixels, and have no coloured edges.
      "--font-render-hinting=none",
      "--disable-lcd-text",
      // Layers are put together by the code for a GPU, which is what people
      // see. The one for a computer without is another, and does it wrong
      // where a backdrop filter meets opacity or a mask.
      "--use-angle=swiftshader",
      // What is on a layer is still drawn without one, as its edges would
      // depend on the GPU.
      "--disable-gpu-rasterization",
      "--disable-accelerated-2d-canvas",
    ],
  });
  const open = async (deviceScaleFactor: number) => {
    const page = await browser.newPage({ deviceScaleFactor });
    await page.evaluate(pageScript);
    return page;
  };
  const flat = await open(1);
  const fine = await open(FINE);
  return {
    close: () => browser.close(),
    async render(fixture) {
      const { width, height } = fixture;
      const inSpace =
        fixture.kind === "page" && (fixture.matrix || fixture.is3d);
      const page = inSpace ? fine : flat;
      await page.setViewportSize({ width, height });
      await page.setContent(
        pageOf(
          fixture,
          fixture.kind === "page" ? renderToStaticMarkup(fixture.element) : "",
        ),
      );
      await page.evaluate(async () => {
        await Promise.all([...document.fonts].map((face) => face.load()));
      });
      let layout: Layout | undefined;
      if (fixture.kind === "canvas") await drawOnCanvas(page, fixture);
      else if (!inSpace) {
        layout = await page.evaluate(() =>
          (window as unknown as { __measure(): Layout }).__measure(),
        );
      }
      // Lets the page paint at its new size first.
      await page.evaluate(
        () =>
          new Promise((resolve) =>
            requestAnimationFrame(() => requestAnimationFrame(resolve)),
          ),
      );
      let png = await page.screenshot({ omitBackground: true });
      await refuseInstalledFonts(page, fixture.name);
      let picture = fromPng(png);
      if (inSpace) {
        picture = shrink(picture, FINE);
        png = toPng(picture);
      }
      return { png, picture, layout };
    },
  };
}
