// TRACE-203: the /pricing explorer's presentation model. Pure functions over the catalog that
// useServiceCatalog already returns. Nothing here computes a price, decides eligibility or reads
// coverage: it words, counts, filters and orders what the governed catalog read supplied.
import { earlyAccessHref } from "@/lib/earlyAccessExperience";
import { priceKindLabel } from "@/lib/pricingContent";
import type { Service, ServiceCategory, ServiceFrequency } from "@/lib/serviceData";

export type Availability = "fixed" | "quote" | "sourcing";
export type AvailabilityFilter = "all" | Availability;
export type SortOrder = "availability" | "name";
export const ALL_CATEGORIES = "all";
/** Rows added by each "Show more". */
export const PAGE_SIZE = 12;

/** A service without a recorded state is never read as covered. */
export const availabilityOf = (service: Pick<Service, "availability">): Availability => service.availability ?? "sourcing";

/**
 * One wording per state, wherever the explorer names it. The third state uses the approved
 * unavailable wording (CFG-002), which forbids implying that sourcing is underway.
 */
export const AVAILABILITY_COPY: Record<Availability, { label: string; filterLabel: string; summary: string; rowTitle: string; rowDetail: string }> = {
  fixed: { label: "Live price", filterLabel: "Live prices only", summary: "Published starting rates", rowTitle: "Live price", rowDetail: "" },
  quote: { label: "Quote available", filterLabel: "Quote available", summary: "Scope and price confirmed first", rowTitle: "Custom quote", rowDetail: "Scope and price confirmed before work begins" },
  sourcing: { label: "Not available yet", filterLabel: "Not available yet", summary: "No listed provider yet", rowTitle: "Not available yet in your area", rowDetail: "Join early access to show interest" },
};
export const AVAILABILITY_ORDER: readonly Availability[] = ["fixed", "quote", "sourcing"];
export const FILTER_OPTIONS: readonly { value: AvailabilityFilter; label: string }[] = [
  { value: "all", label: "All pricing options" },
  ...AVAILABILITY_ORDER.map((value) => ({ value, label: AVAILABILITY_COPY[value].filterLabel })),
];

// ── Prices ────────────────────────────────────────────────────────────────────────────────────

export type PublicPriceCell = {
  frequency: ServiceFrequency;
  /** "From $120": the published starting rate, never a total. */
  amount: string;
  /** How the rate is charged, in the page's existing words; empty for one-time. */
  suffix: string;
  /** The provider's base price, only when the catalog read supplied an active promotion below it. */
  base: string | null;
  promotionLabel: string | null;
};

type Priced = Pick<Service, "weeklyPrice" | "avgMonthlyPrice" | "biMonthlyPrice" | "everyTwoMonthsPrice" | "quarterlyPrice" | "oneTimePrice" | "basePrices" | "promotionIds" | "promotionLabels">;

/** Exact cadence wording. A weekly or quarterly per-visit rate is never restated as a monthly figure. */
const RECURRING: readonly { frequency: Exclude<ServiceFrequency, "one-time">; suffix: string; read: (service: Priced) => number | undefined }[] = [
  { frequency: "weekly", suffix: "/visit (weekly)", read: (service) => service.weeklyPrice },
  { frequency: "monthly", suffix: "/month", read: (service) => service.avgMonthlyPrice },
  { frequency: "bi-monthly", suffix: "/visit (every 2 weeks)", read: (service) => service.biMonthlyPrice },
  { frequency: "every-two-months", suffix: "/visit (every 2 months)", read: (service) => service.everyTwoMonthsPrice },
  { frequency: "quarterly", suffix: "/visit (quarterly)", read: (service) => service.quarterlyPrice },
];

function cell(service: Priced, frequency: ServiceFrequency, effective: number, suffix: string): PublicPriceCell {
  const base = service.basePrices?.[frequency];
  const promoted = Boolean(service.promotionIds?.[frequency] && base && base > effective);
  return {
    frequency,
    amount: priceKindLabel("starting_at", effective),
    suffix,
    base: promoted && base ? priceKindLabel("exact", base) : null,
    promotionLabel: promoted ? service.promotionLabels?.[frequency] || "Limited-time price" : null,
  };
}

