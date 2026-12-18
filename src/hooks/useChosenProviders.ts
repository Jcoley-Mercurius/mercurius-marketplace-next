"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { GALLERY_PHOTO_COLUMNS, galleryPhotosFromRows, type GalleryPhoto } from "@/lib/providerProfile/photoServices";

/** What the request shows of a provider the homeowner chose (TRACE-176): public listing data only. */
export type ChosenProvider = { id: string; name: string; logoUrl: string | null; location: string | null; photos: GalleryPhoto[] };

/**
 * Up to three of the provider's own photos for a service: those saved against that service, else
 * their General business photos. A photo saved only against another service is never used.
 */
export function providerPhotosFor(provider: ChosenProvider, serviceId: string, max = 3): GalleryPhoto[] {
  const linked = provider.photos.filter((photo) => photo.service_ids.includes(serviceId));
  return (linked.length ? linked : provider.photos.filter((photo) => photo.service_ids.length === 0)).slice(0, max);
}

/**
 * The public listing (logo, name, location) and gallery of each chosen provider, read as anyone
 * can read them on the provider's profile. A provider that is no longer listed, or a failed read,
 * is simply absent: the request keeps the provider's name as text.
 */
export function useChosenProviders(contractorIds: readonly string[], options: { photos?: boolean } = {}): ReadonlyMap<string, ChosenProvider> {
  const withPhotos = options.photos !== false;
  const key = [...new Set(contractorIds)].sort().join(",");
  const [loaded, setLoaded] = useState<{ key: string; providers: Map<string, ChosenProvider> }>({ key: "", providers: new Map() });

  useEffect(() => {
    if (!key) return;
    let active = true;
    void (async () => {
      const client = createClient();
      const providers = new Map<string, ChosenProvider>();
      await Promise.all(key.split(",").map(async (id) => {
        try {
          const listing = await client.rpc("r0_public_providers", { p_contractor: id }).maybeSingle();
          const row = listing.data as { id?: unknown; name?: unknown; logo_url?: unknown; location?: unknown } | null;
          if (listing.error || !row || row.id !== id || typeof row.name !== "string") return;
          if (!withPhotos) {
            providers.set(id, { id, name: row.name, logoUrl: typeof row.logo_url === "string" && row.logo_url ? row.logo_url : null, location: typeof row.location === "string" && row.location.trim() ? row.location : null, photos: [] });
            return;
          }
          const gallery = await client.from("contractor_gallery").select(GALLERY_PHOTO_COLUMNS)
            .eq("contractor_id", id).order("sort_order", { ascending: true }).order("id", { ascending: true }).limit(24);
          // Unreadable service links: no photos, rather than a photo under the wrong service.
          const photos = gallery.error ? null : galleryPhotosFromRows((gallery.data ?? []) as unknown as Parameters<typeof galleryPhotosFromRows>[0]);
          providers.set(id, {
            id, name: row.name,
            logoUrl: typeof row.logo_url === "string" && row.logo_url ? row.logo_url : null,
            location: typeof row.location === "string" && row.location.trim() ? row.location : null,
            photos: photos ?? [],
          });
        } catch {
          // Absent: the name stays as text.
        }
      }));
      if (active) setLoaded({ key, providers });
    })();
    return () => { active = false; };
  }, [key, withPhotos]);

  return loaded.key === key ? loaded.providers : new Map();
}
