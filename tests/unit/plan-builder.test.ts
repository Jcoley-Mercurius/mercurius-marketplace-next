// TRACE-165: the dedicated Plan Builder's presentation logic. The catalog and the eligible-provider
// lookup supply what is shown; these cover what the page says about it and what it hands on.
import { describe, expect, it } from "vitest";
import { analyticsPath } from "@/lib/analytics/policy";
import type { Service } from "@/lib/serviceData";
import {
  ALL_SERVICES, PLAN_SECTIONS, SUGGESTED_SERVICES,
  buildPlanDraft, catalogCategories, lineOutcome, linePrice, localStatus, lowestPublished, matchesCatalog, matchesView, networkStatus,
  planFrequency, planGroup, planHandoff, planSection, planTotals, toPlanService,
  type PlanLine,
} from "@/lib/planBuilder";
import { HOME_SIGNALS, commonStartingPoints, orderedSignals, suggestionsFor } from "@/lib/planBuilderGuide";
import { SIGNAL_PHOTOS, servicePhoto } from "@/lib/planBuilderImagery";

const base: Service = {
  id: "pool-service", name: "Pool Service", categoryId: "pool", category: "pool", tags: ["chemicals"], icon: "Waves",
  descriptor: "Cleaning and equipment checks", avgMonthlyPrice: 0, oneTimePrice: 0, defaultFrequency: "weekly",
};
const pool = toPlanService({ ...base, availability: "fixed", weeklyPrice: 35, avgMonthlyPrice: 130, availableFrequencies: ["weekly", "monthly"] });
const wash = toPlanService({ ...base, id: "pressure-washing", name: "Driveway Wash", tags: [], availability: "fixed", oneTimePrice: 125, defaultFrequency: "one-time", availableFrequencies: ["one-time"] });
const cleaning = toPlanService({ ...base, id: "house-cleaning", name: "House Cleaning", tags: [], availability: "quote", avgMonthlyPrice: 180, defaultFrequency: "monthly", availableFrequencies: ["one-time"] });
const lawn = toPlanService({ ...base, id: "lawn-mowing", name: "Lawn Mowing", tags: [], avgMonthlyPrice: 120, availableFrequencies: undefined });

describe("catalog services in the plan", () => {
  it("prices only a fixed service, and only its published cadences", () => {
    expect(pool.frequencies).toEqual(["weekly", "monthly"]);
    expect(pool.prices).toEqual({ weekly: 35, monthly: 130 });
    expect(wash.frequencies).toEqual(["one-time"]);
  });

  it("never shows a reference price for a quote or unsourced service", () => {
    expect(cleaning.prices).toEqual({});
    expect(cleaning.defaultFrequency).toBe("one-time");
    expect(lawn.availability).toBe("sourcing");
    expect(lawn.prices).toEqual({});
    expect(networkStatus(lawn, "weekly")).toEqual({ kind: "network", availability: "sourcing", price: 0 });
  });

  it("treats a fixed service without a live price as a quote", () => {
    expect(toPlanService({ ...base, availability: "fixed" }).availability).toBe("quote");
  });

  it("keeps a chosen cadence only while the service offers it", () => {
    expect(planFrequency(pool, "monthly")).toBe("monthly");
    expect(planFrequency(pool, "quarterly")).toBe("weekly");
    expect(planFrequency(pool, undefined)).toBe("weekly");
  });

  it("filters by starting point, and searches every service", () => {
    // A quoted or unsourced service has no published cadence, so both starting points list it.
    expect([pool, wash, cleaning, lawn].filter((service) => matchesView(service, "routine", "")).map((service) => service.id)).toEqual(["pool-service", "house-cleaning", "lawn-mowing"]);
    expect([pool, wash, cleaning, lawn].filter((service) => matchesView(service, "one-time", "")).map((service) => service.id)).toEqual(["pressure-washing", "house-cleaning", "lawn-mowing"]);
    expect(matchesView(wash, "routine", "DRIVEWAY")).toBe(true);
    expect(matchesView(pool, "one-time", "chemicals")).toBe(true);
    expect(matchesView(pool, "all", "roof")).toBe(false);
  });
});

describe("ledger sections", () => {
  it("groups priced lines by cadence and keeps unpriced lines apart", () => {
    expect(planGroup(pool, "weekly")).toBe("recurring");
    expect(planGroup(wash, "one-time")).toBe("one-time");
    expect(planGroup(cleaning, "one-time")).toBe("open");
    expect(planGroup(lawn, "weekly")).toBe("open");
  });
});

