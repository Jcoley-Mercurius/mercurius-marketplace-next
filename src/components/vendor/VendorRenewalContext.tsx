"use client";

import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { createClient } from "@/lib/supabase/client";
import type { RenewalNotice } from "@/lib/renewalNotice";

// TRACE-166: one read of vendor_own_evidence_renewal per vendor layout, shared by the
// page-level notice (TRACE-072) and the Vendor Overview. The Overview reports whether it is
// showing the same warning and actions; only then does the page-level notice stand down.

/** "covers": the Overview is rendering this notice itself. "cannot": it is not (error, no business). */
export type OverviewCoverage = "unknown" | "covers" | "cannot";

type RenewalContextValue = {
  notice: RenewalNotice | null;
  state: "loading" | "ready" | "failed";
  overview: OverviewCoverage;
  setOverview: (value: OverviewCoverage) => void;
};

const RenewalContext = createContext<RenewalContextValue>({ notice: null, state: "failed", overview: "unknown", setOverview: () => {} });

export function VendorRenewalProvider({ children }: { children: ReactNode }) {
  const [notice, setNotice] = useState<RenewalNotice | null>(null);
  const [state, setState] = useState<RenewalContextValue["state"]>("loading");
  const [overview, setOverview] = useState<OverviewCoverage>("unknown");

  useEffect(() => {
    let active = true;
    void (async () => {
      const { data, error } = await createClient().rpc("vendor_own_evidence_renewal");
      if (!active) return;
      if (error || !data) setState("failed");
      else { setNotice(data as unknown as RenewalNotice); setState("ready"); }
    })();
    return () => { active = false; };
  }, []);

  const value = useMemo(() => ({ notice, state, overview, setOverview }), [notice, state, overview]);
  return <RenewalContext.Provider value={value}>{children}</RenewalContext.Provider>;
}

export function useVendorRenewal() {
  return useContext(RenewalContext);
}
