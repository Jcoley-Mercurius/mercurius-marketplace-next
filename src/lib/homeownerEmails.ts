import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { outcomeState } from "@/lib/applicationNotifications";
import { getBrowserEnvironment } from "@/lib/env/browser";
import { sendNotificationEmail, type NotificationResult } from "@/lib/ownerNotifications";
import {
  createCorrelationId,
  logOperationalEvent,
  type OperationalRoute,
} from "@/lib/observability/operationalLog";

// TRACE-179 (DEC-2026-090 item 2): service emails to homeowners. The first is "your plan is
// ready", queued by the database in the same transaction as the in-app notice (TRACE-178).
//
// The database owns the outbox, the retry rules and the recipient lookup (migration
// 20261223001000). This module claims one notice at a time, sends it and records the result:
// the same claim/record pattern as the price-approval notice (draftEmailNotices.ts).
//
// Transactional only (CFG-014 keeps marketing consent separate): each email reports one recorded
// event on the homeowner's own request and offers nothing.

export type HomeownerEmailKind =
  | "plan_ready"
  | "completion_confirm"
  | "provider_confirmed"
  | "quote_ready"
  | "service_cancelled"
  | "provider_withdrew"
  | "no_provider"
  | "provider_choice"
  | "provider_offer"
  | "appointment_set"
  | "provider_work_confirmed"
  | "provider_job_cancelled"
  | "replacement_proposed"
  | "support_reply"
  | "provider_support_reply"
  | "dispute_update"
  | "time_proposed"
  | "service_problem"
  | "dispute_received"
  | "provider_appointment_set"
  | "provider_time_answered"
  | "provider_replacement_answered";

type Claim =
  | { claimed: true; claim_id: string; attempt: number; notice_id: string; kind: string; recipient: string }
  | { claimed: false; state: string };

export type HomeownerEmailTrace = { route: OperationalRoute; correlationId: string };

export type HomeownerEmailRun = {
  /** Notices the database offered for this run. */
  offered: number;
  sent: number;
  failed: number;
  unknown: number;
  /** Claimed and attempted, but the result could not be saved. */
  unrecorded: number;
  /** Not attempted: no longer true, no address, or taken by another run. */
  notSent: number;
};

const DEFAULT_SITE_URL = "https://mercuriusmarketplace.com";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
export const HOMEOWNER_EMAIL_BATCH = 20;
/**
 * TRACE-184 (DEC-2026-095): how long a run waits before its one further try. The database offers
 * a refused email again at once and an unknown result after 30 seconds (migration 20261227001000),
 * so 40 seconds covers both and fits the route's 60-second limit.
 */
export const HOMEOWNER_EMAIL_RETRY_WAIT_MS = 40_000;
/** A run that started longer ago than this does not wait: the further try would not fit. */
export const HOMEOWNER_EMAIL_RETRY_LATEST_START_MS = 10_000;

/**
 * Fixed wording per kind. Like the in-app notice it names no provider, service, amount or time,
 * and it says the dashboard has the current status: an email can be read at any age.
 */
