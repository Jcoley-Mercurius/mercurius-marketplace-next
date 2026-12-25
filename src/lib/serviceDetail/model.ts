// TRACE-205: which service pages exist, what each links to, and how the governed catalog read is
// worded on them. Pure functions: nothing here reads data, computes a price or decides eligibility.
import type { Metadata } from "next";
import { SITE_ORIGIN } from "@/lib/providerProfile/metadata";
import { serviceImageFor } from "@/lib/providerProfile/serviceImagery";
import { AVAILABILITY_COPY, availabilityOf, catalogView, oneTimePrice, recurringPrices, type Availability, type PublicPriceCell } from "@/lib/pricingPage/model";
import type { Service } from "@/lib/serviceData";
import { fallbackPublicCatalog, type PublicCatalog } from "@/lib/servicesPage/catalog";
import { serviceRowHref } from "@/lib/servicesPage/rowAnchor";
import { serviceDetailHref, serviceDetailHrefFor, serviceDetailId } from "@/lib/serviceDetail/routes";
import { RELATED_TILE_PHOTOS, SERVICE_DETAIL_IDS, SERVICE_DETAIL_REGISTRY, type DetailPhoto, type ServiceDetailEntry, type ServiceDetailId } from "@/lib/serviceDetail/registry";

export { serviceDetailHref, serviceDetailHrefFor, serviceDetailId };

export const serviceDetailUrl = (id: ServiceDetailId) => `${SITE_ORIGIN}${serviceDetailHref(id)}`;

export type RelatedService = { id: string; name: string; href: string; kind: "page" | "catalog_row"; photo: DetailPhoto };

export type ServiceDetailPage =
  /** No reviewed page for this id, or the catalog was read and the service is not active in it. */
  | { status: "not_found" }
  | {
    status: "ready";
    entry: ServiceDetailEntry;
    /** The catalog's name for the service. */
    name: string;
    /** "unavailable": the catalog could not be read, so the name is the built-in one and nothing is said about the catalog. */
    catalog: "ready" | "unavailable";
    related: RelatedService[];
  };

function relatedPhoto(serviceId: string): DetailPhoto | null {
  const own = RELATED_TILE_PHOTOS[serviceId];
  if (own) return own;
  const image = serviceImageFor(serviceId);
  return image ? { src: image.wide.src, srcSet: image.wide.srcSet, width: image.wide.width, height: image.wide.height, alt: "" } : null;
}

/**
 * What the route shows for an address.
 *
 * A failed catalog read is not a missing service: the reviewed page still renders, with the
 * built-in name, and related services are limited to the other reviewed pages (an active catalog
 * row cannot be confirmed). Only a successful read that does not hold the service is "not found".
 */
export function resolveServiceDetail(param: unknown, catalog: PublicCatalog | null): ServiceDetailPage {
  const id = serviceDetailId(param);
  if (!id) return { status: "not_found" };
  const entry = SERVICE_DETAIL_REGISTRY[id];
  const source = catalog ?? fallbackPublicCatalog();
  const service = source.services.find((item) => item.id === id);
  if (!service) return { status: "not_found" };

  const related = entry.related.flatMap((relatedId): RelatedService[] => {
    const item = source.services.find((candidate) => candidate.id === relatedId);
    const photo = relatedPhoto(relatedId);
    if (!item || !photo) return [];
    const page = serviceDetailHrefFor(relatedId);
    if (page) return [{ id: relatedId, name: item.name, href: page, kind: "page", photo }];
    // Without a confirmed catalog there is no confirmed row to link to.
    return catalog ? [{ id: relatedId, name: item.name, href: `/services${serviceRowHref(relatedId)}`, kind: "catalog_row", photo }] : [];
  });
  return { status: "ready", entry, name: service.name, catalog: catalog ? "ready" : "unavailable", related };
}

/** Title, description, canonical address and share preview of one service page. */
export function serviceDetailMetadata(page: ServiceDetailPage): Metadata {
  if (page.status === "not_found") return { title: "Service not found | Mercurius Marketplace", robots: { index: false, follow: true } };
  const { entry } = page;
  const url = serviceDetailUrl(entry.id);
  const image = { url: `${SITE_ORIGIN}${entry.photos.hero.src}`, alt: entry.photos.hero.alt };
  return {
    title: entry.meta.title,
    description: entry.meta.description,
    alternates: { canonical: url },
    openGraph: { type: "website", siteName: "Mercurius", title: entry.meta.title, description: entry.meta.description, url, images: [image] },
    twitter: { card: "summary_large_image", title: entry.meta.title, description: entry.meta.description, images: [image] },
  };
}

