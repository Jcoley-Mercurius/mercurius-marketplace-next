// Vendor portal prototype: one row per profile service with the offer a homeowner would see for
// it. Coverage uses the same public-eligibility rules as the storefront (vendorPricing), so a
// service reads as available here only when it would on the public profile.

import { walkthroughLabel } from "./pricingContent";
import { isPubliclyEligibleFixedPackage, isPubliclyEligibleQuotePackage } from "./vendorPricing";

export type ServiceOfferPackage = {
  id: string;
  service_id: string;
  is_active: boolean;
  pricing_mode: string;
  needs_review: boolean | null;
  deposit_amount: number | null;
  name?: string | null;
  description?: string | null;
  tiers: Array<{ price: number }>;
};

export type CatalogServiceRef = { id: string; name: string };

export type ServiceOfferState = "fixed" | "quote" | "in_review" | "none";

export type ServiceOfferRow = {
  key: string;
  /** Catalog id when the profile service matches the catalog; photos are linked by this id. */
  serviceId: string | null;
  label: string;
  state: ServiceOfferState;
  /** The offer line a homeowner reads, e.g. "From $180" or "Quote after walkthrough". */
  terms: string;
  /** What the vendor should understand about this offer. */
  guidance: string;
  summary: string | null;
  isCovered: boolean;
};

const normalize = (value: string) => value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const display = (value: string) => value.replace(/[-_]+/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
const usd = (value: number) => new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: Number.isInteger(value) ? 0 : 2 }).format(value);

export function serviceOfferRows(
  profileServices: readonly string[],
  catalogServices: readonly CatalogServiceRef[],
  packages: readonly ServiceOfferPackage[],
  /** False while the listing is not confirmed public: offers are saved, not yet in front of homeowners. */
  listed = true,
): ServiceOfferRow[] {
  const when = listed ? "" : "Saved. Once your listing is public: ";
  const catalogById = new Map(catalogServices.map((service) => [service.id, service]));
  const unique = [...new Map(profileServices.filter(Boolean).map((raw) => [normalize(raw), raw] as const)).values()];

  return unique.map((raw) => {
    const key = normalize(raw);
    const catalog = catalogServices.find((service) => normalize(service.id) === key || normalize(service.name) === key);
    const keys = new Set([key, catalog ? normalize(catalog.id) : "", catalog ? normalize(catalog.name) : ""].filter(Boolean));
    const matching = packages.filter((item) => {
      const packageService = catalogById.get(item.service_id);
      return keys.has(normalize(item.service_id)) || Boolean(packageService && keys.has(normalize(packageService.name)));
    });
    const fixed = matching.filter((item) => isPubliclyEligibleFixedPackage(item));
    const quote = matching.filter((item) => item.pricing_mode !== "fixed" && isPubliclyEligibleQuotePackage(item));
    const base = { key, serviceId: catalog?.id ?? null, label: catalog?.name ?? display(raw) };

    if (fixed.length > 0) {
      const prices = fixed.flatMap((item) => item.tiers.map((tier) => tier.price)).filter((price) => Number.isFinite(price) && price > 0);
      const lowest = Math.min(...prices);
      return {
        ...base, state: "fixed" as const, isCovered: true,
        terms: prices.length > 1 ? `From ${usd(lowest)}` : `${usd(lowest)} fixed price`,
        guidance: `${when}${quote.length > 0 ? "Homeowners can book this price directly or ask for a quote." : "Homeowners can book this price directly."}`,
        summary: fixed[0].description ?? null,
      };
    }
    if (quote.length > 0) {
      const item = quote[0];
      const deposit = item.pricing_mode === "deposit_quote" && item.deposit_amount ? ` (${usd(item.deposit_amount)})` : "";
      return {
        ...base, state: "quote" as const, isCovered: true,
        terms: `${walkthroughLabel(item.pricing_mode === "deposit_quote" ? "deposit_quote" : "custom_quote")}${deposit}`,
        guidance: `${when}${listed ? "No" : "no"} price is shown. Homeowners send a request, you confirm the scope, and the price is set when they accept your quote.`,
        summary: item.description ?? null,
      };
    }
    if (matching.some((item) => item.is_active && item.needs_review === true)) {
      return {
        ...base, state: "in_review" as const, isCovered: false, terms: "Price in review",
        guidance: "Mercurius is reviewing this price. It is not shown to homeowners until review clears.",
        summary: matching[0].description ?? null,
      };
    }
    return {
      ...base, state: "none" as const, isCovered: false, terms: "No offer yet",
      guidance: "Homeowners see this service as not available from you until you add a fixed price or a quote option.",
      summary: null,
    };
  });
}

export function offerCoverage(packages: readonly ServiceOfferPackage[]) {
  return {
    fixedCount: packages.filter((item) => isPubliclyEligibleFixedPackage(item)).length,
    quoteCount: packages.filter((item) => item.pricing_mode !== "fixed" && isPubliclyEligibleQuotePackage(item)).length,
  };
}
