// Phase 7 O2 (TRACE-162): operator alerts for the project owner (DEC-2026-071, DEC-2026-072).
// Parsers, wording, destinations, outcome classification and the acknowledgement key rule for
// /admin/alerts. The database contract is migration 20261207001000 and SQL 137.
//
// The parsers are strict on purpose: an unknown rule, a missing field or an extra key makes the
// answer unreadable, so content the page was not reviewed to show (a payload, an error text, a
// current money status) is never rendered. A non-recipient's status must have exactly its two keys.

import { observationDestination } from "@/lib/slaObservations";

export const ALERT_RULES = ["T-5", "T-8", "WH-REPEATED", "WH-DEAD-LETTER", "TEST"] as const;
export type AlertRule = (typeof ALERT_RULES)[number];
export const ALERT_STATES = ["open", "acknowledged", "all"] as const;
export type AlertState = (typeof ALERT_STATES)[number];
export const ALERT_PAGE_SIZE = 50;
export const WEBHOOK_CHECK_LIMIT = 200;

const SHAPE: Record<AlertRule, { source: string; queue: string; kind: string }> = {
  "T-5": { source: "sla_observation", queue: "fulfillment", kind: "confirmation_overdue" },
  "T-8": { source: "sla_observation", queue: "support", kind: "first_reply_overdue" },
  "WH-REPEATED": { source: "webhook_check", queue: "finance", kind: "webhook_repeated_failure" },
  "WH-DEAD-LETTER": { source: "webhook_check", queue: "finance", kind: "webhook_dead_letter" },
  TEST: { source: "test", queue: "none", kind: "test_alert" },
};

export const RULE_LABEL: Record<AlertRule, string> = {
  "T-5": "Completion confirmation overdue (T-5)",
  "T-8": "First response overdue (T-8)",
  "WH-REPEATED": "Repeated webhook failure",
  "WH-DEAD-LETTER": "Webhook dead letter",
  TEST: "Test alert (HQ-6)",
};

export const STATE_LABEL: Record<AlertState, string> = { open: "Open", acknowledged: "Acknowledged", all: "All" };

// Page wording. Logical expiry (hidden after 90 days) is kept apart from physical deletion (none in
// this release), and the limits on SLA re-alerting are stated (DEC-2026-072 E-3..E-6).
export const ADDRESS_STATEMENT = "Alerts are addressed to the project owner only. Other admins see no alert content or counts.";
export const ACK_STATEMENT = "Acknowledging records that you have seen an alert, and when. It doesn’t resolve anything: the item stays in its queue until it is handled there. Opening or refreshing this page records nothing.";
export const EXPIRY_STATEMENT = "Each alert is shown for 90 days from when it was created, acknowledged or not. After that it is hidden and can’t be acknowledged (logical expiry), but it is not deleted: deleting stored alerts needs a separately reviewed purge, which doesn’t exist yet.";
export const SLA_REALERT_STATEMENT = "A T-5 or T-8 alert is created when a manual SLA scan first records the item as overdue. An expired SLA alert doesn’t come back on its own: it can only alert again after its observation is purged and a later scan records the item again.";
export const WEBHOOK_STATEMENT = "Webhook alerts are created only by “Check webhook failures”; nothing checks automatically. A failed event alerts once it has failed at least twice; a dead-lettered event alerts at each new attempt count; an excluded event never alerts. A still-failing event can alert again after its alert expires, at the next check.";
export const AT_CHECK_STATEMENT = "Values are as at the check, not current. Current state is on Finance reconciliation (money authority required).";
export const SLA_ALERT_LINE = "T-5 and T-8 observations also create alerts for the project owner.";

