// TRACE-203: the /pricing explorer's model, wording and sources. Synthetic services only.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { earlyAccessHref } from "@/lib/earlyAccessExperience";
import { CLOSING, DETAIL_COPY, EMPTY_CATALOG, EXPLORER_DISCLOSURE, LOOKUP_ERROR, NO_RESULTS, PRICE_FACTORS, PRICING_ASSURANCES, PRICING_HEADLINE, PRICING_INTRO, PRICING_QUESTIONS } from "@/lib/pricingPage/content";
import { PRICING_HERO_IMAGE } from "@/lib/pricingPage/imagery";
import {
  ALL_CATEGORIES, AVAILABILITY_COPY, FILTER_OPTIONS, INITIAL_STATE, PAGE_SIZE, QUICK_SEARCH_IDS, UNLISTED_CATEGORY,
  availabilityOf, catalogView, categoryOptions, explore, hasFilters, matchesQuery, oneTimePrice, priceText, quickSearchState, quickSearches,
  recurringPrice, resultsLabel, serviceInterestHref, summarize, toggleAvailability, type ExplorerState,
} from "@/lib/pricingPage/model";
import type { Service } from "@/lib/serviceData";

const read = (path: string) => readFileSync(path, "utf8");
const service = (id: string, patch: Partial<Service> = {}): Service => ({
  id, name: `Synthetic ${id}`, categoryId: "synthetic-a", category: "specialty", tags: [], icon: "Star", descriptor: `Synthetic description of ${id}`,
  avgMonthlyPrice: 0, oneTimePrice: 0, defaultFrequency: "one-time", availability: "sourcing", ...patch,
});
const categories = [{ id: "synthetic-a", name: "Synthetic Alpha" }, { id: "synthetic-b", name: "Synthetic Beta" }, { id: "synthetic-empty", name: "Synthetic Empty" }];
const catalog: Service[] = [
  service("s-unavailable-1"),
  service("s-quote-1", { availability: "quote", name: "Zebra Fence Quote" }),
  service("s-fixed-1", { availability: "fixed", name: "Marble Polishing", oneTimePrice: 150, weeklyPrice: 120, categoryId: "synthetic-b" }),
  service("s-unavailable-2", { categoryId: "synthetic-b", name: "apple picking" }),
  service("s-fixed-2", { availability: "fixed", name: "Bin Wash", oneTimePrice: 49.95, avgMonthlyPrice: 19.95 }),
  service("s-quote-2", { availability: "quote", categoryId: "synthetic-gone", name: "Orphan Quote" }),
];
const state = (patch: Partial<ExplorerState> = {}): ExplorerState => ({ ...INITIAL_STATE, ...patch });
const ids = (rows: { id: string }[]) => rows.map((row) => row.id);