const positive = (value: number | undefined): value is number => typeof value === "number" && Number.isFinite(value) && value > 0;

/** The one-time starting rate of a fixed-price service, or null: "Not offered", never zero or free. */
export function oneTimePrice(service: Priced & Pick<Service, "availability">): PublicPriceCell | null {
  if (availabilityOf(service) !== "fixed" || !positive(service.oneTimePrice)) return null;
  return cell(service, "one-time", service.oneTimePrice, "");
}

/** The first recurring rate the service publishes, in the order the page has always used. */
export function recurringPrice(service: Priced & Pick<Service, "availability">): PublicPriceCell | null {
  if (availabilityOf(service) !== "fixed") return null;
  for (const option of RECURRING) {
    const value = option.read(service);
    if (positive(value)) return cell(service, option.frequency, value, option.suffix);
  }
  return null;
}

/**
 * TRACE-205: every recurring rate the service publishes, in the same order and words. The service
 * page lists them all; the explorer's one recurring column shows the first.
 */
export function recurringPrices(service: Priced & Pick<Service, "availability">): PublicPriceCell[] {
  if (availabilityOf(service) !== "fixed") return [];
  return RECURRING.flatMap((option) => {
    const value = option.read(service);
    return positive(value) ? [cell(service, option.frequency, value, option.suffix)] : [];
  });
}

export const NOT_OFFERED = "Not offered";
/** A cell as one phrase, for accessible names: "From $120/visit (weekly)" or "Not offered". */
export const priceText = (price: PublicPriceCell | null) => (price ? `${price.amount}${price.suffix}` : NOT_OFFERED);

// ── Counts ────────────────────────────────────────────────────────────────────────────────────

export type CatalogSummary = Record<Availability, number> & { total: number };

/** Totals of the whole catalog, whatever is searched or filtered. */
export function summarize(services: readonly Pick<Service, "availability">[]): CatalogSummary {
  const summary: CatalogSummary = { fixed: 0, quote: 0, sourcing: 0, total: services.length };
  for (const service of services) summary[availabilityOf(service)] += 1;
  return summary;
}

export type CategoryOption = { id: string; name: string; count: number };
/** Holds services whose category the category read did not return, so none drops out. */
export const UNLISTED_CATEGORY = { id: "other-services", name: "Other services" };

/** Every category the catalog returned that has a service, in catalog order, with its catalog total. */
export function categoryOptions(categories: readonly Pick<ServiceCategory, "id" | "name">[], services: readonly Pick<Service, "categoryId">[]): CategoryOption[] {
  const known = new Set(categories.map((category) => category.id));
  const count = (id: string) => services.filter((service) => service.categoryId === id).length;
  const unlisted = services.filter((service) => !known.has(service.categoryId)).length;
  return [
    ...categories.map(({ id, name }) => ({ id, name, count: count(id) })).filter((option) => option.count > 0),
    ...(unlisted > 0 ? [{ ...UNLISTED_CATEGORY, count: unlisted }] : []),
  ];
}

// ── Search, filter, order ─────────────────────────────────────────────────────────────────────

export type ExplorerState = { query: string; category: string; availability: AvailabilityFilter; sort: SortOrder; shown: number };
export const INITIAL_STATE: ExplorerState = { query: "", category: ALL_CATEGORIES, availability: "all", sort: "availability", shown: PAGE_SIZE };
export const hasFilters = (state: ExplorerState) => state.query.trim() !== "" || state.category !== ALL_CATEGORIES || state.availability !== "all";

const fold = (value: string) => value.toLowerCase().replace(/\s+/g, " ").trim();

/**
 * Case-insensitive match on the service's name, its category's name and its description; every
 * word of the query must appear. No aliases and no tags: a search never suggests a service the
 * catalog does not name.
 */
export function matchesQuery(service: Pick<Service, "name" | "descriptor">, categoryName: string, query: string): boolean {
  const words = fold(query).split(" ").filter(Boolean);
  if (words.length === 0) return true;
  const text = fold(`${service.name} ${categoryName} ${service.descriptor ?? ""}`);
  return words.every((word) => text.includes(word));
}

