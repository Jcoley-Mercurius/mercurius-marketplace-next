// TRACE-215: the home page's service tiles. Which services appear, their names and where each
// leads come from the /services featured-service rules (TRACE-161, TRACE-205): a service missing
// from a successful catalog read is not shown, and a failed read uses the static fallback names.
// Only the photo is this page's own. Nothing here states a price, supply or availability.
import { homeServicePhoto } from "@/lib/homePage/imagery";
import { FEATURED_PHOTO_KEYS, type FeaturedPhotoKey, type ResponsiveImage } from "@/lib/servicesPage/imagery";
import { featuredServices, type PublicCatalog } from "@/lib/servicesPage/catalog";

export type HomeServiceTile = { id: FeaturedPhotoKey; name: string; href: string; photo: ResponsiveImage };

const isFeatured = (id: string): id is FeaturedPhotoKey => (FEATURED_PHOTO_KEYS as readonly string[]).includes(id);

export function homeServiceTiles(catalog: PublicCatalog | null): HomeServiceTile[] {
  return featuredServices(catalog).flatMap(({ id, name, href, kind }): HomeServiceTile[] => {
    if (!isFeatured(id)) return [];
    // A reviewed page has its own address; a catalog row is an anchor on /services.
    return [{ id, name, href: kind === "page" ? href : `/services${href}`, photo: homeServicePhoto(id) }];
  });
}
