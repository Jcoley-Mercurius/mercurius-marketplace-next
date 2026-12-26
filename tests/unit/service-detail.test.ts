// TRACE-205: the service pages' registry, routing, pricing wording and provider membership.
// Synthetic services only.
import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { recurringPrices } from "@/lib/pricingPage/model";
import type { Service } from "@/lib/serviceData";
import {
  PRICING_PANEL_COPY, PROVIDER_COPY, pricingStatus, providersForService, resolveServiceDetail, serviceDetailHref, serviceDetailHrefFor, serviceDetailId,
  serviceDetailMetadata, servicePricing, sitemapServicePaths,
} from "@/lib/serviceDetail/model";
import { SERVICE_DETAIL_IDS, SERVICE_DETAIL_REGISTRY } from "@/lib/serviceDetail/registry";
import { FEATURED_SERVICE_IDS, fallbackPublicCatalog, type PublicCatalog } from "@/lib/servicesPage/catalog";

const read = (path: string) => readFileSync(path, "utf8");
const entries = SERVICE_DETAIL_IDS.map((id) => SERVICE_DETAIL_REGISTRY[id]);
const item = (id: string, name = `Synthetic ${id}`) => ({ id, name, categoryId: "c", descriptor: "", icon: "" });
const catalog = (...ids: string[]): PublicCatalog => ({ categories: [{ id: "c", name: "C", icon: "" }], services: ids.map((id) => item(id)) });
const service = (id: string, patch: Partial<Service> = {}): Service => ({
  id, name: `Synthetic ${id}`, categoryId: "c", category: "specialty", tags: [], icon: "Star", descriptor: "",
  avgMonthlyPrice: 0, oneTimePrice: 0, defaultFrequency: "one-time", availability: "sourcing", ...patch,
});
const ready = (services: Service[]) => ({ loading: false, error: false, empty: false, services });