export type ExplorerResults<Row> = { matching: Row[]; visible: Row[]; remaining: number };

/**
 * The rows for the current search, category and availability, ordered and cut to what is shown.
 * Default order: live prices, then quotes, then not available, each in catalog order. By name:
 * alphabetical. Nothing is removed except by the visitor's own search and filters.
 */
export function explore<Row extends Pick<Service, "id" | "name" | "descriptor" | "categoryId" | "availability">>(
  services: readonly Row[], categories: readonly Pick<ServiceCategory, "id" | "name">[], state: ExplorerState,
): ExplorerResults<Row> {
  const names = new Map(categories.map((category) => [category.id, category.name]));
  const categoryOf = (service: Row) => (names.has(service.categoryId) ? service.categoryId : UNLISTED_CATEGORY.id);
  const filtered = services.filter((service) =>
    (state.category === ALL_CATEGORIES || categoryOf(service) === state.category)
    && (state.availability === "all" || availabilityOf(service) === state.availability)
    && matchesQuery(service, names.get(service.categoryId) ?? UNLISTED_CATEGORY.name, state.query));
  const matching = state.sort === "name"
    ? [...filtered].sort((left, right) => left.name.localeCompare(right.name, "en", { sensitivity: "base" }))
    : AVAILABILITY_ORDER.flatMap((availability) => filtered.filter((service) => availabilityOf(service) === availability));
  const visible = matching.slice(0, Math.max(PAGE_SIZE, state.shown));
  return { matching, visible, remaining: matching.length - visible.length };
}

/** "81 services", "1 service". */
export const countLabel = (count: number) => `${count} service${count === 1 ? "" : "s"}`;

/** What the result count says and announces: the filtered number, never the catalog total. */
export function resultsLabel(matching: number, state: ExplorerState, categoryName: string | null): string {
  const parts = [
    state.query.trim() ? `matching “${state.query.trim()}”` : "",
    categoryName ? `in ${categoryName}` : "",
    state.availability !== "all" ? `· ${AVAILABILITY_COPY[state.availability].label.toLowerCase()}` : "",
  ].filter(Boolean);
  return [countLabel(matching), ...parts].join(" ");
}

// ── Shortcuts and links ───────────────────────────────────────────────────────────────────────

/** Shortcut services, by catalog id. One that is not in the current catalog gets no shortcut. */
export const QUICK_SEARCH_IDS = ["house-cleaning", "lawn-mowing", "pool-service", "handyman"] as const;

/** The shortcut's query is the name the catalog gives the service now. */
export function quickSearches(services: readonly Pick<Service, "id" | "name">[]): { id: string; name: string }[] {
  return QUICK_SEARCH_IDS.flatMap((id) => {
    const service = services.find((item) => item.id === id);
    return service ? [{ id, name: service.name }] : [];
  });
}

/** A shortcut searches for the name and clears what could hide it. */
export const quickSearchState = (state: ExplorerState, name: string): ExplorerState => ({ ...INITIAL_STATE, sort: state.sort, query: name });

/** A summary group toggles its own filter; the select shows the same value. */
export const toggleAvailability = (state: ExplorerState, availability: Availability): ExplorerState =>
  ({ ...state, availability: state.availability === availability ? "all" : availability, shown: PAGE_SIZE });

/** There is no service page and no booking from here: every state leads to early access with the service preselected. */
export const serviceInterestHref = (serviceId: string) => earlyAccessHref([serviceId]);

// ── What the page may show ────────────────────────────────────────────────────────────────────

export type CatalogView = "loading" | "error" | "empty" | "ready";

/**
 * Counts, rates and availability are shown only for a successful current read. A failed or
 * partial read is an error, never "nothing is available"; a successful read of no services is
 * its own state.
 */
export function catalogView({ loading, error, empty, count }: { loading: boolean; error: boolean; empty: boolean; count: number }): CatalogView {
  if (loading) return "loading";
  if (error) return "error";
  return empty || count === 0 ? "empty" : "ready";
}
