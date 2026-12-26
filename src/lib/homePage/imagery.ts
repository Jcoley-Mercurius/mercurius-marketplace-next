import { responsive, type FeaturedPhotoKey, type ResponsiveImage } from "@/lib/servicesPage/imagery";

/**
 * Images for the home page (TRACE-215, Homepage 2.0 B+). The founder approved these ten and their
 * placements on 2026-12-26. Nine are generated and representative only: never a Mercurius provider,
 * a provider's team, completed work, a customer or a home Mercurius has served. One is a credited
 * photograph of Cape Coral. Provenance, placements and open gates:
 * docs/imagery/home-imagery-manifest.json. The files are built by
 * scripts/build-services-page-imagery.mjs --set=home at each source's own proportions; the page
 * crops them with the approved object positions, so no other page's photo is reused here.
 */
export type HomePhoto = ResponsiveImage & { alt: string };

const image = (key: string, widths: readonly number[], ratio: number): ResponsiveImage => responsive(key, "full", widths, ratio, "home");
const large = (key: string) => image(key, [480, 768, 1080, 1536], 3 / 2);
const small = (key: string) => image(key, [384, 576, 766], 766 / 510);

export const HOME_HERO_IMAGE: HomePhoto = {
  alt: "A service professional holding a tablet talks with a homeowner outside a white home with palms and tropical planting.",
  ...image("hero", [480, 768, 1080, 1448], 1448 / 1086),
};

/** Service tiles and plan thumbnails. Empty alt text: the service name beside each names it. */
const HOME_SERVICE_PHOTOS: Record<FeaturedPhotoKey, ResponsiveImage> = {
  "lawn-mowing": large("service-lawn-care"),
  "house-cleaning": small("service-house-cleaning"),
  "pool-service": small("service-pool"),
  handyman: large("service-handyman"),
};
export const homeServicePhoto = (id: FeaturedPhotoKey): ResponsiveImage => HOME_SERVICE_PHOTOS[id];

export const HOME_MANAGED_IMAGE: HomePhoto = {
  alt: "Two people relaxing with coffee on a screened lanai that looks onto a garden.",
  ...large("managed-experience"),
};

/** Never shown beside a listed business's name, logo or link. */
export const HOME_PROFESSIONALS_IMAGE: HomePhoto = {
  alt: "A service professional writing on a clipboard beside an open vehicle packed with supplies.",
  ...large("local-professionals"),
};

/**
 * "Cape Coral, Florida" by David Wilson, CC BY 2.0, cropped and resized. The files are built from
 * the 1000 px review preview: the 2816 px original replaces them before release (manifest gate).
 */
export const HOME_REGION_IMAGE = {
  alt: "Aerial view of Cape Coral, Florida: a grid of streets and canals beside open water.",
  ...image("cape-coral-aerial", [480, 750, 1000], 4 / 3),
  credit: {
    title: "Cape Coral, Florida",
    author: "David Wilson",
    sourceUrl: "https://commons.wikimedia.org/wiki/File:Cape_Coral,_Florida.jpg",
    licence: "CC BY 2.0",
    licenceUrl: "https://creativecommons.org/licenses/by/2.0/",
  },
} as const;

export const HOME_VENDOR_IMAGE: HomePhoto = {
  alt: "Two service professionals reviewing a clipboard beside a white work van outside a home.",
  ...large("vendor-recruitment"),
};

/** Decorative: the closing heading and action carry its meaning. */
export const HOME_CLOSING_IMAGE: ResponsiveImage = large("closing-home");
