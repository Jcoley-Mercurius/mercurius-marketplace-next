// TRACE-165: presentation logic for the dedicated Plan Builder page (/plan-builder).
// TRACE-214 (provisional): Plan Builder 2.0, Concept C+, adds display grouping and catalog filters.
// Records: governance/PLAN-BUILDER-PAGE.md, governance/PLAN-BUILDER-C-PLUS.md. Nothing here prices, matches or admits a request:
// the catalog and `find_public_eligible_providers` supply what is shown, and the request and
// checkout commands decide what can be booked.

import type { Service } from "@/lib/serviceData";
import { bookingState, type TrialAccess } from "@/lib/earlyAccessExperience";
import { pricingFrequencies, type PricingFrequency, type PublicPackageSelection } from "@/lib/vendorPricing";

/**
 * Launch switch for the public handoff. While false, only an admitted account continues to
 * the request and everyone else joins early access (MDS R0 addendum; reconciliation conflict 1).
 * Turn it on in the same release that opens `/request` to the public, never before.
 */
export const PUBLIC_BOOKING_OPEN = false;

export type PlanAvailability = "fixed" | "quote" | "sourcing";
export type PlanView = "routine" | "one-time" | "all";

export type PlanService = {
  id: string;
  name: string;
  descriptor: string;
  icon: string;
  tags: string[];
  /** Presentation only (TRACE-214): the catalog category and its "popular" flag. Not in the request draft. */
  categoryId: string;
  popular: boolean;
  availability: PlanAvailability;
  defaultFrequency: PricingFrequency;
  frequencies: PricingFrequency[];
  prices: Partial<Record<PricingFrequency, number>>;
  basePrices?: Partial<Record<PricingFrequency, number>>;
  promotionLabels?: Partial<Record<PricingFrequency, string>>;
  promotionIds?: Partial<Record<PricingFrequency, string>>;
  packageSelections?: Partial<Record<PricingFrequency, PublicPackageSelection>>;
};

function positive(value: unknown): number {
  const amount = Number(value);
  return Number.isFinite(amount) && amount > 0 ? amount : 0;
}

/** A catalog service as the builder plans it. Only a fixed service carries prices. */
export function toPlanService(service: Service): PlanService {
  const availability: PlanAvailability = service.availability ?? "sourcing";
  const published: Partial<Record<PricingFrequency, number>> = availability === "fixed" ? {
    weekly: service.weeklyPrice,
    "bi-monthly": service.biMonthlyPrice,
    monthly: service.avgMonthlyPrice,
    "every-two-months": service.everyTwoMonthsPrice,
    quarterly: service.quarterlyPrice,
    "one-time": service.oneTimePrice,
  } : {};
  const prices = Object.fromEntries(Object.entries(published).filter(([, value]) => positive(value) > 0)) as Partial<Record<PricingFrequency, number>>;
  const priced = pricingFrequencies.filter((frequency) => positive(prices[frequency]) > 0);
  const offered = (service.availableFrequencies ?? []).filter((frequency) => pricingFrequencies.includes(frequency));
  const frequencies = availability === "fixed" && priced.length > 0
    ? priced
    : offered.length > 0 ? offered : [service.defaultFrequency];
  return {
    id: service.id,
    name: service.name,
    descriptor: service.descriptor,
    icon: service.icon,
    tags: service.tags ?? [],
    categoryId: service.categoryId,
    popular: Boolean(service.popular),
    availability: availability === "fixed" && priced.length === 0 ? "quote" : availability,
    defaultFrequency: frequencies.includes(service.defaultFrequency) ? service.defaultFrequency : frequencies[0],
    frequencies,
    prices,
    basePrices: service.basePrices,
    promotionLabels: service.promotionLabels,
    promotionIds: service.promotionIds,
    packageSelections: service.packageSelections,
  };
}

/** The cadence a line uses: the homeowner's choice when the service still offers it. */
export function planFrequency(service: PlanService, chosen: PricingFrequency | undefined): PricingFrequency {
  return chosen && service.frequencies.includes(chosen) ? chosen : service.defaultFrequency;
}

