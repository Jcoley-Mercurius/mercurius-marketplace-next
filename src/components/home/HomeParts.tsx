/* eslint-disable @next/next/no-img-element -- Reviewed, pre-generated WebP files with their own srcset (scripts/build-services-page-imagery.mjs --set=home), as on /services. */
import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import type { ResponsiveImage } from "@/lib/servicesPage/imagery";
import { cn } from "@/lib/utils";

// TRACE-215 (Homepage 2.0 B+): the pieces the home page sections share. White surfaces separated
// by a hairline rule and spacing (MDS 3.4); no tinted bands, cards or entrance animation, so every
// section is in the initial HTML and visible without scripts.

/** A section below the hero: a rule above it, then the marketing section spacing. */
export const SECTION_RULE = "border-t border-border py-10 sm:py-12 lg:py-14";
export const HEADING_2 = "text-balance text-[1.9375rem] font-bold leading-[1.1] tracking-tight text-foreground sm:text-4xl lg:text-[2.75rem] lg:leading-[1.08]";
export const LEAD = "text-base leading-relaxed text-muted-foreground sm:text-lg";
export const CAPTION = "mt-2 text-xs leading-5 text-muted-foreground";

export function Eyebrow({ children }: { children: ReactNode }) {
  return (
    <p className="flex items-center gap-2.5 text-xs font-bold uppercase tracking-[0.06em] text-commitment">
      <span aria-hidden="true" className="h-0.5 w-5 shrink-0 rounded-full bg-coral" />
      {children}
    </p>
  );
}

/** A standalone text action with a 44px target. */
export function ArrowLink({ href, children, className }: { href: string; children: ReactNode; className?: string }) {
  return (
    <Link href={href} className={cn("group inline-flex min-h-11 items-center gap-2 rounded-md text-base font-semibold text-commitment underline-offset-4 hover:underline", className)}>
      {children}
      <ArrowRight aria-hidden="true" className="size-5 shrink-0 transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none motion-reduce:group-hover:translate-x-0" />
    </Link>
  );
}

/**
 * One photo in a box that reserves its shape. `frame` sets the aspect ratio and `position` the
 * approved crop, per breakpoint. If the file fails to load, the box keeps its place and tint.
 */
export function Photo({ photo, alt, sizes, frame, position, priority = false }: {
  photo: ResponsiveImage; alt: string; sizes: string; frame: string; position?: string; priority?: boolean;
}) {
  return (
    <span className={cn("block overflow-hidden rounded-2xl bg-secondary", frame)}>
      <img
        src={photo.src}
        srcSet={photo.srcSet}
        sizes={sizes}
        width={photo.width}
        height={photo.height}
        alt={alt}
        loading={priority ? "eager" : "lazy"}
        fetchPriority={priority ? "high" : undefined}
        decoding="async"
        className={cn("size-full object-cover", position)}
      />
    </span>
  );
}