export function homeownerEmailMessage(kind: string, siteUrl: string): { subject: string; text: string } | null {
  const base = siteUrl.replace(/\/+$/, "");
  const footer = [
    `You are receiving this because you have a service request with Mercurius. Replies to this email are not read; for help, open ${base}/support`,
    "",
    "Mercurius Marketplace",
  ];
  // TRACE-182 (DEC-2026-093). Says what the in-app notice N-FUL-02 says, including that silence
  // does not confirm (MPS §6.4) and the 72-hour review (DEC-2026-006). It names no payout.
  if (kind === "completion_confirm") {
    return {
      subject: "Please confirm your completed Mercurius service",
      text: [
        "Hello,",
        "",
        "Your provider marked one of your services complete. Please confirm it, or report an issue, from your dashboard.",
        "",
        `Open your dashboard: ${base}/dashboard`,
        "",
        "If you do not respond within 72 hours, Mercurius will review the job. Silence does not confirm completion.",
        "",
        "Services can change after an email is sent. Your dashboard always shows the current status.",
        "",
        ...footer,
      ].join("\n"),
    };
  }
  // TRACE-186 (DEC-2026-096). One email when a request is scheduled with a provider. It does not
  // say an appointment exists: none may be recorded yet (the N-REQ-03 copy conflict).
  if (kind === "provider_confirmed") {
    return {
      subject: "A provider confirmed your Mercurius service",
      text: [
        "Hello,",
        "",
        "A provider has confirmed one of your Mercurius service requests.",
        "",
        `Open your dashboard to see the details and what happens next: ${base}/dashboard`,
        "",
        "Services can change after an email is sent. Your dashboard always shows the current status.",
        "",
        ...footer,
      ].join("\n"),
    };
  }
  // TRACE-186. One email per quote that needs an answer. It says "review", not "approve": a
  // quote cannot be approved while tax is pending (N-QTE-03, N-QTE-08), and the dashboard says so.
  if (kind === "quote_ready") {
    return {
      subject: "A quote is ready for you to review",
      text: [
        "Hello,",
        "",
        "A quote for one of your Mercurius service requests is ready for you to review.",
        "",
        `Open your dashboard to see it: ${base}/dashboard`,
        "",
        "A quote is not a payment. Quotes can change or expire after an email is sent. Your dashboard always shows the current status.",
        "",
        ...footer,
      ].join("\n"),
    };
  }
  // TRACE-186. One email per cancellation, whoever cancelled. It states no refund or fee outcome:
  // that is decided and shown per cancellation (CFG-006), not by a fixed sentence.
  if (kind === "service_cancelled") {
    return {
      subject: "Your Mercurius service was cancelled",
      text: [
        "Hello,",
        "",
        "One of your Mercurius service requests was cancelled.",
        "",
        `Open your dashboard to see the details: ${base}/dashboard`,
        "",
        `If you did not expect this, contact support: ${base}/support`,
        "",
        "Your dashboard always shows the current status.",
        "",
        ...footer,
      ].join("\n"),
    };
  }
  // TRACE-188 (DEC-2026-097). One email per recorded provider withdrawal. It promises neither a
  // replacement nor a refund: which follows is decided per case (CFG-007, DEC-2026-053 E5/E7).
  if (kind === "provider_withdrew") {
    return {
      subject: "An update on your Mercurius service provider",
      text: [
        "Hello,",
        "",
        "The provider for one of your Mercurius services is no longer assigned to it.",
        "",
        `Mercurius is arranging what happens next. Open your dashboard to see the current status: ${base}/dashboard`,
        "",
        `If you have questions, contact support: ${base}/support`,
        "",
        "Services can change after an email is sent. Your dashboard always shows the current status.",
        "",
        ...footer,
      ].join("\n"),
    };
  }
  // TRACE-191 (DEC-2026-100). One email when the matcher records that no eligible provider
  // accepted the request. CFG-009: the honest unavailable outcome, with no claim that a search
  // continues. It says nothing about payment: a request can reach this state after a withdrawal.
  if (kind === "no_provider") {
    return {
      subject: "Your Mercurius request is not available yet in your area",
      text: [
        "Hello,",
        "",
        "No eligible provider accepted one of your Mercurius service requests, so it is not available yet in your area. Nothing is scheduled for it.",
        "",
        `Open your dashboard to see its current status or to cancel the request: ${base}/dashboard`,
        "",
        `If you have questions, contact support: ${base}/support`,
        "",
        "Requests can change after an email is sent. Your dashboard always shows the current status.",
        "",
        ...footer,
      ].join("\n"),
    };
  }
  // TRACE-192 (DEC-2026-101). One email when the matcher records that the homeowner's preferred
  // provider can't take the request and other eligible providers need the homeowner's consent
  // (MPS 6.2). It names no provider and promises no provider, time or price.
  if (kind === "provider_choice") {
    return {
      subject: "Your choice is needed on a Mercurius request",
      text: [
        "Hello,",
        "",
        "Your preferred provider can't take one of your Mercurius service requests. It will not be offered to another provider without your consent, and nothing is scheduled for it.",
        "",
        `Open your dashboard to allow other eligible providers or to cancel the request: ${base}/dashboard`,
        "",
        `If you have questions, contact support: ${base}/support`,
        "",
        "Requests can change after an email is sent. Your dashboard always shows the current status.",
        "",
        ...footer,
      ].join("\n"),
    };
  }
  // TRACE-193 (DEC-2026-102). The one email to a provider: an exclusive offer was made to them
  // (N-REQ-01). It names no homeowner, address, service or amount, and gives no clock time: the
  // offer's own deadline is on the jobs page. Its footer is the provider's, not the homeowner's.
  if (kind === "provider_offer") {
    return {
      subject: "You have a new job offer on Mercurius",
      text: [
        "Hello,",
        "",
        "Mercurius offered you a job. The offer is yours alone until its response deadline, which is up to four hours after it was made.",
        "",
        `Open your jobs to review it and accept or decline: ${base}/vendor/jobs`,
        "",
        "Offers can close or change after an email is sent. Your jobs page always shows whether this one is still open.",
        "",
        `You are receiving this because you are a provider on Mercurius. Replies to this email are not read; for help, open ${base}/vendor/support`,
        "",
        "Mercurius Marketplace",
      ].join("\n"),
    };
  }
  // TRACE-194 (DEC-2026-103). One email when an operator records or changes the appointment
  // (N-APT-01). It gives no date or time (DEC-2026-076): an appointment can change before the email
  // is read, and the dashboard shows the current one.
  if (kind === "appointment_set") {
    return {
      subject: "Your Mercurius appointment is set",
      text: [
        "Hello,",
        "",
        "An appointment has been set or changed for one of your Mercurius services.",
        "",
        `Open your dashboard to see the date and time: ${base}/dashboard`,
        "",
        "Appointments can change after an email is sent. Your dashboard always shows the current appointment.",
        "",
        ...footer,
      ].join("\n"),
    };
  }
  const providerFooter = [
    `You are receiving this because you are a provider on Mercurius. Replies to this email are not read; for help, open ${base}/vendor/support`,
    "",
    "Mercurius Marketplace",
  ];
  // TRACE-194. To the provider when the homeowner confirms the work (N-FUL-03). Like the in-app
  // notice it says payout is handled separately; it names no amount, date or payout promise.
  if (kind === "provider_work_confirmed") {
    return {
      subject: "A homeowner confirmed your completed job",
      text: [
        "Hello,",
        "",
        "The homeowner confirmed that one of your Mercurius jobs is complete.",
        "",
        `Open your earnings to see where it stands: ${base}/vendor/earnings`,
        "",
        "Payout is handled separately. Jobs can change after an email is sent, for example if an issue is reported. Your earnings page always shows the current status.",
        "",
        ...providerFooter,
      ].join("\n"),
    };
  }
  // TRACE-194. To the provider when a job they had accepted is cancelled (N-CXL-01). It names no
  // homeowner, service, reason or amount.
  if (kind === "provider_job_cancelled") {
    return {
      subject: "A Mercurius job you accepted was cancelled",
      text: [
        "Hello,",
        "",
        "A job you accepted on Mercurius has been cancelled.",
        "",
        `Open your jobs to see which one: ${base}/vendor/jobs`,
        "",
        "Your jobs page always shows your current jobs.",
        "",
        ...providerFooter,
      ].join("\n"),
    };
  }
  // TRACE-195 (DEC-2026-104). One email when an operator proposes a replacement provider and time
  // (N-CXL-04). Like the in-app notice it says nothing is scheduled until the homeowner accepts; it
  // names no provider and gives no time.
  if (kind === "replacement_proposed") {
    return {
      subject: "Please review your replacement provider",
      text: [
        "Hello,",
        "",
        "Mercurius has proposed a replacement provider and an appointment time for one of your services. Nothing is scheduled until you accept.",
        "",
        `Open your dashboard to accept or decline: ${base}/dashboard`,
        "",
        "Proposals can change after an email is sent. Your dashboard always shows the current one.",
        "",
        ...footer,
      ].join("\n"),
    };
  }
  // TRACE-195. One email when Mercurius replies on a support request (N-SUP-03). It quotes neither
  // the reply nor the request, and names no ticket.
  if (kind === "support_reply" || kind === "provider_support_reply") {
    const provider = kind === "provider_support_reply";
    return {
      subject: "Mercurius replied to your support request",
      text: [
        "Hello,",
        "",
        "Mercurius has replied to one of your support requests.",
        "",
        `Open Support to read the reply and answer: ${base}${provider ? "/vendor/support" : "/support"}`,
        "",
        provider
          ? `You are receiving this because you contacted Mercurius support. Replies to this email are not read; for help, open ${base}/vendor/support`
          : `You are receiving this because you contacted Mercurius support. Replies to this email are not read; to answer, open ${base}/support`,
        "",
        "Mercurius Marketplace",
      ].join("\n"),
    };
  }
  // TRACE-195. One email when an operator updates or decides a dispute (N-FUL-10). It does not say
  // which, and carries no notes, outcome or amount: those are shown with the service.
  if (kind === "dispute_update") {
    return {
      subject: "There is an update on your Mercurius dispute",
      text: [
        "Hello,",
        "",
        "Mercurius has recorded an update or a decision on a dispute you raised.",
        "",
        `Open your dashboard to read it with the service: ${base}/dashboard`,
        "",
        "Disputes can change after an email is sent. Your dashboard always shows the current status.",
        "",
        ...footer,
      ].join("\n"),
    };
  }
  // TRACE-204 (DEC-2026-107). One email when a provider's proposed new time is recorded (N-APT-02).
  // It gives neither time and none of the provider's words; it says the appointment does not change
  // unless the homeowner accepts (DEC-2026-053 E3).
  if (kind === "time_proposed") {
    return {
      subject: "Your provider proposed a new appointment time",
      text: [
        "Hello,",
        "",
        "Your provider has proposed a different appointment time for one of your Mercurius services. Your appointment does not change unless you accept.",
        "",
        `Open your dashboard to accept or decline: ${base}/dashboard`,
        "",
        "Requests can change after an email is sent. Your dashboard always shows the current appointment.",
        "",
        ...footer,
      ].join("\n"),
    };
  }
  // TRACE-204. One email when a no-show, an unfinished or partly finished job, or the homeowner
  // being unavailable is recorded (N-FUL-07). It does not say which, carries nobody's reason
  // (G3-05), and states no fee or refund: consequences are decided per case (DEC-2026-053 E9).
  if (kind === "service_problem") {
    return {
      subject: "A problem was recorded on your Mercurius service",
      text: [
        "Hello,",
        "",
        "A problem was recorded on one of your Mercurius services, for example a missed appointment or work that could not be finished. Mercurius is reviewing it.",
        "",
        `Open your dashboard to see the service: ${base}/dashboard`,
        "",
        `If you have questions, contact support: ${base}/support`,
        "",
        "Services can change after an email is sent. Your dashboard always shows the current status.",
        "",
        ...footer,
      ].join("\n"),
    };
  }
  // TRACE-204. One acknowledgement when the homeowner raises a dispute (N-FUL-09). Like the in-app
  // notice it says Mercurius will review the evidence; it promises no outcome, date or amount.
  if (kind === "dispute_received") {
    return {
      subject: "We received your Mercurius dispute",
      text: [
        "Hello,",
        "",
        "Mercurius has received the dispute you raised on one of your services and will review the evidence.",
        "",
        `Open your dashboard to see it with the service: ${base}/dashboard`,
        "",
        "Your dashboard always shows the dispute's current status.",
        "",
        ...footer,
      ].join("\n"),
    };
  }
  // TRACE-204. To the assigned provider when an operator records or changes the appointment
  // (N-APT-01). Like the homeowner's, it gives no date or time.
  if (kind === "provider_appointment_set") {
    return {
      subject: "An appointment is set for your Mercurius job",
      text: [
        "Hello,",
        "",
        "An appointment has been set or changed for one of your Mercurius jobs.",
        "",
        `Open your jobs to see the date and time: ${base}/vendor/jobs`,
        "",
        "Appointments can change after an email is sent. Your jobs page always shows the current appointment.",
        "",
        ...providerFooter,
      ].join("\n"),
    };
  }
  // TRACE-204. To the provider when the homeowner answers their proposed time (N-APT-03). It does
  // not say which answer: the notice has it. Like the notice, it says the appointment changes only
  // when Mercurius records it.
  if (kind === "provider_time_answered") {
    return {
      subject: "The homeowner answered your proposed time",
      text: [
        "Hello,",
        "",
        "The homeowner has answered the new time you proposed for one of your Mercurius jobs.",
        "",
        `Open your notifications to see their answer: ${base}/vendor/notifications`,
        "",
        "The appointment changes only when Mercurius records it. Your jobs page always shows the current appointment.",
        "",
        ...providerFooter,
      ].join("\n"),
    };
  }
  // TRACE-204. To the provider who accepted a replacement job, when the homeowner accepts or
  // declines it (N-CXL-05). It does not say which: the notice has it, and the jobs page shows
  // whether the job is theirs.
  if (kind === "provider_replacement_answered") {
    return {
      subject: "The homeowner answered your replacement job",
      text: [
        "Hello,",
        "",
        "The homeowner has answered a replacement job you accepted on Mercurius.",
        "",
        `Open your notifications to see their answer: ${base}/vendor/notifications`,
        "",
        "Your jobs page always shows your current jobs.",
        "",
        ...providerFooter,
      ].join("\n"),
    };
  }
  if (kind !== "plan_ready") return null;
  return {
    subject: "Your Mercurius plan is ready to review",
    text: [
      "Hello,",
      "",
      "Every provider in your Mercurius plan has confirmed, and your plan is ready for you to review.",
      "",
      `Open your dashboard to see it: ${base}/dashboard`,
      "",
      "Plans can change after an email is sent. Your dashboard always shows the current status.",
      "",
      ...footer,
    ].join("\n"),
  };
}

