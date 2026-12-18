import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { getOwnerNotificationEnvironment } from "@/lib/env/server";
import { logOperationalEvent } from "@/lib/observability/operationalLog";
import type { HomeownerEmailTrace } from "@/lib/homeownerEmails";

// TRACE-183 (DEC-2026-094): ask Resend what it last reported for recently sent homeowner emails
// and store a short label (migration 20261226001000).
//
// This is a readback for the operator, not delivery evidence. It is not the signed webhook
// receiver (TRACE-155), it keeps only the latest label, and "delivered" means Resend reports the
// recipient's mail server accepted the message: not that it reached the inbox or was read.
//
// Resend's reply to a lookup contains the whole email. Only `last_event` is read. Nothing from
// the reply is logged, returned or stored except the label below.

export type DeliveryState =
  | "in_transit" | "delayed" | "delivered" | "bounced" | "complained" | "failed" | "suppressed" | "other";

export type DeliveryRun = {
  /** Sent emails the database offered for a lookup. */
  offered: number;
  /** Lookups that returned an event and were stored. */
  updated: number;
  /** Lookups Resend did not answer (for example a send-only API key, a timeout or an unknown ID). */
  unavailable: number;
};

export type DeliveryLookup = (providerMessageId: string) => Promise<string | null>;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const LOOKUP_TIMEOUT_MS = 10_000;
export const DELIVERY_BATCH = 20;

const STATE_BY_EVENT: Record<string, DeliveryState> = {
  queued: "in_transit",
  scheduled: "in_transit",
  sent: "in_transit",
  delivery_delayed: "delayed",
  delivered: "delivered",
  // An open or a click can only follow a delivery.
  opened: "delivered",
  clicked: "delivered",
  bounced: "bounced",
  complained: "complained",
  failed: "failed",
  suppressed: "suppressed",
  canceled: "failed",
};

/** The stored label for a Resend `last_event`. An event this code does not know is `other`, never guessed. */
export function deliveryState(lastEvent: unknown): DeliveryState | null {
  if (typeof lastEvent !== "string" || lastEvent === "") return null;
  return STATE_BY_EVENT[lastEvent] ?? "other";
}

/**
 * One lookup. Returns Resend's `last_event`, or null when there is no usable answer. The ID is
 * checked before it goes into the URL; the reply body is read for one field and dropped.
 */
export const lookupResendLastEvent: DeliveryLookup = async (providerMessageId) => {
  if (!UUID.test(providerMessageId)) return null;
  let apiKey: string;
  try {
    apiKey = getOwnerNotificationEnvironment().apiKey;
  } catch {
    return null;
  }
  try {
    const response = await fetch(`https://api.resend.com/emails/${providerMessageId}`, {
      method: "GET",
      headers: { Authorization: `Bearer ${apiKey}` },
      cache: "no-store",
      signal: AbortSignal.timeout(LOOKUP_TIMEOUT_MS),
    });
    if (!response.ok) return null;
    const body = (await response.json()) as { last_event?: unknown } | null;
    return typeof body?.last_event === "string" ? body.last_event : null;
  } catch {
    return null;
  }
};

/**
 * Looks up the emails the database offers, one at a time, and stores each answer. A lookup with
 * no answer still records that it was asked, so the same email is not asked about on every run.
 */
export async function checkHomeownerEmailDelivery(
  serviceClient: SupabaseClient,
  lookup: DeliveryLookup = lookupResendLastEvent,
  trace: HomeownerEmailTrace,
  limit: number = DELIVERY_BATCH,
): Promise<DeliveryRun> {
  const { data, error } = await serviceClient.rpc("homeowner_email_delivery_due", { p_limit: limit });
  if (error) throw error;
  const due = (Array.isArray(data) ? data : []).filter(
    (row): row is { notice_id: string; provider_message_id: string } =>
      typeof row?.notice_id === "string" && UUID.test(row.notice_id) && typeof row?.provider_message_id === "string",
  );

  const run: DeliveryRun = { offered: due.length, updated: 0, unavailable: 0 };
  for (const row of due) {
    try {
      const state = deliveryState(await lookup(row.provider_message_id));
      const { error: recordError } = await serviceClient.rpc("homeowner_email_delivery_record", {
        p_notice: row.notice_id,
        p_state: state,
      });
      if (recordError) throw recordError;
      if (state) run.updated += 1;
      else run.unavailable += 1;
    } catch (caught) {
      logOperationalEvent({ ...trace, sourceKind: "homeowner_email", sourceId: row.notice_id, event: "homeowner_email.failed", outcome: "failed", error: caught });
      run.unavailable += 1;
    }
  }
  return run;
}
