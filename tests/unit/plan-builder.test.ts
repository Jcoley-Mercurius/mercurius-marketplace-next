// TRACE-165: the dedicated Plan Builder's presentation logic. The catalog and the eligible-provider
// lookup supply what is shown; these cover what the page says about it and what it hands on.
import { describe, expect, it } from "vitest";
import { analyticsPath } from "@/lib/analytics/policy";
import type { Service } from "@/lib/serviceData";
import {
  buildPlanDraft, linePrice, localStatus, matchesView, networkStatus, planFrequency, planGroup, planHandoff, planTotals, toPlanService,
  type PlanLine,
} from "@/lib/planBuilder";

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

describe("analytics", () => {
  it("reports the page under its own fixed path", () => {
    expect(analyticsPath("/plan-builder")).toBe("/plan-builder");
    expect(analyticsPath("/plan-builder/")).toBe("/plan-builder");
  });
});