/**
 * One key per notice, the same on every attempt: within Resend's 24-hour retention a retry gets
 * the first answer back instead of a second email. The database stops retrying before that
 * window ends. No valid notice ID means no key, and no send.
 */
export function homeownerEmailKey(noticeId: unknown): string | null {
  return typeof noticeId === "string" && UUID.test(noticeId) ? `homeowner-email:v1:${noticeId}` : null;
}

export const HOMEOWNER_EMAIL_NOT_SENT = "Not sent: the claim did not return a usable notice or a known kind";

async function deliverOne(
  serviceClient: SupabaseClient,
  noticeId: string,
  siteUrl: string,
  send: typeof sendNotificationEmail,
  trace: HomeownerEmailTrace,
): Promise<"sent" | "failed" | "unknown" | "unrecorded" | "not_sent"> {
  // Every line names the notice and the request's correlation ID; never the recipient, the
  // provider's error text or the message.
  const context = { ...trace, sourceKind: "homeowner_email", sourceId: noticeId } as const;
  const { data, error } = await serviceClient.rpc("homeowner_email_claim", { p_notice: noticeId });
  if (error) throw error;
  const claim = data as Claim;
  if (!claim.claimed) return "not_sent";

  const attempt = Number.isInteger(claim.attempt) && claim.attempt >= 1 && claim.attempt <= 10_000 ? claim.attempt : null;
  const record = async (outcome: "sent" | "failed" | "unknown", providerId: string | null, detail: string | null) => {
    const { error: recordError } = await serviceClient.rpc("homeowner_email_record", {
      p_notice: noticeId,
      p_claim: claim.claim_id,
      p_outcome: outcome,
      p_provider_id: providerId,
      p_error: detail,
    });
    if (recordError) {
      logOperationalEvent({ ...context, attempt, event: "homeowner_email.record_failed", outcome: "unrecorded", error: recordError });
      return false;
    }
    return true;
  };

  const idempotencyKey = claim.notice_id === noticeId ? homeownerEmailKey(claim.notice_id) : null;
  const message = homeownerEmailMessage(claim.kind, siteUrl);
  if (!idempotencyKey || !message) {
    // Nothing left this server, so `failed` is truthful. If even that cannot be saved the notice
    // stays `sending` and the database treats it as unknown after its interval.
    return (await record("failed", null, HOMEOWNER_EMAIL_NOT_SENT)) ? "failed" : "unrecorded";
  }

  const result: NotificationResult = await send({ ...message, idempotencyKey }, claim.recipient);
  const state = outcomeState(result);
  if (!(await record(state, result.ok ? result.id : null, result.ok ? null : result.error))) return "unrecorded";
  if (state !== "sent") logOperationalEvent({ ...context, attempt, event: "homeowner_email.provider_result", outcome: state });
  return state;
}

