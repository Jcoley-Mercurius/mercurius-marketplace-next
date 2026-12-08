import { describe, expect, it } from "vitest";
import {
  canRespondToOffer, countVendorQueues, offerQueueNote, parseVendorQueue, summarizeOffers, vendorQueueHref, vendorQueueOf, waitingOnHomeowner,
} from "@/lib/vendorJobQueues";
import { offerTimeLeft } from "@/lib/offerStatus";
import { summarizeRenewalNotice } from "@/lib/renewalNotice";
import { buildAttention, listingPresentation, offerGuidance, offerVisibility } from "@/lib/vendorPortalStatus";
import { serviceOfferRows } from "@/lib/vendorServiceOffers";
import type { ComplianceStatus } from "@/lib/vendorCompliance";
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

  // TRACE-166 correction 1: being in the Offers queue is not the same as being answerable.
  it("separates queue membership from offers the vendor can answer", () => {
    const now = Date.parse("2026-12-08T12:00:00Z");
    const open = { status: "matched", matching_status: "offered", match_expires_at: "2026-12-08T16:00:00Z" };
    const stale = { status: "quoted", matching_status: "offered", match_expires_at: "2026-12-08T11:00:00Z" };
    const preparing = { status: "pending", matching_status: null, match_expires_at: null };
    const accepted = { status: "matched", matching_status: "matched", match_expires_at: null };
    const summary = summarizeOffers([open, stale, preparing, accepted, { status: "cancelled" }], now);
    expect(summary).toEqual({ queue: 3, respondable: 1, preparing: 1, windowClosed: 1 });
    expect(summary.queue).toBe(countVendorQueues([open, stale, preparing, accepted, { status: "cancelled" }]).offers);
    expect(offerQueueNote(summary)).toBe("1 awaiting your response · 1 being prepared by Mercurius · 1 past the response window");
    expect(offerQueueNote({ queue: 0, respondable: 0, preparing: 0, windowClosed: 0 })).toBe("None right now");
  });

  it("closes an offer on the same clock rule as the Jobs & Requests card", () => {
    const now = Date.parse("2026-12-08T12:00:00Z");
    for (const deadline of ["2026-12-08T11:59:59Z", "2026-12-08T12:00:00Z", "2026-12-08T12:00:01Z", null]) {
      const row = { status: "matched", matching_status: "offered", match_expires_at: deadline };
      expect(canRespondToOffer(row, now)).toBe(offerTimeLeft(deadline, now) !== "Response window closed");
    }
    // Before the clock is known nothing is closed by the browser; the server still decides.
    expect(canRespondToOffer({ status: "matched", matching_status: "offered", match_expires_at: "2020-01-01T00:00:00Z" }, 0)).toBe(true);
    expect(canRespondToOffer({ status: "pending", matching_status: null, match_expires_at: "2026-12-09T00:00:00Z" }, now)).toBe(false);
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

  const none = { queue: 0, respondable: 0, preparing: 0, windowClosed: 0 };
  const attention = (overrides: Partial<Parameters<typeof buildAttention>[0]> = {}) => buildAttention({
    offers: none, waitingOnHomeowner: 0, listing: listingPresentation({ ...base, listed: true, approved: true }, false), compliance: null,
    complianceUnavailable: false, renewal: null, offer: offerGuidance({ fixedCount: 1, quoteCount: 0 }), servicesNeedingOffer: [], ...overrides,
  });

  it("does not ask a quote-only vendor for a fixed price", () => {
    const guidance = offerGuidance({ fixedCount: 0, quoteCount: 3 });
    expect(guidance).toMatchObject({ kind: "quote_only", done: true });
    expect(guidance.detail).toContain("A fixed price is optional.");
    expect(offerGuidance({ fixedCount: 0, quoteCount: 0 })).toMatchObject({ kind: "none", done: false });
    expect(offerGuidance({ fixedCount: 2, quoteCount: 1 }).kind).toBe("mixed");
  });

  // TRACE-166 correction 3: saved offers are "live" only on a confirmed public listing.
  it("calls saved offers live only when the listing is confirmed public", () => {
    expect(offerVisibility(listingPresentation({ ...base, listed: true }, false))).toBe("public");
    expect(offerVisibility(listingPresentation(base, false))).toBe("in_review");
    expect(offerVisibility(listingPresentation({ ...base, held: true }, false))).toBe("not_public");
    expect(offerVisibility(listingPresentation(base, true))).toBe("not_public");

    const review = offerGuidance({ fixedCount: 0, quoteCount: 3 }, "in_review");
    expect(review.title).toBe("Your quote options are ready for review");
    expect(review.detail).toContain("3 quote options are saved and ready for Mercurius to review with your listing.");
    expect(`${review.title} ${review.detail}`).not.toMatch(/\blive\b/);
    const held = offerGuidance({ fixedCount: 2, quoteCount: 1 }, "not_public");
    expect(held.title).toBe("Your offers are saved");
    expect(`${held.title} ${held.detail}`).not.toMatch(/\blive\b|ready for/);
    expect(offerGuidance({ fixedCount: 0, quoteCount: 3 }, "public").detail).toContain("3 quote options are live.");

    const pkg = { id: "p", service_id: "roof", is_active: true, pricing_mode: "custom_quote", needs_review: false, deposit_amount: null, tiers: [] };
    const catalog = [{ id: "roof", name: "Roof repair" }];
    expect(serviceOfferRows(["Roof repair"], catalog, [pkg], false)[0].guidance).toMatch(/^Saved\. Once your listing is public: /);
    expect(serviceOfferRows(["Roof repair"], catalog, [pkg], true)[0].guidance).toMatch(/^No price is shown\./);
  });

  it("does not turn preparation records or closed windows into Review offers", () => {
    const items = attention({ offers: { queue: 2, respondable: 0, preparing: 1, windowClosed: 1 } });
    expect(items.some((item) => item.id === "offers")).toBe(false);
    expect(items.every((item) => item.action?.label !== "Review offers")).toBe(true);
    const preparing = items.find((item) => item.id === "offers-preparing");
    expect(preparing).toMatchObject({ owner: "mercurius", title: "1 request is being prepared" });
    expect(preparing?.detail).not.toMatch(/deadline|closes/i);
    expect(items.find((item) => item.id === "offers-closed")).toMatchObject({ owner: "mercurius" });

    const mixed = attention({ offers: { queue: 3, respondable: 1, preparing: 2, windowClosed: 0 } });
    expect(mixed[0]).toMatchObject({ id: "offers", title: "1 offer to review" });
  });

  // TRACE-166 correction 2: the renewal warning keeps the page-level notice's wording and actions.
  it("carries the renewal notice into Needs attention with the same wording and actions", () => {
    const evaluated_at = "2026-12-08T12:00:00Z";
    expect(summarizeRenewalNotice(null)).toBeNull();
    expect(summarizeRenewalNotice({ evaluated_at, notice_days: 30, items: [] })).toBeNull();

    const expiring = summarizeRenewalNotice({ evaluated_at, notice_days: 30, items: [{ kind: "insurance", expires_at: "2026-12-26T12:00:00Z", state: "expiring" }] })!;
    expect(expiring).toMatchObject({ lapsed: false, payoutHeld: false, title: "Compliance documents need renewal",
      body: "Upload your renewed documents before they expire to keep receiving new job requests.",
      upload: { label: "Upload renewed documents", href: "/vendor/compliance" }, contact: { label: "Contact Mercurius", href: "/contact" } });
    expect(expiring.lines[0]).toMatchObject({ label: "Insurance", text: "Expires in 18 days (Dec 26, 2026)" });
    const due = attention({ offers: { queue: 1, respondable: 1, preparing: 0, windowClosed: 0 }, renewal: expiring });
    expect(due.map((item) => item.id).slice(0, 2)).toEqual(["offers", "renewal"]);
    expect(due[1]).toMatchObject({ title: expiring.title, detail: expiring.body, action: expiring.upload, secondaryAction: expiring.contact });

    const lapsed = summarizeRenewalNotice({ evaluated_at, notice_days: 30, items: [
      { kind: "insurance", expires_at: "2026-12-05T12:00:00Z", state: "lapsed" },
      { kind: "bank_authorization", expires_at: "2026-12-01T12:00:00Z", state: "lapsed" },
    ] })!;
    expect(lapsed).toMatchObject({ lapsed: true, payoutHeld: true, title: "Compliance documents have lapsed" });
    expect(lapsed.body).toBe("While required evidence has lapsed, Mercurius cannot send you new job requests. Payouts are held until your payout onboarding is renewed. Upload your renewed documents for review.");
    const first = attention({ offers: { queue: 1, respondable: 1, preparing: 0, windowClosed: 0 }, renewal: lapsed })[0];
    expect(first).toMatchObject({ id: "renewal", tone: "danger", detail: lapsed.body });

    // Evidence that cannot be uploaded in the portal keeps "Contact Mercurius" as its action.
    const bankOnly = summarizeRenewalNotice({ evaluated_at, notice_days: 30, items: [{ kind: "bank_authorization", expires_at: "2026-12-01T12:00:00Z", state: "lapsed" }] })!;
    expect(bankOnly.upload).toBeNull();
    expect(attention({ renewal: bankOnly })[0]).toMatchObject({ action: { label: "Contact Mercurius", href: "/contact" }, secondaryAction: undefined });
  });

  it("does not repeat a document the renewal warning covers, and falls back when that read fails", () => {
    const compliance = { evaluated_at: "2026-12-08T12:00:00Z", today: "2026-12-08", notice_days: 30, provider_found: true, onboarding_status: "active",
      checklist_current: false, matching_allowed: true, payout_onboarding_current: true, accepting_uploads: true, open_limit: 5,
      items: [{ kind: "insurance", state: "expiring", exception: false, follow_up_due: null, expires_at: "2026-12-26", recorded_at: "2026-01-01T00:00:00Z", awaiting_review: 0, last_submitted_at: null, declined: null }],
    } as unknown as ComplianceStatus;
    const renewal = summarizeRenewalNotice({ evaluated_at: "2026-12-08T12:00:00Z", notice_days: 30, items: [{ kind: "insurance", expires_at: "2026-12-26T12:00:00Z", state: "expiring" }] });
    expect(attention({ compliance, renewal }).map((item) => item.id)).toEqual(["renewal"]);
    // Renewal read failed (null): the checklist's own state still produces the upload step.
    expect(attention({ compliance, renewal: null }).map((item) => item.id)).toEqual(["doc-insurance"]);
    // Both reads failed: said plainly, never "nothing needed".
    const failed = attention({ compliance: null, complianceUnavailable: true });
    expect(failed).toHaveLength(1);
    expect(failed[0]).toMatchObject({ id: "doc-status-unavailable", owner: "you", action: { href: "/vendor/compliance" } });
  });

  it("lists the vendor's own steps before steps owned by someone else", () => {
    const items = attention({ offers: { queue: 2, respondable: 2, preparing: 0, windowClosed: 0 }, waitingOnHomeowner: 1, listing: listingPresentation(base, false) });
    expect(items[0]).toMatchObject({ owner: "you" });
    expect(items[0].action?.href).toBe("/vendor/jobs?queue=offers");
    const firstOther = items.findIndex((item) => item.owner !== "you");
    expect(items.slice(firstOther).every((item) => item.owner !== "you")).toBe(true);
    expect(items.map((item) => item.owner)).toEqual(expect.arrayContaining(["mercurius", "homeowner"]));
  });
});
