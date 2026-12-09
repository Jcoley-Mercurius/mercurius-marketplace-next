"use client";

// TRACE-168 slice 2: reads the three navigation counts once for the vendor layout and keeps them
// current. Every read is one a vendor page already makes for the signed-in account; nothing here
// writes. A failed read leaves that count empty.

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { useAuth } from "@/components/providers/AuthProvider";
import { createClient } from "@/lib/supabase/client";
import { EMPTY_NAV_COUNTS, respondableOffers, unreadConversations, VENDOR_COUNTS_STALE, type NavMessageRow, type VendorNavCounts } from "@/lib/vendorNavCounts";

const Context = createContext<VendorNavCounts>(EMPTY_NAV_COUNTS);
export const useVendorNavCounts = () => useContext(Context);

export function VendorNavCountsProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const pathname = usePathname();
  const [counts, setCounts] = useState<VendorNavCounts>(EMPTY_NAV_COUNTS);
  const sequence = useRef(0);

  const load = useCallback(async () => {
    if (!userId) return;
    const run = ++sequence.current;
    const supabase = createClient();
    const next: VendorNavCounts = { ...EMPTY_NAV_COUNTS };
    const [notices, contractor] = await Promise.all([
      supabase.from("notifications").select("id", { count: "exact", head: true }).eq("user_id", userId).is("read_at", null),
      supabase.from("contractors").select("id").eq("user_id", userId).maybeSingle(),
    ]);
    if (!notices.error && typeof notices.count === "number") next.notices = notices.count;
    if (!contractor.error && contractor.data?.id) {
      const requests = await supabase.from("service_requests").select("id, status, matching_status, match_expires_at").eq("contractor_id", contractor.data.id);
      if (!requests.error) {
        const rows = requests.data ?? [];
        next.offers = respondableOffers(rows, Date.now());
        if (rows.length === 0) next.messages = 0;
        else {
          const messages = await supabase.from("messages").select("service_request_id, sender_id, read_at, created_at").in("service_request_id", rows.map((row) => row.id));
          if (!messages.error) next.messages = unreadConversations((messages.data ?? []) as NavMessageRow[], userId);
        }
      }
    } else if (!contractor.error) {
      // No linked provider profile: there is no work or conversation to count.
      next.offers = 0;
      next.messages = 0;
    }
    if (run === sequence.current) setCounts(next);
  }, [userId]);

  // On every vendor page change, when the tab is looked at again, and when a page says a count moved.
  useEffect(() => {
    void load();
  }, [load, pathname]);
  useEffect(() => {
    let last = 0;
    const refresh = () => {
      if (document.visibilityState !== "visible" || Date.now() - last < 10_000) return;
      last = Date.now();
      void load();
    };
    const stale = () => void load();
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener(VENDOR_COUNTS_STALE, stale);
    return () => {
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener(VENDOR_COUNTS_STALE, stale);
    };
  }, [load]);

  return <Context.Provider value={userId ? counts : EMPTY_NAV_COUNTS}>{children}</Context.Provider>;
}