export type AtCheck = { eventType: string; status: "failed" | "dead_letter"; attemptCount: number; receivedAt: string; checkedAt: string };
export type Acknowledgement = { acknowledgedAt: string; byYou: boolean };
export type Alert = {
  id: number; rule: AlertRule; source: string; queue: string; kind: string;
  subjectRef: string; subjectKind: string | null; requestId: string | null; dueAt: string | null;
  generation: number; createdAt: string; expiresAt: string | null;
  acknowledgement: Acknowledgement | null; atCheck: AtCheck | null;
};
export type AlertPage = { checkedAt: string; items: Alert[]; nextBeforeId: number | null };
export type AlertStatus =
  | { recipientConfigured: true; isRecipient: true; openCount: number }
  | { recipientConfigured: boolean; isRecipient: false };
export type AckResult = { alertId: number; acknowledgedAt: string; byYou: boolean; replayed: boolean; alreadyAcknowledged: boolean };
export type CheckResult = { evaluatedAt: string; listed: number; created: number; alreadyAlerted: number; overLimit: number; excluded: number };

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);
const isTime = (value: unknown): value is string => typeof value === "string" && !Number.isNaN(Date.parse(value));
const isCount = (value: unknown): value is number => typeof value === "number" && Number.isInteger(value) && value >= 0;
const exactKeys = (record: Record<string, unknown>, keys: readonly string[]) => {
  const own = Object.keys(record).sort();
  const want = [...keys].sort();
  return own.length === want.length && own.every((key, index) => key === want[index]);
};
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The status for any admin. Exactly two keys for a non-recipient, three for the recipient. */
export function parseStatus(data: unknown): AlertStatus | null {
  if (!isObject(data) || typeof data.recipient_configured !== "boolean" || typeof data.is_recipient !== "boolean") return null;
  if (data.is_recipient) {
    if (!exactKeys(data, ["recipient_configured", "is_recipient", "open_count"]) || data.recipient_configured !== true || !isCount(data.open_count)) return null;
    return { recipientConfigured: true, isRecipient: true, openCount: data.open_count };
  }
  if (!exactKeys(data, ["recipient_configured", "is_recipient"])) return null;
  return { recipientConfigured: data.recipient_configured, isRecipient: false };
}

const ITEM_KEYS = ["id", "rule", "source", "queue", "kind", "subject_ref", "subject_kind", "request_id", "due_at", "generation",
  "created_at", "expires_at", "acknowledgement", "at_check"] as const;

function parseAtCheck(value: unknown): AtCheck | null | undefined {
  if (value === null) return null;
  if (!isObject(value) || !exactKeys(value, ["event_type", "status", "attempt_count", "received_at", "checked_at"])) return undefined;
  if (typeof value.event_type !== "string" || !value.event_type || (value.status !== "failed" && value.status !== "dead_letter")
    || !isCount(value.attempt_count) || !isTime(value.received_at) || !isTime(value.checked_at)) return undefined;
  return { eventType: value.event_type, status: value.status, attemptCount: value.attempt_count, receivedAt: value.received_at, checkedAt: value.checked_at };
}

function parseAcknowledgement(value: unknown): Acknowledgement | null | undefined {
  if (value === null) return null;
  if (!isObject(value) || !exactKeys(value, ["acknowledged_at", "by_you"]) || !isTime(value.acknowledged_at) || typeof value.by_you !== "boolean") return undefined;
  return { acknowledgedAt: value.acknowledged_at, byYou: value.by_you };
}

