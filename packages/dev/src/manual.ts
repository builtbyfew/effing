import fs from "node:fs";
import path from "node:path";
import type { EffingConfig } from "./config/schema";
import { DEFAULT_DEV, DEFAULT_RESOLUTIONS } from "./config/schema";
import { FN_KINDS, type FnKind } from "./fns";

export type PackageManager = {
  /** `null` means "no recognized lockfile" — falls back to the direct bin path. */
  name: "npm" | "pnpm" | "yarn" | null;
  /**
   * Render a `<bin> <args>` invocation using this PM's most idiomatic form that
   * runs the locally-installed binary AND never falls back to fetching it from
   * the registry. (A bin name like `effing` collides with an unrelated npm
   * package, so a stray fetch could run code that isn't ours.)
   *
   * - pnpm: `pnpm exec` is local-only by design (`pnpm dlx` is the fetch form).
   * - yarn: `yarn <bin>` consults only the local install (`yarn dlx` is the
   *   fetch form, berry-only).
   * - npm:  `npx --no` (alias for `--yes=false`) errors out instead of
   *   prompting/auto-installing on a miss.
   * - other (bun, deno, no lockfile, …): bun's `bunx` auto-fetches with no
   *   opt-out, and we don't want to guess for unknown PMs — invoke the bin
   *   directly via `./node_modules/.bin/<bin>`.
   */
  bin: (bin: string, args: string) => string;
  /** Convenience for the project's own `effing` bin (from `@effing/dev`). */
  effing: (subcommand: string) => string;
};

function packageManager(
  name: PackageManager["name"],
  bin: (bin: string, args: string) => string,
): PackageManager {
  return { name, bin, effing: (subcommand) => bin("effing", subcommand) };
}

const PMS = {
  pnpm: packageManager("pnpm", (bin, args) => `pnpm exec ${bin} ${args}`),
  yarn: packageManager("yarn", (bin, args) => `yarn ${bin} ${args}`),
  npm: packageManager("npm", (bin, args) => `npx --no ${bin} ${args}`),
  unknown: packageManager(
    null,
    (bin, args) => `./node_modules/.bin/${bin} ${args}`,
  ),
} satisfies Record<string, PackageManager>;

const LOCKFILES: Array<{ file: string; pm: PackageManager }> = [
  { file: "pnpm-lock.yaml", pm: PMS.pnpm },
  { file: "yarn.lock", pm: PMS.yarn },
  { file: "package-lock.json", pm: PMS.npm },
];

/**
 * Walk upward from `start` looking for a known lockfile. Falls back to the
 * direct-bin-path form for anything unrecognized (bun, deno, no lockfile).
 */
