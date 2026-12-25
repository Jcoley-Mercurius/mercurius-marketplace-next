import { MOSAIC_PHOTOS } from "@/lib/homeownersPage/imagery";
import { responsive, type ResponsiveImage } from "@/lib/servicesPage/imagery";

/**
 * Images for /providers, Find a Pro (TRACE-206). The four made for this page were generated with
 * Higgsfield on the owner's instruction (2026-12-25); none is a photograph of a real person,
 * business, home or job. Provenance and review state: docs/imagery/find-a-pro-imagery-manifest.json.
 * The files are built by scripts/build-services-page-imagery.mjs --set=find-a-pro.
 *
 * They illustrate a kind of home or service. They are never shown on a provider's card, and never
 * as a provider's team, work or results: a card shows only the provider's own logo and photos.
 */
export type Photo = ResponsiveImage & { alt: string };
const image = (key: string, crop: string, widths: readonly number[], ratio: number) => responsive(key, crop, widths, ratio, "find-a-pro");

export const FIND_A_PRO_HERO_IMAGE = {
  alt: "A service professional in a navy polo and grey cap holding a tablet and talking with a homeowner outside a white stucco home with a tile roof and palm trees.",
  /** 3:2, beside the headline from 1024 px. */
  panel: image("hero-find-a-pro", "panel", [720, 1080, 1440, 1872], 3 / 2),
  /** 2:1, below the headline and search on smaller screens. */
  banner: image("hero-find-a-pro", "banner", [640, 960, 1280], 2),
} as const;

/**
 * The services pictured in "Explore by service", by exact catalog id. They are examples: a tile
 * is shown only while its id is an active catalog service, and every category stays reachable
 * from the filters and the full catalog link.
 */
export const EXPLORE_SERVICE_IDS = ["lawn-mowing", "house-cleaning", "pool-service", "handyman", "pressure-washing"] as const;
export type ExploreServiceId = (typeof EXPLORE_SERVICE_IDS)[number];

/** Alt text is empty on the page: the service name beside each photo names its link. */
export const EXPLORE_SERVICE_PHOTOS: Record<ExploreServiceId, ResponsiveImage & { focus?: string }> = {
  // The first four are the approved /homeowners photos (TRACE-201), cropped by the tile.
  "lawn-mowing": { ...MOSAIC_PHOTOS["lawn-mowing"], focus: "object-[45%_50%]" },
  "house-cleaning": { ...MOSAIC_PHOTOS["house-cleaning"], focus: "object-[40%_35%]" },
  "pool-service": { ...MOSAIC_PHOTOS["pool-service"], focus: "object-[50%_60%]" },
  handyman: { ...MOSAIC_PHOTOS.handyman, focus: "object-[55%_35%]" },
  "pressure-washing": image("tile-pressure-washing", "tile", [320, 480, 720], 3 / 2),
};

export const KNOW_YOUR_PRO_IMAGE: Photo = {
  alt: "A service professional in a green polo cleaning the sliding glass door of a screened lanai with a squeegee.",
  ...image("know-your-pro", "split", [640, 960, 1280], 3 / 2),
};

/** Decorative: the closing heading and action carry the meaning. 21:9 from 640 px, 3:2 below. */
export const FIND_A_PRO_CLOSING_IMAGE = {
  wide: image("closing-home", "wide", [960, 1440, 1920, 2880], 21 / 9),
  banner: image("closing-home", "banner", [640, 960, 1280], 3 / 2),
} as const;
