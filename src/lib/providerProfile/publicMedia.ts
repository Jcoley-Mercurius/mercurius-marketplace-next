// TRACE-206: the service-linked photos behind the directory's cards.
//
// The profile already reads a provider's gallery from `contractor_gallery` with its saved service
// links (publicProfile.ts). This is the same public table, columns and row-level rules, asked for
// the listed providers in batches, and only for photos that carry at least one saved service link:
// a card may lead only with a photo linked to the service it shows (model.ts, mediaForService),
// so General business photos are never requested here and stay on the profile.
//
// The listing stays the authority on who appears: a photo is never requested for an id that is not
// listed. A failed or incomplete read is null and every card keeps its logo cover; a provider is
// never hidden, and a photo is never guessed, because its photos could not be read.

import { createClient } from "@/lib/supabase/client";
import { galleryPhotosFromRows, type GalleryPhoto } from "@/lib/providerProfile/photoServices";
import { chunk, readAllRows } from "@/lib/providerProfile/publicOffers";

export const DIRECTORY_PHOTO_COLUMNS = "id, contractor_id, image_url, caption, sort_order, contractor_gallery_services!inner(service_id)";

type Row = Omit<GalleryPhoto, "service_ids"> & { contractor_id: string; contractor_gallery_services: unknown };

export async function fetchPublicProviderServicePhotos(
  providerIds: readonly string[],
  client?: ReturnType<typeof createClient>,
): Promise<Map<string, GalleryPhoto[]> | null> {
  const ids = [...new Set(providerIds.filter(Boolean))];
  const byProvider = new Map<string, GalleryPhoto[]>();
  if (!ids.length) return byProvider;

  const supabase = client ?? createClient();
  for (const batch of chunk(ids)) {
    const rows = await readAllRows<Row>("Public provider service photos", (from, to, withCount) => supabase
      .from("contractor_gallery")
      .select(DIRECTORY_PHOTO_COLUMNS, withCount ? { count: "exact" } : undefined)
      .in("contractor_id", batch)
      .order("sort_order", { ascending: true })
      .order("id", { ascending: true })
      .range(from, to));
    if (!rows) return null;
    for (const providerId of batch) {
      const own = rows.filter((row) => row.contractor_id === providerId);
      if (!own.length) continue;
      // Unreadable links make the whole read unusable: a photo is never assumed to fit a service.
      const photos = galleryPhotosFromRows(own);
      if (!photos) return null;
      byProvider.set(providerId, photos);
    }
  }
  return byProvider;
}
