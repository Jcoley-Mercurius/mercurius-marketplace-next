// TRACE-201: the /homeowners photos against their placement record, and the page's claims.
import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { EXAMPLE_UPDATE_PHOTO, HOMEOWNERS_CLOSING_IMAGE, HOMEOWNERS_HERO_IMAGE, LANDSCAPE_PAIR, LOCAL_PROFESSIONAL_IMAGE, MOSAIC_PHOTOS, MOSAIC_SERVICE_IDS } from "@/lib/homeownersPage/imagery";
import { FEATURED_SERVICE_IDS } from "@/lib/servicesPage/catalog";

const read = (path: string) => readFileSync(path, "utf8");
const manifest = JSON.parse(read("docs/imagery/homeowners-imagery-manifest.json"));
const files = (image: { src: string; srcSet: string }) => [image.src, ...image.srcSet.split(", ").map((entry) => entry.split(" ")[0])];
const components = ["HomeownersClosing", "HomeownersHero", "LocalProfessionals", "OnePlace", "ServiceMosaic", "WithoutTheRunaround"];
const sources = ["src/app/homeowners/page.tsx", ...components.map((name) => `src/components/homeowners/${name}.tsx`)].map(read).join("\n");
const copy = sources.replace(/^\s*\/\/.*$/gm, "");

describe("/homeowners photos", () => {
  it("exist at every listed size", () => {
    const images = [HOMEOWNERS_HERO_IMAGE.panel, HOMEOWNERS_HERO_IMAGE.banner, ...LANDSCAPE_PAIR, ...Object.values(MOSAIC_PHOTOS), EXAMPLE_UPDATE_PHOTO, HOMEOWNERS_CLOSING_IMAGE.wide, HOMEOWNERS_CLOSING_IMAGE.tall];
    for (const image of images) for (const file of files(image)) expect(existsSync(`public${file}`), file).toBe(true);
    expect(existsSync(`public${LOCAL_PROFESSIONAL_IMAGE.src}`)).toBe(true);
  });

  it("are all recorded, each with a review state, and none is new", () => {
    expect(manifest.assets).toEqual([]);
    const slots = [...manifest.reusedAssets, ...manifest.unrecordedAssets];
    expect(slots.map((asset: { slot: string }) => asset.slot)).toEqual(["hero", "pair-left", "pair-right", "mosaic-lawn-care", "mosaic-pool-service", "mosaic-house-cleaning", "mosaic-handyman", "example-update", "closing", "local-professional"]);
    for (const asset of slots) expect(manifest.approvalStatuses).toContain(asset.approvalStatus);
    for (const asset of manifest.reusedAssets) {
      const source = JSON.parse(read(asset.manifest)).assets.find((entry: { key?: string; serviceId?: string }) => (entry.key ?? entry.serviceId) === asset.key);
      expect(source, asset.slot).toBeTruthy();
    }
    const missing = manifest.missingAssets.map((asset: { key: string }) => asset.key);
    for (const asset of slots) if (asset.standInFor) expect(missing).toContain(asset.standInFor);
  });
});

describe("/homeowners claims and behaviour", () => {
  it("make no vetting, certification, guarantee or testimonial claim, and show no before/after", () => {
    expect(copy).not.toMatch(/\bvetted\b|\bcertified\b|\bguarantee|\btestimonial|\btrusted\b|\bbefore and after\b|\b5[- ]star\b/i);
    expect(copy).not.toMatch(/confirmed appointment/i);
  });

  it("keeps the application-review wording", () => {
    expect(sources).toContain("Applications include license, insurance, and background-check documentation for Mercurius to review before a provider joins the network.");
  });

  it("features the services /services features, each linked to its row there", () => {
    expect([...MOSAIC_SERVICE_IDS].sort()).toEqual([...FEATURED_SERVICE_IDS].sort());
    expect(sources).toContain("href={`/services${serviceRowHref(id)}`}");
  });

  it("runs no script of its own: no client component, animation library, timer or pointer effect", () => {
    expect(sources).not.toMatch(/"use client"|framer-motion|setInterval|onMouseMove/);
  });

  it("labels the app preview and the hero notice as examples", () => {
    expect(read("src/components/homeowners/OnePlace.tsx")).toContain('aria-label="Example: a pool service job in a homeowner account"');
    expect(read("src/components/homeowners/HomeownersHero.tsx")).toContain(">Example</span>");
  });
});
