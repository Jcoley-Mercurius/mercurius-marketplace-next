// TRACE-215: the home page's images against their placement record, its service tiles, its
// provider rows and the claims its copy may not make.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { EARLY_ACCESS_CTA, EARLY_ACCESS_PATH } from "@/lib/earlyAccessExperience";
import {
  HOME_CLOSING_IMAGE, HOME_HERO_IMAGE, HOME_MANAGED_IMAGE, HOME_PROFESSIONALS_IMAGE, HOME_REGION_IMAGE, HOME_VENDOR_IMAGE, homeServicePhoto,
} from "@/lib/homePage/imagery";
import { homeServiceTiles } from "@/lib/homePage/services";
import { providerInitials, SPOTLIGHT_LIMIT, spotlightRows } from "@/lib/homePage/spotlight";
import { FEATURED_SERVICE_IDS, fallbackPublicCatalog } from "@/lib/servicesPage/catalog";
import { serviceDetailHrefFor } from "@/lib/serviceDetail/routes";
import { serviceRowHref } from "@/lib/servicesPage/rowAnchor";

const read = (path: string) => readFileSync(path, "utf8");
const manifest = JSON.parse(read("docs/imagery/home-imagery-manifest.json"));
const files = (image: { src: string; srcSet: string }) => [image.src, ...image.srcSet.split(", ").map((entry) => entry.split(" ")[0])];
const components = ["FinalCTASection", "HeroSection", "HomeParts", "LocalByDesign", "LocalProfessionals", "ManagedDifference", "PlanBuilderCallout", "PricingClarity", "ServiceMosaic", "SpotlightProviders", "VendorGateway"];
const component = (name: string) => read(`src/components/home/${name}.tsx`);
const page = read("src/app/page.tsx");
const sources = [page, ...components.map(component)].join("\n");
const uncommented = (text: string) => text.replace(/^\s*(\/\/|\/?\*|\{\/\*).*$/gm, "");
// Comments and image focal points ("object-[57%_25%]") are not copy.
const copy = uncommented(sources).replace(/object-\[[^\]]*\]/g, "");

