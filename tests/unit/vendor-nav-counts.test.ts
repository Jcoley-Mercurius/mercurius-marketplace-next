// TRACE-168 slice 2: sidebar counts and notification day groups.
import { describe, expect, it } from "vitest";

import { groupNoticesByDay, navBadge, navCountDescription, respondableOffers, unreadConversations } from "@/lib/vendorNavCounts";

const now = Date.parse("2026-12-09T17:00:00Z"); // noon Eastern
const iso = (hoursFromNow: number) => new Date(now + hoursFromNow * 3_600_000).toISOString();

describe("sidebar counts", () => {
  it("counts only offers the vendor can still answer", () => {
    const rows = [
      { status: "matched", matching_status: "offered", match_expires_at: iso(2) },
      { status: "quoted", matching_status: "offered", match_expires_at: null },
      { status: "matched", matching_status: "offered", match_expires_at: iso(-1) }, // window passed
      { status: "pending", matching_status: null, match_expires_at: null }, // still being prepared
      { status: "scheduled", matching_status: "matched", match_expires_at: null },
    ];
    expect(respondableOffers(rows, now)).toBe(2);
    expect(respondableOffers([], now)).toBe(0);
  });

  it("counts a conversation once, by its latest message", () => {
    const me = "vendor-user";
    const m = (request: string, sender: string, at: number, read: boolean) => ({ service_request_id: request, sender_id: sender, created_at: iso(at), read_at: read ? iso(at) : null });
    expect(unreadConversations([
      m("a", "homeowner", -3, false), m("a", "homeowner", -2, false), // two unread messages, one conversation
      m("b", "homeowner", -5, false), m("b", me, -4, false), // the vendor answered last
      m("c", "homeowner", -1, true), // read
      m("d", me, -1, false),
    ], me)).toBe(1);
    expect(unreadConversations([], me)).toBe(0);
  });

  it("shows nothing for zero or an unknown count, and caps the badge", () => {
    expect(navBadge(null)).toBeNull();
    expect(navBadge(0)).toBeNull();
    expect(navBadge(7)).toBe("7");
    expect(navBadge(250)).toBe("99+");
    expect(navCountDescription("offers", 1)).toBe("1 offer awaiting your response");
    expect(navCountDescription("notices", 3)).toBe("3 unread notices");
    expect(navCountDescription("messages", 2)).toBe("2 conversations with a new message");
    expect(navCountDescription("messages", null)).toBeNull();
    expect(navCountDescription("offers", 0)).toBeNull();
  });
});

describe("notification day groups", () => {
  const notice = (id: string, created_at: string) => ({ id, created_at });

  it("groups by Eastern calendar day and keeps the order", () => {
    const groups = groupNoticesByDay([
      notice("1", "2026-12-09T16:00:00Z"), // today 11:00 ET
      notice("2", "2026-12-09T05:30:00Z"), // today 00:30 ET
      notice("3", "2026-12-09T04:30:00Z"), // 23:30 ET on the 8th: yesterday, though the same UTC day
      notice("4", "2026-12-07T15:00:00Z"),
      notice("5", "2025-12-31T15:00:00Z"),
    ], now);
    expect(groups.map((group) => [group.label, group.items.map((item) => item.id)])).toEqual([
      ["Today", ["1", "2"]],
      ["Yesterday", ["3"]],
      ["Monday, December 7", ["4"]],
      ["December 31, 2025", ["5"]],
    ]);
  });

  it("dates every group before the clock starts and tolerates a bad timestamp", () => {
    expect(groupNoticesByDay([notice("1", "2026-12-09T16:00:00Z")], 0)[0].label).toBe("December 9, 2026");
    expect(groupNoticesByDay([notice("1", "not a date")], now)[0].label).toBe("Date not recorded");
    expect(groupNoticesByDay([], now)).toEqual([]);
  });
});
