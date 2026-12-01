import { formatAppointment } from "@/lib/appointments";

// TRACE-133: support requests, service disputes and their reads. The server decides every state,
// participant and money fact; these helpers only describe them. Resolution, refund authorization,
// refund movement and payout are separate facts and are never merged into one "status".

export type TicketStatus = "open" | "in-progress" | "resolved" | "closed";
export type TicketKind = "general" | "dispute" | "dispute_appeal" | "review_appeal" | "schedule_exception" | "plan_stop_request" | string;
export type TicketMessage = {
  id: string; role: "requester" | "operations"; visibility: "participant" | "internal";
  body: string; at: string; mine: boolean; author?: string | null;
};
export type TicketHistory = { action: "opened" | "status" | "assigned" | "next_action"; from: string | null; to: string | null; reason: string | null; version: number; at: string; by: string | null };
export type SupportTicket = {
  ticket_id: string; ticket_number: string; subject: string; description: string; kind: TicketKind;
  status: TicketStatus; created_at: string; updated_at: string; closed_at: string | null;
  response_due_at: string | null; priority: "standard" | "same_day"; version: number;
  job: { id: string; service_type: string; status: string } | null;
  can_reply: boolean; messages: TicketMessage[];
  // Operations view only. first_response_at: the earliest operations reply visible to participants
  // (a recorded reply, not proof it was read); overdue: open, no such reply, past the target (7.5D).
  requester?: { user_id: string; name: string | null; role: "homeowner" | "provider" };
  opened_by?: string | null; next_action?: string; assigned_to?: string | null; assignee?: string | null;
  first_response_at?: string | null; overdue?: boolean; history?: TicketHistory[];
  dispute?: { dispute_id: string; status: DisputeStatus; resolution_version: number } | null;
  review_appeal?: { review_id: string; moderation_state: string; decided: boolean } | null;
};
export type QueueItem = {
  ticket_id: string; ticket_number: string; subject: string; kind: TicketKind; status: TicketStatus;
  priority: "standard" | "same_day"; created_at: string; updated_at: string; response_due_at: string | null;
  first_response_at?: string | null; overdue: boolean; next_action: string; queue_owner: string; version: number; assigned_to: string | null;
  assignee: string | null; requester: string | null; job_id: string | null; dispute_status: DisputeStatus | null;
  decision_recorded: boolean | null; messages: number;
};
export type SupportQueue = {
  checked_at: string; counts: { open: number; overdue: number; same_day: number; unassigned: number };
  operators: { user_id: string; name: string }[]; items: QueueItem[];
};

// DEC-2026-054 item 1 (approved by DEC-2026-060 D-6b): what the issue is about, for reporting only.
export const DISPUTE_REASON_CATEGORIES = [
  { value: "work_not_done", label: "Work wasn't done" },
  { value: "not_as_agreed", label: "Work wasn't what was agreed" },
  { value: "quality", label: "Quality of the work" },
  { value: "damage", label: "Damage to my home or property" },
  { value: "no_show", label: "Provider didn't show up" },
  { value: "other", label: "Something else" },
] as const;
export type DisputeReasonCategory = (typeof DISPUTE_REASON_CATEGORIES)[number]["value"];
export function disputeReasonCategoryLabel(value: string | null | undefined) {
  return DISPUTE_REASON_CATEGORIES.find((category) => category.value === value)?.label ?? null;
}

export type DisputeStatus = "open" | "vendor_contacted" | "resolved" | "escalated";
export type DisputeViewer = "homeowner" | "provider" | "operations";
export type DisputeDecision = { action: "decided" | "appealed"; from: DisputeStatus; to: DisputeStatus; version: number; notes: string | null; at: string; by: string };
export type DisputeSubmission = { id: string; role: "homeowner" | "provider"; statement: string | null; photo_path: string | null; mine: boolean; at: string };
export type Dispute = {
  dispute_id: string; status: DisputeStatus; raised_at: string; reason: string | null; reason_category?: DisputeReasonCategory | null;
  completion_at: string | null; window_ends_at: string | null; resolution_version: number;
  resolution_notes: string | null; resolved_at: string | null; ticket_number: string | null;
  decisions: DisputeDecision[]; appeals: { resolution_version: number; reason: string; at: string; ticket_number: string | null; ticket_status: TicketStatus | null }[];
  can_appeal: boolean; can_submit: boolean; submissions: DisputeSubmission[];
};
export type RefundState = {
  payment_record: boolean; authorization: "none" | "authorized"; authorized?: number;
  movement: "none" | "not_sent" | "in_flight" | "unknown" | "failed" | "settled" | "partly_settled";
};
export type PayoutHoldState = { state: string; blocker?: string | null };
export type DisputeDetail = {
  job_id: string; viewer: DisputeViewer; status: string; checked_at: string; vendor_completed_at: string | null;
  disputes: Dispute[]; refund: RefundState | null; payout: PayoutHoldState | null;
};

export const ticketStatusLabel: Record<TicketStatus, string> = {
  open: "Open", "in-progress": "In progress", resolved: "Resolved", closed: "Closed",
};

export function ticketKindLabel(kind: TicketKind) {
  return ({
    general: "Support request", dispute: "Service dispute", dispute_appeal: "Dispute appeal", review_appeal: "Review appeal",
    schedule_exception: "Service exception", plan_stop_request: "Plan stop request",
  } as Record<string, string>)[kind] ?? "Support request";
}