export function parseAlert(value: unknown): Alert | null {
  if (!isObject(value) || !exactKeys(value, ITEM_KEYS)) return null;
  const rule = value.rule;
  if (typeof rule !== "string" || !(ALERT_RULES as readonly string[]).includes(rule)) return null;
  const shape = SHAPE[rule as AlertRule];
  if (value.source !== shape.source || value.queue !== shape.queue || value.kind !== shape.kind) return null;
  if (!isCount(value.id) || value.id < 1 || typeof value.subject_ref !== "string" || !value.subject_ref) return null;
  if (!isCount(value.generation) || value.generation < 1 || !isTime(value.created_at)) return null;
  if (value.expires_at !== null && !isTime(value.expires_at)) return null;
  if (value.subject_kind !== null && typeof value.subject_kind !== "string") return null;
  if (value.request_id !== null && (typeof value.request_id !== "string" || !UUID.test(value.request_id))) return null;
  if (value.due_at !== null && !isTime(value.due_at)) return null;
  const atCheck = parseAtCheck(value.at_check);
  const acknowledgement = parseAcknowledgement(value.acknowledgement);
  if (atCheck === undefined || acknowledgement === undefined) return null;
  const webhook = shape.source === "webhook_check";
  const sla = shape.source === "sla_observation";
  // Shape by source, as the table enforces: the snapshot only on webhook alerts; due_at only on SLA alerts.
  if (webhook !== (atCheck !== null) || sla !== (value.due_at !== null)) return null;
  if (rule === "WH-REPEATED" && atCheck && (atCheck.status !== "failed" || atCheck.attemptCount < 2)) return null;
  if (rule === "WH-DEAD-LETTER" && atCheck && atCheck.status !== "dead_letter") return null;
  if (!sla && value.subject_kind !== null) return null;
  return {
    id: value.id, rule: rule as AlertRule, source: shape.source, queue: shape.queue, kind: shape.kind,
    subjectRef: value.subject_ref, subjectKind: value.subject_kind as string | null, requestId: value.request_id as string | null,
    dueAt: value.due_at as string | null, generation: value.generation, createdAt: value.created_at, expiresAt: value.expires_at as string | null,
    acknowledgement, atCheck,
  };
}

export function parseAlertPage(data: unknown): AlertPage | null {
  if (!isObject(data) || !exactKeys(data, ["checked_at", "items", "next_before_id"]) || !isTime(data.checked_at) || !Array.isArray(data.items)) return null;
  if (data.next_before_id !== null && !isCount(data.next_before_id)) return null;
  const items: Alert[] = [];
  for (const raw of data.items) {
    const item = parseAlert(raw);
    if (!item) return null;
    items.push(item);
  }
  return { checkedAt: data.checked_at, items, nextBeforeId: data.next_before_id as number | null };
}

export function parseAckResult(data: unknown, alertId: number): AckResult | null {
  if (!isObject(data) || !exactKeys(data, ["alert_id", "state", "acknowledged_at", "by_you", "replayed", "already_acknowledged"])) return null;
  if (data.alert_id !== alertId || data.state !== "acknowledged" || !isTime(data.acknowledged_at) || typeof data.by_you !== "boolean"
    || typeof data.replayed !== "boolean" || typeof data.already_acknowledged !== "boolean") return null;
  return { alertId, acknowledgedAt: data.acknowledged_at, byYou: data.by_you, replayed: data.replayed, alreadyAcknowledged: data.already_acknowledged };
}

export function parseCheckResult(data: unknown): CheckResult | null {
  if (!isObject(data) || !exactKeys(data, ["evaluated_at", "listed", "created", "already_alerted", "over_limit", "excluded"])) return null;
  const { evaluated_at, listed, created, already_alerted, over_limit, excluded } = data;
  if (!isTime(evaluated_at) || !isCount(listed) || !isCount(created) || !isCount(already_alerted) || !isCount(over_limit) || !isCount(excluded)) return null;
  if (listed !== created + already_alerted + over_limit) return null;
  return { evaluatedAt: evaluated_at, listed, created, alreadyAlerted: already_alerted, overLimit: over_limit, excluded };
}

export type RpcError = { code: string; message: string };
export function readError(error: unknown): RpcError {
  const record = isObject(error) ? error : {};
  const message = typeof record.message === "string" && record.message.trim() ? record.message.trim() : "No answer was received";
  const code = typeof record.code === "string" || typeof record.code === "number" ? String(record.code).trim() : "";
  return { code, message };
}

