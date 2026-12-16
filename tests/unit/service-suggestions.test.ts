import { describe, expect, it } from "vitest";
import { SERVICE_PAIRINGS, parseSuggestionDeclines, pricedSuggestions, suggestionCandidates } from "@/lib/serviceSuggestions";
import type { PreviewOutcome } from "@/lib/requestPreview";

// TRACE-173 (DEC-2026-087 item 4): hand-written pairings, real prices only, declines kept.
const all = new Set(Object.keys(SERVICE_PAIRINGS));
const fixed = (index: number, service_id: string, total: number | null, extra: Partial<PreviewOutcome> = {}): PreviewOutcome =>
  ({ selection_index: index, service_id, outcome: "eligible_fixed", pricing_mode: "fixed", total, ...extra });

describe("pairing list", () => {
  it("never pairs a service with itself and names a reason for every pairing", () => {
    for (const [base, pairings] of Object.entries(SERVICE_PAIRINGS)) {
      expect(pairings.length).toBeGreaterThan(0);
      for (const pairing of pairings) {
        expect(pairing.id).not.toBe(base);
        expect(pairing.reason.length).toBeGreaterThan(10);
      }
      expect(new Set(pairings.map((pairing) => pairing.id)).size).toBe(pairings.length);
    }
  });
});

describe("suggestionCandidates", () => {
  it("follows selection then pairing order, without repeats or selected services", () => {
    const result = suggestionCandidates({ selectedIds: ["lawn-mowing", "pool-service"], catalogIds: all, invitedIds: all, declines: [] });
    expect(result.map((item) => [item.id, item.base])).toEqual([["pest-control", "lawn-mowing"], ["pressure-washing", "pool-service"]]);
  });

  it("drops services outside the catalog or the homeowner's invitation", () => {
    expect(suggestionCandidates({ selectedIds: ["house-cleaning"], catalogIds: new Set(["pest-control", "window-cleaning"]), invitedIds: new Set(["window-cleaning", "pressure-washing"]), declines: [] })
      .map((item) => item.id)).toEqual(["window-cleaning"]);
    expect(suggestionCandidates({ selectedIds: ["house-cleaning"], catalogIds: all, invitedIds: new Set(), declines: [] })).toEqual([]);
  });

  it("keeps a declined suggestion declined for that service, and for the plan it is declined in", () => {
    const declines = [{ serviceId: "lawn-mowing", suggestedServiceId: "pest-control" }];
    expect(suggestionCandidates({ selectedIds: ["lawn-mowing"], catalogIds: all, invitedIds: all, declines }).map((item) => item.id)).toEqual(["pool-service"]);
    // Declined beside lawn mowing: not re-offered through A/C maintenance in the same plan.
    expect(suggestionCandidates({ selectedIds: ["lawn-mowing", "ac-maintenance"], catalogIds: all, invitedIds: all, declines }).map((item) => item.id))
      .toEqual(["pool-service", "house-cleaning"]);
    // A different service on its own may still suggest it.
    expect(suggestionCandidates({ selectedIds: ["ac-maintenance"], catalogIds: all, invitedIds: all, declines }).map((item) => item.id))
      .toEqual(["pest-control", "house-cleaning"]);
  });

  it("limits how many are priced and suggests nothing for an unpaired service", () => {
    expect(suggestionCandidates({ selectedIds: ["house-cleaning", "pool-service", "handyman"], catalogIds: all, invitedIds: all, declines: [], max: 3 })).toHaveLength(3);
    expect(suggestionCandidates({ selectedIds: ["general-home-service"], catalogIds: all, invitedIds: all, declines: [] })).toEqual([]);
  });
});

describe("pricedSuggestions", () => {
  const candidates = [
    { id: "pest-control", base: "lawn-mowing", reason: "r" },
    { id: "pool-service", base: "lawn-mowing", reason: "r" },
    { id: "pressure-washing", base: "pool-service", reason: "r" },
  ];

  it("keeps only real fixed prices, exact or starting", () => {
    const result = pricedSuggestions(candidates, [
      fixed(0, "pest-control", 89),
      { selection_index: 1, service_id: "pool-service", outcome: "eligible_quote", pricing_mode: "quote", total: null },
      fixed(2, "pressure-washing", null, { from_total: 150, depends_on_answers: true }),
    ]);
    expect(result).toEqual([
      { id: "pest-control", base: "lawn-mowing", reason: "r", total: 89, exact: true },
      { id: "pressure-washing", base: "pool-service", reason: "r", total: 150, exact: false },
    ]);
  });

  it("shows nothing for unavailable, promoted, unpriced, missing or mismatched outcomes", () => {
    expect(pricedSuggestions(candidates, [
      { selection_index: 0, service_id: "pest-control", outcome: "unavailable" },
      fixed(1, "pool-service", 120, { promotion: true }),
      fixed(2, "pressure-washing", 0),
    ])).toEqual([]);
    expect(pricedSuggestions(candidates, [])).toEqual([]);
    expect(pricedSuggestions(candidates, [fixed(0, "pool-service", 120)])).toEqual([]);
  });

  it("shows at most two", () => {
    expect(pricedSuggestions(candidates, [fixed(0, "pest-control", 89), fixed(1, "pool-service", 120), fixed(2, "pressure-washing", 150)]).map((item) => item.id))
      .toEqual(["pest-control", "pool-service"]);
  });
});

describe("parseSuggestionDeclines", () => {
  it("reads rows and refuses anything else", () => {
    expect(parseSuggestionDeclines([{ service_id: "lawn-mowing", suggested_service_id: "pest-control" }]))
      .toEqual([{ serviceId: "lawn-mowing", suggestedServiceId: "pest-control" }]);
    expect(parseSuggestionDeclines([])).toEqual([]);
    expect(() => parseSuggestionDeclines(null)).toThrow();
    expect(() => parseSuggestionDeclines([{ service_id: "lawn-mowing" }])).toThrow();
  });
});
