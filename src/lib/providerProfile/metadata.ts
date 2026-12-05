// TRACE-156: page metadata for one provider's public profile (/providers/[id]).
//
// Everything here comes from the public listing row (r0_public_providers), the same read that
// decides whether the profile exists. Nothing is derived that the listing does not state: no
// service, location, credential, rating or price is added to a title or description.

import type { Metadata } from "next";

export const SITE_ORIGIN = "https://www.mercuriusmarketplace.com";
/** The site description from the root layout, reused when a provider has written nothing. */
export const SITE_DESCRIPTION = "Managed home services with local providers throughout Lee County, Florida";
/** The Mercurius logo already served on every page; used when a provider has no logo. */
export const FALLBACK_IMAGE = `${SITE_ORIGIN}/mercurius-logo.png`;

const DESCRIPTION_LIMIT = 160;

export type ListingForMetadata = {
  id: string;
  name: string;
  logo_url: string | null;
  bio: string | null;
  tagline: string | null;
};

export type ListingRead =
  | { status: "ready"; listing: ListingForMetadata }
  /** Not in the public listing: unlisted, withdrawn, never existed, or not a provider id. */
  | { status: "missing" }
  /** The listing could not be read. Nothing is claimed either way. */
  | { status: "unavailable" };

const clean = (value: string | null | undefined) => value?.replace(/\s+/g, " ").trim() || null;

/** At most `limit` characters, cut at a word boundary with an ellipsis. */
export function shorten(value: string, limit = DESCRIPTION_LIMIT): string {
  if (value.length <= limit) return value;
  const cut = value.slice(0, limit - 1);
  const space = cut.lastIndexOf(" ");
  return `${(space > limit / 2 ? cut.slice(0, space) : cut).replace(/[\s,;:.–-]+$/, "")}…`;
}

/** The provider's own words first (tagline, then description); otherwise the site description. */
export function providerDescription(listing: ListingForMetadata): string {
  const own = clean(listing.tagline) ?? clean(listing.bio);
  return own ? shorten(own) : `${listing.name} on Mercurius. ${SITE_DESCRIPTION}.`;
}

/** Only an https image is offered to a share preview; anything else falls back to the brand. */
export function providerImage(listing: ListingForMetadata): { url: string; alt: string } {
  const logo = listing.logo_url?.trim();
  if (logo) {
    try {
      if (new URL(logo).protocol === "https:") return { url: logo, alt: `${listing.name} logo` };
    } catch { /* not a URL: use the fallback */ }
  }
  return { url: FALLBACK_IMAGE, alt: "Mercurius" };
}

export function providerMetadata(read: ListingRead): Metadata {
  // Unreadable: keep the site's default metadata rather than describe a provider we could not confirm.
  if (read.status === "unavailable") return {};
  // The page shows "Provider not found"; search engines are asked not to index that address.
  if (read.status === "missing") return { title: "Provider not found | Mercurius", robots: { index: false, follow: true } };

  const { listing } = read;
  const title = `${listing.name} | Mercurius`;
  const description = providerDescription(listing);
  const image = providerImage(listing);
  // One address per provider, as the sitemap lists it. The service and directory query values
  // choose a view of the same profile and are left out.
  const url = `${SITE_ORIGIN}/providers/${listing.id}`;
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: { type: "website", siteName: "Mercurius", title, description, url, images: [image] },
    twitter: { card: "summary", title, description, images: [image] },
  };
}
