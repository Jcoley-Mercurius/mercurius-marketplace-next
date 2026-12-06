import { describe, expect, it } from "vitest";
import { waiverReasonText, type ScheduleEntry } from "@/lib/appointments";
import { cancellationOutcomeRows } from "@/lib/exceptionResolutions";
import type { CancellationOutcome } from "@/lib/cancellation";
import { fulfillmentTimeline, recordedOperations, type Fulfillment } from "@/lib/fulfillment";
import { visitAddedReason, visitReasonFor, type SeriesHistoryEntry } from "@/lib/recurringVisits";

// Phase 7 C2b / TRACE-162 (DEC-2026-076, "Show on detail pages"): the reasons homeowner notices no
// longer carry are shown on the detail panels, to the homeowner and operations only. These cover the
// display helpers each panel renders; the readers' own restrictions are SQL 140, and the rendering
// (including markup-like text) is tests/e2e/notice-reason-details.spec.ts.

const markup = `<img src=x onerror="alert(1)"> <b>Storm</b> & "quotes"`;

describe("cancellation reason and cancellation exception reason (Refund status)", () => {
  const outcome = (over: Partial<CancellationOutcome>): CancellationOutcome => ({
    job_id: "j", status: "cancelled", cancelled: true,
    entitlement: { state: "refund_due", refund_percent: 100, basis: "exception_accepted_later", amount: 11700, captured: 11700 },
    authorization: { state: "authorized", amount: 11700 }, movement: { state: "settled", settled: 11700 },
    adjustment: { id: "a", kind: "waiver", at: "2030-11-03T15:00:00Z", reason: "  Hurricane warning  ", original_percent: 50,
      original_basis: "notice_24_to_72_hours", operation_id: "o", original_amount: 5850 },
    remaining: { state: "none", amount: 0 }, cancel_operation_id: "o", cancel_reason: "  Moving away  ",
    ...over,
  } as CancellationOutcome);

  for (const viewer of ["homeowner", "admin"] as const) {
    it(`shows both reasons, trimmed, in their place for the ${viewer}`, () => {
      const rows = cancellationOutcomeRows(outcome({}), viewer);
      expect(rows.map(([term]) => term)).toEqual(["Cancellation reason", "Under the policy", "Exception", "Exception reason", "Approval", "Money returned"]);
      expect(Object.fromEntries(rows)).toMatchObject({ "Cancellation reason": "Moving away", "Exception reason": "Hurricane warning" });
    });
  }

  it("leaves out a missing, null or blank reason", () => {
    for (const cancel_reason of [undefined, null, "", "   "]) {
      const rows = cancellationOutcomeRows(outcome({ cancel_reason, adjustment: null }), "homeowner");
      expect(rows.map(([term]) => term)).not.toContain("Cancellation reason");
      expect(rows.map(([term]) => term)).not.toContain("Exception reason");
    }
  });

  it("a provider-shaped readback (status only) yields no reason row", () => {
    const provider = { job_id: "j", status: "cancelled", cancelled: true } as CancellationOutcome;
    const terms = cancellationOutcomeRows(provider, "homeowner").map(([term]) => term);
    expect(terms).not.toContain("Cancellation reason");
    expect(terms).not.toContain("Exception reason");
  });

  it("passes markup-like text through as text, for React to escape", () => {
    const rows = Object.fromEntries(cancellationOutcomeRows(outcome({ cancel_reason: markup, adjustment: { ...outcome({}).adjustment!, reason: markup } }), "homeowner"));
    expect(rows["Cancellation reason"]).toBe(markup);
    expect(rows["Exception reason"]).toBe(markup);
  });
});