describe("published rates", () => {
  it("words a one-time rate as a starting price and never invents one", () => {
    expect(priceText(oneTimePrice(service("a", { availability: "fixed", oneTimePrice: 150 })))).toBe("From $150");
    expect(priceText(oneTimePrice(service("a", { availability: "fixed", oneTimePrice: 49.95 })))).toBe("From $49.95");
    expect(priceText(oneTimePrice(service("a", { availability: "fixed", oneTimePrice: 1280 })))).toBe("From $1,280");
    // Missing is "Not offered", never zero or free.
    expect(oneTimePrice(service("a", { availability: "fixed", oneTimePrice: 0, weeklyPrice: 40 }))).toBeNull();
    expect(priceText(null)).toBe("Not offered");
  });

  it("keeps each recurring cadence's exact label", () => {
    const fixed = (patch: Partial<Service>) => priceText(recurringPrice(service("a", { availability: "fixed", ...patch })));
    expect(fixed({ weeklyPrice: 120 })).toBe("From $120/visit (weekly)");
    expect(fixed({ avgMonthlyPrice: 19.95 })).toBe("From $19.95/month");
    expect(fixed({ biMonthlyPrice: 85 })).toBe("From $85/visit (every 2 weeks)");
    expect(fixed({ everyTwoMonthsPrice: 90 })).toBe("From $90/visit (every 2 months)");
    expect(fixed({ quarterlyPrice: 110 })).toBe("From $110/visit (quarterly)");
    expect(fixed({ oneTimePrice: 99 })).toBe("Not offered");
  });

  it("shows the first published cadence in the page's existing order and derives no other figure", () => {
    const all = service("a", { availability: "fixed", weeklyPrice: 40, avgMonthlyPrice: 150, biMonthlyPrice: 70, everyTwoMonthsPrice: 90, quarterlyPrice: 110 });
    expect(recurringPrice(all)?.frequency).toBe("weekly");
    // A weekly per-visit rate is not turned into a monthly amount.
    expect(priceText(recurringPrice(all))).toBe("From $40/visit (weekly)");
    expect(recurringPrice({ ...all, weeklyPrice: undefined })?.frequency).toBe("monthly");
    expect(recurringPrice({ ...all, weeklyPrice: undefined, avgMonthlyPrice: 0 })?.frequency).toBe("bi-monthly");
    expect(recurringPrice({ ...all, weeklyPrice: undefined, avgMonthlyPrice: 0, biMonthlyPrice: undefined })?.frequency).toBe("every-two-months");
    expect(recurringPrice({ ...all, weeklyPrice: undefined, avgMonthlyPrice: 0, biMonthlyPrice: undefined, everyTwoMonthsPrice: undefined })?.frequency).toBe("quarterly");
  });

  it("gives a quote or unavailable service no amount, whatever reference numbers it carries", () => {
    for (const availability of ["quote", "sourcing", undefined] as const) {
      const row = service("a", { availability, oneTimePrice: 999, avgMonthlyPrice: 999, weeklyPrice: 999, quarterlyPrice: 999 });
      expect(oneTimePrice(row)).toBeNull();
      expect(recurringPrice(row)).toBeNull();
    }
    expect(availabilityOf(service("a", { availability: undefined }))).toBe("sourcing");
  });

  it("shows a base price only when the catalog read supplied a promotion below it", () => {
    const plain = oneTimePrice(service("a", { availability: "fixed", oneTimePrice: 100, basePrices: { "one-time": 100 } }));
    expect(plain).toMatchObject({ base: null, promotionLabel: null });
    // A base without a promotion id, or not above the price, is not a discount.
    expect(oneTimePrice(service("a", { availability: "fixed", oneTimePrice: 80, basePrices: { "one-time": 100 } }))?.base).toBeNull();
    expect(oneTimePrice(service("a", { availability: "fixed", oneTimePrice: 100, basePrices: { "one-time": 100 }, promotionIds: { "one-time": "p" } }))?.base).toBeNull();
    const promoted = recurringPrice(service("a", { availability: "fixed", weeklyPrice: 80, basePrices: { weekly: 100 }, promotionIds: { weekly: "p" }, promotionLabels: { weekly: "Synthetic offer" } }));
    expect(promoted).toMatchObject({ amount: "From $80", base: "$100", promotionLabel: "Synthetic offer" });
    expect(recurringPrice(service("a", { availability: "fixed", weeklyPrice: 80, basePrices: { weekly: 100 }, promotionIds: { weekly: "p" } }))?.promotionLabel).toBe("Limited-time price");
  });
});