describe("ZIP results", () => {
  it("uses the lowest published price among eligible providers", () => {
    expect(localStatus([{ path: "fixed", effective_price: 40 }, { path: "fixed", effective_price: "35" }, { path: "quote", effective_price: null }]))
      .toEqual({ kind: "local", path: "fixed", price: 35 });
  });

  it("falls back to a quote, then to not available", () => {
    expect(localStatus([{ path: "quote", effective_price: null }])).toEqual({ kind: "local", path: "quote" });
    expect(localStatus([{ path: "fixed", effective_price: null }])).toEqual({ kind: "local", path: "quote" });
    expect(localStatus([])).toEqual({ kind: "local", path: "unavailable" });
    expect(localStatus([{ path: "other", effective_price: 5 }])).toEqual({ kind: "local", path: "unavailable" });
  });
});

describe("plan totals", () => {
  const lines: PlanLine[] = [
    { service: wash, frequency: "one-time", status: { kind: "local", path: "fixed", price: 125 } },
    { service: pool, frequency: "weekly", status: { kind: "local", path: "fixed", price: 35 } },
    { service: cleaning, frequency: "one-time", status: { kind: "local", path: "quote" } },
    { service: lawn, frequency: "weekly", status: { kind: "local", path: "unavailable" } },
  ];

  it("keeps cadences apart and counts quotes and unavailable lines separately", () => {
    expect(planTotals(lines)).toEqual({
      priced: [{ frequency: "one-time", amount: 125 }, { frequency: "weekly", amount: 35 }],
      quotes: 1, unavailable: 1, pending: 0,
    });
  });

  it("adds lines that share a cadence and prices nothing that is unchecked", () => {
    const totals = planTotals([
      { service: pool, frequency: "weekly", status: networkStatus(pool, "weekly") },
      { service: lawn, frequency: "weekly", status: { kind: "local", path: "fixed", price: 45 } },
      { service: wash, frequency: "one-time", status: { kind: "checking" } },
      { service: cleaning, frequency: "one-time", status: { kind: "error" } },
      { service: lawn, frequency: "weekly", status: networkStatus(lawn, "weekly") },
    ]);
    expect(totals).toEqual({ priced: [{ frequency: "weekly", amount: 80 }], quotes: 0, unavailable: 1, pending: 2 });
    expect(linePrice({ kind: "checking" })).toBe(0);
  });
});

describe("handoff", () => {
  const invited = { homeowner: true, cells: [{ zipCode: "33904", serviceId: "pool-service", serviceName: "Pool Service", state: "active" as const, changedAt: null }] };

  it("sends only an admitted account to the request while public booking is closed", () => {
    expect(planHandoff(invited, false)).toEqual({ kind: "request" });
    expect(planHandoff(null, false)).toEqual({ kind: "early_access" });
    expect(planHandoff({ homeowner: true, cells: [] }, false)).toEqual({ kind: "early_access" });
    expect(planHandoff({ ...invited, homeowner: false }, false)).toEqual({ kind: "early_access" });
  });

  it("sends everyone to the request once public booking is open", () => {
    expect(planHandoff(null, true)).toEqual({ kind: "request" });
  });

  it("ships with public booking closed", () => {
    expect(planHandoff(null)).toEqual({ kind: "early_access" });
  });

  it("hands the request page services, cadences and a valid ZIP, and binds no provider", () => {
    const draft = buildPlanDraft([
      { service: pool, frequency: "monthly", status: { kind: "local", path: "fixed", price: 120 } },
      { service: cleaning, frequency: "one-time", status: { kind: "local", path: "quote" } },
    ], "33904");
    expect(draft.selectedServiceIds).toEqual(["pool-service", "house-cleaning"]);
    expect(draft.frequencies).toEqual({ "pool-service": "monthly", "house-cleaning": "one-time" });
    expect(draft.matchingZip).toBe("33904");
    expect(draft.requestedServices[0]).toMatchObject({ id: "pool-service", availability: "fixed", prices: { weekly: 35, monthly: 130 } });
    expect(draft.requestedServices[1]).toMatchObject({ id: "house-cleaning", availability: "quote", prices: {} });
    expect(JSON.stringify(draft)).not.toContain("preferredContractorId");
    expect(buildPlanDraft([], "339").matchingZip).toBeUndefined();
  });
});