export function detectPackageManager(start: string): PackageManager {
  let dir = path.resolve(start);
  while (true) {
    for (const { file, pm } of LOCKFILES) {
      if (fs.existsSync(path.join(dir, file))) return pm;
    }
    const parent = path.dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  return PMS.unknown;
}

/**
 * Extract the directory portion of a glob — everything before the first glob
 * char. `app/images/*.fn.tsx` → `app/images`. If the glob is an array, the
 * first entry wins.
 */
export function dirOfGlob(glob: string | string[] | undefined): string | null {
  if (glob === undefined) return null;
  const first = Array.isArray(glob) ? glob[0] : glob;
  if (!first) return null;
  const idx = first.search(/[*?[(){}]/);
  const prefix = idx === -1 ? path.dirname(first) : first.slice(0, idx);
  const trimmed = prefix.replace(/\/+$/, "");
  return trimmed || ".";
}

export type ManualContext = {
  pm: PackageManager;
  dirs: Record<FnKind, string | null>;
  defaultWidth: number;
  defaultHeight: number;
  port: number;
  host: string;
  configuredKinds: FnKind[];
  /** Filename of the project's guide (if one exists alongside effing.config.ts), else null. */
  guideFile: string | null;
};

const GUIDE_FILENAMES = ["GUIDE.md", "guide.md"];

function findGuideFile(configDir: string): string | null {
  for (const name of GUIDE_FILENAMES) {
    if (fs.existsSync(path.join(configDir, name))) return name;
  }
  return null;
}

export function buildManualContext(
  config: EffingConfig,
  pm: PackageManager,
  configDir: string,
): ManualContext {
  const dirs: Record<FnKind, string | null> = {
    image: dirOfGlob(config.images),
    annie: dirOfGlob(config.annies),
    effie: dirOfGlob(config.effies),
  };
  const configuredKinds = FN_KINDS.filter((k) => dirs[k] !== null);
  const defaultRes = config.dev?.resolutions?.[0] ?? DEFAULT_RESOLUTIONS[0]!;
  return {
    pm,
    dirs,
    defaultWidth: defaultRes.width,
    defaultHeight: defaultRes.height,
    port: config.dev?.port ?? DEFAULT_DEV.port,
    host: config.dev?.host ?? DEFAULT_DEV.host,
    configuredKinds,
    guideFile: findGuideFile(configDir),
  };
}

const KIND_PLURAL: Record<FnKind, string> = {
  image: "Images",
  annie: "Annies",
  effie: "Effies",
};

export function renderManual(ctx: ManualContext): string {
  const {
    pm,
    dirs,
    defaultWidth,
    defaultHeight,
    port,
    host,
    configuredKinds,
    guideFile,
  } = ctx;

  const sections: string[] = [];

  const intro = guideFile
    ? `Tool-level reference for the \`effing\` CLI and the fn module shape. Your project also has a \`${guideFile}\`, you likely want to read that too for project-specific conventions.`
    : `Tool-level reference for the \`effing\` CLI and the fn module shape. Anything project-specific (font helpers, deploy scripts, import aliases) lives in the project itself, not here.`;

  sections.push(`# Effing manual

${intro}

${
  pm.name
    ? `Commands below are tailored to your package manager (\`${pm.name}\`, detected from your lockfile) and chosen to run the locally-installed \`effing\` binary without falling back to fetching from the npm registry. Your project may alias them as shorter \`package.json\` scripts (e.g. \`${pm.name} run dev\`) — check there for the local form.`
    : `Commands below invoke the locally-installed \`effing\` binary directly via \`./node_modules/.bin/effing\` — no \`npx\`/\`bunx\` style fetch fallback. Your project may alias them as shorter \`package.json\` scripts — check there for the local form.`
}`);

  sections.push(`## What you can build

- **Effing Images** — single-frame stills (slideshow covers, thumbnails, social cards).
- **Effing Annies** — frame-based animations streamed as TAR archives of PNG, JPEG or QOI frames (typewriter text, zooms, animated overlays).
- **Effing Effies** — video compositions assembling images, annies, audio, and effects into an MP4.

The typical effie composes several images and annies as separate layers rather than baking everything into one big annie. Small single-purpose annies combine flexibly, cache independently, render in parallel, and are cheap to re-render while iterating. If an annie animates conceptually independent things — or one element holds still while another moves — split it up.`);

  sections.push(`## Project layout

\`\`\`
.
${renderTreeLines(dirs)}└── effing.config.ts         # globs, dev settings
\`\`\`

Drop a file matching one of the configured globs and it's registered automatically. Ids come from the filename without the \`.fn.tsx\` suffix (\`my-animation.fn.tsx\` → id \`my-animation\`).`);

  sections.push(`## The fn module shape

Every fn exports three things:

- \`propsSchema\` — Zod schema describing the runner's input.
- \`previewProps\` — concrete object matching the schema, used by the preview page.
- \`runner\` — the function that produces the output. Its return type differentiates the three kinds.

It can also export \`previewVariants\`: named overrides of \`previewProps\` for the cases beside the happy path that a reviewer would otherwise have to ask about — a very long name, an optional field left out, a \`null\` the data source can send, another icon. Each variant sets only the props it changes; they replace the matching props of \`previewProps\` as a whole (a shallow merge, so a nested object or array is replaced, not merged), and a prop set to \`undefined\` is left out:

\`\`\`tsx
export const previewProps: ProductProps = { name: "Desk lamp", price: 49 };

export const previewVariants: Record<string, Partial<ProductProps>> = {
  "long-name": { name: "Adjustable architect desk lamp with a weighted brass base" },
  "no-price": { price: undefined },
};
\`\`\`

Each variant gets previewed and rendered like \`previewProps\` (\`?variant=<name>\`, \`--variant <name>\`). The merged props must match \`propsSchema\`; a variant whose props don't fails with the schema's error when it's previewed or rendered.`);

  if (configuredKinds.includes("image") && dirs.image) {
    sections.push(renderImageSection(dirs.image));
  }
  if (configuredKinds.includes("annie") && dirs.annie) {
    sections.push(renderAnnieSection(dirs.annie));
  }
  if (configuredKinds.includes("effie") && dirs.effie) {
    sections.push(renderEffieSection(dirs.effie, dirs.annie));
  }

  sections.push(`## Text

Text is easiest to draw with JSX: \`ctx.renderJsx\` wraps and aligns it, sizes the box around it, and gives you CSS that \`ctx.fillText\` has no equivalent for. For a pill, badge or button, \`textBox: "trim-both cap alphabetic"\` trims the line box to the cap height and the baseline, so the padding sits evenly around the letters:

\`\`\`tsx
<div
  style={{
    width: "fit-content",
    textBox: "trim-both cap alphabetic",
    borderRadius: 999,
    padding: "16px 24px",
    backgroundColor: "white",
    fontSize: 32,
  }}
>
  House 02
</div>
\`\`\`

As in Chrome, it trims the element whose lines they are and does nothing on a flex box, so give a text in one an element of its own.

When a text can be long, \`fonts.fitText(text, { style, maxWidth, maxHeight })\` gives the largest \`fontSize\` at which it fits in a box, from \`minFontSize\` (1 by default) to \`maxFontSize\` (1000). It gives \`minFontSize\` too when the text doesn't fit at that size either.

A box with a \`maxWidth\` stays that wide once its text wraps, as in Chrome, which leaves empty space beside the lines of a caption or a speech bubble. To have it fit closely around them, give it the width that \`fonts.measureWrappedText(text, { style, maxWidth })\` measures:

\`\`\`tsx
import type { CSSProperties } from "@effing/canvas";

const style: CSSProperties = {
  fontFamily: "Inter",
  fontSize: 64,
  textAlign: "center",
  textWrap: "balance",
};
await fonts.load(caption);
const { width } = fonts.measureWrappedText(caption, { style, maxWidth: 800 });
await ctx.renderJsx(
  <div style={{ ...style, width, padding: "24px 32px", backgroundColor: "white" }}>
    {caption}
  </div>,
);
\`\`\`

The \`width\` is that of the text alone, so don't set \`boxSizing: "border-box"\` on the box.

Text on a photo needs something behind it, as you don't know how light the photo is where the text ends up: darken the photo (black at 0.45 over it is enough for large white text on any photo), or only the part under the text with a gradient, or put the text in a box.`);

  sections.push(`## 3D, depth of field and motion blur

A 3D scene takes no engine or projection of your own. \`ctx.renderJsx\` has the 3D transforms of CSS: \`perspective\` on the box that is the camera, \`transform: "translateZ(…) rotateY(…)"\` on what is in it, and \`transformStyle: "preserve-3d"\` to have the nearer thing in front, whatever the order of the elements.

What makes it look filmed is blur. \`ctx.renderAverage(samples, draw)\` calls \`draw\` that many times, each time with a clean \`ctx\` to draw on, and draws the average of it all on the canvas (what an accumulation buffer is for). Whatever you change a little from one drawing to the next gets blurred:

- **Depth of field:** the place of the camera, within a circle as large as the lens. In CSS that is \`perspectiveOrigin\`, and what is at a depth of 0 stays sharp.
- **Motion blur:** the moment, within the time that the shutter is open.
- **Soft shadows:** the place of the lamp, and so that of the shadow.

\`\`\`tsx
const SAMPLES = 48;
const LENS = 30; // pixels: a larger one blurs more
const SHUTTER = 0.5; // how much of a frame it is open

const cards = [
  { title: "Near", x: 200, y: 500, z: 300 },
  { title: "Sharp", x: 320, y: 280, z: 0 },
  { title: "Far", x: 640, y: 160, z: -800 },
];

yield* tween(frameCount, async ({ lower: p }) => {
  const canvas = createCanvas(width, height, { fonts }); // see "Fonts"
  const ctx = canvas.getContext("2d");

  await ctx.renderAverage(SAMPLES, async (ctx, i) => {
    // Evenly spread over the lens, and in another order over the time.
    const radius = LENS * Math.sqrt((i + 0.5) / SAMPLES);
    const eyeX = width / 2 + radius * Math.cos(2.4 * i);
    const eyeY = height / 2 + radius * Math.sin(2.4 * i);
    const t = p + (SHUTTER / frameCount) * ((0.755 * i) % 1);

    await ctx.renderJsx(
      <div
        style={{
          position: "relative",
          width,
          height,
          perspective: 1200,
          perspectiveOrigin: \`\${eyeX}px \${eyeY}px\`,
          transformStyle: "preserve-3d",
        }}
      >
        {cards.map(({ title, x, y, z }) => (
          <div
            key={title}
            style={{
              position: "absolute",
              left: x,
              top: y,
              transform: \`translateZ(\${z}px) rotateY(\${40 * t - 20}deg)\`,
            }}
          >
            <Card title={title} />
          </div>
        ))}
      </div>,
    );
  });
  return canvas.encode("qoi");
});
\`\`\`

Draw on the \`ctx\` that \`draw\` gets, not on the outer one, and await what is async in it. To keep a background sharp, draw it before \`ctx.renderAverage\`: the average goes over what is there, under the clip, \`globalAlpha\` and blend mode of the outer \`ctx\`. Never average with \`getImageData\` in JavaScript, which takes longer than the drawing itself, or by stacking see-through drawings, which gets the colors wrong.

A frame takes \`samples\` times as long to draw, so try things out with 8 or so. Take more when you can tell the copies apart, which happens sooner the wider the blur is, and fewer for frames in which little moves. Load images once, or pass an \`imageCache\`, or every drawing loads them again.`);

  sections.push(`## Fonts

A canvas has no fonts but the ones it's given, so that it draws the same on every machine. Load them with \`loadFonts\` and pass them to every \`createCanvas\`:

\`\`\`ts
import { createCanvas, loadFonts } from "@effing/canvas";

const fonts = await loadFonts([
  {
    family: "Inter",
    src: "https://fonts.gstatic.com/s/inter/v20/UcCO3FwrK3iLTeHuS_nVMrMxCp50SjIw2boKoduKmMEVuFuYMZg.ttf",
  },
]);
const canvas = createCanvas(width, height, { fonts });
\`\`\`

A font has what an \`@font-face\` rule has: \`family\` and \`src\` (a URL, a path or bytes of a TTF, OTF, WOFF or WOFF2 file), and optionally \`weight\`, \`style\` and \`unicodeRange\`, which the file itself answers for when they're left out. \`fontFamily\`, \`fontWeight\` and \`fontStyle\` pick from them as in a browser; text that names no family, or only a generic one such as \`sans-serif\`, gets the first. A \`fontFamily\` without a loaded or generic one in it is an error, and a character that no font has is drawn as an empty box, which \`effing render\` reports. An emoji that no font has is a picture in JSX, and only a box with \`ctx.fillText\`. For text in other scripts, add a font with a \`unicodeRange\` (and its \`weight\` and \`style\`, or it counts as a normal one of 400) after the first: it's only fetched when a text needs it. \`ctx.renderJsx\` waits for it by itself, but \`ctx.measureText\`, \`ctx.fillText\`, \`fonts.fitText\`, \`fonts.measureWrappedText\` and \`ctx.drawImage\` with an SVG can't: do \`await fonts.load(text)\` before those for a text that can have any character, such as a title from the props. \`effing render\` reports it when that is missing. A fixed text that has no character in any \`unicodeRange\` doesn't need it. Fetch fonts at runtime; never bundle them — that limits where your fns can run.

Most projects wrap font loading in a small helper module, to load each font only once and keep its URL out of every fn${guideFile ? ` — \`${guideFile}\` may describe yours` : ""}.`);

  sections.push(`## Preview pages

The dev server (\`${pm.effing("dev")}\`) lists every fn at \`http://${host}:${port}\` and serves an HTML preview for each:

\`\`\`
/preview/image/:imageId
/preview/annie/:annieId
/preview/effie/:effieId
\`\`\`

Each page renders the fn with its \`previewProps\` and lets you tweak bounds via \`?w=\` and \`?h=\` (defaulting to the first entry in \`dev.resolutions\` — currently ${defaultWidth}×${defaultHeight}). For a fn with \`previewVariants\`, \`?variant=<name>\` (or the props picker in the header, where \`default\` stands for \`previewProps\`) previews one of them instead.`);

  sections.push(`## Inspecting from an agent

HTML previews are for humans clicking through. As an agent, pick your path by whether a dev server is already running:

**No dev server? Render to a file — the zero-setup default.** \`${pm.effing("render <kind> <id>")}\` writes the artifact directly (image → PNG, JPEG or QOI, annie → TAR of frames, effie → MP4; effies need \`@effing/ffs\` installed) by spinning up an ephemeral server internally. No env vars needed — a missing \`SECRET_KEY\` is replaced by a throwaway key. It renders \`previewProps\` by default; pass \`--variant <name>\` for one of the fn's \`previewVariants\` (written to \`<id>-<name>.<ext>\`, the name slugged, unless \`-o\` says otherwise), \`--props '{...}'\` for custom props, \`-o <path>\` for the output file, and \`--width\`/\`--height\` — or \`--resolution "<label>"\` to pick a \`dev.resolutions\` preset — for bounds. It also reports, like a linter, what's wrong with what it renders: text that doesn't fit or is cut off, characters that no font has or whose font isn't loaded yet, annie frames that mix formats or waste encode time, and effies FFS can't render or likely renders wrong. A cut made on purpose, by \`overflow: hidden\` or the edge of the frame, isn't reported when the text, or the box that cuts it, is styled \`text-overflow: clip\`. An effie with errors isn't rendered; other errors make the command exit with code 1 once the file is written, and warnings don't.

**Dev server already running? Fetch instead of re-rendering.** Each kind has a machine-readable endpoint that delivers the artifact directly — no HTML scraping, no URL signing required:

\`\`\`
/preview/image/:imageId.bytes
/preview/annie/:annieId.tar
/preview/effie/:effieId.json
\`\`\`

The image and annie endpoints stream encoded bytes (a PNG, JPEG or QOI still, or a TAR of frames). To look at a QOI, turn it into a PNG: \`ffmpeg -i frame_00000 frame.png\`. The effie endpoint returns JSON — an effie *is* JSON, a description of how to compose other fns, not rendered pixels. These endpoints are pinned to each fn's \`previewProps\`, or to one of its \`previewVariants\` with \`?variant=<name>\`; to inspect custom props you mint a signed URL (see below).

When something looks wrong in a composition, it's usually quickest to work down from that description before reaching for a full render:

- **Start with the effie JSON.** Many composition issues — a missing or misordered layer, a wrong duration or delay, a malformed source, a \`#ref\` with no matching entry in \`sources\` — are visible directly in \`effieData\` without rendering anything. The JSON is also your index into the layers and the sources they point at.
- **Then drill into a single layer.** Follow a layer's \`source\` from the JSON and fetch it — an annie source returns its TAR of frames, an image source returns its bytes. A \`source\` is usually a URL you can request directly: a signed fn URL (the extensionless \`/annie/:segment\` / \`/image/:segment\` form, not the props-pinned \`.tar\`/\`.bytes\` preview endpoints above), but equally any other URL — a CDN that hosts the TAR or still outright, say. If a \`source\` is instead a \`#ref\` like \`#logo\`, resolve it against the effie's top-level \`sources\` map first. Pulling a single source — one annie's frames, for instance — is far cheaper than rendering the whole composition, and isolates most "this element is off" problems to the layer that owns them.
- **Render the full MP4 when the question needs it.** Things that only emerge once everything plays together — cross-segment timing, transitions, motion and effects interacting, audio sync — genuinely need a render. \`${pm.effing("render effie <id> -o out.mp4")}\` is the straightforward way to get one from a fn id, dev server or not. When you already hold an effie — a \`/preview/effie/:effieId.json\` URL, a signed \`/effie/:segment\` URL, or a saved \`.json\` file — \`${pm.bin("ffs", "render <effie-json-or-url> <out.mp4>")}\` renders that exact description instead. Either way it's the heaviest path (FFS renders the MP4, then you pull frames back out with ffmpeg), so confirm the layers look right first; for those whole-timeline questions it's the right tool.`);

  sections.push(`## Signed URLs

The \`/image/:segment\`, \`/annie/:segment\`, and \`/effie/:segment\` endpoints encode both props and bounds inside the segment, signed with the project's \`SECRET_KEY\`. Nobody without the key can mint URLs with arbitrary inputs, and the URL fully determines the output — so the same signed URL always produces the same bytes (clean CDN cache key).

To mint one from the command line:

\`\`\`bash
${pm.effing("url")} annie my-animation \\
  --props '{"text":"Hello"}' \\
  --width ${defaultWidth} --height ${defaultHeight}
\`\`\`

Reads \`SECRET_KEY\` from \`.env\` (\`effing url\` is the one dev command that requires it configured — a throwaway key would mint URLs that stop working when the server restarts); \`BASE_URL\` defaults to the dev server address from the config. Width/height default to the first entry in \`dev.resolutions\`; \`--resolution "<label>"\` picks one of those presets by label instead. Kind is one of \`image\`, \`annie\`, or \`effie\`; the id matches the fn's filename without the \`.fn.tsx\` suffix.

Reach for a signed URL only when a *URL* is what you need — as a layer \`source\`, or to fetch custom-props output from a running server. If you just want the rendered artifact, \`${pm.effing("render")}\` with \`--props\` signs internally and needs no configured key.

From inside an effie runner, use \`fnUrl(kind, id, props, bounds)\` from \`@effing/fn\` instead — it signs against the same \`SECRET_KEY\` and returns the same URL shape.`);

  sections.push(`## Environment variables

\`\`\`bash
# Secret for signing URL segments. Optional in dev (a throwaway key is
# generated per run); required for \`effing url\` and in production,
# where it should be a unique random value
# SECRET_KEY=
# Optional in dev (defaults to the dev server's own address); required in production
BASE_URL=http://${host}:${port}

# Optional: FFS rendering service (only when pointing at a remote FFS)
FFS_BASE_URL=http://localhost:2000
FFS_API_KEY=your-ffs-api-key
\`\`\`

\`${pm.effing("dev")}\` starts a local FFS sidecar automatically (if \`@effing/ffs\` is installed) and points \`FFS_BASE_URL\` at it; setting the \`FFS_*\` vars only matters when targeting a remote FFS server.`);

  sections.push(`## CLI commands

| Command | What it does |
| --- | --- |
| \`${pm.effing("dev")}\` | Start the dev server (and a local FFS sidecar if installed). |
| \`${pm.effing("render <kind> <id>")}\` | Render a fn to a file (image → PNG/JPEG/QOI, annie → TAR, effie → MP4) with no dev server running — spins up an ephemeral one internally, and reports layout and composition mistakes. Effies additionally need \`@effing/ffs\` installed. Run with \`--help\` for options. |
| \`${pm.effing("build")}\` | Bundle a production server to \`dist/server.js\`. Run with \`node dist/server.js\`. |
| \`${pm.effing("url <kind> <id>")}\` | Mint a signed fn URL for given props (requires a configured \`SECRET_KEY\`). |
| \`${pm.bin("ffs", "render <effie-json-or-url> <out.mp4>")}\` | Render an effie to an MP4, no HTTP API needed (the \`@effing/ffs\` bin; present when the FFS sidecar is installed). Run with \`--help\` for options. |
| \`${pm.effing("manual")}\` | Print this manual. |

Your project may wrap these as \`package.json\` scripts under shorter names — check \`package.json\`${guideFile ? ` (and \`${guideFile}\`, which may list them)` : ""}.`);

  sections.push(`## Further reading

Each \`@effing/*\` package ships a README at \`node_modules/@effing/<name>/README.md\`. The most useful when working on a fn:

- \`@effing/effie\` — full Effie format spec (layer types, transitions, effects, source \`#refs\`, backgrounds, motion, validation).
- \`@effing/canvas\` — what \`ctx.renderJsx\`, \`ctx.renderAverage\` and the 2D context can do, fonts, emoji and 3D; its \`MIGRATING.md\` is for fns written for 0.51 or earlier.
- \`@effing/fn\` — runner contract and \`fnUrl\` semantics.
- \`@effing/tween\` — easing functions, \`phase\` and \`tween\` interval shape.
- \`@effing/annie\` — \`trimTail\`, and the TAR frame format, if you need to consume an annie stream directly.
- \`@effing/dev\` — every command and option, and the full list of what \`effing render\` reports.`);

  return sections.join("\n\n") + "\n";
}

function relativeImport(fromDir: string, toFile: string): string {
  let rel = path.relative(fromDir, toFile);
  if (!rel.startsWith(".")) rel = `./${rel}`;
  return rel;
}

function renderTreeLines(dirs: Record<FnKind, string | null>): string {
  const lines: string[] = [];
  for (const kind of FN_KINDS) {
    const dir = dirs[kind];
    if (!dir) continue;
    lines.push(
      `├── ${dir.padEnd(24)} # Effing ${KIND_PLURAL[kind]} (\`*.fn.tsx\`)`,
    );
  }
  return lines.length > 0 ? lines.join("\n") + "\n" : "";
}

function renderImageSection(dir: string): string {
  return `## Creating ${KIND_PLURAL.image}

Drop a file into \`${dir}/\`:

\`\`\`tsx
// ${dir}/my-cover.fn.tsx
import { z } from "zod";
import { createCanvas } from "@effing/canvas";
import type { RunnerArgs, ImageRunnerReturn } from "@effing/fn";

export const propsSchema = z.object({
  text: z.string(),
});
export type MyCoverProps = z.infer<typeof propsSchema>;

export const previewProps: MyCoverProps = { text: "Hello!" };

export async function runner({
  props: { text },
  bounds: { width, height },
}: RunnerArgs<MyCoverProps>): ImageRunnerReturn {
  const canvas = createCanvas(width, height, { fonts }); // see "Fonts"
  const ctx = canvas.getContext("2d");

  await ctx.renderJsx(
    <div
      style={{
        width,
        height,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: "white",
        fontSize: 72,
      }}
    >
      {text}
    </div>,
  );
  return canvas.encode("jpeg");
}
\`\`\`

\`ctx.renderJsx\` draws JSX with inline styles onto the canvas, laid out and painted as Chrome does, without a browser. So write the CSS you'd write for Chrome, with its defaults: a \`<div>\` is a block and not a flex box, and padding comes on top of \`width\` unless \`boxSizing\` is \`"border-box"\`. A style or value that doesn't exist, a missing font and an image that doesn't load are errors that say what's wrong. Function components work, but this isn't React: there are no hooks, and the types for children and styles are \`JSXNode\` and \`CSSProperties\` from \`@effing/canvas\`. In a project without React, \`tsconfig.json\` needs \`"jsx": "react-jsx"\` and \`"jsxImportSource": "@effing/canvas"\`. 3D transforms work as in Chrome too: \`perspective\` on the box around, \`rotateY(30deg)\` and the like in \`transform\`, \`transformStyle: "preserve-3d"\` and \`backfaceVisibility\`. To turn what you draw directly to \`ctx\`, give \`ctx.transform\` a 4x4 \`DOMMatrix\` (import it from \`@effing/canvas\`). Use JSX for high-level things like labels or badges, and draw directly to \`ctx\` with the standard 2D canvas API for low-level custom graphics.

Encode as \`"jpeg"\` for photo-heavy stills (it has no transparency: what isn't painted is black), \`"png"\` when you need transparency or crisp text on solid backgrounds. \`"qoi"\` is lossless with alpha like PNG and much faster to encode, but browsers can't display it, so use it for a still only when FFS is its sole consumer (a layer source) — never for an effie's \`cover\` or an image a page shows.

Endpoints:

- Preview HTML: \`/preview/image/my-cover\`
- Rendered bytes (preview props): \`/preview/image/my-cover.bytes\`
- Rendered bytes (custom props): \`/image/{signed-segment}\``;
}

function renderAnnieSection(dir: string): string {
  return `## Creating ${KIND_PLURAL.annie}

Drop a file into \`${dir}/\`:

\`\`\`tsx
// ${dir}/my-animation.fn.tsx
import { z } from "zod";
import { createCanvas } from "@effing/canvas";
import { tween, easeOutQuad } from "@effing/tween";
import type { RunnerArgs, AnnieRunnerReturn } from "@effing/fn";

export const propsSchema = z.object({
  text: z.string(),
  frameCount: z.number().int().min(1).optional(),
});
export type MyAnimationProps = z.infer<typeof propsSchema>;

export const previewProps: MyAnimationProps = {
  text: "Hello!",
  frameCount: 60,
};

export async function* runner({
  props: { text, frameCount = 60 },
  bounds: { width, height },
}: RunnerArgs<MyAnimationProps>): AnnieRunnerReturn {
  yield* tween(frameCount, async ({ lower: p }) => {
    const scale = 1 + 0.3 * easeOutQuad(p);
    const canvas = createCanvas(width, height, { fonts }); // see "Fonts"
    const ctx = canvas.getContext("2d");

    await ctx.renderJsx(
      <div
        style={{
          width,
          height,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          color: "white",
          fontSize: 72,
          transform: \`scale(\${scale})\`,
        }}
      >
        {text}
      </div>,
    );
    return canvas.encode("qoi");
  });
}
\`\`\`

The runner is an async generator that yields one encoded frame at a time. \`tween(count, callback)\` calls the callback \`count\` times — once per frame — and yields whatever buffer it returns. The callback receives \`{ lower, upper }\` — the start and end positions of the frame in the \`[0, 1]\` timeline. For the first frame \`lower\` is \`0\`; for the last \`upper\` is \`1\`. Pass \`lower: p\` to sample at the frame's start, or \`upper: p\` to sample at its end. FFS holds the last frame until the layer ends, and \`lower\` never reaches \`1\`: sample \`upper\` when a move must finish, such as text that slides out of view. Texts are told apart by their place in the element tree: hide an element with \`visibility: hidden\` rather than unmount it (\`{show && …}\`) when text after it moves out of view. \`@effing/tween\` exports the standard Penner easing functions (\`easeOutQuad\`, \`easeInOutCubic\`, …) for non-linear motion.

To time several moves within one tween, use \`phase(t, start, duration)\` from \`@effing/tween\`. It gives the progress of one move: \`0\` until it starts, \`1\` once it's over. All three arguments are in the same unit, such as seconds (\`const t = p * seconds\`, where \`seconds\` is \`frameCount\` divided by the effie's \`fps\`) or frames (\`const t = p * frameCount\`). Ease the result: \`easeOutCubic(phase(t, 0.2 + i * 0.1, 0.5))\` starts each item 0.1 s after the one before it. For a move that ends together with the tween, take \`t\` from \`upper\` instead of \`lower\`, or it stops just short of \`1\`. \`clamp(x, min = 0, max = 1)\` keeps any other value within bounds, as in \`opacity: clamp(3 * phase(t, 0.6, 0.4))\`. Import these rather than writing your own.

End an annie when nothing moves any more: FFS holds its last frame until the layer ends, so copies of that frame are drawn, sent and decoded for nothing. Give a tween no more frames than its last move needs. When that is hard to tell, as an easing can come to rest on the pixel before it ends, use \`yield* trimTail(tween(...))\`, with \`trimTail\` from \`@effing/annie\`. It leaves out the copies at the end, though they are still drawn, and keeps a pause halfway. With several tweens, wrap only the last one, or the generator that yields them all: around an earlier one it would cut the pause before the next one short.

Multi-phase animations chain \`yield* tween(...)\` blocks back-to-back — one tween per phase, e.g. a typing phase followed by a blinking-cursor phase in a typewriter animation. To type a text, cut it with \`Intl.Segmenter\`, as \`slice\` can cut an emoji in half.

Pick the frame format by content, one format per annie: frames may vary in size and alpha, but FFS can't render an annie that mixes PNG, JPEG and QOI frames (the frames in other formats silently fail to decode). FFS renders all three about equally fast; what differs is encode time in the runner, and the bytes that travel to FFS and sit in its cache. So pick:

- \`"qoi"\` for text, shapes and transparency: lossless with alpha like PNG and about as large for such frames, but about 6× faster to encode.
- \`"jpeg"\` for photo-heavy frames: PNG and QOI make them about 8–10× larger (a 150-frame photo zoom at 1080×1920: JPEG 43 MB, PNG 361 MB, QOI 430 MB).
- \`"png"\` when something that can't read QOI has to use the frames.

### Load images once, outside the tween

\`ctx.renderJsx\` does not cache image sources between calls by default: every \`<img src={url}>\` or \`background-image: url(...)\` in the element tree is fetched and decoded anew on each call. In a single-shot image fn that's invisible — but inside \`tween(...)\` it happens once per frame. For 60 frames of 1080×1920 with two remote photos (4 and 15 megapixels), that took 13 s, against 2 s with each photo loaded once, for the same output. Nothing fails or warns in the slow version, so the cost is easy to miss.

The simplest fix keeps the elements as they are: create one cache outside the tween and pass it to every call —

\`\`\`tsx
const imageCache = new Map(); // outside the tween
yield* tween(frameCount, async ({ lower: p }) => {
  // ...
  await ctx.renderJsx(<Frame p={p} />, { imageCache });
  // ...
});
\`\`\`

Each source is then fetched and decoded once, on first use; sharing the cache across tween's concurrent callbacks is safe (entries are load promises, so concurrent frames share one in-flight fetch), and failed loads are retried on the next frame.

For photo-heavy frames the hybrid pattern is a little faster still — it also skips re-laying-out the photo every frame: load images once with \`loadImage()\` before the tween, draw them with \`ctx.drawImage(...)\` per frame, and keep the per-frame JSX to text and vectors only:

\`\`\`tsx
import { createCanvas, loadImage } from "@effing/canvas";

// propsSchema / previewProps as usual (photoUrl, caption, frameCount) — omitted.

export async function* runner({
  props: { photoUrl, caption, frameCount = 60 },
  bounds: { width, height },
}: RunnerArgs<MyProps>): AnnieRunnerReturn {
  // Once, before the frame loop: fetch + decode the photo.
  const photo = await loadImage(photoUrl);

  yield* tween(frameCount, async ({ lower: p }) => {
    // Per frame: a fresh canvas (cheap — tween runs callbacks concurrently,
    // so never share one across frames), then raw canvas ops for the photo,
    // e.g. a slow zoom...
    const canvas = createCanvas(width, height, { fonts }); // see "Fonts"
    const ctx = canvas.getContext("2d");
    const z = 1 + 0.05 * p;
    ctx.drawImage(photo, 0, 0, width * z, height * z);
    // ...darkened, so that white text can be read on any photo...
    ctx.fillStyle = "rgba(0, 0, 0, 0.45)";
    ctx.fillRect(0, 0, width, height);

    // ...then JSX for the text/vector overlay only.
    await ctx.renderJsx(
      <div style={{ width, height, display: "flex", alignItems: "flex-end" }}>
        <div style={{ fontSize: 64, color: "white", opacity: p }}>
          {caption}
        </div>
      </div>,
    );
    return canvas.encode("jpeg");
  });
}
\`\`\`

In either pattern, never hoist the *canvas* out of the tween. \`tween\` runs frame callbacks concurrently (by default as many as there are cores, up to 8), so a canvas or \`ctx\` shared across frames is a race: while one callback is suspended awaiting \`ctx.renderJsx\` or \`encode\`, another frame's callback draws into the same canvas and clobbers its pixels. Create the canvas inside the callback — that's cheap; the expensive part is the fetch + decode. What *is* safe to share across concurrent frames: loaded images (read-only), and fonts and an \`imageCache\` (designed for concurrent use).

Drawing order when mixing \`ctx\` and JSX: each pass paints on top of what's already on the canvas. \`ctx\` work done *before* \`ctx.renderJsx\` sits underneath the JSX; work done *after* sits on top. Sandwich the JSX pass between two \`ctx\` passes when you need both. Never leave out the \`await\`: \`ctx.renderJsx\` is the one drawing method that isn't done when it returns, and anything you draw or set on \`ctx\` before then comes first.

The same principle covers anything fetchable — fonts included. Load fonts once outside the tween (see "Fonts") and give the same ones to every frame's canvas; anything that hits the network belongs outside the frame loop.

Endpoints:

- Preview HTML: \`/preview/annie/my-animation\`
- TAR stream (preview props): \`/preview/annie/my-animation.tar\`
- TAR stream (custom props): \`/annie/{signed-segment}\`

Frames are streamed as they're rendered, so the TAR endpoint won't time out behind a CDN even for long animations.`;
}

function renderEffieSection(dir: string, annieDir: string | null): string {
  const annieImport = annieDir
    ? relativeImport(dir, `${annieDir}/my-animation.fn`)
    : "./my-animation.fn";
  return `## Creating ${KIND_PLURAL.effie}

An effie is a sequence of segments holding image and animation layers, optional segment-level audio, and optional transitions between segments. The runner returns a *description* of the composition — an \`effieData\` value — not rendered pixels. Rendering happens separately by FFS, which fetches the layer URLs and assembles the MP4.

Drop a file into \`${dir}/\`:

\`\`\`tsx
// ${dir}/my-video.fn.tsx
import { z } from "zod";
import { effieData, effieSegment, effieWebUrl } from "@effing/effie";
import { fnUrl } from "@effing/fn";
import type { RunnerArgs, EffieRunnerReturn } from "@effing/fn";
import type { MyAnimationProps } from "${annieImport}";

export const propsSchema = z.object({
  title: z.string(),
  imageUrl: z.url(),
});
type MyVideoProps = z.infer<typeof propsSchema>;

export const previewProps: MyVideoProps = {
  title: "My Video",
  imageUrl: "https://picsum.photos/1080/1920",
};

export async function runner({
  props: { title, imageUrl },
  bounds: { width, height },
}: RunnerArgs<MyVideoProps>): EffieRunnerReturn {
  return effieData({
    width,
    height,
    fps: 30,
    cover: effieWebUrl(imageUrl),
    background: { type: "color", color: "black" },
    segments: [
      effieSegment({
        duration: 5,
        layers: [
          {
            type: "animation",
            source: await fnUrl(
              "annie",
              "my-animation",
              {
                text: title,
                frameCount: 150,
              } satisfies MyAnimationProps,
              { width, height },
            ),
          },
        ],
      }),
    ],
  });
}
\`\`\`

A few things to know:

- **Independent elements belong on their own layers.** Use one layer per visually independent element (each its own image or annie fn) so each can fade, transition, and be cached independently. Elements that stay constant across segments can be defined once in \`effieData.sources\` and referenced as \`"#name"\` from each segment — see the \`@effing/effie\` README for \`#ref\` semantics.
- **\`fnUrl(kind, id, props, bounds)\`** returns a signed URL pointing at another fn's output. The renderer fetches it when it needs the layer's pixels. Always run the dependency's props through \`satisfies <DependencyProps>\` (here, \`satisfies MyAnimationProps\`) — typos in prop names then fail the typecheck instead of silently producing a broken URL at runtime.
- **Bounds for child fns can differ from the effie's own bounds.** Useful when an effect needs over-canvas content — e.g. passing \`{ width: width * 1.2, height }\` to a child annie so it has horizontal slack for a \`scroll\` effect that pans across.
- **Transitions overlap the previous segment.** A \`transition.duration\` of \`T\` means the new segment starts \`T\` seconds *before* the segment boundary and the transition ends at the boundary. Layer timing (\`delay\`, \`from\`, effect/motion \`start\`) in the new segment is measured from that earlier start, so a layer with \`delay: 0\` is on-screen during the transition.
- **Cutting to music? Use \`effieTimeline({ fps, bpm, firstBeat })\`** from \`@effing/effie\`. Its \`effieData\` takes \`until: film.beatAt(8)\` in place of a segment's \`duration\`, and works out the durations, transition overlaps included. A segment's \`layers\` can then be a function that gets the segment's \`frameCount\`, to pass to its annies. The \`@effing/effie\` README has an example.
- **For the full format vocabulary** — layer types, transitions, effects, backgrounds, motion, validation — see \`node_modules/@effing/effie/README.md\`. This manual only covers the basics.

To debug a composition, work down from the description before rendering: read the effie JSON, then fetch the individual layer sources it references, and reach for a full MP4 render only for whole-timeline questions — see "Inspecting from an agent".

Endpoints:

- Preview HTML: \`/preview/effie/my-video\`
- JSON (preview props): \`/preview/effie/my-video.json\`
- JSON (custom props): \`/effie/{signed-segment}\``;
}
