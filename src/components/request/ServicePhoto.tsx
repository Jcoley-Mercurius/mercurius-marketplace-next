"use client";

import { useState } from "react";
import { requestServiceImageFor } from "@/lib/providerProfile/serviceImagery";
import { cn } from "@/lib/utils";

/**
 * TRACE-177: the reviewed illustrative photo of a service
 * (docs/imagery/service-imagery-manifest.json), for a request that starts from a service rather
 * than a provider. A chosen provider's own logo and photos always take its place, so it is never
 * read as a provider's work. A service with no mapped photo, or a photo that fails to load, shows
 * nothing.
 */
export function ServicePhoto({ serviceId, className }: { serviceId: string; className?: string }) {
  const [failed, setFailed] = useState(false);
  const image = requestServiceImageFor(serviceId);
  if (!image || failed) return null;
  return (
    <span data-service-photo={serviceId} className={cn("relative block aspect-[4/3] w-20 shrink-0 overflow-hidden rounded-lg border border-border bg-secondary sm:w-28", className)}>
      {/* eslint-disable-next-line @next/next/no-img-element -- pre-sized static WebP crops, as on provider profiles */}
      <img
        srcSet={image.compact.srcSet}
        src={image.wide.src}
        sizes="(min-width: 640px) 112px, 80px"
        width={image.compact.width}
        height={image.compact.height}
        alt={image.alt}
        loading="lazy"
        decoding="async"
        // An image that settled before hydration never fires onError.
        ref={(element) => { if (element?.complete && element.naturalWidth === 0 && element.currentSrc) setFailed(true); }}
        onError={() => setFailed(true)}
        className="absolute inset-0 h-full w-full object-cover"
      />
    </span>
  );
}
