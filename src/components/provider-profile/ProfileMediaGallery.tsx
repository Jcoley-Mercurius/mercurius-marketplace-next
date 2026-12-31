"use client";
/* eslint-disable @next/next/no-img-element -- Gallery URLs are user-managed assets. */

import { useId, useState, type KeyboardEvent } from "react";
import { ArrowRight, ChevronLeft, ChevronRight, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import type { ProfileMedia } from "@/lib/providerProfile/model";
import { cn } from "@/lib/utils";

/** The overview shows at most this many photos; the rest load only in the viewer. */
const PREVIEW = 3;

const tile = "group relative block h-full w-full overflow-hidden rounded-xl bg-secondary ring-1 ring-border focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring";

/**
 * The provider's own photos (DVPE 2.0, TRACE-156): a lead photo with a bounded set of previews,
 * and a viewer that steps through every photo. Photos that fail to load are dropped. With nothing
 * to show the section is left out; it says so only when photos exist but could not be loaded.
 * Nothing here pairs, relabels or replaces a photo: captions, the general-business label and the
 * before/after link are the saved ones.
 */
export function ProfileMediaGallery({ providerName, items, general, serviceName, unavailable = false }: {
  providerName: string;
  items: readonly ProfileMedia[];
  /** The items are general business media, not linked to the selected service. */
  general: boolean;
  serviceName: string | null;
  /** The gallery read failed: no photo is shown and the section says photos couldn't be loaded. */
  unavailable?: boolean;
}) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [index, setIndex] = useState(0);
  const [failed, setFailed] = useState<readonly string[]>([]);
  const usable = items.filter((item) => !failed.includes(item.id));
  const drop = (photoId: string) => setFailed((current) => current.includes(photoId) ? current : [...current, photoId]);

  if (usable.length === 0) {
    if (items.length === 0 && !unavailable) return null;
    return <p data-profile-media="unavailable" data-media-unavailable role="note" className="rounded-xl border border-border-strong bg-card px-4 py-3 text-sm text-foreground">
      Photos for this provider could not be loaded.
    </p>;
  }

  const current = usable[Math.min(index, usable.length - 1)];
  const position = usable.indexOf(current);
  const companion = current.companion_id ? usable.find((item) => item.id === current.companion_id) : null;
  const step = (delta: number) => setIndex((position + delta + usable.length) % usable.length);
  const show = (photo: ProfileMedia) => { setIndex(usable.indexOf(photo)); setOpen(true); };
  const title = general || !serviceName ? "Business photos" : `${serviceName} photos`;
  // No photo is saved for this service, so the view says what these photos are (TRACE-156).
  const generalLabel = general && serviceName ? `General business photo · not specific to ${serviceName.toLowerCase()}` : null;
  const projectLabel = current.pair_id ? `${current.pair_role === "before" ? "Before" : "After"} · ${current.project_title}` : null;
  const alt = (photo: ProfileMedia) => photo.caption || `${providerName} work example`;
  const preview = usable.slice(0, PREVIEW);
  const more = usable.length - preview.length;
  const keys = (event: KeyboardEvent) => {
    if (usable.length < 2) return;
    if (event.key === "ArrowRight") { event.preventDefault(); step(1); }
    if (event.key === "ArrowLeft") { event.preventDefault(); step(-1); }
  };

  return <section data-profile-media="photo" aria-labelledby={`${id}-photos`}>
    <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-1">
      <div className="min-w-0">
        <h2 id={`${id}-photos`} className="text-2xl font-semibold text-foreground [overflow-wrap:anywhere]">{title}</h2>
        {generalLabel && <p data-media-general className="mt-1 text-sm font-medium text-muted-foreground [overflow-wrap:anywhere]">{generalLabel}</p>}
      </div>
      <button type="button" data-view-gallery onClick={() => show(usable[0])} className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-md text-sm font-semibold text-coral-dark underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring">
        {usable.length > 1 ? `View all ${usable.length} photos` : "View full photo"}<ArrowRight aria-hidden="true" className="size-4" />
      </button>
    </div>

    <ul data-media-preview={preview.length} className={cn(
      "mt-4 grid gap-3",
      preview.length === 1 && "max-w-3xl",
      preview.length === 2 && "sm:grid-cols-2",
      preview.length === 3 && "grid-cols-2 lg:grid-cols-3 lg:grid-rows-2",
    )}>
      {preview.map((photo, slot) => <li key={photo.id} className={cn(
        preview.length === 3 && slot === 0 ? "col-span-2 aspect-[16/9] lg:row-span-2 lg:aspect-auto" : preview.length === 3 ? "aspect-[4/3] lg:aspect-[16/9]" : "aspect-[16/9]",
      )}>
        <button type="button" onClick={() => show(photo)} className={tile}>
          <img
            src={photo.image_url}
            alt={alt(photo)}
            loading={slot === 0 ? undefined : "lazy"}
            decoding="async"
            // An image that settled before hydration never fires onError.
            ref={(image) => { if (image?.complete && image.naturalWidth === 0) drop(photo.id); }}
            onError={() => drop(photo.id)}
            className="absolute inset-0 h-full w-full object-cover object-center"
          />
          <span className="sr-only">. View full photo</span>
          {slot === PREVIEW - 1 && more > 0 && <span aria-hidden="true" className="absolute bottom-2 right-2 rounded-md bg-primary px-2.5 py-1 text-sm font-semibold text-primary-foreground">+{more} more</span>}
        </button>
      </li>)}
    </ul>

    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent showCloseButton={false} className="w-[calc(100%-2rem)] sm:max-w-5xl" onKeyDown={keys}>
        <DialogHeader>
          <DialogTitle>Full photo</DialogTitle>
          <DialogDescription className="[overflow-wrap:anywhere]">{providerName} · {title}</DialogDescription>
        </DialogHeader>
        <DialogClose render={<Button type="button" variant="ghost" size="icon" className="absolute right-2 top-2" />} aria-label="Close full photo"><X aria-hidden="true" /></DialogClose>
        <img
          key={current.id}
          src={current.image_url}
          alt={alt(current)}
          onError={() => drop(current.id)}
          decoding="async"
          className="h-[55dvh] w-full object-contain"
        />
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0 space-y-1">
            {generalLabel && <p className="text-sm text-muted-foreground [overflow-wrap:anywhere]">{generalLabel}</p>}
            {projectLabel && <p data-project-role className="text-sm font-medium text-foreground [overflow-wrap:anywhere]">{projectLabel}</p>}
            {current.caption && <p data-photo-caption className="text-sm text-foreground [overflow-wrap:anywhere]">{current.caption}</p>}
            {companion && <Button type="button" variant="outline" size="sm" className="min-h-11" onClick={() => setIndex(usable.indexOf(companion))}>View paired {current.pair_role === "before" ? "after" : "before"} photo</Button>}
          </div>
          {usable.length > 1 && <div className="flex shrink-0 items-center gap-2">
            <Button type="button" variant="outline" size="icon" aria-label="Previous photo" onClick={() => step(-1)}><ChevronLeft aria-hidden="true" /></Button>
            <p className="min-w-12 text-center text-sm tabular-nums text-muted-foreground" aria-live="polite">{position + 1} of {usable.length}</p>
            <Button type="button" variant="outline" size="icon" aria-label="Next photo" onClick={() => step(1)}><ChevronRight aria-hidden="true" /></Button>
          </div>}
        </div>
        {usable.length > 2 && <ul aria-label="All photos" className="flex gap-2 overflow-x-auto pb-1">
          {usable.map((photo, slot) => <li key={photo.id} className="shrink-0">
            <button
              type="button"
              aria-label={`Show photo ${slot + 1} of ${usable.length}`}
              aria-current={photo.id === current.id ? "true" : undefined}
              onClick={() => setIndex(slot)}
              className="relative block h-14 w-20 overflow-hidden rounded-md bg-secondary ring-1 ring-border aria-[current]:ring-2 aria-[current]:ring-coral-dark focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring"
            >
              <img src={photo.image_url} alt="" loading="lazy" decoding="async" onError={() => drop(photo.id)} className="absolute inset-0 h-full w-full object-cover" />
            </button>
          </li>)}
        </ul>}
      </DialogContent>
    </Dialog>
  </section>;
}
