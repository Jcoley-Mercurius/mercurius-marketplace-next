/**
 * Illustrative service photos for provider profiles (TRACE-156 P2C) and, beside a service that was
 * requested without choosing a provider, for the homeowner request (TRACE-177).
 *
 * Each photo is mapped to one catalog service by its exact id. Nothing is inferred from captions,
 * names or tags, and a service with no entry shows no illustrative photo. The files are reviewed
 * static assets; provenance, licence and approval status are recorded in
 * docs/imagery/service-imagery-manifest.json.
 *
 * These photos support the service description only. They are never the provider's portfolio,
 * team, completed work, customer results or before-and-after evidence.
 */

export const ILLUSTRATIVE_PHOTO_LABEL = "Illustrative service photo";

const ALT_TEXT: Readonly<Record<string, string>> = {
  "ac-maintenance": "Illustrative photo of an outdoor air conditioning unit mounted on a metal roof.",
  "deep-cleaning": "Illustrative photo of a hand holding a steam cleaner against bathroom wall tiles, with steam rising.",
  "gutter-cleaning": "Illustrative photo of a clean white gutter and downspout on a light stucco house, seen from below against a blue sky.",
  handyman: "Illustrative photo of a drill, tape measure, level, screws and wall anchors on printed floor plans.",
  "house-cleaning": "Illustrative photo of a cleaner carrying a caddy of supplies and a broom up tiled stairs in a bright white home.",
  "irrigation-maintenance": "Illustrative photo of in-ground sprinkler heads watering a green lawn in low sunlight.",
  "lawn-mowing": "Illustrative photo of a neatly mown lawn in front of a single-storey house with tropical shrubs and a palm tree.",
  "painting-interior": "Illustrative photo of a hand rolling fresh off-white paint onto an interior wall.",
  "pest-control": "Illustrative photo of a technician with a backpack sprayer treating shrubs along the wall of a light stucco house.",
  "plumbing-repair": "Illustrative photo of hands tightening the drain fitting under a white bathroom sink.",
  "pool-service": "Illustrative photo of a home pool under a screened enclosure, with a paver deck, loungers and palm trees beyond the screen.",
  "shrub-hedge-trimming": "Illustrative photo of a hedge trimmer blade cutting across the top of a rounded green shrub.",
  "trash-can-cleaning": "Illustrative photo of a blue recycling cart and a black trash cart at the curb of a sunny residential street.",
  "tree-trimming": "Illustrative photo of an arborist in a helmet and harness working on a limb high in a leafy tree above a house roof.",
};

export const SERVICE_IMAGE_WIDTHS = { wide: [480, 720, 960], compact: [320, 480, 640] } as const;

export type ServiceImage = {
  serviceId: string;
  alt: string;
  /** 16:9, for phones. */
  wide: { src: string; srcSet: string; width: number; height: number };
  /** 4:3, beside the caption from 640 px. */
  compact: { srcSet: string; width: number; height: number };
};

const fileFor = (serviceId: string, crop: "wide" | "compact", width: number) => `/images/services/${serviceId}-${crop}-${width}.webp`;
const srcSetFor = (serviceId: string, crop: "wide" | "compact") =>
  SERVICE_IMAGE_WIDTHS[crop].map((width) => `${fileFor(serviceId, crop, width)} ${width}w`).join(", ");

/** The ids that have a mapped photo. */
export const mappedServiceImageIds = (): string[] => Object.keys(ALT_TEXT);

/** The photo mapped to exactly this service id. The id may come from a link, so only own entries count. */
export function serviceImageFor(serviceId: string): ServiceImage | null {
  if (!Object.hasOwn(ALT_TEXT, serviceId)) return null;
  return {
    serviceId,
    alt: ALT_TEXT[serviceId],
    wide: { src: fileFor(serviceId, "wide", 720), srcSet: srcSetFor(serviceId, "wide"), width: 960, height: 540 },
    compact: { srcSet: srcSetFor(serviceId, "compact"), width: 640, height: 480 },
  };
}

/**
 * The illustrative photo for a selected service. Provider media linked to that service always
 * takes its place; All services never shows one.
 */
export function serviceIllustration(serviceId: string | null, providerMediaIsGeneral: boolean): ServiceImage | null {
  if (!serviceId || !providerMediaIsGeneral) return null;
  return serviceImageFor(serviceId);
}

/** Mapped photos that do not suit the homeowner request; the manifest's requestPlacement says why. */
const NOT_IN_REQUEST: ReadonlySet<string> = new Set(["ac-maintenance"]);

/**
 * The photo shown beside a service in the homeowner request and in suggestions (TRACE-177). The
 * caller shows it only when no provider was chosen for that service.
 */
export function requestServiceImageFor(serviceId: string): ServiceImage | null {
  return NOT_IN_REQUEST.has(serviceId) ? null : serviceImageFor(serviceId);
}
