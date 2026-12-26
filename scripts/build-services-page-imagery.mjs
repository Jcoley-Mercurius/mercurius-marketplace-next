// Generates the static /services photos (TRACE-161, TRACE-199) and, with --set=how-it-works,
// --set=homeowners, --set=vendors, --set=find-a-pro or --set=home, the /how-it-works (TRACE-200),
// /homeowners (TRACE-201), /vendors (TRACE-202), /providers (TRACE-206) and home page (TRACE-215)
// photos from reviewed source files, following the provider-profile pipeline (scripts/build-service-imagery.mjs): it reads
// docs/imagery/<set>-imagery-manifest.json, refuses a source whose SHA-256 differs from the
// recorded one, and never enlarges a source.
//
//   node scripts/build-services-page-imagery.mjs [--set=how-it-works|homeowners|vendors|find-a-pro|home] <directory holding <key>.img source files> [key ...]
//
// With keys, only those photos are built; without, every photo in the manifest.
//
// Output names must stay in step with src/lib/servicesPage/imagery.ts, src/lib/howItWorks/imagery.ts,
// src/lib/homeownersPage/imagery.ts, src/lib/vendorsPage/imagery.ts, src/lib/findAPro/imagery.ts
// and src/lib/homePage/imagery.ts.
import { createHash } from "node:crypto";
import { mkdir, readFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const CROPS_BY_ROLE = {
  hero: [
    { name: "panel", ratio: 3 / 2, widths: [720, 1080, 1440], quality: 66 },
    { name: "banner", ratio: 2 / 1, widths: [640, 960, 1280], quality: 66 },
  ],
  featured: [{ name: "card", ratio: 3 / 2, widths: [320, 480, 640], quality: 74 }],
  category: [{ name: "card", ratio: 3 / 2, widths: [400, 640, 960], quality: 70 }],
  closing: [
    { name: "wide", ratio: 2 / 1, widths: [960, 1440, 1920], quality: 62 },
    { name: "banner", ratio: 3 / 2, widths: [480, 800, 1200], quality: 62 },
  ],
  // /homeowners (TRACE-201).
  "homeowners-hero": [
    { name: "panel", ratio: 3 / 2, widths: [720, 1080, 1440, 2160], quality: 66 },
    { name: "banner", ratio: 2 / 1, widths: [640, 960, 1280], quality: 66 },
  ],
  pair: [{ name: "half", ratio: 4 / 3, widths: [480, 720, 960], quality: 70 }],
  "mosaic-tall": [{ name: "tile", ratio: 4 / 3, widths: [480, 720, 1080], quality: 70 }],
  "mosaic-strip": [{ name: "tile", ratio: 5 / 2, widths: [640, 960, 1440], quality: 70 }],
  "mosaic-tile": [{ name: "tile", ratio: 3 / 2, widths: [480, 720, 960], quality: 70 }],
  split: [{ name: "wide", ratio: 2 / 1, widths: [640, 960, 1280, 1920], quality: 68 }],
  "homeowners-closing": [
    { name: "wide", ratio: 21 / 9, widths: [960, 1440, 1920, 2880], quality: 62 },
    { name: "square", ratio: 1, widths: [600, 900, 1200], quality: 62 },
  ],
  // /vendors (TRACE-202).
  "vendors-hero": [
    { name: "panel", ratio: 5 / 4, widths: [640, 960, 1280, 1560], quality: 68 },
    { name: "banner", ratio: 3 / 2, widths: [640, 960, 1280], quality: 68 },
  ],
  "vendors-split": [{ name: "split", ratio: 3 / 2, widths: [640, 960, 1280, 1872], quality: 68 }],
  "vendors-closing": [{ name: "wide", ratio: 2 / 1, widths: [640, 960, 1280, 1872], quality: 68 }],
  // /providers, Find a Pro (TRACE-206).
  "find-a-pro-hero": [
    { name: "panel", ratio: 3 / 2, widths: [720, 1080, 1440, 1872], quality: 68 },
    { name: "banner", ratio: 2 / 1, widths: [640, 960, 1280], quality: 68 },
  ],
  "find-a-pro-tile": [{ name: "tile", ratio: 3 / 2, widths: [320, 480, 720], quality: 70 }],
  "find-a-pro-split": [{ name: "split", ratio: 3 / 2, widths: [640, 960, 1280], quality: 68 }],
  "find-a-pro-closing": [
    { name: "wide", ratio: 21 / 9, widths: [960, 1440, 1920, 2880], quality: 62 },
    { name: "banner", ratio: 3 / 2, widths: [640, 960, 1280], quality: 62 },
  ],
  // Home page (TRACE-215). Each source is resized at its own proportions and never cropped here:
  // the page crops with the approved object positions (docs/imagery/home-imagery-manifest.json).
  "home-4x3": [{ name: "full", ratio: 1448 / 1086, widths: [480, 768, 1080, 1448], quality: 76 }],
  "home-3x2": [{ name: "full", ratio: 3 / 2, widths: [480, 768, 1080, 1536], quality: 76 }],
  // The two 766 px sources: the largest file keeps every source pixel.
  "home-3x2-small": [{ name: "full", ratio: 766 / 510, widths: [384, 576, 766], quality: 84 }],
  // The 1000 px review preview of the Cape Coral aerial. Rebuild from the 2816 px original before release.
  "home-aerial-preview": [{ name: "full", ratio: 4 / 3, widths: [480, 750, 1000], quality: 78 }],
};

const args = process.argv.slice(2);
const set = args.find((arg) => arg.startsWith("--set="))?.slice("--set=".length) ?? "services-page";
if (!["services-page", "how-it-works", "homeowners", "vendors", "find-a-pro", "home"].includes(set)) throw new Error(`Unknown photo set: ${set}.`);
const [sourceDir, ...keys] = args.filter((arg) => !arg.startsWith("--set="));
if (!sourceDir) throw new Error("Pass the directory that holds the reviewed source files.");
const outputDir = path.resolve("public/images", set);
await mkdir(outputDir, { recursive: true });
const { assets } = JSON.parse(await readFile(`docs/imagery/${set}-imagery-manifest.json`, "utf8"));

const unknown = keys.filter((key) => !assets.some((asset) => asset.key === key));
if (unknown.length > 0) throw new Error(`Not in the manifest: ${unknown.join(", ")}.`);

for (const asset of assets) {
  if (keys.length > 0 && !keys.includes(asset.key)) continue;
  const crops = CROPS_BY_ROLE[asset.role];
  if (!crops) throw new Error(`${asset.key}: unknown role ${asset.role}.`);
  const zoom = asset.zoom ?? 1;
  if (!(zoom >= 1)) throw new Error(`${asset.key}: zoom must be at least 1.`);
  const source = await readFile(path.join(sourceDir, `${asset.key}.img`));
  const digest = createHash("sha256").update(source).digest("hex");
  if (digest !== asset.sourceSha256) throw new Error(`${asset.key}: the source file does not match the manifest.`);
  const { width, height } = await sharp(source).metadata();
  for (const crop of crops) {
    const cropWidth = Math.round(Math.min(width, height * crop.ratio) / zoom);
    const cropHeight = Math.round(cropWidth / crop.ratio);
    const left = Math.max(0, Math.min(width - cropWidth, Math.round(width * asset.focalPoint.x - cropWidth / 2)));
    const top = Math.max(0, Math.min(height - cropHeight, Math.round(height * asset.focalPoint.y - cropHeight / 2)));
    for (const outputWidth of crop.widths) {
      if (outputWidth > cropWidth) throw new Error(`${asset.key}: ${crop.name} ${outputWidth} would enlarge the source.`);
      await sharp(source)
        .extract({ left, top, width: cropWidth, height: cropHeight })
        .resize(outputWidth, Math.round(outputWidth / crop.ratio))
        .webp({ quality: crop.quality, effort: 6 })
        .toFile(path.join(outputDir, `${asset.key}-${crop.name}-${outputWidth}.webp`));
    }
  }
}
