"use client";

import { useState } from "react";
import { Home } from "lucide-react";
import { serviceImageFor } from "@/lib/providerProfile/serviceImagery";
import { cn } from "@/lib/utils";

/**
 * TRACE-175: a small square crop of the service's reviewed illustrative photo
 * (docs/imagery/service-imagery-manifest.json). Its alt text says it is illustrative. A service
 * with no mapped photo, or a photo that fails to load, shows a neutral tile, so rows stay aligned.
 */
export function ServiceThumb({ serviceId, className }: { serviceId: string; className?: string }) {
  const [failed, setFailed] = useState(false);
  const image = serviceImageFor(serviceId);
  const frame = cn("relative block size-12 shrink-0 overflow-hidden rounded-lg border border-border bg-secondary", className);
  if (!image || failed) {
    return <span data-service-thumb="none" aria-hidden="true" className={cn(frame, "flex items-center justify-center text-muted-foreground")}><Home className="size-5" /></span>;
  }
  return (
    <span data-service-thumb={serviceId} className={frame}>
      {/* eslint-disable-next-line @next/next/no-img-element -- pre-sized static WebP crops, as on provider profiles */}
      <img
        srcSet={image.compact.srcSet}
        src={image.wide.src}
        sizes="48px"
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