describe("rescheduling waiver reason (Appointment panel)", () => {
  const request = (over: Partial<ScheduleEntry>): ScheduleEntry => ({
    id: "r", kind: "reschedule_request", outcome: "requested", actor: "homeowner", at: "2030-11-01T15:00:00Z", reason: "Travelling",
    previous_start: null, new_start: null, requested_start: "2030-11-14T15:00:00Z", fee: 25, fee_waived_later: true,
    waiver_reason: "  Storm waiver  ", ...over,
  } as ScheduleEntry);

  it("shows the waiver reason, trimmed, to the homeowner and operations", () => {
    expect(waiverReasonText(request({}), "homeowner")).toBe("Storm waiver");
    expect(waiverReasonText(request({}), "admin")).toBe("Storm waiver");
  });

  it("never to a provider, even if the reader returned one", () => {
    expect(waiverReasonText(request({}), "vendor")).toBeNull();
  });

  it("only under a reschedule request, and not when missing or blank", () => {
    expect(waiverReasonText(request({ kind: "appointment" }), "homeowner")).toBeNull();
    for (const waiver_reason of [undefined, null, "", "  "]) expect(waiverReasonText(request({ waiver_reason }), "homeowner")).toBeNull();
  });

  it("passes markup-like text through as text", () => {
    expect(waiverReasonText(request({ waiver_reason: markup }), "homeowner")).toBe(markup);
  });
});

describe("fulfillment operation reason (Work history)", () => {
  const data = (role: Fulfillment["role"], ...given: unknown[]): Fulfillment => ({
    role, status: "scheduled", plan: false, visit: false, started: null, completion: null, confirmation: null, dispute: null,
    dispute_window_ends_at: null, review_at: null, payout: null,
    operations: [{ kind: "provider_cancel", at: "2030-11-03T15:00:00Z", reason: given.length ? given[0] : "  Truck broke down  ", by: "provider" }],
  } as Fulfillment);

  it("adds the reason to the homeowner's and operations' step", () => {
    expect(fulfillmentTimeline(data("homeowner"))[0].detail).toMatch(/ · Reason: Truck broke down$/);
    expect(fulfillmentTimeline(data("admin"))[0].detail).toMatch(/ · Reason: Truck broke down$/);
  });

  it("never to a provider", () => {
    const [step] = fulfillmentTimeline(data("vendor"));
    expect(step.detail).not.toContain("Reason");
    expect(step.detail).not.toContain("Truck broke down");
  });

  it("leaves out a missing, blank or non-text reason", () => {
    for (const reason of [undefined, null, "", "  ", 42]) expect(fulfillmentTimeline(data("homeowner", reason))[0].detail).not.toContain("Reason");
  });

  it("passes markup-like text through as text", () => {
    expect(fulfillmentTimeline(data("homeowner", markup))[0].detail).toContain(`Reason: ${markup}`);
  });
});

