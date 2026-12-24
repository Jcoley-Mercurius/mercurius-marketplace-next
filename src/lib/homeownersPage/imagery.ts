import { HOW_IT_WORKS_HERO_IMAGE } from "@/lib/howItWorks/imagery";
import { SERVICES_HERO_IMAGE, featuredPhoto, responsive, type ResponsiveImage } from "@/lib/servicesPage/imagery";

/**
 * Photos for /homeowners (TRACE-201). Every slot is filled from the reviewed library; none is new.
 * Placement, review state and the photos the approved design still needs are recorded in
 * docs/imagery/homeowners-imagery-manifest.json. They illustrate a kind of home or service; they
 * are never a provider's team, completed work, a customer or a home Mercurius has served.
 *
 * Each slot is one constant, so a replacement photo is a change here and in the manifest only.
 */
export type Photo = ResponsiveImage & { alt: string };

/** Stand-in: the design calls for homeowners outside their home. */
export const HOMEOWNERS_HERO_IMAGE = SERVICES_HERO_IMAGE;

/** Stand-ins: the design calls for one yard before and after landscaping. These are two different homes and are not presented as a result. */
export const LANDSCAPE_PAIR: readonly [Photo, Photo] = [
  { alt: "A neatly mown lawn in front of a single-storey house with tropical shrubs.", ...responsive("lawn-mowing", "wide", [480, 720, 960], 16 / 9, "services") },
  { alt: "A white house behind clipped hedges, a wide lawn and tall palm trees.", ...responsive("category-lawn-landscape", "card", [400, 640, 960], 3 / 2) },
];

export const MOSAIC_SERVICE_IDS = ["lawn-mowing", "pool-service", "house-cleaning", "handyman"] as const;
export type MosaicServiceId = (typeof MOSAIC_SERVICE_IDS)[number];

/** Alt text is empty: the label on each tile names its link. */
export const MOSAIC_PHOTOS: Record<MosaicServiceId, ResponsiveImage> = {
  "lawn-mowing": featuredPhoto("lawn-mowing"),
  "pool-service": featuredPhoto("pool-service"),
  "house-cleaning": responsive("house-cleaning", "wide", [480, 720, 960], 16 / 9, "services"),
  handyman: featuredPhoto("handyman"),
};

/** Shown inside the labelled example screen, captioned as a representative photo. */
export const EXAMPLE_UPDATE_PHOTO: Photo = { alt: "A screened home pool with clear blue water.", ...featuredPhoto("pool-service") };

/** Stand-in: the design calls for a homeowner talking with a service professional. Already used on the homepage. */
export const LOCAL_PROFESSIONAL_IMAGE = {
  src: "/how-it-works-pro.jpg",
  width: 1600,
  height: 912,
  alt: "A service professional in a polo shirt and cap holding a folder on the driveway of a white stucco home with palm trees.",
} as const;

/** Stand-in: the design calls for waterfront homes at sunset. Decorative: the heading and action carry the meaning. */
export const HOMEOWNERS_CLOSING_IMAGE = { wide: HOW_IT_WORKS_HERO_IMAGE.banner, tall: HOW_IT_WORKS_HERO_IMAGE.panel } as const;
