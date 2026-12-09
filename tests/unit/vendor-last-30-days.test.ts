// TRACE-169: the rules behind the vendor Overview "Last 30 days" cards. Synthetic rows only.
import { describe, expect, it } from "vitest";

import {
  completedInPeriod, formatMinutes, last30Days, last30Href, offerRecords, offersReceived, parseVendorPeriod,
  parseVendorReport, payoutsReceived, statementsInPeriod, summarizeOffers30, type OfferAttempt,
} from "../../src/lib/vendorLast30Days";

const now = Date.parse("2026-12-09T17:00:00Z"); // noon Eastern
const period = last30Days(now)!;
const ago = (days: number, minutes = 0) => new Date(now - days * 86_400_000 + minutes * 60_000).toISOString();
const attempt = (id: string, days: number, outcome: string, respondedAfterMinutes: number | null = null): OfferAttempt => ({
  id, service_request_id: `job-${id}`, offered_at: ago(days), outcome,
  responded_at: respondedAfterMinutes === null ? null : ago(days, respondedAfterMinutes),
});

describe("the period", () => {
  it("is the 30 days ending now, labelled with Eastern dates", () => {
    expect(period.label).toBe("Nov 9 – Dec 9, 2026");
    expect([period.startDate, period.endDate]).toEqual(["2026-11-09", "2026-12-09"]);
    expect(period.end - period.start).toBe(30 * 86_400_000);
  });
  it("names both years across a year boundary and waits for the page clock", () => {
    expect(last30Days(Date.parse("2027-01-10T17:00:00Z"))!.label).toBe("Dec 11, 2026 – Jan 10, 2027");
    expect(last30Days(0)).toBeNull();
  });
  it("accepts only the 30d period", () => {
    expect(parseVendorPeriod("30d")).toBe("30d");
    for (const value of ["7d", "", null, undefined, "30D"]) expect(parseVendorPeriod(value)).toBeNull();
  });
});

describe("offers received", () => {
  const attempts = [
    attempt("a", 1, "accepted", 10), attempt("b", 2, "declined", 30), attempt("c", 3, "expired"),
    attempt("d", 4, "withdrawn"), attempt("e", 0.1, "pending"), attempt("f", 5, "accepted", 50),
    attempt("old", 31, "accepted", 5),
  ];
  it("counts by the date the offer was made, inside the period only", () => {
    expect(offersReceived(attempts, period).map((row) => row.id)).toEqual(["a", "b", "c", "d", "e", "f"]);
  });
  it("rates acceptance over decided offers; withdrawn and open offers are not decided", () => {
    const summary = summarizeOffers30(attempts, period);
    expect(summary).toMatchObject({ received: 6, accepted: 2, declined: 1, expired: 1, withdrawn: 1, pending: 1, decided: 4, acceptanceRate: 50 });
  });
  it("takes the median of the vendor's own answers only", () => {
    expect(summarizeOffers30(attempts, period)).toMatchObject({ medianResponseMinutes: 30, responses: 3 });
    expect(summarizeOffers30([attempt("a", 1, "accepted", 10), attempt("b", 2, "declined", 20)], period).medianResponseMinutes).toBe(15);
  });
  it("shows no rate or time without the records for one", () => {
    expect(summarizeOffers30([attempt("d", 4, "withdrawn"), attempt("e", 1, "pending")], period))
      .toMatchObject({ received: 2, decided: 0, acceptanceRate: null, medianResponseMinutes: null, responses: 0 });
    expect(summarizeOffers30([], period)).toMatchObject({ received: 0, acceptanceRate: null });
  });
  it("lists each offer newest first, with its job only where the vendor can still read it", () => {
    const records = offerRecords(attempts, [{ id: "job-a", service_type: "Synthetic Service", city: "Cape Coral" }], period);
    expect(records.map((record) => record.id)).toEqual(["e", "a", "b", "c", "d", "f"]);
    expect(records.find((record) => record.id === "a")!.job?.service_type).toBe("Synthetic Service");
    expect(records.filter((record) => record.job === null)).toHaveLength(5);
  });
});

describe("jobs completed", () => {
  it("counts by the date the vendor submitted completion and leaves out cancelled work", () => {
    const rows = [
      { id: 1, status: "vendor_completed", vendor_completed_at: ago(1) },
      { id: 2, status: "homeowner_confirmed", vendor_completed_at: ago(29) },
      { id: 3, status: "closed", vendor_completed_at: ago(31) },
      { id: 4, status: "cancelled", vendor_completed_at: ago(2) },
      { id: 5, status: "scheduled", vendor_completed_at: null },
      { id: 6, status: "completed" },
    ];
    expect(completedInPeriod(rows, period).map((row) => row.id)).toEqual([1, 2]);
  });
});

describe("payouts received", () => {
  const statements = [
    { week_start: "2026-11-30", week_end: "2026-12-06", paid_total: 12_000 },
    { week_start: "2026-11-23", week_end: "2026-11-29", paid_total: 0 },
    { week_start: "2026-11-03", week_end: "2026-11-09", paid_total: 5_000 },
    { week_start: "2026-11-02", week_end: "2026-11-08", paid_total: 70_000 },
  ];
  it("places a payout by its statement week and sums only what was paid", () => {
    expect(statementsInPeriod(statements, period).map((row) => row.week_end)).toEqual(["2026-12-06", "2026-11-29", "2026-11-09"]);
    expect(payoutsReceived(statements, period)).toEqual({ cents: 17_000, statements: 2 });
    expect(payoutsReceived([], period)).toEqual({ cents: 0, statements: 0 });
  });
});

describe("links", () => {
  it("opens each card's records for the same period", () => {
    expect(last30Href).toEqual({
      offers: "/vendor/jobs?queue=offers&period=30d", completed: "/vendor/jobs?queue=closed&period=30d", payouts: "/vendor/earnings?period=30d",
    });
    expect(parseVendorReport("30d", "offers")).toBe("offers");
    expect(parseVendorReport("30d", "closed")).toBe("completed");
    for (const [p, q] of [[null, "offers"], ["30d", "active"], ["30d", null], ["90d", "closed"]] as const) expect(parseVendorReport(p, q)).toBeNull();
  });
  it("words a duration", () => {
    expect([5, 60, 95, 1440, 1500].map(formatMinutes)).toEqual(["5m", "1h", "1h 35m", "1d", "1d 1h"]);
  });
});
