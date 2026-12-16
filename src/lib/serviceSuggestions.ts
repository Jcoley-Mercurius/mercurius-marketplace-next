// TRACE-173 (DEC-2026-087 item 4): services worth suggesting beside the ones a homeowner is
// requesting. The pairing list is hand-written. A suggestion is shown only when the
// availability preview returns a real fixed price for it at the homeowner's ZIP code, and
// one the homeowner declined stays declined for that service.

import { serviceAvailability, type PreviewOutcome } from "@/lib/requestPreview";

export type ServicePairing = { id: string; reason: string };

/** Hand-written pairings, most relevant first. Never derived from prices or supply. */
export const SERVICE_PAIRINGS: Readonly<Record<string, readonly ServicePairing[]>> = {
  "house-cleaning": [
    { id: "pressure-washing", reason: "Finishes the outside once the inside is clean." },
    { id: "pest-control", reason: "A clean home is easier to keep pest-free." },
    { id: "window-cleaning", reason: "Often booked with a house cleaning." },
  ],
  "pool-service": [
    { id: "lawn-mowing", reason: "Keeps the yard around the pool tidy." },
    { id: "pressure-washing", reason: "Cleans the pool deck and patio." },
  ],
  "lawn-mowing": [
    { id: "pest-control", reason: "Protects the lawn and the home’s edges." },
    { id: "pool-service", reason: "Often booked with yard care." },
  ],
  "pest-control": [
    { id: "lawn-mowing", reason: "A trimmed yard gives pests fewer places to live." },
    { id: "ac-maintenance", reason: "Another routine check that prevents bigger repairs." },
  ],
  "ac-maintenance": [
    { id: "pest-control", reason: "Another routine check that prevents bigger repairs." },
    { id: "house-cleaning", reason: "Less dust in the home means cleaner filters." },
  ],
  "pressure-washing": [
    { id: "house-cleaning", reason: "Matches the inside to the freshly washed outside." },
    { id: "window-cleaning", reason: "Clears the spray and spots left on the glass." },
  ],
  handyman: [
    { id: "ac-maintenance", reason: "A routine check while small repairs are done." },
    { id: "pressure-washing", reason: "Freshens surfaces after repairs." },
  ],
  "window-cleaning": [
    { id: "house-cleaning", reason: "Often booked with window cleaning." },
    { id: "pressure-washing", reason: "Cleans the walls and walkways around the windows." },
  ],
};

export type SuggestionDecline = { serviceId: string; suggestedServiceId: string };
export type SuggestionCandidate = { id: string; base: string; reason: string };
export type PricedSuggestion = SuggestionCandidate & { total: number; exact: boolean };

/** homeowner_declined_suggestions: anything else is an error, so nothing is suggested. */
export function parseSuggestionDeclines(value: unknown): SuggestionDecline[] {
  if (!Array.isArray(value)) throw new Error("Declined suggestions could not be read.");
  return value.map((row) => {
    const item = row as { service_id?: unknown; suggested_service_id?: unknown } | null;
    if (!item || typeof item.service_id !== "string" || typeof item.suggested_service_id !== "string") {
      throw new Error("Declined suggestions could not be read.");
    }
    return { serviceId: item.service_id, suggestedServiceId: item.suggested_service_id };
  });
}

/**
 * Services to price for the selected ones, in selection then pairing order. A candidate is
 * dropped when it is already selected, not in the catalog, outside the homeowner's
 * invitation for this ZIP code, or declined for the service that would suggest it.
 */
export function suggestionCandidates(input: {
  selectedIds: readonly string[];
  catalogIds: ReadonlySet<string>;
  invitedIds: ReadonlySet<string>;
  declines: readonly SuggestionDecline[];
  max?: number;
}): SuggestionCandidate[] {
  const { selectedIds, catalogIds, invitedIds, declines, max = 4 } = input;
  const declined = new Set(declines.map((item) => `${item.serviceId}|${item.suggestedServiceId}`));
  const everDeclined = new Set(declines.filter((item) => selectedIds.includes(item.serviceId)).map((item) => item.suggestedServiceId));
  const seen = new Set(selectedIds);
  const candidates: SuggestionCandidate[] = [];
  for (const base of selectedIds) {
    for (const pairing of SERVICE_PAIRINGS[base] ?? []) {
      if (seen.has(pairing.id) || !catalogIds.has(pairing.id) || !invitedIds.has(pairing.id)) continue;
      // Declined beside any service in this plan: not offered again through another one.
      if (declined.has(`${base}|${pairing.id}`) || everDeclined.has(pairing.id)) continue;
      seen.add(pairing.id);
      candidates.push({ id: pairing.id, base, reason: pairing.reason });
    }
  }
  return candidates.slice(0, max);
}

/** Only candidates with a real fixed price at this ZIP code, in candidate order. */
export function pricedSuggestions(candidates: readonly SuggestionCandidate[], outcomes: readonly PreviewOutcome[], max = 2): PricedSuggestion[] {
  const priced: PricedSuggestion[] = [];
  candidates.forEach((candidate, index) => {
    const outcome = outcomes.find((item) => item.selection_index === index);
    if (!outcome || outcome.service_id !== candidate.id) return;
    const availability = serviceAvailability(outcome);
    if (availability.kind !== "fixed") return;
    priced.push({ ...candidate, total: availability.total, exact: availability.exact });
  });
  return priced.slice(0, max);
}
