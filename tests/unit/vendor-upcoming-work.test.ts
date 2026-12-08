import { describe, expect, it } from "vitest";
import { summarizeUpcomingWork, upcomingCandidates, type UpcomingRow, type UpcomingSchedules } from "@/lib/vendorUpcomingWork";

// TRACE-167: confirmed appointments, proposed times and unscheduled work stay distinct.
const now = Date.parse("2026-12-08T15:00:00Z");
const row = (id: string, extra: Partial<UpcomingRow> = {}): UpcomingRow => ({
  id, status: "scheduled", matching_status: "accepted", service_type: `Service ${id}`, scheduled_start_at: null, frequency: null, recurrence_parent_id: null, ...extra,
});
const none = { appointment: null, open_request: null };

describe("vendor upcoming work", () => {
  it("only reads accepted work that has not started, and never a plan, an offer or closed work", () => {
    const rows = [
      row("a"), row("offer", { status: "matched", matching_status: "offered" }), row("prep", { status: "pending", matching_status: null }),
      row("started", { status: "in_progress" }), row("done", { status: "vendor_completed" }), row("closed", { status: "completed" }),
      row("cancelled", { status: "cancelled" }), row("plan", { frequency: "weekly" }), row("visit", { frequency: "weekly", recurrence_parent_id: "plan" }),
    ];
    expect(upcomingCandidates(rows).map((item) => item.id)).toEqual(["a", "visit"]);
  });

  it("keeps the three states apart and orders confirmed visits by time", () => {
    const rows = [
      row("none"),
      row("later", { scheduled_start_at: "2026-12-12T15:00:00Z" }),
      row("soon", { scheduled_start_at: "2026-12-09T15:00:00Z", frequency: "weekly", recurrence_parent_id: "plan" }),
      row("asked"),
    ];
    const schedules: UpcomingSchedules = { none, later: none, soon: none, asked: { appointment: null, open_request: { requested_start: "2026-12-13T15:00:00Z", initiator: "provider" } } };
    const work = summarizeUpcomingWork(rows, schedules, now);
    expect(work.items.map((item) => [item.id, item.state])).toEqual([["soon", "confirmed"], ["later", "confirmed"], ["asked", "proposed"], ["none", "unscheduled"]]);
    expect(work.counts).toEqual({ confirmed: 2, proposed: 1, unscheduled: 1 });
    expect(work.items[0]).toMatchObject({ recurringVisit: true, when: expect.stringContaining("Dec 9") });
    expect(work.items[2].detail).toBe("You proposed this time. It is not an appointment until Mercurius records it.");
    expect(work.items[3].when).toBeNull();
  });

  it("a requested time never replaces a recorded appointment", () => {
    const work = summarizeUpcomingWork([row("a", { scheduled_start_at: "2026-12-10T15:00:00Z" })],
      { a: { appointment: "2026-12-10T15:00:00Z", open_request: { requested_start: "2026-12-11T15:00:00Z", initiator: "homeowner" } } }, now);
    expect(work.items[0]).toMatchObject({ state: "confirmed", when: expect.stringContaining("Dec 10") });
    expect(work.items[0].detail).toMatch(/^The homeowner asked for .*Dec 11.*The appointment stays as shown until Mercurius changes it\.$/);
  });

  it("a replacement waiting for the homeowner has no committed time, even with an earlier one on the row", () => {
    const work = summarizeUpcomingWork([row("a", { status: "matched", matching_status: "awaiting_homeowner", scheduled_start_at: "2026-12-10T15:00:00Z" })], { a: none }, now);
    expect(work.items[0]).toMatchObject({ state: "proposed", when: null });
  });

  it("says when a proposed time could not be checked instead of calling the job unscheduled for certain", () => {
    const work = summarizeUpcomingWork([row("a"), row("b", { scheduled_start_at: "2026-12-10T15:00:00Z" })], { a: null, b: null }, now);
    expect(work.unchecked).toBe(1);
    expect(work.items.find((item) => item.id === "a")?.detail).toBe("No appointment is recorded. Proposed times couldn’t be checked.");
    expect(work.items.find((item) => item.id === "b")?.state).toBe("confirmed");
  });

  it("flags a passed appointment that was never started, and lists a plan only when it has no upcoming visit", () => {
    const passed = summarizeUpcomingWork([row("a", { scheduled_start_at: "2026-12-07T15:00:00Z" })], { a: none }, now);
    expect(passed.items[0].detail).toBe("This time has passed and the job has not been started.");
    const plan = row("plan", { frequency: "weekly" });
    expect(summarizeUpcomingWork([plan], {}, now).items).toMatchObject([{ id: "plan", state: "unscheduled" }]);
    const withVisit = summarizeUpcomingWork([plan, row("v", { frequency: "weekly", recurrence_parent_id: "plan", scheduled_start_at: "2026-12-10T15:00:00Z" })], { v: none }, now);
    expect(withVisit.items.map((item) => item.id)).toEqual(["v"]);
  });

  it("is empty for a quiet account", () => {
    expect(summarizeUpcomingWork([], {}, now)).toEqual({ items: [], counts: { confirmed: 0, proposed: 0, unscheduled: 0 }, unchecked: 0 });
  });
});