// TRACE-214 (provisional): Plan Builder 2.0, Concept C+. Record: governance/PLAN-BUILDER-C-PLUS.md.
describe("C+ plan sections", () => {
  const line = (service: typeof pool, frequency: PlanLine["frequency"], status: PlanLine["status"]): PlanLine => ({ service, frequency, status });

  it("names three sections in a fixed order", () => {
    expect(PLAN_SECTIONS.map((section) => section.title)).toEqual(["Recurring care", "One-time projects", "Quotes & coverage to resolve"]);
  });

  it("puts a line in a fixed section only while it has a price to show", () => {
    expect(planSection(line(pool, "weekly", networkStatus(pool, "weekly")))).toBe("recurring");
    expect(planSection(line(pool, "weekly", { kind: "local", path: "fixed", price: 35 }))).toBe("recurring");
    expect(planSection(line(wash, "one-time", { kind: "local", path: "fixed", price: 125 }))).toBe("one-time");
  });

  it("keeps a quote, no eligible provider, an unfinished check and a failed check unresolved", () => {
    expect(planSection(line(cleaning, "one-time", networkStatus(cleaning, "one-time")))).toBe("unresolved");
    expect(planSection(line(lawn, "weekly", networkStatus(lawn, "weekly")))).toBe("unresolved");
    // A service the catalog prices can still be a quote or unavailable at one ZIP and cadence.
    expect(planSection(line(pool, "monthly", { kind: "local", path: "unavailable" }))).toBe("unresolved");
    expect(planSection(line(pool, "weekly", { kind: "local", path: "quote" }))).toBe("unresolved");
    expect(planSection(line(pool, "weekly", { kind: "checking" }))).toBe("unresolved");
    expect(planSection(line(pool, "weekly", { kind: "error" }))).toBe("unresolved");
  });

  it("names each outcome the way the totals count it", () => {
    expect(lineOutcome(networkStatus(pool, "weekly"))).toBe("priced");
    expect(lineOutcome({ kind: "local", path: "quote" })).toBe("quote");
    expect(lineOutcome(networkStatus(lawn, "weekly"))).toBe("unavailable");
    expect(lineOutcome({ kind: "local", path: "unavailable" })).toBe("unavailable");
    expect(lineOutcome({ kind: "checking" })).toBe("checking");
    expect(lineOutcome({ kind: "error" })).toBe("error");
  });

  it("does not change the request draft: the new presentation fields stay out of it", () => {
    expect(pool.categoryId).toBe("pool");
    expect(pool.popular).toBe(false);
    const draft = JSON.stringify(buildPlanDraft([line(pool, "weekly", { kind: "local", path: "fixed", price: 35 })], "33904"));
    expect(draft).not.toContain("categoryId");
    expect(draft).not.toContain("popular");
  });
});

describe("C+ catalog", () => {
  const all = [pool, wash, cleaning, lawn];
  const none = new Set<string>();

  it("shows the lowest published price of a fixed service and nothing for the others", () => {
    expect(lowestPublished(pool)).toEqual({ frequency: "weekly", price: 35, several: true });
    expect(lowestPublished(wash)).toEqual({ frequency: "one-time", price: 125, several: false });
    expect(lowestPublished(cleaning)).toBeNull();
    expect(lowestPublished(lawn)).toBeNull();
  });

  it("filters by the catalog's own category and keeps the routine and one-time views", () => {
    const outdoor = toPlanService({ ...base, id: "gutter-cleaning", name: "Gutter Cleaning", categoryId: "outdoor-exterior", availability: "fixed", oneTimePrice: 90, defaultFrequency: "one-time" });
    const list = [...all, outdoor];
    expect(list.filter((service) => matchesCatalog(service, ALL_SERVICES, "all", "", none))).toHaveLength(5);
    expect(list.filter((service) => matchesCatalog(service, "outdoor-exterior", "all", "", none)).map((service) => service.id)).toEqual(["gutter-cleaning"]);
    expect(list.filter((service) => matchesCatalog(service, "outdoor-exterior", "routine", "", none))).toEqual([]);
    expect(list.filter((service) => matchesCatalog(service, "pool", "routine", "", none)).map((service) => service.id)).toEqual(["pool-service", "house-cleaning", "lawn-mowing"]);
  });

  it("searches every service whatever category or view is chosen", () => {
    expect(matchesCatalog(wash, "outdoor-exterior", "routine", "driveway", none)).toBe(true);
    expect(matchesCatalog(pool, SUGGESTED_SERVICES, "one-time", "chemicals", none)).toBe(true);
    expect(matchesCatalog(pool, ALL_SERVICES, "all", "roof", none)).toBe(false);
  });

  it("lists suggestions only", () => {
    const suggested = new Set(["pool-service"]);
    expect(all.filter((service) => matchesCatalog(service, SUGGESTED_SERVICES, "all", "", suggested)).map((service) => service.id)).toEqual(["pool-service"]);
    expect(all.filter((service) => matchesCatalog(service, SUGGESTED_SERVICES, "all", "", none))).toEqual([]);
  });

  it("offers only categories that hold a service, in catalog order", () => {
    const categories = [{ id: "cleaning", name: "Cleaning" }, { id: "pool", name: "Pool" }, { id: "empty", name: "Empty" }];
    expect(catalogCategories(categories, all).map((category) => category.id)).toEqual(["pool"]);
  });
});

