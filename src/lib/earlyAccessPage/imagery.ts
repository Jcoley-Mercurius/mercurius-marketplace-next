import { HOMEOWNERS_HERO_IMAGE } from "@/lib/homeownersPage/imagery";
import { FEATURED_PHOTO_KEYS, featuredPhoto, type ResponsiveImage } from "@/lib/servicesPage/imagery";

/**
 * Images for /early-access (TRACE-208). No new file: every image is an existing reviewed asset
 * in a new placement, recorded in docs/imagery/early-access-imagery-manifest.json.
 *
 * - Hero: the owner-approved /homeowners hero (AI-generated with Higgsfield; not a real person or
 *   home). One image, shown on the entry and on the confirmed-save result.
 * - Shortcuts: the four /services featured photos (Pexels License, verified in
 *   docs/imagery/services-page-imagery-manifest.json).
 *
 * All are representative. None is a provider's team, completed work, a customer or a home
 * Mercurius has served, and a shortcut's photo says nothing about availability.
 */
export const EARLY_ACCESS_HERO_IMAGE: ResponsiveImage & { alt: string } = {
  alt: HOMEOWNERS_HERO_IMAGE.alt,
  ...HOMEOWNERS_HERO_IMAGE.panel,
};

/** Catalog ids offered as photo shortcuts, in display order. A shortcut is shown only when the
 *  live catalog read holds an active service with that id; its label is the catalog's name. */
export const SHORTCUT_SERVICE_IDS = ["lawn-mowing", "pool-service", "house-cleaning", "handyman"] as const;
export type ShortcutServiceId = (typeof SHORTCUT_SERVICE_IDS)[number];

export function isShortcutServiceId(id: string): id is ShortcutServiceId {
  return SHORTCUT_SERVICE_IDS.some((known) => known === id);
}

/** 3:2 card crop. Alt text is empty: the label beside the photo names the checkbox. */
export function shortcutPhoto(id: ShortcutServiceId): ResponsiveImage {
  // Every shortcut id has a reviewed featured photo; the unit test holds the two lists together.
  return featuredPhoto(id as (typeof FEATURED_PHOTO_KEYS)[number]);
}
