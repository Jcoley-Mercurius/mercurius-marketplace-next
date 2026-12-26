// TRACE-214 (provisional): Plan Builder 2.0, Concept C+. The optional "About your home" details and
// the suggestions they lead to. Record: governance/PLAN-BUILDER-C-PLUS.md.
//
// Everything here runs in the page and stays in it: the details are never stored, sent, logged or
// put in a link. A suggestion is a fixed lookup from a detail to catalog service ids, shown only
// when that id is in the catalog read the page is showing. Nothing is ranked, inferred or added to
// the plan: the homeowner adds or ignores each suggestion.

import type { PlanService } from "@/lib/planBuilder";

export const HOME_SIGNALS = [
  { id: "lawn", label: "Lawn & garden" },
  { id: "pool", label: "Swimming pool" },
  { id: "indoor", label: "Indoor living" },
  { id: "outdoor", label: "Outdoor spaces" },
  { id: "pets", label: "Pets at home" },
  { id: "seasonal", label: "Seasonal residence" },
  { id: "projects", label: "Home projects" },
] as const;

export type HomeSignal = (typeof HOME_SIGNALS)[number]["id"];

/** Owner-approved C+ mapping (handoff IMPLEMENTATION-REQUIREMENTS, "Recommendation mapping"). */
const SIGNAL_SUGGESTIONS: Record<HomeSignal, { serviceIds: readonly string[]; reason: string }> = {
  lawn: { serviceIds: ["lawn-mowing"], reason: "You chose lawn and garden. Consider regular lawn upkeep." },
  pool: { serviceIds: ["pool-service"], reason: "You told us your home has a pool." },
  indoor: { serviceIds: ["house-cleaning"], reason: "You chose indoor living. Consider cleaning suited to your home." },
  outdoor: { serviceIds: ["pressure-washing"], reason: "You chose outdoor spaces. Consider exterior cleaning for outdoor areas." },
  pets: { serviceIds: ["house-cleaning"], reason: "You mentioned pets at home. Consider cleaning suited to your home." },
  seasonal: { serviceIds: ["lawn-mowing", "ac-maintenance"], reason: "You chose a seasonal residence. Consider routine upkeep while away." },
  projects: { serviceIds: ["handyman"], reason: "You chose home projects. Explore help with small home projects." },
};

export function signalLabel(id: HomeSignal): string {
  return HOME_SIGNALS.find((signal) => signal.id === id)!.label;
}

/** The chosen details in their fixed display order, whatever order they were chosen in. */
export function orderedSignals(chosen: readonly HomeSignal[]): HomeSignal[] {
  return HOME_SIGNALS.map((signal) => signal.id).filter((id) => chosen.includes(id));
}

export type Suggestion = { service: PlanService; reasons: string[] };

/**
 * One suggestion per catalog service, in the fixed order of the details, each with every reason
 * that led to it. A service that is not in the given catalog is never suggested.
 */
export function suggestionsFor(chosen: readonly HomeSignal[], services: readonly PlanService[]): Suggestion[] {
  const found = new Map<string, Suggestion>();
  for (const signal of orderedSignals(chosen)) {
    const { serviceIds, reason } = SIGNAL_SUGGESTIONS[signal];
    for (const id of serviceIds) {
      const service = services.find((item) => item.id === id);
      if (!service) continue;
      const existing = found.get(id);
      if (existing) existing.reasons.push(reason);
      else found.set(id, { service, reasons: [reason] });
    }
  }
  return [...found.values()];
}

/** Shown when no detail is chosen or none matches: the catalog's own "popular" services. */
export function commonStartingPoints(services: readonly PlanService[], limit = 4): PlanService[] {
  return services.filter((service) => service.popular).slice(0, limit);
}
