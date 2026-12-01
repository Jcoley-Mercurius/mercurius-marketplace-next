import { describe, expect, it } from "vitest";
import {
  describeSupportError, firstReplyCell, MESSAGE_HELP, payoutText, refundText, REPLY_RESULT, replyResultText, responseDueText,
  ticketFollowsDecision, ticketKindLabel,
} from "@/lib/support";
import { formatAppointment } from "@/lib/appointments";

// TRACE-133: support and dispute reads are described, never decided, here.

describe("money facts stay separate", () => {
  it("never calls a decision or an authorization a refund sent", () => {
    expect(refundText({ payment_record: true, authorization: "none", movement: "none" })).toBe("No refund has been authorized.");
    expect(refundText({ payment_record: true, authorization: "authorized", authorized: 5000, movement: "none" })).toMatch(/no money has moved/);
    expect(refundText({ payment_record: true, authorization: "authorized", movement: "in_flight" })).toMatch(/on its way/);
    expect(refundText({ payment_record: true, authorization: "authorized", movement: "settled" })).toMatch(/has been sent/);
    expect(refundText({ payment_record: false, authorization: "none", movement: "none" })).toMatch(/No payment on record/);
    expect(refundText(null)).toBeNull();
  });

  it("names a dispute hold and falls back to a generic hold", () => {
    expect(payoutText({ state: "dispute_hold" })).toMatch(/held while this dispute or its appeal is open/);
    expect(payoutText({ state: "confirmation_window" })).toMatch(/48 hours after confirmation/);
    expect(payoutText({ state: "reconciliation_hold" })).toBe("Payout is on hold.");
    expect(payoutText(null)).toBeNull();
  });
});

describe("tickets that follow another decision", () => {
  it("locks dispute and dispute-appeal tickets to the dispute decision", () => {
    expect(ticketFollowsDecision({ kind: "dispute", decision_recorded: null })).toMatch(/dispute decision/);
    expect(ticketFollowsDecision({ kind: "dispute_appeal", decision_recorded: null })).toMatch(/dispute decision/);
  });
  it("locks a review appeal only until its decision is recorded", () => {
    expect(ticketFollowsDecision({ kind: "review_appeal", decision_recorded: false })).toMatch(/review appeal first/);
    expect(ticketFollowsDecision({ kind: "review_appeal", decision_recorded: true })).toBeNull();
    expect(ticketFollowsDecision({ kind: "general", decision_recorded: null })).toBeNull();
  });
  it("labels unknown kinds as a support request", () => {
    expect(ticketKindLabel("plan_stop_request")).toBe("Plan stop request");
    expect(ticketKindLabel("something_new")).toBe("Support request");
  });
});

describe("response expectations", () => {
  it("shows a due time only while open, and never a 24-hour promise", () => {
    const due = "2026-11-03T21:00:00Z";
    expect(responseDueText({ status: "open", response_due_at: due, priority: "standard" })).toMatch(/^Response expected by/);
    expect(responseDueText({ status: "in-progress", response_due_at: due, priority: "same_day" })).toMatch(/^Same-day priority/);
    expect(responseDueText({ status: "resolved", response_due_at: due, priority: "standard" })).toBeNull();
    expect(responseDueText({ status: "open", response_due_at: null, priority: "standard" })).toBeNull();
    expect(responseDueText({ status: "open", response_due_at: due, priority: "standard" })).not.toMatch(/24/);
  });
});