/** The service pages the sitemap lists: reviewed pages whose service is active in this catalog read. */
export function sitemapServicePaths(catalog: PublicCatalog): string[] {
  return SERVICE_DETAIL_IDS.filter((id) => catalog.services.some((service) => service.id === id)).map(serviceDetailHref);
}

// ── Live pricing ──────────────────────────────────────────────────────────────────────────────

export type ServicePricing =
  | { kind: "loading" }
  /** The catalog read failed. No price, state or absence is claimed. */
  | { kind: "error" }
  /** The read succeeded and does not hold this service. */
  | { kind: "unlisted" }
  | { kind: "fixed"; oneTime: PublicPriceCell | null; recurring: PublicPriceCell[] }
  | { kind: "quote" }
  | { kind: "sourcing" };

/**
 * This service's pricing from the same catalog read, states and price functions as /pricing, so
 * the two pages cannot disagree about a response.
 */
export function servicePricing(serviceId: string, read: { loading: boolean; error: boolean; empty: boolean; services: readonly Service[] }): ServicePricing {
  const view = catalogView({ loading: read.loading, error: read.error, empty: read.empty, count: read.services.length });
  if (view === "loading") return { kind: "loading" };
  if (view === "error") return { kind: "error" };
  const service = view === "ready" ? read.services.find((item) => item.id === serviceId) : undefined;
  if (!service) return { kind: "unlisted" };
  const availability = availabilityOf(service);
  if (availability === "fixed") return { kind: "fixed", oneTime: oneTimePrice(service), recurring: recurringPrices(service) };
  return { kind: availability };
}

/** The state named beside the page's title, or null while it is unknown. */
export function pricingStatus(pricing: ServicePricing): { availability: Availability; label: string } | null {
  if (pricing.kind !== "fixed" && pricing.kind !== "quote" && pricing.kind !== "sourcing") return null;
  return { availability: pricing.kind, label: pricing.kind === "sourcing" ? AVAILABILITY_COPY.sourcing.rowTitle : AVAILABILITY_COPY[pricing.kind].label };
}

export const PRICING_PANEL_COPY = {
  loading: "Checking current pricing and availability…",
  error: { title: "We couldn’t load current pricing and availability.", body: "Nothing is shown until it loads, so no price or availability here is out of date.", retry: "Try again" },
  unlisted: { title: "Pricing isn’t available for this service right now.", body: "The catalog loaded without it. You can still join early access to show interest." },
  fixed: { note: "Published starting rates from active provider packages, not a final quote. Your total is confirmed on your actual scope before work begins." },
  quote: { title: AVAILABILITY_COPY.quote.rowTitle, body: "A provider confirms your scope and price before work begins. No amount is shown until then." },
  sourcing: { title: AVAILABILITY_COPY.sourcing.rowTitle, body: "No listed provider offers this service through Mercurius yet. Join early access to show interest. A provider, a price or a date is not promised." },
  coverage: "Coverage is not confirmed for your specific address.",
} as const;

// ── Providers ─────────────────────────────────────────────────────────────────────────────────

/** Cards shown before the link to the full directory. */
export const PROVIDER_CARD_LIMIT = 3;

/**
 * The listed providers for exactly this service. Membership is the listing's own `services`
 * array (r0_public_providers: active catalog services with a live, review-cleared, eligible
 * offering). Names, declared services and search text are never used to match.
 */
export function providersForService<Row extends { id: string; services: string[] | null }>(listing: readonly Row[], serviceId: string): Row[] {
  return listing.filter((row) => Array.isArray(row.services) && row.services.includes(serviceId));
}

export const PROVIDER_COPY = {
  loading: "Checking listed providers…",
  error: { title: "We couldn’t load providers right now.", body: "This says nothing about who offers the service. Try again, or browse the provider directory." },
  empty: { body: "No provider is listed for this service yet. Join early access to show interest, or browse the provider directory." },
  membership: "A listing here is not confirmation of coverage at your address.",
  browse: "Browse all providers",
} as const;