describe("the registry", () => {
  it("holds exactly the thirteen approved catalog ids: the featured services, then Wave 2, then Wave 3", () => {
    expect([...SERVICE_DETAIL_IDS]).toEqual(["lawn-mowing", "house-cleaning", "pool-service", "handyman", "deep-cleaning", "window-cleaning", "move-in-cleaning", "gutter-cleaning", "lawn-fertilization", "shrub-hedge-trimming", "mulching-bed-care", "pest-control", "painting-interior"]);
    expect(SERVICE_DETAIL_IDS.slice(0, 4)).toEqual([...FEATURED_SERVICE_IDS]);
    // Plumbing Repair (excluded from Wave 3) and every other catalog service stay off the registry.
    for (const id of ["plumbing-repair", "tree-trimming", "irrigation-maintenance", "exterior-painting"]) expect(serviceDetailId(id)).toBeNull();
    expect(Object.keys(SERVICE_DETAIL_REGISTRY)).toEqual([...SERVICE_DETAIL_IDS]);
    const known = new Set(fallbackPublicCatalog().services.map((entry) => entry.id));
    for (const entry of entries) {
      expect(known.has(entry.id)).toBe(true);
      for (const related of entry.related) expect(known.has(related), `${entry.id} → ${related}`).toBe(true);
    }
  });

  it("carries the approved headlines", () => {
    const headline = (id: (typeof SERVICE_DETAIL_IDS)[number]) => `${SERVICE_DETAIL_REGISTRY[id].headline.lead} ${SERVICE_DETAIL_REGISTRY[id].headline.accent}`;
    expect(headline("lawn-mowing")).toBe("A better-looking lawn. Less work for you.");
    expect(headline("house-cleaning")).toBe("A cleaner home. More time for you.");
    expect(headline("pool-service")).toBe("A well-cared-for pool. More time to enjoy it.");
    expect(headline("handyman")).toBe("Get those home projects taken care of.");
    expect(headline("lawn-fertilization")).toBe("A healthier lawn. A greener home.");
    expect(headline("shrub-hedge-trimming")).toBe("Beautiful landscaping, thoughtfully maintained.");
    expect(headline("mulching-bed-care")).toBe("Fresh beds. A more inviting home.");
    expect(headline("pest-control")).toBe("More peace of mind at home.");
    expect(headline("painting-interior")).toBe("A fresh look for the place you call home.");
  });

  it("gives every service its own complete, distinct content", () => {
    for (const field of ["intro", "noun"] as const) expect(new Set(entries.map((entry) => entry[field])).size).toBe(entries.length);
    for (const pick of [
      (entry: (typeof entries)[number]) => entry.overview.body, (entry: (typeof entries)[number]) => entry.meta.title,
      (entry: (typeof entries)[number]) => entry.meta.description, (entry: (typeof entries)[number]) => entry.closing.title,
      (entry: (typeof entries)[number]) => entry.photos.hero.src, (entry: (typeof entries)[number]) => entry.photos.closing.src,
      (entry: (typeof entries)[number]) => entry.faqs[0].answer,
    ]) expect(new Set(entries.map(pick)).size).toBe(entries.length);
    for (const entry of entries) {
      expect(entry.related).toHaveLength(3);
      expect(entry.related).not.toContain(entry.id);
      expect(entry.factors).toHaveLength(3);
      expect(entry.faqs.length).toBeGreaterThanOrEqual(3);
      // Every page says booking is by invitation and that joining creates nothing.
      expect(entry.faqs.some((faq) => /by invitation/.test(faq.answer) && /does not create a request or a booking/.test(faq.answer))).toBe(true);
      expect(entry.meta.description.length).toBeLessThanOrEqual(170);
      expect(entry.photos.hero.alt.length).toBeGreaterThan(20);
    }
  });

  it("states no price, provider, count, rating or availability", () => {
    const source = read("src/lib/serviceDetail/registry.ts").replace(/\/\/.*$/gm, "").replace(/\/\*[\s\S]*?\*\//g, "");
    // Sizes of image files are the only numbers.
    expect(source.replace(/\[[\d,\s]+\]|\d+ \/ \d+|, 2\)|Math\.min\(1,|widths\.length - 1/g, "")).not.toMatch(/\d/);
    expect(source).not.toMatch(/\$\d|Live price|Quote available|Not available yet|reviews?\b|\bstars?\b|rated|guarantee|licensed|insured|background|vetted|trusted|best|cheapest|save\b|discount|free\b/i);
  });

  it("uses only image files that exist", () => {
    for (const entry of entries) {
      for (const photo of [entry.photos.hero, entry.photos.closing]) {
        for (const file of [photo.src, ...photo.srcSet.split(", ").map((candidate) => candidate.split(" ")[0])]) expect(existsSync(`public${file}`), file).toBe(true);
      }
    }
  });
});

describe("routing", () => {
  it("accepts only an approved id, exactly", () => {
    for (const id of SERVICE_DETAIL_IDS) expect(serviceDetailId(id)).toBe(id);
    for (const value of ["tree-trimming", "Lawn-Mowing", "lawn-mowing ", "lawn-mowing/", "../lawn-mowing", "", "constructor", "__proto__", "toString", undefined, null, 4, ["lawn-mowing"]]) {
      expect(serviceDetailId(value)).toBeNull();
    }
    expect(serviceDetailHref("pool-service")).toBe("/services/pool-service");
    expect(serviceDetailHrefFor("handyman")).toBe("/services/handyman");
    expect(serviceDetailHrefFor("gutter-cleaning")).toBe("/services/gutter-cleaning");
    expect(serviceDetailHrefFor("pest-control")).toBe("/services/pest-control");
    expect(serviceDetailHrefFor("plumbing-repair")).toBeNull();
  });

  it("is not found for an unapproved id, whatever the catalog holds", () => {
    expect(resolveServiceDetail("tree-trimming", catalog("tree-trimming"))).toEqual({ status: "not_found" });
    expect(resolveServiceDetail("tree-trimming", null)).toEqual({ status: "not_found" });
    expect(resolveServiceDetail("constructor", null)).toEqual({ status: "not_found" });
  });

  it("is not found for an approved id the catalog read confirms is inactive", () => {
    expect(resolveServiceDetail("pool-service", catalog("lawn-mowing", "handyman"))).toEqual({ status: "not_found" });
  });

  it("renders the reviewed page when the catalog could not be read, and claims nothing about it", () => {
    const page = resolveServiceDetail("pool-service", null);
    expect(page).toMatchObject({ status: "ready", catalog: "unavailable", name: "Pool Service" });
    // Only other reviewed pages are linked; a catalog row cannot be confirmed.
    expect(page.status === "ready" && page.related.map(({ id, kind, href }) => ({ id, kind, href }))).toEqual([{ id: "lawn-mowing", kind: "page", href: "/services/lawn-mowing" }, { id: "pest-control", kind: "page", href: "/services/pest-control" }, { id: "gutter-cleaning", kind: "page", href: "/services/gutter-cleaning" }]);
  });

  it("names the service as the catalog does and resolves related services from real catalog ids", () => {
    const page = resolveServiceDetail("pool-service", { ...catalog("lawn-mowing", "pest-control", "gutter-cleaning"), services: [item("pool-service", "Pool Care"), ...catalog("lawn-mowing", "pest-control").services] });
    expect(page).toMatchObject({ status: "ready", catalog: "ready", name: "Pool Care" });
    expect(page.status === "ready" && page.related.map(({ id, kind, href }) => ({ id, kind, href }))).toEqual([
      { id: "lawn-mowing", kind: "page", href: "/services/lawn-mowing" },
      { id: "pest-control", kind: "page", href: "/services/pest-control" },
      // gutter-cleaning is not active in this read, so it has no tile.
    ]);
    if (page.status === "ready") for (const related of page.related) expect(existsSync(`public${related.photo.src}`)).toBe(true);
  });
});

describe("metadata", () => {
  it("is distinct per service with a self-referencing canonical on the production origin", () => {
    for (const id of SERVICE_DETAIL_IDS) {
      const meta = serviceDetailMetadata(resolveServiceDetail(id, null));
      const url = `https://www.mercuriusmarketplace.com/services/${id}`;
      expect(meta.title).toBe(SERVICE_DETAIL_REGISTRY[id].meta.title);
      expect(meta.alternates).toEqual({ canonical: url });
      expect(meta.openGraph).toMatchObject({ url, title: meta.title, description: meta.description });
      expect(meta.robots).toBeUndefined();
    }
  });

  it("keeps a missing page out of the index", () => {
    expect(serviceDetailMetadata({ status: "not_found" })).toEqual({ title: "Service not found | Mercurius Marketplace", robots: { index: false, follow: true } });
  });

  it("lists in the sitemap only reviewed pages whose service is active", () => {
    expect(sitemapServicePaths(catalog("handyman", "tree-trimming", "lawn-mowing"))).toEqual(["/services/lawn-mowing", "/services/handyman"]);
    expect(sitemapServicePaths(catalog("tree-trimming"))).toEqual([]);
    const sitemap = read("src/app/sitemap.ts");
    expect(sitemap).toContain('if (!catalog) throw new Error("Could not load the public catalog for the sitemap")');
    expect(sitemap).toContain("r0_public_providers");
  });
});

describe("pricing", () => {
  const fixed = service("house-cleaning", { availability: "fixed", oneTimePrice: 150, weeklyPrice: 120, avgMonthlyPrice: 400 });

  it("says nothing while loading or after a failed read", () => {
    expect(servicePricing("house-cleaning", { loading: true, error: false, empty: false, services: [fixed] })).toEqual({ kind: "loading" });
    expect(servicePricing("house-cleaning", { loading: false, error: true, empty: false, services: [fixed] })).toEqual({ kind: "error" });
    expect(pricingStatus({ kind: "loading" })).toBeNull();
    expect(pricingStatus({ kind: "error" })).toBeNull();
    expect(pricingStatus({ kind: "unlisted" })).toBeNull();
  });

  it("does not present the built-in list as the catalog when the read was empty or lacks the service", () => {
    expect(servicePricing("house-cleaning", { loading: false, error: false, empty: true, services: [fixed] })).toEqual({ kind: "unlisted" });
    expect(servicePricing("house-cleaning", ready([service("handyman")]))).toEqual({ kind: "unlisted" });
  });

  it("lists every published rate with its own frequency, never converting one into another", () => {
    const pricing = servicePricing("house-cleaning", ready([fixed]));
    expect(pricing.kind).toBe("fixed");
    if (pricing.kind !== "fixed") return;
    expect(`${pricing.oneTime?.amount}${pricing.oneTime?.suffix}`).toBe("From $150");
    expect(pricing.recurring.map((price) => `${price.frequency}: ${price.amount}${price.suffix}`)).toEqual(["weekly: From $120/visit (weekly)", "monthly: From $400/month"]);
    expect(pricingStatus(pricing)).toEqual({ availability: "fixed", label: "Live price" });
  });

  it("shows a recurring-only service without inventing a one-time rate", () => {
    const pool = service("pool-service", { availability: "fixed", biMonthlyPrice: 85 });
    const pricing = servicePricing("pool-service", ready([pool]));
    expect(pricing).toMatchObject({ kind: "fixed", oneTime: null });
    expect(recurringPrices(pool).map((price) => `${price.amount}${price.suffix}`)).toEqual(["From $85/visit (every 2 weeks)"]);
  });

  it("shows no amount for a quote or an unavailable service, even when the catalog row carries reference prices", () => {
    const quote = service("lawn-mowing", { availability: "quote", oneTimePrice: 999, avgMonthlyPrice: 999 });
    expect(servicePricing("lawn-mowing", ready([quote]))).toEqual({ kind: "quote" });
    expect(recurringPrices(quote)).toEqual([]);
    expect(servicePricing("handyman", ready([service("handyman", { oneTimePrice: 999 })]))).toEqual({ kind: "sourcing" });
    expect(pricingStatus({ kind: "quote" })).toEqual({ availability: "quote", label: "Quote available" });
    // CFG-002: the third state's wording.
    expect(pricingStatus({ kind: "sourcing" })).toEqual({ availability: "sourcing", label: "Not available yet in your area" });
    expect(JSON.stringify([PRICING_PANEL_COPY, PROVIDER_COPY]).replace(/"sourcing":/g, "")).not.toMatch(/sourcing|\$\d/i);
  });
});

describe("providers", () => {
  it("are the listing's own members for exactly this service", () => {
    const listing = [
      { id: "a", name: "Lawn Mowing Experts", services: ["tree-trimming"] },
      { id: "b", name: "B", services: ["lawn-mowing", "handyman"] },
      { id: "c", name: "C", services: null },
      { id: "d", name: "D", services: ["lawn-mowing-plus"] },
    ];
    expect(providersForService(listing, "lawn-mowing").map((row) => row.id)).toEqual(["b"]);
    expect(providersForService(listing, "pool-service")).toEqual([]);
  });
});

describe("the route and its components", () => {
  it("reads no data at build, uses no elevated key and writes nothing", () => {
    const page = read("src/app/services/[serviceId]/page.tsx");
    expect(page).toContain('export const dynamic = "force-dynamic"');
    expect(page).not.toContain("generateStaticParams");
    for (const file of ["src/app/services/[serviceId]/page.tsx", "src/components/service-detail/ServiceLive.tsx", "src/components/service-detail/ServiceProviders.tsx", "src/components/service-detail/ServiceDetailSections.tsx", "src/lib/serviceDetail/model.ts", "src/lib/serviceDetail/registry.ts"]) {
      const source = read(file);
      expect(source, file).not.toMatch(/SERVICE_ROLE|service_role|createAdminClient|\.insert\(|\.update\(|\.upsert\(|\.delete\(|fetch\(/);
    }
    // The only remote procedure the page's own components call is the public listing.
    expect(read("src/components/service-detail/ServiceProviders.tsx").match(/\.rpc\("([^"]+)"/g)).toEqual(['.rpc("r0_public_providers"']);
  });
});
