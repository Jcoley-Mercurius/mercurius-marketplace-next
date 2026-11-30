"use client";

// Phase 7 O2 (TRACE-162): binds OperatorAlertsController to the signed-in account, and reads the
// sidebar badge. The behavior, including discarding answers after an account change, lives in the
// controller; the badge shows a number to the recipient only and nothing to anyone else.

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { useAuth } from "@/components/providers/AuthProvider";
import { createClient } from "@/lib/supabase/client";
import { ALERTS_CHANGED_EVENT, parseStatus } from "@/lib/operatorAlerts";
import { OperatorAlertsController, initialAlertsPageState } from "@/lib/operatorAlertsController";

const announce = () => { if (typeof window !== "undefined") window.dispatchEvent(new Event(ALERTS_CHANGED_EVENT)); };

export function useOperatorAlerts() {
  const { user } = useAuth();
  const owner = user?.id ?? null;
  const [controller] = useState(() => new OperatorAlertsController(createClient(), announce));

  useEffect(() => {
    controller.setOwner(owner);
    return () => controller.setOwner(null);
  }, [controller, owner]);

  const snapshot = useSyncExternalStore(controller.subscribe, controller.getSnapshot, controller.getSnapshot);
  const blank = useMemo(() => initialAlertsPageState(owner), [owner]);
  const state = snapshot.owner === owner ? snapshot : blank;
  return { state, controller };
}

/** The open count for the recipient; null for anyone else, before the answer, and on any error. */
export function useOperatorAlertBadge(pathname: string): number | null {
  const { user } = useAuth();
  const owner = user?.id ?? null;
  const [badge, setBadge] = useState<{ owner: string | null; count: number | null }>({ owner: null, count: null });

  useEffect(() => {
    if (!owner) return;
    let active = true;
    const read = async () => {
      try {
        const { data, error } = await createClient().rpc("admin_operations_alert_status");
        const status = error ? null : parseStatus(data);
        if (active) setBadge({ owner, count: status?.isRecipient ? status.openCount : null });
      } catch {
        if (active) setBadge({ owner, count: null });
      }
    };
    void read();
    window.addEventListener(ALERTS_CHANGED_EVENT, read);
    return () => { active = false; window.removeEventListener(ALERTS_CHANGED_EVENT, read); };
  }, [owner, pathname]);

  return badge.owner === owner && owner ? badge.count : null;
}