export function isRecurring(frequency: PricingFrequency): boolean {
  return frequency !== "one-time";
}

/** Rail filter and search. Search always looks across every service. */
export function matchesView(service: PlanService, view: PlanView, query: string): boolean {
  const text = query.trim().toLowerCase();
  if (text) return [service.name, service.descriptor, ...service.tags].some((value) => value.toLowerCase().includes(text));
  // The catalog publishes a cadence only with a price, so a quoted or unsourced service
  // belongs to both starting points: its schedule is agreed with the quote.
  if (view === "all" || service.availability !== "fixed") return true;
  return view === "routine" ? service.frequencies.some(isRecurring) : service.frequencies.includes("one-time");
}

export type PlanGroup = "recurring" | "one-time" | "open";

/** Ledger section: priced lines by cadence; a line without a published price has no cadence yet. */
export function planGroup(service: PlanService, frequency: PricingFrequency): PlanGroup {
  if (service.availability !== "fixed") return "open";
  return isRecurring(frequency) ? "recurring" : "one-time";
}

/** One row of `find_public_eligible_providers`, as far as the builder reads it. */
export type EligibleRow = { path?: unknown; effective_price?: unknown };

/**
 * What a plan line can truthfully say.
 * - `network`: no ZIP yet, so this is the catalog's published state, not this address.
 * - `local`: the answer for the entered ZIP and cadence.
 */
export type LineStatus =
  | { kind: "network"; availability: PlanAvailability; price: number }
  | { kind: "checking" }
  | { kind: "error" }
  | { kind: "local"; path: "fixed"; price: number }
  | { kind: "local"; path: "quote" | "unavailable" };

export function networkStatus(service: PlanService, frequency: PricingFrequency): LineStatus {
  const price = service.availability === "fixed" ? positive(service.prices[frequency]) : 0;
  return { kind: "network", availability: price > 0 ? "fixed" : service.availability === "fixed" ? "quote" : service.availability, price };
}

/** Lowest published price among eligible providers, else a quote path, else not available. */
export function localStatus(rows: readonly EligibleRow[]): LineStatus {
  const prices = rows.filter((row) => row.path === "fixed").map((row) => positive(row.effective_price)).filter((price) => price > 0);
  if (prices.length > 0) return { kind: "local", path: "fixed", price: Math.min(...prices) };
  if (rows.some((row) => row.path === "quote" || row.path === "fixed")) return { kind: "local", path: "quote" };
  return { kind: "local", path: "unavailable" };
}

export function linePrice(status: LineStatus): number {
  if (status.kind === "network") return status.price;
  return status.kind === "local" && status.path === "fixed" ? status.price : 0;
}

export type PlanLine = { service: PlanService; frequency: PricingFrequency; status: LineStatus };

export type PlanTotals = {
  /** Priced lines summed per cadence, in cadence order. Cadences are never added together. */
  priced: { frequency: PricingFrequency; amount: number }[];
  quotes: number;
  unavailable: number;
  pending: number;
};

export function planTotals(lines: readonly PlanLine[]): PlanTotals {
  const sums = new Map<PricingFrequency, number>();
  let quotes = 0;
  let unavailable = 0;
  let pending = 0;
  for (const { frequency, status } of lines) {
    const price = linePrice(status);
    if (price > 0) sums.set(frequency, (sums.get(frequency) ?? 0) + price);
    else if (status.kind === "checking" || status.kind === "error") pending += 1;
    else if (status.kind === "local" ? status.path === "unavailable" : status.availability === "sourcing") unavailable += 1;
    else quotes += 1;
  }
  return {
    priced: pricingFrequencies.filter((frequency) => sums.has(frequency)).map((frequency) => ({ frequency, amount: sums.get(frequency)! })),
    quotes,
    unavailable,
    pending,
  };
}

/**
 * TRACE-214: where a line sits in the C+ plan and review. A line is in a fixed group only while
 * it has a price to show. A quote, a service with no eligible provider, an unfinished check and a
 * failed check all sit in "Quotes & coverage to resolve", so none reads as priced or booked.
 * Display only: `planGroup`, `planTotals` and the request draft are unchanged.
 */
