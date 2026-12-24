import { responsive, type ResponsiveImage } from "@/lib/servicesPage/imagery";

/**
 * Images for /homeowners (TRACE-201). All were generated with Higgsfield on the owner's instruction;
 * none is a photograph of a real person, home or job. Provenance and review state:
 * docs/imagery/homeowners-imagery-manifest.json. The files are built by
 * scripts/build-services-page-imagery.mjs --set=homeowners. They illustrate a kind of home or
 * service; they are never a provider's team, completed work, a customer or a home Mercurius has served.
 */
export type Photo = ResponsiveImage & { alt: string };
const image = (key: string, crop: string, widths: readonly number[], ratio: number) => responsive(key, crop, widths, ratio, "homeowners");

export const HOMEOWNERS_HERO_IMAGE = {
  alt: "A couple walking along a paver path outside a white single-story home with a tile roof, palm trees and tropical planting.",
  /** 3:2, beside the headline from 1024 px. */
  panel: image("hero-homeowners", "panel", [720, 1080, 1440, 2160], 3 / 2),
  /** 2:1, below the headline and actions on smaller screens. */
  banner: image("hero-homeowners", "banner", [640, 960, 1280], 2),
} as const;

/** Two views in one frame. They are not a result and are never labelled before or after. */
export const LANDSCAPE_PAIR: readonly [Photo, Photo] = [
  { alt: "A mulched planting bed with trimmed shrubs and a small palm beside a white stucco home.", ...image("landscape-bed", "half", [480, 720, 960], 4 / 3) },
  { alt: "A wide green lawn and paver driveway in front of a white single-story home with palm trees.", ...image("landscape-lawn", "half", [480, 720, 960], 4 / 3) },
];

export const MOSAIC_SERVICE_IDS = ["lawn-mowing", "pool-service", "house-cleaning", "handyman"] as const;
export type MosaicServiceId = (typeof MOSAIC_SERVICE_IDS)[number];

/** Alt text is empty: the label on each tile names its link. */
export const MOSAIC_PHOTOS: Record<MosaicServiceId, ResponsiveImage> = {
  "lawn-mowing": image("mosaic-lawn-care", "tile", [480, 720, 1080], 4 / 3),
  "pool-service": image("mosaic-pool-service", "tile", [640, 960, 1440], 5 / 2),
  "house-cleaning": image("mosaic-house-cleaning", "tile", [480, 720, 960], 3 / 2),
  handyman: image("mosaic-handyman", "tile", [480, 720, 960], 3 / 2),
};

/** Shown inside the labelled example screen, captioned as a representative image. */
export const EXAMPLE_UPDATE_PHOTO: Photo = { alt: "A home swimming pool with a small stone waterfall, a paver deck and palm trees.", ...MOSAIC_PHOTOS["pool-service"] };

export const LOCAL_PROFESSIONAL_IMAGE: Photo = {
  alt: "A service professional in a green polo and cap showing a tablet to a homeowner outside a stucco home with palm trees.",
  ...image("homeowner-with-professional", "wide", [640, 960, 1280, 1920], 2),
};

/** Decorative: the heading and action carry the meaning. 21:9 from 640 px, square below. */
export const HOMEOWNERS_CLOSING_IMAGE = {
  wide: image("closing-waterfront", "wide", [960, 1440, 1920, 2880], 21 / 9),
  square: image("closing-waterfront", "square", [600, 900, 1200], 1),
} as const;