describe("catalog totals", () => {
  it("reconcile: live price + quote + not available = total", () => {
    const summary = summarize(catalog);
    expect(summary).toEqual({ fixed: 2, quote: 2, sourcing: 2, total: 6 });
    expect(summary.fixed + summary.quote + summary.sourcing).toBe(summary.total);
    expect(summarize([])).toEqual({ fixed: 0, quote: 0, sourcing: 0, total: 0 });
  });

  it("lists the catalog's categories in order, drops empty ones and keeps an unlisted category's services", () => {
    const options = categoryOptions(categories, catalog);
    expect(options).toEqual([{ id: "synthetic-a", name: "Synthetic Alpha", count: 3 }, { id: "synthetic-b", name: "Synthetic Beta", count: 2 }, { ...UNLISTED_CATEGORY, count: 1 }]);
    expect(options.reduce((sum, option) => sum + option.count, 0)).toBe(catalog.length);
  });
});

describe("search, filters and order", () => {
  it("defaults to live prices, then quotes, then not available, each in catalog order", () => {
    expect(ids(explore(catalog, categories, state()).matching)).toEqual(["s-fixed-1", "s-fixed-2", "s-quote-1", "s-quote-2", "s-unavailable-1", "s-unavailable-2"]);
  });

  it("sorts by name without regard to case", () => {
    expect(explore(catalog, categories, state({ sort: "name" })).matching.map((row) => row.name))
      .toEqual(["apple picking", "Bin Wash", "Marble Polishing", "Orphan Quote", "Synthetic s-unavailable-1", "Zebra Fence Quote"]);
  });

  it("searches name, category name and description, in any case and by part of a word", () => {
    const find = (query: string) => ids(explore(catalog, categories, state({ query })).matching);
    expect(find("MARBLE")).toEqual(["s-fixed-1"]);
    expect(find("  bin   wa ")).toEqual(["s-fixed-2"]);
    expect(find("synthetic beta")).toEqual(["s-fixed-1", "s-unavailable-2"]);
    expect(find("description of s-quote-1")).toEqual(["s-quote-1"]);
    expect(find("other services")).toEqual(["s-quote-2"]);
    expect(find("no such service")).toEqual([]);
    // Tags are not searched: no alias suggests a service the catalog does not name.
    expect(matchesQuery(service("a", { tags: ["secretalias"] }), "Synthetic Alpha", "secretalias")).toBe(false);
  });

  it("combines search, category and one availability at a time", () => {
    expect(ids(explore(catalog, categories, state({ category: "synthetic-a", availability: "fixed" })).matching)).toEqual(["s-fixed-2"]);
    expect(ids(explore(catalog, categories, state({ category: UNLISTED_CATEGORY.id })).matching)).toEqual(["s-quote-2"]);
    expect(ids(explore(catalog, categories, state({ category: "synthetic-b", availability: "quote" })).matching)).toEqual([]);
    expect(ids(explore(catalog, categories, state({ query: "synthetic", availability: "sourcing", category: "synthetic-a" })).matching)).toEqual(["s-unavailable-1"]);
  });

  it("each availability filter returns exactly its total, and together they are the catalog", () => {
    const summary = summarize(catalog);
    const counts = (["fixed", "quote", "sourcing"] as const).map((availability) => explore(catalog, categories, state({ availability })).matching.length);
    expect(counts).toEqual([summary.fixed, summary.quote, summary.sourcing]);
    expect(explore(catalog, categories, state()).matching).toHaveLength(summary.total);
  });

  it("shows a page at a time and reaches every service", () => {
    const many = Array.from({ length: 30 }, (_, index) => service(`s-${index}`));
    const first = explore(many, categories, state());
    expect(first.visible).toHaveLength(PAGE_SIZE);
    expect(first.remaining).toBe(18);
    const all = explore(many, categories, state({ shown: PAGE_SIZE * 3 }));
    expect(ids(all.visible)).toEqual(ids(many));
    expect(all.remaining).toBe(0);
    expect(explore(many, categories, state({ shown: 0 })).visible).toHaveLength(PAGE_SIZE);
  });

  it("a summary group toggles its filter and starts from the first page", () => {
    const on = toggleAvailability(state({ shown: 36, query: "x" }), "quote");
    expect(on).toMatchObject({ availability: "quote", shown: PAGE_SIZE, query: "x" });
    expect(toggleAvailability(on, "quote").availability).toBe("all");
    expect(toggleAvailability(on, "fixed").availability).toBe("fixed");
  });

  it("names the filtered result, not the catalog total", () => {
    expect(resultsLabel(6, state(), null)).toBe("6 services");
    expect(resultsLabel(1, state({ query: " marble " }), null)).toBe("1 service matching “marble”");
    expect(resultsLabel(0, state({ query: "x", availability: "sourcing" }), "Synthetic Alpha")).toBe("0 services matching “x” in Synthetic Alpha · not available yet");
    expect(hasFilters(state())).toBe(false);
    expect(hasFilters(state({ sort: "name", shown: 99 }))).toBe(false);
    expect(hasFilters(state({ query: " " }))).toBe(false);
    for (const patch of [{ query: "a" }, { category: "synthetic-a" }, { availability: "quote" as const }]) expect(hasFilters(state(patch))).toBe(true);
  });
});