describe("C+ suggestions", () => {
  const service = (id: string, popular = false) => toPlanService({ ...base, id, name: id, popular });
  const catalog = ["lawn-mowing", "pool-service", "house-cleaning", "pressure-washing", "ac-maintenance", "handyman"].map((id) => service(id));

  it("maps each home detail to the approved catalog services", () => {
    const ids = (signal: (typeof HOME_SIGNALS)[number]["id"]) => suggestionsFor([signal], catalog).map((item) => item.service.id);
    expect(ids("lawn")).toEqual(["lawn-mowing"]);
    expect(ids("pool")).toEqual(["pool-service"]);
    expect(ids("indoor")).toEqual(["house-cleaning"]);
    expect(ids("pets")).toEqual(["house-cleaning"]);
    expect(ids("outdoor")).toEqual(["pressure-washing"]);
    expect(ids("seasonal")).toEqual(["lawn-mowing", "ac-maintenance"]);
    expect(ids("projects")).toEqual(["handyman"]);
  });

  it("suggests a service once, with every reason, in a fixed order", () => {
    const found = suggestionsFor(["seasonal", "pets", "lawn", "indoor"], catalog);
    expect(found.map((item) => item.service.id)).toEqual(["lawn-mowing", "house-cleaning", "ac-maintenance"]);
    expect(found[0].reasons).toHaveLength(2);
    expect(found[1].reasons).toHaveLength(2);
    expect(orderedSignals(["seasonal", "lawn"])).toEqual(["lawn", "seasonal"]);
  });

  it("never suggests a service the catalog does not list, and suggests nothing without a detail", () => {
    expect(suggestionsFor(["pool", "projects"], [service("lawn-mowing")])).toEqual([]);
    expect(suggestionsFor([], catalog)).toEqual([]);
  });

  it("falls back to the catalog's own popular services", () => {
    expect(commonStartingPoints([service("a", true), service("b"), service("c", true)]).map((item) => item.id)).toEqual(["a", "c"]);
    expect(commonStartingPoints(catalog)).toEqual([]);
    expect(commonStartingPoints(["a", "b", "c", "d", "e"].map((id) => service(id, true)))).toHaveLength(4);
  });
});

describe("C+ imagery", () => {
  it("pictures a service only by exact id, from files already in the repository", () => {
    for (const id of ["lawn-mowing", "house-cleaning", "pool-service", "handyman"]) expect(servicePhoto(id)?.src).toContain(`/images/services-page/${id}-card-`);
    expect(servicePhoto("pressure-washing")?.src).toContain("/images/find-a-pro/tile-pressure-washing-tile-");
    expect(servicePhoto("ac-maintenance")?.src).toContain("/images/services-page/category-hvac-mechanical-card-");
    expect(servicePhoto("roof-inspection")).toBeNull();
    expect(servicePhoto("constructor")).toBeNull();
  });

  it("pictures four home details and leaves three as plain choices", () => {
    expect(Object.keys(SIGNAL_PHOTOS).sort()).toEqual(["indoor", "lawn", "outdoor", "pool"]);
  });
});

describe("analytics", () => {
  it("reports the page under its own fixed path", () => {
    expect(analyticsPath("/plan-builder")).toBe("/plan-builder");
    expect(analyticsPath("/plan-builder/")).toBe("/plan-builder");
  });
});