export type PlanSection = "recurring" | "one-time" | "unresolved";

export function planSection(line: PlanLine): PlanSection {
  if (linePrice(line.status) <= 0) return "unresolved";
  return isRecurring(line.frequency) ? "recurring" : "one-time";
}

export const PLAN_SECTIONS: readonly { id: PlanSection; title: string }[] = [
  { id: "recurring", title: "Recurring care" },
  { id: "one-time", title: "One-time projects" },
  { id: "unresolved", title: "Quotes & coverage to resolve" },
];

/** What a line's status amounts to, in the same terms `planTotals` counts. */
export type LineOutcome = "priced" | "quote" | "unavailable" | "checking" | "error";

export function lineOutcome(status: LineStatus): LineOutcome {
  if (status.kind === "checking" || status.kind === "error") return status.kind;
  if (linePrice(status) > 0) return "priced";
  if (status.kind === "local" ? status.path === "unavailable" : status.availability === "sourcing") return "unavailable";
  return "quote";
}

/** The lowest published price of a fixed service across its cadences, for a catalog card. */
export function lowestPublished(service: PlanService): { frequency: PricingFrequency; price: number; several: boolean } | null {
  if (service.availability !== "fixed") return null;
  const prices = service.frequencies.map((frequency) => ({ frequency, price: positive(service.prices[frequency]) })).filter((item) => item.price > 0);
  const lowest = prices.reduce<(typeof prices)[number] | null>((best, item) => !best || item.price < best.price ? item : best, null);
  return lowest ? { ...lowest, several: prices.length > 1 } : null;
}

export const ALL_SERVICES = "all";
export const SUGGESTED_SERVICES = "suggested";

/**
 * Catalog filter for the C+ studio. `scope` is every service, the suggestions for the chosen home
 * details, or one catalog category id. Search looks across every service whatever is chosen.
 */
export function matchesCatalog(service: PlanService, scope: string, view: PlanView, query: string, suggestedIds: ReadonlySet<string>): boolean {
  if (query.trim()) return matchesView(service, "all", query);
  if (scope === SUGGESTED_SERVICES ? !suggestedIds.has(service.id) : scope !== ALL_SERVICES && service.categoryId !== scope) return false;
  return matchesView(service, view, "");
}

/** The catalog's own categories that hold at least one service, in catalog order. */
export function catalogCategories<T extends { id: string }>(categories: readonly T[], services: readonly PlanService[]): T[] {
  return categories.filter((category) => services.some((service) => service.categoryId === category.id));
}

export type PlanHandoff = { kind: "request" } | { kind: "early_access" };

/** Where the plan goes next. A failed or unfinished admission read is never read as access. */
export function planHandoff(access: TrialAccess | null, publicBookingOpen: boolean = PUBLIC_BOOKING_OPEN): PlanHandoff {
  if (publicBookingOpen) return { kind: "request" };
  return access && bookingState(access) === "invited" ? { kind: "request" } : { kind: "early_access" };
}

/** Session key the request page imports and clears (src/app/request/page.tsx, importBuilder). */
export const PLAN_DRAFT_KEY = "homePlanSelection";

/**
 * The plan as the request page reads it. No provider is bound: matching and the address
 * check happen in the request, so a ZIP result shown here is never carried as an offer.
 */
export function buildPlanDraft(lines: readonly PlanLine[], zip: string) {
  return {
    selectedServiceIds: lines.map(({ service }) => service.id),
    frequencies: Object.fromEntries(lines.map(({ service, frequency }) => [service.id, frequency])),
    matchingZip: /^\d{5}$/.test(zip) ? zip : undefined,
    requestedServices: lines.map(({ service, frequency }) => ({
      id: service.id,
      name: service.name,
      availability: service.availability,
      descriptor: service.descriptor,
      defaultFrequency: service.defaultFrequency,
      frequencies: service.frequencies,
      prices: service.prices,
      basePrices: service.basePrices,
      promotionLabels: service.promotionLabels,
      promotionIds: service.promotionIds,
      ...service.packageSelections?.[frequency],
    })),
  };
}