describe("shortcuts and links", () => {
  it("offers a shortcut only for a featured service the catalog has, under the catalog's name", () => {
    expect(quickSearches(catalog)).toEqual([]);
    const some = [service("pool-service", { name: "Synthetic Pool Name" }), service("house-cleaning", { name: "Synthetic Cleaning Name" })];
    expect(quickSearches(some)).toEqual([{ id: "house-cleaning", name: "Synthetic Cleaning Name" }, { id: "pool-service", name: "Synthetic Pool Name" }]);
    expect(QUICK_SEARCH_IDS).toEqual(["house-cleaning", "lawn-mowing", "pool-service", "handyman"]);
  });

  it("a shortcut clears the filters that could hide its service and keeps the sort", () => {
    const next = quickSearchState(state({ category: "synthetic-b", availability: "sourcing", sort: "name", shown: 48 }), "Synthetic Pool Name");
    expect(next).toEqual({ query: "Synthetic Pool Name", category: ALL_CATEGORIES, availability: "all", sort: "name", shown: PAGE_SIZE });
    const pool = service("pool-service", { name: "Synthetic Pool Name", availability: "fixed" });
    expect(ids(explore([...catalog, pool], categories, next).matching)).toEqual(["pool-service"]);
  });

  it("every availability leads to the existing early-access link with the service preselected", () => {
    for (const row of catalog) expect(serviceInterestHref(row.id)).toBe(earlyAccessHref([row.id]));
    expect(serviceInterestHref("s-fixed-1")).toBe("/early-access?service=s-fixed-1");
    // An id the early-access page would not accept selects nothing; it never becomes another route.
    expect(serviceInterestHref("Not An Id")).toBe("/early-access");
  });
});

describe("what the page may show", () => {
  it("tells loading, a failed lookup, an empty catalog and a ready catalog apart", () => {
    expect(catalogView({ loading: true, error: false, empty: false, count: 40 })).toBe("loading");
    expect(catalogView({ loading: true, error: true, empty: false, count: 40 })).toBe("loading");
    // A failed or partial read is an error even though the hook still holds services.
    expect(catalogView({ loading: false, error: true, empty: false, count: 40 })).toBe("error");
    expect(catalogView({ loading: false, error: true, empty: true, count: 0 })).toBe("error");
    expect(catalogView({ loading: false, error: false, empty: true, count: 40 })).toBe("empty");
    expect(catalogView({ loading: false, error: false, empty: false, count: 0 })).toBe("empty");
    expect(catalogView({ loading: false, error: false, empty: false, count: 40 })).toBe("ready");
  });
});