describe("operations first reply (Phase 7.5D, DF-3)", () => {
  const due = "2026-11-03T21:00:00Z";
  const replied = "2026-11-03T18:00:00Z";
  it("shows a recorded reply as replied, never as overdue, whatever else it is told", () => {
    expect(firstReplyCell({ first_response_at: replied, response_due_at: due, overdue: false, priority: "standard" }))
      .toEqual({ text: `Replied ${formatAppointment(replied)}`, overdue: false });
    expect(firstReplyCell({ first_response_at: replied, response_due_at: due, overdue: true, priority: "standard" }))
      .toEqual({ text: `Replied ${formatAppointment(replied)}`, overdue: false });
  });
  it("shows the target while awaiting a first reply, marked overdue only when the server says so", () => {
    expect(firstReplyCell({ first_response_at: null, response_due_at: due, overdue: true, priority: "standard" }))
      .toEqual({ text: `Due ${formatAppointment(due)} · overdue`, overdue: true });
    expect(firstReplyCell({ first_response_at: null, response_due_at: due, overdue: false, priority: "standard" }))
      .toEqual({ text: `Due ${formatAppointment(due)}`, overdue: false });
  });
  it("keeps the same-day marker and handles a missing target or an unparsable time", () => {
    expect(firstReplyCell({ first_response_at: null, response_due_at: due, overdue: true, priority: "same_day" }).text)
      .toBe(`Due ${formatAppointment(due)} · overdue · same-day`);
    expect(firstReplyCell({ first_response_at: replied, response_due_at: due, overdue: false, priority: "same_day" }).text)
      .toBe(`Replied ${formatAppointment(replied)} · same-day`);
    expect(firstReplyCell({ first_response_at: null, response_due_at: null, overdue: false, priority: "standard" })).toEqual({ text: "—", overdue: false });
    expect(firstReplyCell({ first_response_at: "not a time", response_due_at: due, overdue: false, priority: "standard" }).text).toBe("Replied not a time");
  });
  it("never says read, delivered or seen", () => {
    for (const overdue of [true, false]) for (const first of [replied, null]) {
      expect(firstReplyCell({ first_response_at: first, response_due_at: due, overdue, priority: "standard" }).text).not.toMatch(/read|deliver|seen/i);
    }
  });
});

describe("refusals", () => {
  it("maps stale, permission and validation refusals and hides unknown errors", () => {
    expect(describeSupportError({ code: "40001", message: "x" })).toMatch(/Reload/);
    expect(describeSupportError({ code: "42501", message: "internal detail" })).not.toMatch(/internal detail/);
    expect(describeSupportError({ code: "22023", message: "Add a subject of up to 160 characters" })).toBe("Add a subject of up to 160 characters");
    expect(describeSupportError(new Error("socket hang up"))).toMatch(/didn't go through/);
  });
});

// Phase 7 C2a (TRACE-162, A-7; Codex Q-3/Q-4 and condition 4): the admin reply result reports what
// this attempt saved and created, never delivery or reading.
describe("admin reply result wording", () => {
  it("states what this attempt created", () => {
    expect(replyResultText({ message_id: "m", replayed: false, participant_notification_created: true }))
      .toBe("Reply saved. An in-app notification was created for the requester.");
    expect(replyResultText({ message_id: "m", replayed: false, participant_notification_created: false }))
      .toBe("Reply saved. No in-app notification was created, because no participant can open this request.");
  });

  it("checks replayed first, whatever the notification value", () => {
    const replayed = "This reply was already saved by an earlier attempt. This attempt created no notification.";
    expect(replyResultText({ message_id: "m", replayed: true, participant_notification_created: false })).toBe(replayed);
    expect(replyResultText({ message_id: "m", replayed: true, participant_notification_created: true })).toBe(replayed);
    expect(replyResultText({ message_id: "m", replayed: true })).toBe(replayed);
  });

  it("is neutral when the key is absent or not a boolean", () => {
    for (const result of [{ message_id: "m", replayed: false }, { replayed: false, participant_notification_created: "true" },
      { participant_notification_created: 1 }, null, undefined, "x", [], {}]) {
      expect(replyResultText(result)).toBe("Reply saved.");
    }
  });

  it("never claims sending, delivery or reading", () => {
    for (const text of [...Object.values(REPLY_RESULT), MESSAGE_HELP]) {
      expect(text).not.toMatch(/\b(sent|send|delivered|emailed|email|seen|read)\b/i);
    }
    expect(MESSAGE_HELP).toBe("A reply is visible to a participant who can open this request. An internal note is visible to operations only.");
  });
});
