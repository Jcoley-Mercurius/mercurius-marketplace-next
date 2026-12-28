"use client";

import { useState, useSyncExternalStore } from "react";
import { ENTRY_PHOTO_FRAME, pickEntryPhoto, type EntryAudience } from "@/lib/auth/entryPhotos";

const DESKTOP_QUERY = "(min-width: 1024px)";

function subscribeToDesktop(onChange: () => void) {
  const query = window.matchMedia(DESKTOP_QUERY);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

/**
 * TRACE-219: one decorative photo for the entry page's own audience.
 *
 * - Chosen once when the page mounts and kept for the life of the page, through typing,
 *   validation, pending and retry. Nothing is stored, so a new visit may show another.
 * - The server and the first client render draw only the reserved frame, so the choice
 *   cannot cause a hydration mismatch.
 * - The <img> exists only at the desktop width where the panel is shown, so a phone
 *   requests no photo at all (hiding it with CSS would still download it).
 * - A photo that fails to load is removed; the white frame stays and the form is unaffected.
 */
export function EntryPhoto({ audience }: { audience: EntryAudience }) {
  const isDesktop = useSyncExternalStore(
    subscribeToDesktop,
    () => window.matchMedia(DESKTOP_QUERY).matches,
    () => false,
  );
  const [random] = useState(() => Math.random());
  const [failed, setFailed] = useState(false);
  const photo = isDesktop && !failed ? pickEntryPhoto(audience, random) : null;

  return (
    <figure className="mt-8 w-full" style={{ maxWidth: ENTRY_PHOTO_FRAME.width }} data-entry-photo={photo?.key ?? "none"}>
      <div
        className="overflow-hidden rounded-xl bg-background"
        style={{ aspectRatio: `${ENTRY_PHOTO_FRAME.width} / ${ENTRY_PHOTO_FRAME.height}` }}
      >
        {photo && (
          // A plain <img> with reviewed, pre-sized files, as on the other marketing surfaces.
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={photo.src}
            srcSet={photo.srcSet}
            sizes={`${ENTRY_PHOTO_FRAME.width}px`}
            width={ENTRY_PHOTO_FRAME.width}
            height={ENTRY_PHOTO_FRAME.height}
            alt=""
            decoding="async"
            className="h-full w-full object-cover"
            style={{ objectPosition: photo.objectPosition }}
            onError={() => setFailed(true)}
          />
        )}
      </div>
      <figcaption className="mt-2 min-h-4 text-xs text-muted-foreground">{photo ? "Representative imagery" : ""}</figcaption>
    </figure>
  );
}
