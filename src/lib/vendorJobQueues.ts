// Vendor portal prototype: one definition of the vendor's three work queues, shared by the
// Jobs & Requests tabs and the Overview tiles so a tile's count is its destination's count.
// The rules are the ones Jobs & Requests already used (TRACE-099 offer state); nothing here
// changes which records a vendor can see or act on.

import { isOpenVendorOffer } from "./offerStatus";

export type VendorQueueKey = "offers" | "active" | "closed";

export type VendorQueueRow = { status: string; matching_status?: string | null; match_expires_at?: string | null };

/**
 * Records that have left the working queues. Cancelled and resolved records sit here beside
 * completed ones, which is why the queue is labelled "Closed work" and not "Completed".
 */
export const CLOSED_WORK_STATUSES = ["completed", "closed", "reviewed", "resolved", "homeowner_confirmed", "cancelled"] as const;

const closed = new Set<string>(CLOSED_WORK_STATUSES);

export function vendorQueueOf(row: VendorQueueRow): VendorQueueKey {
  if (isOpenVendorOffer({ status: row.status, matching_status: row.matching_status ?? undefined }) || row.status === "pending") return "offers";
  return closed.has(row.status) ? "closed" : "active";
}

export function countVendorQueues(rows: readonly VendorQueueRow[]): Record<VendorQueueKey, number> {
  const counts: Record<VendorQueueKey, number> = { offers: 0, active: 0, closed: 0 };
  for (const row of rows) counts[vendorQueueOf(row)] += 1;
  return counts;
}

/**
 * What the Offers queue holds. Membership and "the vendor can answer now" are different facts:
 * the queue also lists requests Mercurius is still preparing (status `pending`, never offered)
 * and offers whose response window has passed but which the server has not moved on yet.
 * Only `respondable` records justify "Review offers" or deadline wording.
 */
export type OfferQueueSummary = { queue: number; respondable: number; preparing: number; windowClosed: number };

/** An open offer whose response window has not passed. The server deadline stays authoritative. */
export function canRespondToOffer(row: VendorQueueRow, now: number) {
  if (!isOpenVendorOffer({ status: row.status, matching_status: row.matching_status ?? undefined })) return false;
  const deadline = row.match_expires_at == null ? NaN : new Date(row.match_expires_at).getTime();
  // Same rule as the Jobs & Requests card: no recorded deadline, or no clock yet, does not close it.
  return !(Number.isFinite(deadline) && now > 0 && deadline <= now);
}

export function summarizeOffers(rows: readonly VendorQueueRow[], now: number): OfferQueueSummary {
  const summary: OfferQueueSummary = { queue: 0, respondable: 0, preparing: 0, windowClosed: 0 };
  for (const row of rows) {
    if (vendorQueueOf(row) !== "offers") continue;
    summary.queue += 1;
    if (canRespondToOffer(row, now)) summary.respondable += 1;
    else if (row.status === "pending") summary.preparing += 1;
    else summary.windowClosed += 1;
  }
  return summary;
}

/** One line under the Offers tile that says what the count is made of. */
export function offerQueueNote({ queue, respondable, preparing, windowClosed }: OfferQueueSummary) {
  if (queue === 0) return "None right now";
  const parts = [
    respondable ? `${respondable} awaiting your response` : null,
    preparing ? `${preparing} being prepared by Mercurius` : null,
    windowClosed ? `${windowClosed} past the response window` : null,
  ].filter(Boolean);
  return parts.join(" · ");
}

export const vendorQueueLabel: Record<VendorQueueKey, string> = {
  offers: "Offers",
  active: "Active jobs",
  closed: "Closed work",
};

export const vendorQueueKeys: readonly VendorQueueKey[] = ["offers", "active", "closed"];

export function vendorQueueHref(key: VendorQueueKey) {
  return `/vendor/jobs?queue=${key}`;
}

export function parseVendorQueue(value: string | null | undefined): VendorQueueKey | null {
  return vendorQueueKeys.includes(value as VendorQueueKey) ? (value as VendorQueueKey) : null;
}

/** Active work where the homeowner, not the vendor, takes the next step. */
export function waitingOnHomeowner(row: VendorQueueRow) {
  if (vendorQueueOf(row) !== "active") return false;
  return row.status === "vendor_completed"
    || row.matching_status === "awaiting_homeowner"
    || row.matching_status === "awaiting_terms";
}