// C2b §10.4: after a withdrawal or no-show the service is pending with no provider. The homeowner's
// "Recorded updates" lists only the recorded operations from the same reader.
describe("withdrawal and no-show reason while waiting for a provider (Recorded updates)", () => {
  const pending = (over: Partial<Fulfillment> = {}): Fulfillment => ({
    role: "homeowner", status: "pending", plan: false, visit: false, started: null, completion: null, confirmation: null,
    dispute: null, dispute_window_ends_at: null, review_at: null, payout: null,
    operations: [{ kind: "provider_cancel", at: "2030-11-03T15:00:00Z", reason: "  Truck broke down  ", by: "provider" }],
    ...over,
  });

  it("a provider withdrawal: the step and its reason", () => {
    const steps = recordedOperations(pending());
    expect(steps.map(s => s.label)).toEqual(["Provider cancelled"]);
    expect(steps[0].detail).toMatch(/^Provider · .+ · Reason: Truck broke down$/);
  });

  it("an operator-recorded no-show: attributed to Mercurius, with its reason", () => {
    const steps = recordedOperations(pending({ operations: [{ kind: "no_show", at: "2030-11-03T15:00:00Z", reason: "Did not arrive", by: "operations" }] }));
    expect(steps.map(s => s.label)).toEqual(["No-show reported"]);
    expect(steps[0].detail).toMatch(/^Mercurius · .+ · Reason: Did not arrive$/);
  });

  it("nothing recorded: no steps", () => {
    expect(recordedOperations(pending({ operations: [] }))).toEqual([]);
    expect(recordedOperations(pending({ operations: undefined }))).toEqual([]);
  });

  it("never claims work started, completed, confirmed or disputed from the ended assignment", () => {
    const steps = recordedOperations(pending({
      started: { at: "2030-11-02T15:00:00Z", by: "provider", rework: false },
      completion: { at: "2030-11-02T18:00:00Z", attempt: 1, photos: 2, minimum: 1, by: "provider", recorded: true },
      confirmation: { at: "2030-11-02T19:00:00Z", by: "homeowner" },
      dispute: { at: "2030-11-02T20:00:00Z", status: "open", resolved_at: null },
    }));
    expect(steps.map(s => s.key)).toEqual(["operation:provider_cancel:2030-11-03T15:00:00Z"]);
  });

  it("keeps every recorded operation, in order", () => {
    const steps = recordedOperations(pending({ operations: [
      { kind: "no_show", at: "2030-11-04T15:00:00Z", reason: "Second", by: "operations" },
      { kind: "customer_unavailable", at: "2030-11-01T15:00:00Z", reason: "First", by: "provider" },
    ] }));
    expect(steps.map(s => s.label)).toEqual(["Homeowner unavailable", "No-show reported"]);
  });

  it("a recurring plan has none (each visit has its own)", () => {
    expect(recordedOperations(pending({ plan: true }))).toEqual([]);
  });

  it("passes markup-like text through as text", () => {
    expect(recordedOperations(pending({ operations: [{ kind: "provider_cancel", at: "2030-11-03T15:00:00Z", reason: markup, by: "provider" }] }))[0].detail)
      .toContain(`Reason: ${markup}`);
  });
});

describe("recurring visit creation reason (Recurring visits)", () => {
  const entry = (over: Partial<SeriesHistoryEntry>): SeriesHistoryEntry => ({
    id: "h", at: "2030-11-01T15:00:00Z", outcome: "created", code: null, starts_at: "2030-11-05T14:00:00Z",
    local_start: "2030-11-05T09:00:00", occurrence_id: "v1", actor: "operations", reason: "  Gate repaired  ", operation_key: null, ...over,
  });

  it("matching history: the created entry for this visit gives its reason, trimmed", () => {
    expect(visitAddedReason({ history: [entry({})] }, "v1")).toBe("Gate repaired");
  });

  it("missing history: no entry, no reason", () => {
    expect(visitAddedReason({ history: [] }, "v1")).toBeNull();
  });

  it("unrelated history: another visit's entry, or a non-created outcome for this visit, gives nothing", () => {
    expect(visitAddedReason({ history: [entry({ occurrence_id: "v2" })] }, "v1")).toBeNull();
    expect(visitAddedReason({ history: [entry({ occurrence_id: null })] }, "v1")).toBeNull();
    for (const outcome of ["existing", "blocked"] as const) expect(visitAddedReason({ history: [entry({ outcome })] }, "v1")).toBeNull();
  });

  it("picks this visit's entry among others, and ignores a blank reason", () => {
    const history = [entry({ occurrence_id: "v2", reason: "Other visit" }), entry({ outcome: "blocked", reason: "Blocked try" }), entry({ reason: "This one" })];
    expect(visitAddedReason({ history }, "v1")).toBe("This one");
    expect(visitAddedReason({ history: [entry({ reason: "   " })] }, "v1")).toBeNull();
  });

  it("is shown on the homeowner's visit list only", () => {
    const series = { history: [entry({})] };
    expect(visitReasonFor(series, "v1", "homeowner")).toBe("Gate repaired");
    expect(visitReasonFor(series, "v1", "admin")).toBeNull();
    expect(visitReasonFor(series, "v1", "vendor")).toBeNull();
  });

  it("passes markup-like text through as text", () => {
    expect(visitAddedReason({ history: [entry({ reason: markup })] }, "v1")).toBe(markup);
  });
});