/**
 * An acknowledgement's outcome when the call did not return a readable success. P0002: the alert is no
 * longer shown (expired or unknown); nothing was written. 42501, 22023, 55000 and the PostgREST codes
 * raised before the database is called are definite refusals that wrote nothing. Anything else (a
 * timeout, a lost or unreadable answer, a cancellation) is unknown: the acknowledgement may have been
 * recorded, so the page asks for a reload and keeps the key for a retry of the same alert only.
 */
export type AckFailure = { kind: "gone" | "refused" | "unknown"; code: string; message: string };
const DEFINITE_REFUSALS = new Set(["42501", "22023", "55000", "PGRST202", "PGRST301", "PGRST302"]);
export function classifyAckError(error: unknown): AckFailure {
  const { code, message } = readError(error);
  if (code === "P0002") return { kind: "gone", code, message };
  if (DEFINITE_REFUSALS.has(code)) return { kind: "refused", code, message };
  return { kind: "unknown", code, message };
}

/** The webhook check writes only through keyed inserts, so an unknown outcome is resolved by reloading. */
export function classifyCheckError(error: unknown): { kind: "refused" | "unknown"; code: string; message: string } {
  const { code, message } = readError(error);
  return DEFINITE_REFUSALS.has(code) ? { kind: "refused", code, message } : { kind: "unknown", code, message };
}

/**
 * The client key rule (design §3.5): one key per alert per acknowledgement intent. A retry of the same
 * alert after an unknown outcome reuses its key; a settled outcome (acknowledged, no longer shown,
 * refused) retires it, so the next intent gets a new key. A key is never used for another alert.
 */
export class AckKeys {
  private readonly keys = new Map<number, string>();
  private readonly used = new Set<string>();
  constructor(private readonly newKey: () => string = () => crypto.randomUUID()) {}
  keyFor(alertId: number): string {
    const existing = this.keys.get(alertId);
    if (existing) return existing;
    let key = this.newKey();
    while (this.used.has(key)) key = this.newKey();
    this.used.add(key);
    this.keys.set(alertId, key);
    return key;
  }
  pending(alertId: number): string | null { return this.keys.get(alertId) ?? null; }
  settle(alertId: number) { this.keys.delete(alertId); }
  clear() { this.keys.clear(); }
}

export function alertDestination(alert: Pick<Alert, "rule" | "requestId">): { href: string; label: string } | null {
  if (alert.rule === "T-5" || alert.rule === "T-8") return observationDestination({ rule: alert.rule, requestId: alert.requestId });
  if (alert.rule === "WH-REPEATED" || alert.rule === "WH-DEAD-LETTER") return { href: "/admin/finance", label: "Open Finance reconciliation (money authority required)" };
  return null;
}

export const TICKET_KIND_LABEL: Record<string, string> = { general: "General ticket", dispute: "Dispute", dispute_appeal: "Dispute appeal" };

export function subjectText(alert: Alert): string {
  if (alert.rule === "T-5") return `Service request ${alert.subjectRef}`;
  if (alert.rule === "T-8") return `${TICKET_KIND_LABEL[alert.subjectKind ?? ""] ?? "Support ticket"} ${alert.subjectRef}`;
  if (alert.rule === "TEST") return "Synthetic test alert. No business item.";
  return `Stripe event ${alert.subjectRef}`;
}

export function formatAlertTime(value: string): string {
  return new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeStyle: "short", timeZone: "America/New_York" }).format(new Date(value)) + " ET";
}

export function checkResultText(result: CheckResult): string {
  const n = (count: number, one: string, many = `${one}s`) => `${count} ${count === 1 ? one : many}`;
  const parts = [`${n(result.listed, "failing event")} found`, `${n(result.created, "new alert")}`, `${result.alreadyAlerted} already alerted`];
  if (result.overLimit > 0) parts.push(`${result.overLimit} left for the next check by the limit of ${WEBHOOK_CHECK_LIMIT}`);
  if (result.excluded > 0) parts.push(`${n(result.excluded, "reviewed exclusion")} not alerted`);
  return `${parts.join(", ")}.`;
}

