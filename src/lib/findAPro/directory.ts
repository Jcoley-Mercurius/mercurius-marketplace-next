// TRACE-206: what the Find a Pro directory shows for a filter and a search. Pure functions over
// the public reads the page already makes (r0_public_providers, the active catalog); nothing here
// decides who is listed, ranks anyone or infers coverage.
//
// The rule the owner approved on 2026-12-25:
// - All services: every listed provider, once, in the listing's own order.
// - A category: the listed providers with a service in that category.
// - A service: the listed providers whose listing names exactly that service.
// - A provider the listing returns with no service appears under All services only.
// A filter never removes a provider from the listing, and the order is never changed.

import { validSlug, type CardContext } from "@/lib/providerProfile/model";

export type DirectoryCategory = { id: string; name: string };
export type DirectoryService = { id: string; name: string; category_id: string };
export type DirectoryProvider = { id: string; name: string; location: string | null; services: string[] | null };

export type DirectoryFilter =
  | { kind: "all" }
  | { kind: "category"; categoryId: string }
  | { kind: "service"; serviceId: string };

export const ALL_FILTER: DirectoryFilter = { kind: "all" };

/** Cards shown before "Show more": a long network does not load every cover at once. */
export const RESULTS_PAGE = 12;

/** The region the hero search, the service tiles and the profile return all lead to. */
export const RESULTS_ANCHOR = "find-a-professional";

type Params = Pick<URLSearchParams, "get">;

/** The filter ids an address asks for, validated as catalog-shaped ids but not yet against the catalog. */
export function requestedFilter(params: Params): { categoryId: string | null; serviceId: string | null } {
  return { categoryId: validSlug(params.get("category")), serviceId: validSlug(params.get("service")) };
}

/**
 * The filter in force. An id counts only while the active catalog holds it; a service wins over a
 * category when an address names both; anything else is All services.
 */
export function resolveFilter(
  requested: { categoryId: string | null; serviceId: string | null },
  catalog: { categories: readonly DirectoryCategory[]; services: readonly DirectoryService[] },
): DirectoryFilter {
  if (requested.serviceId && catalog.services.some((service) => service.id === requested.serviceId)) {
    return { kind: "service", serviceId: requested.serviceId };
  }
  if (requested.categoryId && catalog.categories.some((category) => category.id === requested.categoryId)) {
    return { kind: "category", categoryId: requested.categoryId };
  }
  return ALL_FILTER;
}

export const sameFilter = (left: DirectoryFilter, right: DirectoryFilter) =>
  left.kind === right.kind
  && (left.kind !== "category" || left.categoryId === (right as typeof left).categoryId)
  && (left.kind !== "service" || left.serviceId === (right as typeof left).serviceId);

/** The catalog name of what a filter narrows to, or null for All services. */
export function filterLabel(
  filter: DirectoryFilter,
  catalog: { categories: readonly DirectoryCategory[]; services: readonly DirectoryService[] },
): string | null {
  if (filter.kind === "category") return catalog.categories.find((category) => category.id === filter.categoryId)?.name ?? null;
  if (filter.kind === "service") return catalog.services.find((service) => service.id === filter.serviceId)?.name ?? null;
  return null;
}

/** The categories with at least one listed provider, in catalog order, with their unique provider counts. */
export function categoriesWithProviders<TCategory extends DirectoryCategory>(
  categories: readonly TCategory[],
  services: readonly DirectoryService[],
  providers: readonly DirectoryProvider[],
): Array<{ category: TCategory; count: number }> {
  const categoryOf = new Map(services.map((service) => [service.id, service.category_id]));
  return categories
    .map((category) => ({
      category,
      count: providers.filter((provider) => provider.services?.some((id) => categoryOf.get(id) === category.id)).length,
    }))
    .filter((entry) => entry.count > 0);
}

/** The listed providers a filter shows, each once, in the listing's order. */
export function providersForFilter<TProvider extends DirectoryProvider>(
  providers: readonly TProvider[],
  filter: DirectoryFilter,
  services: readonly DirectoryService[],
): TProvider[] {
  if (filter.kind === "all") return [...providers];
  if (filter.kind === "service") return providers.filter((provider) => provider.services?.includes(filter.serviceId));
  const inCategory = new Set(services.filter((service) => service.category_id === filter.categoryId).map((service) => service.id));
  return providers.filter((provider) => provider.services?.some((id) => inCategory.has(id)));
}

/** The existing search: business name, base location text and listed service names. Not coverage. */
export function matchesSearch(provider: DirectoryProvider, search: string, serviceName: (id: string) => string): boolean {
  const query = search.trim().toLowerCase();
  if (!query) return true;
  return [provider.name, provider.location ?? "", ...(provider.services ?? []).map(serviceName)]
    .some((value) => value.toLowerCase().includes(query));
}

