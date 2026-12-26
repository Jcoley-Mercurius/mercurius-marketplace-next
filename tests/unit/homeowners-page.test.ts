// TRACE-201: the /homeowners photos against their placement record, and the page's claims.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { serviceDetailHrefFor } from "@/lib/serviceDetail/routes";
import { describe, expect, it } from "vitest";
import { EXAMPLE_UPDATE_PHOTO, HOMEOWNERS_CLOSING_IMAGE, HOMEOWNERS_HERO_IMAGE, LANDSCAPE_PAIR, LOCAL_PROFESSIONAL_IMAGE, MOSAIC_PHOTOS, MOSAIC_SERVICE_IDS } from "@/lib/homeownersPage/imagery";
import { FEATURED_SERVICE_IDS } from "@/lib/servicesPage/catalog";

const read = (path: string) => readFileSync(path, "utf8");
const manifest = JSON.parse(read("docs/imagery/homeowners-imagery-manifest.json"));
const files = (image: { src: string; srcSet: string }) => [image.src, ...image.srcSet.split(", ").map((entry) => entry.split(" ")[0])];
const components = ["HomeownersClosing", "HomeownersHero", "LocalProfessionals", "OnePlace", "ServiceMosaic", "WithoutTheRunaround"];
const sources = ["src/app/homeowners/page.tsx", ...components.map((name) => `src/components/homeowners/${name}.tsx`)].map(read).join("\n");
const copy = sources.replace(/^\s*\/\/.*$/gm, "");

describe("/homeowners images", () => {
  const images = [HOMEOWNERS_HERO_IMAGE.panel, HOMEOWNERS_HERO_IMAGE.banner, ...LANDSCAPE_PAIR, ...Object.values(MOSAIC_PHOTOS), EXAMPLE_UPDATE_PHOTO, LOCAL_PROFESSIONAL_IMAGE, HOMEOWNERS_CLOSING_IMAGE.wide, HOMEOWNERS_CLOSING_IMAGE.square];

  it("exist at every listed size, and every built file is used", () => {
    const used = new Set(images.flatMap(files));
    for (const file of used) expect(existsSync(`public${file}`), file).toBe(true);
    expect(readdirSync("public/images/homeowners").map((name) => `/images/homeowners/${name}`).sort()).toEqual([...used].sort());
  });

  it("are recorded as generated, with a job, checksum, review state and the alt text in use", () => {
    expect(manifest.assets.map((asset: { key: string }) => asset.key)).toEqual(["hero-homeowners", "landscape-bed", "landscape-lawn", "mosaic-lawn-care", "mosaic-pool-service", "mosaic-house-cleaning", "mosaic-handyman", "homeowner-with-professional", "closing-waterfront"]);
    for (const asset of manifest.assets) {
      expect(asset.sourceLibrary).toBe("Higgsfield (AI-generated)");
      expect(asset.jobId).toMatch(/^[0-9a-f-]{36}$/);
      expect(asset.sourceSha256).toMatch(/^[0-9a-f]{64}$/);
      expect(asset.approvalStatus).toBe("approved_by_owner");
    }
    const alt = (key: string) => manifest.assets.find((asset: { key: string }) => asset.key === key).altText;
    expect(alt("hero-homeowners")).toBe(HOMEOWNERS_HERO_IMAGE.alt);
    expect([alt("landscape-bed"), alt("landscape-lawn")]).toEqual(LANDSCAPE_PAIR.map((photo) => photo.alt));
    expect(alt("mosaic-pool-service")).toBe(EXAMPLE_UPDATE_PHOTO.alt);
    expect(alt("homeowner-with-professional")).toBe(LOCAL_PROFESSIONAL_IMAGE.alt);
  });

  it("never call a generated image a photo on the page", () => {
    expect(copy).not.toMatch(/Representative photo/);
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

  it("features the services /services features, each linked to its reviewed page, or its row when it has none", () => {
    expect([...MOSAIC_SERVICE_IDS].sort()).toEqual([...FEATURED_SERVICE_IDS].sort());
    expect(sources).toContain("href={serviceDetailHrefFor(id) ?? `/services${serviceRowHref(id)}`}");
    for (const id of MOSAIC_SERVICE_IDS) expect(serviceDetailHrefFor(id)).toBe(`/services/${id}`);
  });

  it("runs no script of its own: no client component, animation library, timer or pointer effect", () => {
    expect(sources).not.toMatch(/"use client"|framer-motion|setInterval|onMouseMove/);
  });

  it("labels the app preview and the hero notice as examples", () => {
    expect(read("src/components/homeowners/OnePlace.tsx")).toContain('aria-label="Example: a pool service job in a homeowner account"');
    expect(read("src/components/homeowners/HomeownersHero.tsx")).toContain(">Example</span>");
  });
});
