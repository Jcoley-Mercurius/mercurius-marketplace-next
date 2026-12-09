// TRACE-168: who acts next on a vendor's job, the Active grouping, and the direct job link.
import { describe, expect, it } from "vitest";

import {
  groupActiveJobs, parseVendorJobId, parseVendorJobOrigin, vendorJobHref, vendorJobReturn, vendorNextStep,
} from "@/lib/vendorJobNextStep";

const id = "00000000-0000-4000-8000-000000000010";
const row = (status: string, extra: Record<string, unknown> = {}) => ({
  status, matching_status: "matched", scheduled_start_at: null, pricing_mode: "fixed", quote_only: false,
  quote_status: null, frequency: null, recurrence_parent_id: null, ...extra,
});
const actor = (status: string, extra: Record<string, unknown> = {}) => vendorNextStep(row(status, extra))?.actor ?? null;

describe("vendorNextStep", () => {
  it("names the vendor for work only the vendor can move", () => {
    expect(actor("matched", { matching_status: "offered" })).toBe("you");
    expect(actor("scheduled", { scheduled_start_at: "2026-12-12T15:00:00Z" })).toBe("you");
    expect(actor("in_progress")).toBe("you");
    expect(actor("pending_review")).toBe("you");
    expect(actor("scheduled", { pricing_mode: "custom_quote" })).toBe("you");
    expect(vendorNextStep(row("scheduled", { quote_only: true, quote_status: "declined" }))?.title).toBe("Propose a quote");
  });

  it("names the homeowner while their answer is pending", () => {
    expect(actor("vendor_completed")).toBe("homeowner");
    expect(actor("matched", { matching_status: "awaiting_homeowner" })).toBe("homeowner");
    expect(actor("matched", { matching_status: "awaiting_terms" })).toBe("homeowner");
    expect(actor("review_requested")).toBe("homeowner");
    expect(actor("quoted", { pricing_mode: "custom_quote", quote_status: "submitted" })).toBe("homeowner");
  });

  it("names Mercurius for steps Mercurius records", () => {
    expect(actor("pending", { matching_status: null })).toBe("mercurius");
    expect(actor("scheduled")).toBe("mercurius");
    expect(actor("disputed")).toBe("mercurius");
    expect(actor("scheduled", { frequency: "weekly", scheduled_start_at: "2026-12-12T15:00:00Z" })).toBe("mercurius");
    // A visit of a plan is ordinary work.
    expect(actor("scheduled", { frequency: "weekly", recurrence_parent_id: id, scheduled_start_at: "2026-12-12T15:00:00Z" })).toBe("you");
  });

  it("has no next step for closed work, and an accepted quote falls through to the schedule", () => {
    for (const status of ["completed", "closed", "reviewed", "resolved", "homeowner_confirmed", "cancelled"]) expect(vendorNextStep(row(status))).toBeNull();
    expect(actor("scheduled", { pricing_mode: "custom_quote", quote_status: "accepted", scheduled_start_at: "2026-12-12T15:00:00Z" })).toBe("you");
  });

  it("groups active jobs without reordering them", () => {
    const jobs = [row("vendor_completed", { n: 1 }), row("in_progress", { n: 2 }), row("scheduled", { n: 3 }), row("pending_review", { n: 4 })];
    const groups = groupActiveJobs(jobs);
    expect(groups.yours.map((job) => job.n)).toEqual([2, 4]);
    expect(groups.waiting.map((job) => job.n)).toEqual([1, 3]);
  });
});

describe("direct job links", () => {
  it("accepts only a well-formed job id", () => {
    expect(parseVendorJobId(id)).toBe(id);
    expect(parseVendorJobId(id.toUpperCase())).toBe(id);
    for (const bad of [null, undefined, "", "10", `${id}x`, ` ${id}`, `${id}/..`, "javascript:alert(1)"]) expect(parseVendorJobId(bad)).toBeNull();
  });

  it("builds the link and falls back to the queue page", () => {
    expect(vendorJobHref(id)).toBe(`/vendor/jobs?job=${id}`);
    expect(vendorJobHref(id, "messages")).toBe(`/vendor/jobs?job=${id}&from=messages`);
    expect(vendorJobHref("nope", "notifications")).toBe("/vendor/jobs");
    expect(vendorJobHref(null)).toBe("/vendor/jobs");
  });

  it("returns only to the two known origins", () => {
    expect(parseVendorJobOrigin("notifications")).toBe("notifications");
    expect(parseVendorJobOrigin("https://evil.example")).toBeNull();
    expect(vendorJobReturn("notifications", id)?.href).toBe("/vendor/notifications");
    expect(vendorJobReturn("messages", id)?.href).toBe(`/vendor/messages?request=${id}`);
    expect(vendorJobReturn("messages", null)?.href).toBe("/vendor/messages");
    expect(vendorJobReturn(null, id)).toBeNull();
  });
});