/**
 * What a card may lead with under a filter. A service filter allows only that service's offer; a
 * category only an offer from that category; All services the provider's first published offer.
 */
export function cardContextFor(filter: DirectoryFilter, services: readonly DirectoryService[]): CardContext {
  if (filter.kind === "service") return { kind: "service", serviceId: filter.serviceId };
  if (filter.kind === "category") {
    return { kind: "category", serviceIds: new Set(services.filter((service) => service.category_id === filter.categoryId).map((service) => service.id)) };
  }
  return { kind: "all" };
}

/**
 * The directory address for a search and filter, built on the current one so the hash and any
 * unrelated parameter are kept. Only the directory's own three parameters change.
 */
export function directoryAddress(href: string, state: { search: string; filter: DirectoryFilter }): string {
  const url = new URL(href);
  if (state.search.trim()) url.searchParams.set("q", state.search);
  else url.searchParams.delete("q");
  url.searchParams.delete("category");
  url.searchParams.delete("service");
  if (state.filter.kind === "category") url.searchParams.set("category", state.filter.categoryId);
  if (state.filter.kind === "service") url.searchParams.set("service", state.filter.serviceId);
  return `${url.pathname}${url.search}${url.hash}`;
}

/** One sentence for the results region. It is only built once the listing has been read. */
export function resultsSummary(count: number, label: string | null, search: string): string {
  const noun = count === 1 ? "professional" : "professionals";
  const scope = label ? ` for ${label}` : "";
  const query = search.trim() ? ` matching “${search.trim()}”` : "";
  return `${count} ${noun}${scope}${query}`;
}

/** How many cards to render so a given provider's card exists (the profile's return target). */
export function pageSizeToReveal(index: number, current: number): number {
  if (index < current) return current;
  return Math.ceil((index + 1) / RESULTS_PAGE) * RESULTS_PAGE;
}

// ---------------------------------------------------------------------------------------------
// "Discover local businesses" (TRACE-207). Owner-approved rule, 2026-12-26: every listed provider
// with its own introduction and a photo of its own linked to a service it lists is a candidate;
// candidates take turns in alphabetical order, one per day. Nothing is ranked, weighted, paid
// for or personalised, and the business keeps its ordinary card in the results.
// ---------------------------------------------------------------------------------------------

type SpotlightPhoto = { service_ids?: readonly string[]; sort_order: number };

/** The provider's first own photo linked to a service it currently lists, or null. */
export function spotlightPhotoFor<P extends SpotlightPhoto>(provider: { services: string[] | null }, photos: readonly P[] | undefined): P | null {
  const listed = new Set(provider.services ?? []);
  const linked = (photos ?? []).filter((photo) => photo.service_ids?.some((id) => listed.has(id)));
  return linked.length ? [...linked].sort((a, b) => a.sort_order - b.sort_order)[0] : null;
}

/** Candidates in the rotation's order: business name, then id so two equal names keep one order. */
export function spotlightCandidates<T extends { id: string; name: string; bio: string | null; services: string[] | null }>(
  providers: readonly T[],
  photos: ReadonlyMap<string, readonly SpotlightPhoto[]> | null,
): T[] {
  if (!photos) return [];
  return providers
    .filter((provider) => Boolean(provider.bio?.trim()) && spotlightPhotoFor(provider, photos.get(provider.id)) !== null)
    .sort((a, b) => a.name.localeCompare(b.name, "en", { sensitivity: "base" }) || a.id.localeCompare(b.id));
}

/** The calendar day in Lee County, Florida, as a whole number of days, so every visitor sees the same business. */
export function spotlightDay(now: Date): number {
  // Read by part, not by parsing a formatted string, so a browser's own date layout cannot matter.
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", year: "numeric", month: "numeric", day: "numeric" }).formatToParts(now);
  const part = (type: string) => Number(parts.find((item) => item.type === type)?.value);
  const [year, month, day] = [part("year"), part("month"), part("day")];
  return Math.floor(Date.UTC(year, month - 1, day) / 86_400_000);
}

/** Today's business, or null when no listed provider qualifies. */
export function spotlightFor<T extends { id: string; name: string; bio: string | null; services: string[] | null }>(
  providers: readonly T[],
  photos: ReadonlyMap<string, readonly SpotlightPhoto[]> | null,
  day: number,
): T | null {
  const candidates = spotlightCandidates(providers, photos);
  if (!Number.isFinite(day)) return null;
  return candidates.length ? candidates[((day % candidates.length) + candidates.length) % candidates.length] : null;
}

export const SPOTLIGHT_NOTE = "Listed businesses with an introduction and a photo of their work take turns here, one a day, in alphabetical order. Not a ranking, a recommendation or a paid placement.";