const sentence = (message: string) => message.replace(/[.\s]+$/, "");

/** Shown under the open count when the read after an acknowledgement failed. */
export const COUNT_STALE_STATEMENT = "The count couldn’t be read again after the acknowledgement, so it may be out of date. Refresh to update it.";

/**
 * A settled acknowledgement as its row says it. `afterUnknown`: an earlier attempt with the same key had
 * an unknown outcome, so "nothing was recorded" can only be said of this retry, never of that attempt.
 */
export type AckOutcome =
  | { phase: "done"; result: Pick<AckResult, "replayed" | "alreadyAcknowledged"> }
  | { phase: "gone"; afterUnknown: boolean }
  | { phase: "refused"; message: string; afterUnknown: boolean }
  | { phase: "unknown"; message: string };
export function ackOutcomeText(ack: AckOutcome): { title: string | null; lines: string[] } {
  if (ack.phase === "done") {
    return { title: null, lines: [ack.result.alreadyAcknowledged ? "This alert was already acknowledged. Nothing new was recorded."
      : ack.result.replayed ? "Your earlier acknowledgement was recorded. Nothing new was recorded." : "Acknowledged. The item itself is unchanged and stays in its queue."] };
  }
  if (ack.phase === "gone") {
    return { title: null, lines: [ack.afterUnknown
      ? "This alert is no longer shown (it expired or doesn’t exist), so this retry recorded nothing. Your earlier attempt may still have been recorded before then. This page can’t confirm it: alerts that are no longer shown aren’t listed."
      : "This alert is no longer shown (it expired or doesn’t exist). Nothing was recorded. Reload to see the current list."] };
  }
  if (ack.phase === "refused") {
    return { title: null, lines: [ack.afterUnknown
      ? `${sentence(ack.message)}. This retry recorded nothing. Your earlier attempt may still have been recorded: reload the list to see.`
      : `${sentence(ack.message)}. Nothing was recorded.`] };
  }
  return { title: "We couldn’t confirm the acknowledgement",
    lines: [`${sentence(ack.message)}. It may have been recorded. Reload the list to see, or try again: a retry of this alert uses the same key and can’t record it twice.`] };
}

/** A settled webhook check. The list is called reloaded only after a list read issued after the answer succeeds. */
export type CheckOutcome =
  | { phase: "done"; result: CheckResult; reload: "pending" | "done" | "failed" }
  | { phase: "refused"; message: string }
  | { phase: "unknown"; message: string; reload: "pending" | "done" | "failed" };
export function checkOutcomeText(check: CheckOutcome): { title: string; lines: string[] } {
  if (check.phase === "refused") return { title: "The webhook check was refused", lines: [`${sentence(check.message)}. Nothing was written.`] };
  if (check.phase === "done") {
    return { title: "Webhook check complete", lines: [`${checkResultText(check.result)} Checked at ${formatAlertTime(check.result.evaluatedAt)}.`,
      check.reload === "done" ? "The list below was reloaded after the check."
        : check.reload === "failed" ? "The list couldn’t be reloaded after the check, so new alerts may be missing from it. Try loading it again."
          : "Reloading the list…"] };
  }
  return { title: "We couldn’t confirm the webhook check", lines: [
    `${sentence(check.message)}. Its alerts may have been recorded. Running the check again is a new check and never duplicates an alert.`,
    check.reload === "done" ? "The list below was reloaded after the check; it is the record."
      : check.reload === "failed" ? "The list couldn’t be reloaded after the check, so what the check recorded isn’t shown. Try loading it again."
        : "Reloading the list to see what was recorded…"] };
}

/** Dispatched on window after an acknowledgement or check, so the sidebar badge re-reads the status. */
export const ALERTS_CHANGED_EVENT = "mercurius:operator-alerts-changed";
