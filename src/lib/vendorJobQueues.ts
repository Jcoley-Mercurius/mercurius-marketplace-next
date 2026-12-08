// Vendor portal prototype: one definition of the vendor's three work queues, shared by the
// Jobs & Requests tabs and the Overview tiles so a tile's count is its destination's count.
// The rules are the ones Jobs & Requests already used (TRACE-099 offer state); nothing here
// changes which records a vendor can see or act on.

import { isOpenVendorOffer } from "./offerStatus";

export type VendorQueueKey = "offers" | "active" | "closed";

export type VendorQueueRow = { status: string; matching_status?: string | null };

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
