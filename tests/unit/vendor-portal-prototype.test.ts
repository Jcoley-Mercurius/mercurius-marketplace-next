import { describe, expect, it } from "vitest";
import {
  countVendorQueues, parseVendorQueue, vendorQueueHref, vendorQueueOf, waitingOnHomeowner,
} from "@/lib/vendorJobQueues";
import { buildAttention, listingPresentation, offerGuidance } from "@/lib/vendorPortalStatus";
import type { MyProviderListing } from "@/lib/recruitingReadiness";

// Vendor portal prototype: Overview tiles and the Jobs & Requests tabs share one queue rule.
describe("vendor job queues", () => {
  const rows = [
    { status: "matched", matching_status: "offered" },
    { status: "quoted", matching_status: "offered" },
    { status: "pending", matching_status: null },
    { status: "matched", matching_status: "accepted" },
    { status: "vendor_completed", matching_status: null },
    { status: "completed" }, { status: "cancelled" }, { status: "reviewed" },
    { status: "resolved" }, { status: "closed" }, { status: "homeowner_confirmed" },
  ];

  it("counts an offer only while it is open for the vendor's response", () => {
    expect(countVendorQueues(rows)).toEqual({ offers: 3, active: 2, closed: 6 });
    expect(vendorQueueOf({ status: "matched", matching_status: "accepted" })).toBe("active");
  });

  it("puts cancelled records in closed work, which is why the label is not Completed", () => {
    expect(vendorQueueOf({ status: "cancelled" })).toBe("closed");
  });

  it("round-trips the queue deep link", () => {
    expect(vendorQueueHref("closed")).toBe("/vendor/jobs?queue=closed");
    expect(parseVendorQueue("closed")).toBe("closed");
    expect(parseVendorQueue("completed")).toBeNull();
    expect(parseVendorQueue(null)).toBeNull();
  });

  it("names the homeowner as the next actor after the vendor marks work complete", () => {
    expect(waitingOnHomeowner({ status: "vendor_completed" })).toBe(true);
    expect(waitingOnHomeowner({ status: "matched", matching_status: "offered" })).toBe(false);
  });
});

describe("vendor portal status", () => {
  const base = {
    linked: true, listed: false, active: true, accepting_work: true, approved: false, held: false,
    setup_access: false, has_name: true, has_description: true, has_catalog_service: true,
    service_zips: ["33901"], contractor_id: "c-1",
  } as unknown as MyProviderListing;

  it("shares a listing only when it is confirmed public", () => {
    expect(listingPresentation({ ...base, listed: true, approved: true }, false)).toMatchObject({ state: "listed", shareable: true });
    expect(listingPresentation(base, false)).toMatchObject({ state: "in_review", owner: "mercurius", shareable: false });
    expect(listingPresentation({ ...base, held: true }, false)).toMatchObject({ state: "held", shareable: false });
    expect(listingPresentation(base, true)).toMatchObject({ state: "unavailable", shareable: false });
  });

  it("does not ask a quote-only vendor for a fixed price", () => {
    const guidance = offerGuidance({ fixedCount: 0, quoteCount: 3 });
    expect(guidance).toMatchObject({ kind: "quote_only", done: true });
    expect(guidance.detail).toContain("A fixed price is optional.");
    expect(offerGuidance({ fixedCount: 0, quoteCount: 0 })).toMatchObject({ kind: "none", done: false });
    expect(offerGuidance({ fixedCount: 2, quoteCount: 1 }).kind).toBe("mixed");
  });

  it("lists the vendor's own steps before steps owned by someone else", () => {
    const items = buildAttention({
      offers: 2, waitingOnHomeowner: 1, listing: listingPresentation(base, false), compliance: null,
      offer: offerGuidance({ fixedCount: 1, quoteCount: 0 }), servicesNeedingOffer: [],
    });
    expect(items[0]).toMatchObject({ owner: "you" });
    expect(items[0].action?.href).toBe("/vendor/jobs?queue=offers");
    const firstOther = items.findIndex((item) => item.owner !== "you");
    expect(items.slice(firstOther).every((item) => item.owner !== "you")).toBe(true);
    expect(items.map((item) => item.owner)).toEqual(expect.arrayContaining(["mercurius", "homeowner"]));
  });
});