/**
 * Sends the emails the database offers, oldest first, one at a time. A failure on one notice is
 * logged and the run continues with the next; the outbox keeps each notice's own state.
 */
export async function deliverHomeownerEmails(
  serviceClient: SupabaseClient,
  send: typeof sendNotificationEmail = sendNotificationEmail,
  trace: HomeownerEmailTrace = { route: "unattributed", correlationId: createCorrelationId() },
  limit: number = HOMEOWNER_EMAIL_BATCH,
): Promise<HomeownerEmailRun> {
  const { data, error } = await serviceClient.rpc("homeowner_email_pending", { p_limit: limit });
  if (error) throw error;
  const ids = (Array.isArray(data) ? data : []).filter((id): id is string => typeof id === "string" && UUID.test(id));

  let siteUrl = DEFAULT_SITE_URL;
  try { siteUrl = getBrowserEnvironment().siteUrl ?? DEFAULT_SITE_URL; } catch { /* keep the default */ }

  const run: HomeownerEmailRun = { offered: ids.length, sent: 0, failed: 0, unknown: 0, unrecorded: 0, notSent: 0 };
  for (const id of ids) {
    try {
      const outcome = await deliverOne(serviceClient, id, siteUrl, send, trace);
      if (outcome === "not_sent") run.notSent += 1;
      else run[outcome] += 1;
    } catch (caught) {
      logOperationalEvent({ ...trace, sourceKind: "homeowner_email", sourceId: id, event: "homeowner_email.failed", outcome: "failed", error: caught });
      run.notSent += 1;
    }
  }
  return run;
}

/** True when a run left an email the database will offer again shortly. */
export function homeownerEmailRunNeedsRetry(run: HomeownerEmailRun): boolean {
  return run.failed + run.unknown > 0;
}

/**
 * TRACE-184 (DEC-2026-095): one further try, a fixed wait after a run that left a refused or
 * unknown result. It is an ordinary run: the database decides what is offered and counts the
 * attempt, and each email keeps its idempotency key. It never throws; the caller has already
 * answered.
 */
export async function retryHomeownerEmailsOnce(
  serviceClient: SupabaseClient,
  trace: HomeownerEmailTrace,
  send: typeof sendNotificationEmail = sendNotificationEmail,
  sleep: (ms: number) => Promise<void> = (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
): Promise<HomeownerEmailRun | null> {
  try {
    await sleep(HOMEOWNER_EMAIL_RETRY_WAIT_MS);
    // Each attempt logs its own result with this trace's correlation ID.
    return await deliverHomeownerEmails(serviceClient, send, trace);
  } catch (caught) {
    logOperationalEvent({ ...trace, event: "homeowner_email.failed", outcome: "failed", error: caught });
    return null;
  }
}
