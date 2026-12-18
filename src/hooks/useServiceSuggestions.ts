"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { parsePreviewResult, previewSignature, type PreviewOutcome, type PreviewSelection } from "@/lib/requestPreview";
import { parseSuggestionDeclines, pricedSuggestions, suggestionCandidates, type PricedSuggestion, type SuggestionDecline } from "@/lib/serviceSuggestions";
import type { TrialCell } from "@/lib/earlyAccessExperience";

/**
 * TRACE-173/175 (DEC-2026-087 item 4): suggestions for the services a homeowner is requesting
 * or already has, wherever they are shown. One rule everywhere: hand-written pairings, inside
 * the invitation for this ZIP code, priced by the availability preview, declines remembered.
 * While declines are unknown, or the price check fails, nothing is suggested.
 */
export function useServiceSuggestions({ userId, enabled, zipCode, baseIds, catalogIds, invitedCells, frequencyFor }: {
  userId: string | null;
  enabled: boolean;
  zipCode: string;
  /** Services that may suggest another, most relevant first. */
  baseIds: readonly string[];
  catalogIds: readonly string[];
  invitedCells: readonly TrialCell[];
  /** The frequency the service would enter a request with. */
  frequencyFor: (serviceId: string) => string | undefined;
}): { suggestions: PricedSuggestion[]; decline: (item: { base: string; id: string }) => void } {
  const [declines, setDeclines] = useState<SuggestionDecline[] | null>(null);
  const [preview, setPreview] = useState<{ signature: string; outcomes: PreviewOutcome[] } | null>(null);

  useEffect(() => {
    if (!userId) return;
    let active = true;
    void (async () => {
      try {
        const { data, error } = await createClient().rpc("homeowner_declined_suggestions");
        if (error) throw error;
        const rows = parseSuggestionDeclines(data);
        if (active) setDeclines(rows);
      } catch {
        // Unknown declines: nothing is suggested, so a declined service is never offered again by mistake.
      }
    })();
    return () => { active = false; };
  }, [userId]);

  const zip = zipCode.trim().slice(0, 5);
  // Callers often pass fresh arrays; the lists are compared by content so a re-render changes nothing.
  const baseKey = baseIds.join(",");
  const catalogKey = catalogIds.join(",");
  const invitedKey = invitedCells.filter((cell) => cell.zipCode === zip).map((cell) => cell.serviceId).join(",");
  const candidates = useMemo(() => {
    if (!enabled || !declines || !/^\d{5}$/.test(zip)) return [];
    return suggestionCandidates({
      selectedIds: baseKey ? baseKey.split(",") : [],
      catalogIds: new Set(catalogKey.split(",")),
      invitedIds: new Set(invitedKey.split(",")),
      declines,
    });
  }, [baseKey, catalogKey, declines, enabled, invitedKey, zip]);
  const selections = useMemo(() => candidates.map((candidate): PreviewSelection => ({
    service_id: candidate.id, frequency: frequencyFor(candidate.id) ?? "one-time",
  })), [candidates, frequencyFor]);
  const signature = selections.length ? previewSignature("availability", zip, selections) : "";

  // Priced by the same preview a request uses, so only a real offer is shown.
  useEffect(() => {
    if (!signature || preview?.signature === signature) return;
    let active = true;
    const timer = window.setTimeout(async () => {
      let outcomes: PreviewOutcome[] = [];
      try {
        const { data, error } = await createClient().rpc("preview_service_request_selections", {
          p_payload: { stage: "availability", location: { zip_code: zip }, selections },
        });
        if (error) throw error;
        outcomes = parsePreviewResult(data, selections.length).outcomes;
      } catch {
        // No verified price means no suggestion.
      }
      if (active) setPreview({ signature, outcomes });
    }, 400);
    return () => { active = false; window.clearTimeout(timer); };
  }, [preview?.signature, selections, signature, zip]);

  const suggestions = useMemo(
    () => signature && preview?.signature === signature ? pricedSuggestions(candidates, preview.outcomes) : [],
    [candidates, preview, signature],
  );

  // "No thanks" is remembered for the account: not offered beside this service again.
  const decline = useCallback((item: { base: string; id: string }) => {
    setDeclines((current) => [...(current ?? []), { serviceId: item.base, suggestedServiceId: item.id }]);
    void (async () => {
      try {
        await createClient().rpc("homeowner_decline_suggestion", { p_service: item.base, p_suggested: item.id });
      } catch {
        // Hidden for this visit either way; nothing else depends on the save.
      }
    })();
  }, []);

  return { suggestions, decline };
}
