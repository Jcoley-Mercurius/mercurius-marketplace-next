/* eslint-disable @next/next/no-img-element -- Reviewed, pre-generated WebP crops with their own srcset, as on /homeowners. */
import { Check } from "lucide-react";
import { TRADESPERSON_IMAGE as photo } from "@/lib/vendorsPage/imagery";

// TRACE-202: one image and three concrete benefits, in place of the card strips. Each point names
// something the portal does today: the storefront (profile, gallery, prices), the exclusive
// four-hour offer (CONFIGURATION-DECISIONS: one provider at a time), and the job record.
const points = [
  "Set up a storefront with your services, photos and pricing.",
  "Receive offers sent to one matched provider at a time.",
  "Keep job updates and completion photos together.",
];

export function WhatMercuriusHandles() {
  return (
    <section aria-labelledby="handles-title" className="bg-background py-12 md:py-16">
      <div className="container-wide grid items-center gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-16">
        <figure>
          <img src={photo.src} srcSet={photo.srcSet} sizes="(min-width: 1280px) 37rem, (min-width: 1024px) 46vw, (min-width: 640px) calc(100vw - 3rem), calc(100vw - 2rem)" width={photo.width} height={photo.height} alt={photo.alt} loading="lazy" decoding="async"
            className="aspect-[3/2] w-full rounded-2xl bg-secondary object-cover" />
          <figcaption className="mt-2 text-sm text-muted-foreground">Representative image</figcaption>
        </figure>
        <div>
          <h2 id="handles-title" className="text-balance text-[1.75rem] font-bold leading-tight tracking-tight text-foreground sm:text-4xl">What Mercurius handles for you.</h2>
          <p className="mt-4 max-w-xl text-lg leading-relaxed text-muted-foreground">
            We help you get set up, match local requests to your services and coverage area, and coordinate follow-up when a job needs it.
          </p>
          <ul className="mt-5 space-y-2.5">
            {points.map((point) => (
              <li key={point} className="flex items-start gap-3 text-base font-medium text-foreground">
                <Check aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-commitment" />{point}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
