"use client";

import { useCallback, useMemo, useState } from "react";
import { useServiceCatalog } from "@/hooks/useServiceCatalog";
import { useServiceSuggestions } from "@/hooks/useServiceSuggestions";
import { SuggestionPanel, type SuggestionItem } from "@/components/suggestions/SuggestionPanel";
import { formatPlanningMoney, planningFrequencyLabel } from "@/components/planning/ServicePlanning";
import { isPricingFrequency } from "@/lib/vendorPricing";
import type { TrialCell } from "@/lib/earlyAccessExperience";

export type SuggestionBaseRequest = { serviceId: string | null; zipCode: string | null; status: string; createdAt: string };

/**
 * TRACE-175 (DEC-2026-087 item 4): beside a homeowner's open requests, services that go with
 * them at the same home. Same rule as the request page; taking one starts a new request, where
 * availability and price are checked again. Shown only to an invited homeowner.
 */
export function DashboardSuggestions({ userId, requests, invitedCells }: {
  userId: string;
  requests: readonly SuggestionBaseRequest[];
  invitedCells: readonly TrialCell[];
}) {
  const { services, loading, error } = useServiceCatalog();
  const [notice, setNotice] = useState<string | null>(null);
  // The home of the most recent open request; only its services suggest anything.
  const { zipCode, baseIds } = useMemo(() => {
    const open = requests
      .filter((request) => request.serviceId && request.zipCode && request.status !== "cancelled")
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    const zip = open[0]?.zipCode?.slice(0, 5) ?? "";
    return { zipCode: zip, baseIds: [...new Set(open.filter((request) => request.zipCode?.slice(0, 5) === zip).map((request) => request.serviceId!))] };
  }, [requests]);
  const catalogIds = useMemo(() => services.map((service) => service.id), [services]);
  const frequencyFor = useCallback((serviceId: string) => {
    const frequency = services.find((service) => service.id === serviceId)?.defaultFrequency;
    return frequency && isPricingFrequency(frequency) ? frequency : "one-time";
  }, [services]);
  const { suggestions, decline } = useServiceSuggestions({
    userId, enabled: !loading && !error && baseIds.length > 0, zipCode, baseIds, catalogIds, invitedCells, frequencyFor,
  });
  const nameOf = (serviceId: string) => services.find((service) => service.id === serviceId)?.name ?? serviceId;
  const items: SuggestionItem[] = suggestions.map((item) => ({
    id: item.id, base: item.base, name: nameOf(item.id), baseName: nameOf(item.base), reason: item.reason,
    cadence: planningFrequencyLabel(frequencyFor(item.id)),
    price: item.exact ? formatPlanningMoney(item.total) : `From ${formatPlanningMoney(item.total)}`,
  }));
  return (
    <SuggestionPanel headingId="dashboard-suggestions-heading" heading="Worth considering" relation="Goes with your"
      intro={`Available in ${zipCode} at the price shown. Price and availability are checked again when you request.`}
      items={items} notice={notice}
      hrefFor={(item) => `/request?service=${encodeURIComponent(item.id)}`}
      onDecline={(item) => { decline(item); setNotice(`Okay. We won’t suggest ${item.name} with ${item.baseName} again.`); }} />
  );
}
