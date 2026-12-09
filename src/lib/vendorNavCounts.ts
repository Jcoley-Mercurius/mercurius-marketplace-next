// TRACE-168 slice 2: the three counts shown beside vendor navigation items, and the day groups
// on the Notifications page. Presentation only. Each count is its destination's own number, from
// the reads those pages already make under the vendor's row-level access:
// - offers: open offers the vendor can still answer (summarizeOffers, as on Overview and Jobs & Requests);
// - notices: the vendor's unread notices (the exact count the Notifications header shows);
// - messages: conversations whose latest message is from someone else and unread (the Messages list's dot).
// A count that could not be read is null and shows nothing; a wrong number is never shown.

import { summarizeOffers, type VendorQueueRow } from "./vendorJobQueues";

export type VendorNavCountKey = "offers" | "notices" | "messages";
export type VendorNavCounts = Record<VendorNavCountKey, number | null>;

export const EMPTY_NAV_COUNTS: VendorNavCounts = { offers: null, notices: null, messages: null };

export const vendorNavCountHref: Record<string, VendorNavCountKey> = {
  "/vendor/jobs": "offers",
  "/vendor/notifications": "notices",
  "/vendor/messages": "messages",
};

export function respondableOffers(rows: readonly VendorQueueRow[], now: number) {
  return summarizeOffers(rows, now).respondable;
}

export type NavMessageRow = { service_request_id: string; sender_id: string | null; read_at: string | null; created_at: string };

/** Conversations whose latest message was sent by someone else and has not been read. */
export function unreadConversations(messages: readonly NavMessageRow[], userId: string) {
  const latest = new Map<string, NavMessageRow>();
  for (const message of messages) {
    const current = latest.get(message.service_request_id);
    if (!current || message.created_at > current.created_at) latest.set(message.service_request_id, message);
  }
  let count = 0;
  for (const message of latest.values()) if (message.sender_id !== userId && !message.read_at) count += 1;
  return count;
}

/** The badge text; nothing for zero or an unread count. */
export function navBadge(count: number | null) {
  if (count === null || count <= 0) return null;
  return count > 99 ? "99+" : String(count);
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** What the badge means, for assistive technology. */
export function navCountDescription(key: VendorNavCountKey, count: number | null) {
  if (count === null || count <= 0) return null;
  if (key === "offers") return `${plural(count, "offer", "offers")} awaiting your response`;
  if (key === "notices") return plural(count, "unread notice", "unread notices");
  return `${plural(count, "conversation", "conversations")} with a new message`;
}

/** Fired by a vendor page after it changes something a count is made of. */
export const VENDOR_COUNTS_STALE = "mercurius:vendor-counts-stale";
export function vendorCountsChanged() {
  if (typeof window !== "undefined") window.dispatchEvent(new Event(VENDOR_COUNTS_STALE));
}

// ----- Notification day groups -------------------------------------------------------------------------

const ZONE = "America/New_York";
const dayKey = new Intl.DateTimeFormat("en-CA", { timeZone: ZONE, year: "numeric", month: "2-digit", day: "2-digit" });
const dayLabel = new Intl.DateTimeFormat("en-US", { timeZone: ZONE, weekday: "long", month: "long", day: "numeric" });
const dayLabelYear = new Intl.DateTimeFormat("en-US", { timeZone: ZONE, month: "long", day: "numeric", year: "numeric" });

export type NoticeDayGroup<T> = { key: string; label: string; items: T[] };

/**
 * Notices grouped by Eastern calendar day, keeping their order (newest first). "Today" and
 * "Yesterday" are relative to `now`; before the page clock starts (now = 0) every day is dated.
 */
export function groupNoticesByDay<T extends { created_at: string }>(items: readonly T[], now: number): NoticeDayGroup<T>[] {
  const today = now > 0 ? dayKey.format(now) : null;
  const yesterday = now > 0 ? dayKey.format(now - 86_400_000) : null;
  const groups: NoticeDayGroup<T>[] = [];
  for (const item of items) {
    const at = new Date(item.created_at);
    const valid = !Number.isNaN(at.getTime());
    const key = valid ? dayKey.format(at) : "unknown";
    let group = groups[groups.length - 1];
    if (!group || group.key !== key) {
      const label = !valid ? "Date not recorded"
        : key === today ? "Today"
        : key === yesterday ? "Yesterday"
        : today && key.slice(0, 4) === today.slice(0, 4) ? dayLabel.format(at) : dayLabelYear.format(at);
      group = { key, label, items: [] };
      groups.push(group);
    }
    group.items.push(item);
  }
  return groups;
}