describe("home page images", () => {
  const servicePhotos = FEATURED_SERVICE_IDS.map(homeServicePhoto);
  const all = [HOME_HERO_IMAGE, ...servicePhotos, HOME_MANAGED_IMAGE, HOME_PROFESSIONALS_IMAGE, HOME_REGION_IMAGE, HOME_VENDOR_IMAGE, HOME_CLOSING_IMAGE];

  it("exist at every listed size, and every built file is used", () => {
    const used = new Set(all.flatMap(files));
    for (const file of used) expect(existsSync(`public${file}`), file).toBe(true);
    expect(readdirSync("public/images/home").map((name) => `/images/home/${name}`).sort()).toEqual([...used].sort());
  });

  it("are the ten approved assets, each with a checksum, an approval and its placements", () => {
    expect(manifest.assets.map((asset: { key: string }) => asset.key)).toEqual([
      "hero", "service-lawn-care", "service-house-cleaning", "service-pool", "service-handyman",
      "managed-experience", "local-professionals", "cape-coral-aerial", "vendor-recruitment", "closing-home",
    ]);
    for (const asset of manifest.assets) {
      expect(asset.sourceSha256).toMatch(/^[0-9a-f]{64}$/);
      expect(manifest.approvalStatuses).toContain(asset.approvalStatus);
      expect(asset.productionGate, asset.key).toBeTruthy();
    }
    // Fourteen placements on a wide screen: the four service photos repeat in the plan preview.
    const placements = manifest.assets.flatMap((asset: { placements: { id: string }[] }) => asset.placements.map(({ id }) => id));
    expect(placements.sort()).toEqual(Array.from({ length: 14 }, (_, index) => `HP45-${String(index + 1).padStart(2, "0")}`));
  });

  it("use the recorded alt text, with none on images whose neighbouring text names them", () => {
    const alt = (key: string) => manifest.assets.find((asset: { key: string }) => asset.key === key).altText;
    expect(HOME_HERO_IMAGE.alt).toBe(alt("hero"));
    expect(HOME_MANAGED_IMAGE.alt).toBe(alt("managed-experience"));
    expect(HOME_PROFESSIONALS_IMAGE.alt).toBe(alt("local-professionals"));
    expect(HOME_REGION_IMAGE.alt).toBe(alt("cape-coral-aerial"));
    expect(HOME_VENDOR_IMAGE.alt).toBe(alt("vendor-recruitment"));
  });

  it("credit the Cape Coral photograph to its author, source and licence, from the full-size copy", () => {
    const record = manifest.assets.find((asset: { key: string }) => asset.key === "cape-coral-aerial");
    expect(HOME_REGION_IMAGE.credit).toEqual({
      title: "Cape Coral, Florida", author: record.author, sourceUrl: record.sourceUrl, licence: record.licence, licenceUrl: record.licenceUrl,
    });
    expect(record.author).toBe("David Wilson");
    expect(record.licence).toBe("CC BY 2.0");
    expect(record.sourceDimensions).toBe("2576x1932");
    expect(record.productionGate).toMatch(/^Closed 2026-12-26/);
    const section = component("LocalByDesign");
    expect(section).toContain("credit.sourceUrl");
    expect(section).toContain("credit.licenceUrl");
    expect(section).toContain("Cropped and resized.");
  });

  it("load only the hero eagerly", () => {
    expect(component("HeroSection")).toMatch(/priority/);
    for (const name of components.filter((name) => !["HeroSection", "HomeParts"].includes(name))) expect(component(name), name).not.toMatch(/\bpriority\b|fetchPriority|loading="eager"/);
  });

  it("never reuse another page's photo or a remote file", () => {
    for (const image of all) for (const file of files(image)) expect(file).toMatch(/^\/images\/home\/[a-z0-9-]+-full-\d+\.webp$/);
    expect(copy).not.toMatch(/https?:\/\/[^"'\s]*\.(?:jpe?g|png|webp|avif)/i);
  });
});

describe("home page service tiles", () => {
  const catalog = fallbackPublicCatalog();

  it("show the four featured services in order, named by the catalog", () => {
    const renamed = { ...catalog, services: catalog.services.map((service) => (service.id === "lawn-mowing" ? { ...service, name: "Lawn Care" } : service)) };
    const tiles = homeServiceTiles(renamed);
    expect(tiles.map(({ id }) => id)).toEqual([...FEATURED_SERVICE_IDS]);
    expect(tiles[0].name).toBe("Lawn Care");
    for (const tile of tiles) expect(tile.photo).toBe(homeServicePhoto(tile.id));
  });

  it("lead to the reviewed service page, or to the service's row on /services", () => {
    for (const tile of homeServiceTiles(catalog)) {
      const detail = serviceDetailHrefFor(tile.id);
      expect(tile.href).toBe(detail ?? `/services${serviceRowHref(tile.id)}`);
      expect(tile.href).not.toMatch(/^\/request|^#/);
    }
  });

  it("omit a service the catalog does not list, without a substitute", () => {
    const partial = { ...catalog, services: catalog.services.filter(({ id }) => id !== "pool-service") };
    expect(homeServiceTiles(partial).map(({ id }) => id)).toEqual(["lawn-mowing", "house-cleaning", "handyman"]);
    expect(homeServiceTiles({ categories: [], services: [] })).toEqual([]);
  });

  it("fall back to the static names when the catalog could not be read", () => {
    expect(homeServiceTiles(null).map(({ id }) => id)).toEqual([...FEATURED_SERVICE_IDS]);
  });
});

describe("home page provider rows", () => {
  const listing = (id: string, name: string, logo_url: string | null = null) => ({ id, name, logo_url });
  const placement = (id: string, contractor_id: string) => ({ id, contractor_id, created_at: "2026-01-01T00:00:00Z" });

  it("keep the order read and show only businesses in the public listing", () => {
    const rows = spotlightRows(
      [placement("f1", "a"), placement("f2", "gone"), placement("f3", "b")],
      [listing("b", "Bravo Pools", "https://example.invalid/b.png"), listing("a", " Alpha Lawn "), listing("c", "Not placed")],
    );
    expect(rows).toEqual([
      { featureId: "f1", id: "a", name: "Alpha Lawn", logoUrl: null },
      { featureId: "f3", id: "b", name: "Bravo Pools", logoUrl: "https://example.invalid/b.png" },
    ]);
  });

  it("never show more than four, a business twice, or a row without a name", () => {
    const ids = ["a", "b", "c", "d", "e"];
    const rows = spotlightRows([placement("f0", "a"), ...ids.map((id) => placement(`f-${id}`, id))], ids.map((id) => listing(id, `Business ${id}`)));
    expect(rows?.map(({ id }) => id)).toEqual(["a", "b", "c", "d"]);
    expect(SPOTLIGHT_LIMIT).toBe(4);
    expect(spotlightRows([placement("f1", "a"), { id: "f2" }, null], [listing("a", "   "), { name: "No id" }, "text"])).toEqual([]);
  });

  it("report an unreadable answer instead of an empty list", () => {
    expect(spotlightRows(null, [])).toBeNull();
    expect(spotlightRows([], { message: "denied" })).toBeNull();
    expect(spotlightRows([], [])).toEqual([]);
  });

  it("make initials from a business name", () => {
    expect(providerInitials("Synthetic Lawn & Garden Co")).toBe("SL");
    expect(providerInitials("élan")).toBe("É");
    expect(providerInitials("  #1 Pools ")).toBe("1P");
    expect(providerInitials("&&")).toBe("•");
  });

  it("read two lists and nothing per row, with no elevated access", () => {
    const text = component("SpotlightProviders");
    expect(text.match(/\.from\(/g)).toHaveLength(1);
    expect(text.match(/\.rpc\(/g)).toHaveLength(1);
    expect(text).toContain('.rpc("r0_public_providers")');
    expect(text).not.toMatch(/service_role|createAdminClient|localStorage|sessionStorage/);
  });
});

describe("home page claims and behaviour", () => {
  it("has the approved sections in the approved order", () => {
    const order = ["HeroSection", "ServiceMosaic", "ManagedDifference", "PlanBuilderCallout", "LocalProfessionals", "PricingClarity", "LocalByDesign", "VendorGateway", "FinalCTASection"];
    const positions = order.map((name) => page.indexOf(`<${name}`));
    expect(positions.every((position) => position > 0)).toBe(true);
    expect([...positions].sort((a, b) => a - b)).toEqual(positions);
    for (const heading of [
      "What does your home need?", "More than finding a pro.", "Your home. Your plan.", "Meet the people", "Know what to expect", "Local by design.",
      "Reach local homeowners, grow on", "A better home service experience",
    ]) expect(copy, heading).toContain(heading);
    expect(sources.match(/<h1\b/g)).toHaveLength(1);
  });

  it("sends early-access actions through the shared label and path", () => {
    expect(EARLY_ACCESS_PATH).toBe("/early-access");
    for (const name of ["HeroSection", "FinalCTASection"]) {
      expect(component(name)).toContain("EARLY_ACCESS_PATH");
      expect(component(name)).toContain("EARLY_ACCESS_CTA");
    }
    expect(copy).not.toContain(`>${EARLY_ACCESS_CTA}<`);
    expect(copy).not.toMatch(/href="\/early-access/);
  });

  it("links nowhere that takes a request, and states no amount, rate or outcome", () => {
    expect(copy).not.toMatch(/\/request\b|\/checkout|\/book\b/);
    expect(copy).not.toMatch(/\$\s?\d|\d\s?%|\bfree\b|guarantee|\bvetted\b|background[- ]check|\binsured\b|\blicensed\b|\bsave\b|\bsavings\b|discount|lowest|\bbest\b|#1|top[- ]rated|\d\+? (?:homeowners|providers|reviews|jobs)/i);
    expect(copy).not.toMatch(/Book now|Request service|Get a quote|Start (?:a|my) request/i);
  });

  it("names the launch area as Lee County, as the owner decided for this page", () => {
    expect(component("HeroSection")).toContain("Lee County, Florida");
    expect(component("LocalByDesign")).toContain("Mercurius serves Lee County, Florida, including Cape Coral and Fort Myers.");
    expect(copy).not.toMatch(/initial Marketplace focus|Cape Coral (?:&amp;|&|and) Fort Myers, Florida/);
  });

  it("keeps the Plan Builder preview a picture of a plan, not a tool", () => {
    const text = uncommented(component("PlanBuilderCallout"));
    expect(text).toContain('id="bundle-builder"');
    expect(text).toContain("Build my home plan");
    expect(text).toContain("href={PLAN_BUILDER_PATH}");
    expect(text).toContain("Illustrative");
    expect(text).not.toMatch(/"use client"|<input|<select|<button|<form|useState|Storage|ZIP|total/i);
  });

  it("publishes no review material or invented business", () => {
    expect(copy).not.toMatch(/design concept|sample listing|homepage audit|lorem|placeholder|B\+ flagship|mock-?up/i);
    expect(copy).not.toMatch(/Gulf Coast|Sunshine|Palm (?:Pro|Lawn)|Coastal (?:Clean|Pool)/);
    expect(component("LocalProfessionals")).toContain("Representative image; not a listed provider.");
  });

  it("captions generated images as representative, never as photos of providers or work", () => {
    expect(copy).not.toMatch(/Representative photo|our (?:team|pros|providers)|real (?:customers|homeowners)/i);
    for (const name of ["HeroSection", "ServiceMosaic", "ManagedDifference", "VendorGateway"]) expect(component(name), name).toContain("Representative imagery");
  });

  it("adds no tracker, form or animation library to the page", () => {
    expect(sources).not.toMatch(/framer-motion|gtag\(|dataLayer|fbq\(|<form\b/);
    expect(page).toContain('export const dynamic = "force-dynamic"');
  });
});