describe("wording", () => {
  it("uses the approved unavailable wording and never says sourcing is underway (CFG-002)", () => {
    expect(AVAILABILITY_COPY.sourcing.rowTitle).toBe("Not available yet in your area");
    expect(FILTER_OPTIONS.map((option) => option.label)).toEqual(["All pricing options", "Live prices only", "Quote available", "Not available yet"]);
    const shown = JSON.stringify([AVAILABILITY_COPY, FILTER_OPTIONS, DETAIL_COPY, PRICING_QUESTIONS, EMPTY_CATALOG, NO_RESULTS, LOOKUP_ERROR, CLOSING, PRICE_FACTORS, EXPLORER_DISCLOSURE]).replace(/"sourcing"/g, ""); // the internal state key is not wording
    expect(shown).not.toMatch(/sourc|we(?:’|')ll find|searching for|guarantee|book now|estimate[sd]? (?:price|rate|cost)/i);
  });

  it("keeps the headline, the previous page's assurances and the disclosure", () => {
    expect(`${PRICING_HEADLINE.lead} ${PRICING_HEADLINE.accent}`).toBe("Know what your home services cost.");
    expect(PRICING_INTRO).toBe("Find real starting prices from local providers, or understand when a custom quote is needed before work begins.");
    expect(PRICING_ASSURANCES).toEqual(["No hidden fees", "Quotes approved before work starts", "Scope agreed upfront"]);
    expect(EXPLORER_DISCLOSURE).toMatch(/Starting rates are not final quotes/);
    expect(EXPLORER_DISCLOSURE).toMatch(/not confirmed for your specific address/);
    expect(DETAIL_COPY.invitation).toMatch(/does not create a request or a booking/);
    expect(PRICING_QUESTIONS).toHaveLength(4);
  });
});

describe("sources", () => {
  const files = ["src/app/pricing/page.tsx", "src/components/pricing/PricingExplorer.tsx", "src/components/pricing/PricingHero.tsx", "src/components/pricing/PricingAfterExplorer.tsx", "src/lib/pricingPage/model.ts", "src/lib/pricingPage/content.ts", "src/lib/pricingPage/imagery.ts"];
  const code = files.map(read).join("\n").replace(/^\s*(\/\/|\*|\/\*).*$/gm, "");

  it("hold no rate, count or snapshot data, and no booking or request route", () => {
    // No dollar amount is written into the page; every one comes from the catalog read.
    expect(code).not.toMatch(/\$\s?\d/);
    expect(code).not.toMatch(/\b(81|61) services\b/);
    expect(code).not.toMatch(/href="\/request|\/request\?|Book now|Request service/i);
    expect(code).not.toMatch(/https?:\/\//);
  });

  it("read the catalog once, through the existing hook, and add no analytics", () => {
    expect(code.match(/useServiceCatalog\(\)/g)).toHaveLength(1);
    expect(code).not.toMatch(/posthog|captureEvent|track\(|createClient|supabase/i);
    // Only the explorer runs in the browser.
    expect(files.filter((file) => /^"use client";/.test(read(file)))).toEqual(["src/components/pricing/PricingExplorer.tsx"]);
  });

  it("the route keeps the site's default title and description", () => {
    expect(read("src/app/pricing/page.tsx")).not.toMatch(/metadata/);
  });

  it("the hero image is a recorded, captioned asset that exists at every size", () => {
    const manifest = JSON.parse(read("docs/imagery/homeowners-imagery-manifest.json"));
    const asset = manifest.assets.find((item: { key: string }) => item.key === "landscape-lawn");
    expect(PRICING_HERO_IMAGE).not.toBeNull();
    expect(PRICING_HERO_IMAGE!.alt).toBe(asset.altText);
    expect(asset.sourceLibrary).toBe("Higgsfield (AI-generated)");
    expect(asset.additionalPlacements).toEqual([{ placement: "/pricing hero, from 1024 px", trace: "TRACE-203", approvalStatus: "pending_owner_review" }]);
    for (const entry of PRICING_HERO_IMAGE!.srcSet.split(", ")) expect(() => read(`public${entry.split(" ")[0]}`)).not.toThrow();
    expect(read("src/components/pricing/PricingHero.tsx")).toContain("Representative image");
  });
});