export const disputeStatusLabel: Record<DisputeStatus, string> = {
  open: "Open", vendor_contacted: "Mercurius is following up", resolved: "Decision recorded", escalated: "Appeal under review",
};

// A ticket of these kinds follows another record's decision; the queue can't close it directly.
export function ticketFollowsDecision(item: Pick<QueueItem, "kind" | "decision_recorded">) {
  if (item.kind === "dispute" || item.kind === "dispute_appeal") return "Closes with the dispute decision";
  if (item.kind === "review_appeal" && item.decision_recorded === false) return "Decide the review appeal first";
  return null;
}

export function responseDueText(ticket: Pick<SupportTicket, "status" | "response_due_at" | "priority">) {
  if (ticket.status === "resolved" || ticket.status === "closed" || !ticket.response_due_at) return null;
  const when = formatAppointment(ticket.response_due_at);
  return ticket.priority === "same_day" ? `Same-day priority · response by ${when}` : `Response expected by ${when}`;
}

// Operations queue, "First reply" column (Phase 7.5D, TRACE-159, DF-3). The server decides both facts:
// first_response_at is the earliest operations reply visible to participants, and overdue means open,
// no such reply, past the original target. A reply is shown as recorded, never as read or delivered.
export function firstReplyCell(item: Pick<QueueItem, "first_response_at" | "response_due_at" | "overdue" | "priority">) {
  const sameDay = item.priority === "same_day" ? " · same-day" : "";
  const when = (value: string) => formatAppointment(value) ?? value;
  if (item.first_response_at) return { text: `Replied ${when(item.first_response_at)}${sameDay}`, overdue: false };
  if (!item.response_due_at) return { text: `—${sameDay}`, overdue: false };
  return { text: `Due ${when(item.response_due_at)}${item.overdue ? " · overdue" : ""}${sameDay}`, overdue: item.overdue };
}

// Separate money facts in plain words. A decision is not a refund, an authorization is not money
// moved, and a payout hold belongs to the provider.
export function refundText(refund: RefundState | null | undefined) {
  if (!refund) return null;
  if (!refund.payment_record) return "No payment on record for this service.";
  if (refund.authorization === "none") return "No refund has been authorized.";
  return ({
    none: "A refund is authorized; no money has moved yet.",
    not_sent: "A refund is authorized and not yet sent.",
    in_flight: "A refund is authorized and on its way.",
    unknown: "A refund is authorized; its outcome is being confirmed.",
    failed: "A refund attempt failed; Mercurius is following up.",
    settled: "The authorized refund has been sent.",
    partly_settled: "Part of the authorized refund has been sent.",
  })[refund.movement];
}

export function payoutText(payout: PayoutHoldState | null | undefined) {
  if (!payout) return null;
  return ({
    dispute_hold: "Payout is held while this dispute or its appeal is open.",
    no_payment_record: "No payment on record for this service yet.",
    awaiting_confirmation: "Payout waits for the homeowner's confirmation.",
    confirmation_window: "Payout becomes eligible 48 hours after confirmation.",
    payment_incomplete: "Payout waits for the full payment.",
    onboarding: "Payout waits for your payout details.",
    eligible: "Eligible; paid in a weekly transfer Mercurius prepares.",
    paid: "Paid.",
    nothing_payable: "Nothing is payable for this service.",
    unavailable: "Payout status is unavailable right now.",
    held: "Payout is on hold.",
  } as Record<string, string>)[payout.state] ?? "Payout is on hold.";
}

export function newRequestKey() {
  return crypto.randomUUID();
}

// Server refusals in words a person can act on. Unknown errors keep a generic, safe message.
export function describeSupportError(error: unknown): string {
  const raw = error && typeof error === "object" ? error as { code?: string; message?: string } : {};
  if (raw.code === "40001") return "This changed since you opened it. Reload to see the latest, then try again.";
  if (raw.code === "42501") return "You don't have access to this. If you think that's wrong, contact Mercurius.";
  if (raw.code === "22023" && raw.message) return raw.message;
  return "That didn't go through. Check your connection and try again.";
}

// Phase 7 C2a (TRACE-162, A-7): what the admin screen says after "Send reply". It reports only what
// this attempt saved and created, never delivery or reading. `replayed` is checked first: a replay
// created nothing, whatever else it carries. Only a non-replayed result's
// participant_notification_created is interpreted; when the key is absent (an older database), the
// neutral "Reply saved." makes no claim about notifications.
export const REPLY_RESULT = {
  notified: "Reply saved. An in-app notification was created for the requester.",
  notNotified: "Reply saved. No in-app notification was created, because no participant can open this request.",
  replayed: "This reply was already saved by an earlier attempt. This attempt created no notification.",
  neutral: "Reply saved.",
} as const;
export const MESSAGE_HELP = "A reply is visible to a participant who can open this request. An internal note is visible to operations only.";

export function replyResultText(result: unknown): string {
  const value = result && typeof result === "object" && !Array.isArray(result) ? result as Record<string, unknown> : {};
  if (value.replayed === true) return REPLY_RESULT.replayed;
  if (value.participant_notification_created === true) return REPLY_RESULT.notified;
  if (value.participant_notification_created === false) return REPLY_RESULT.notNotified;
  return REPLY_RESULT.neutral;
}
