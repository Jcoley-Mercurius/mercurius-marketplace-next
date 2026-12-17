"use client";
/* eslint-disable @next/next/no-img-element -- Provider gallery URLs are user-managed assets, as on the profile. */

import { useState } from "react";
import { ProviderLogo } from "@/components/provider-profile/ProviderCover";
import type { GalleryPhoto } from "@/lib/providerProfile/photoServices";

/**
 * TRACE-176: the provider the homeowner chose, carried through the request with their own logo
 * and photos. It is a preference until that provider accepts, and says so.
 */
export function ChosenProviderCard({ name, logoUrl, location, photos = [], note }: {
  name: string;
  logoUrl: string | null;
  location?: string | null;
  /** The provider's own photos for this service; none on compact cards. */
  photos?: GalleryPhoto[];
  note: string;
}) {
  const [failed, setFailed] = useState<string[]>([]);
  const shown = photos.filter((photo) => !failed.includes(photo.id));
  return (
    <div data-chosen-provider className="mt-3 rounded-lg border border-border bg-card p-3">
      <div className="flex items-center gap-3">
        <span className="flex size-12 shrink-0 items-center justify-center"><ProviderLogo name={name} logoUrl={logoUrl} size="plate" /></span>
        <div className="min-w-0">
          <p className="text-xs text-muted-foreground">Your chosen provider</p>
          <p className="font-medium">{name}</p>
          {location && <p className="text-xs text-muted-foreground">{location}</p>}
        </div>
      </div>
      {shown.length > 0 && (
        <ul aria-label={`Photos from ${name}`} className="mt-3 grid grid-cols-3 gap-2">
          {shown.map((photo) => (
            <li key={photo.id} className="relative aspect-[4/3] overflow-hidden rounded-md bg-secondary">
              <img src={photo.image_url} alt={photo.caption || `${name} work example`} loading="lazy" decoding="async" width={160} height={120}
                ref={(image) => { if (image?.complete && image.naturalWidth === 0 && image.currentSrc) setFailed((current) => [...current, photo.id]); }}
                onError={() => setFailed((current) => [...current, photo.id])}
                className="absolute inset-0 h-full w-full object-cover" />
            </li>
          ))}
        </ul>
      )}
      <p className="mt-2 text-xs text-muted-foreground">{note}</p>
    </div>
  );
}
