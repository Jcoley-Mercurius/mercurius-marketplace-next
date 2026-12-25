/* eslint-disable @next/next/no-img-element -- Reviewed, pre-generated WebP crops with their own srcset, as on /homeowners. */
import { Building2, ChartColumn, FileText, Route } from "lucide-react";
import { PLANNING_IMAGE as photo } from "@/lib/vendorsPage/imagery";

// TRACE-202: what Mercurius intends to build, on the owner's instruction of 2026-12-24. None of the
// four is a product commitment or has a date, and each is written as something it would help a
// provider do. The section ends on today's limit: homeowner booking opens by invitation.
const plans = [
  { icon: FileText, title: "Quote tools", body: "Would help you send professional quotes and track which ones customers approve." },
  { icon: Route, title: "Route planning", body: "Would help you group nearby jobs and plan more efficient service days." },
  { icon: ChartColumn, title: "Business insights", body: "Would show which services and areas generate requests and completed work." },
  { icon: Building2, title: "Community opportunities", body: "Eligible vendors could be invited to quote on property projects as partnerships open." },
];

export function AsTheMarketplaceGrows() {
  return (
    <section aria-labelledby="grows-title" className="border-t border-border bg-background py-12 md:py-16">
      <div className="container-wide grid gap-8 lg:grid-cols-[minmax(0,28rem)_minmax(0,1fr)] lg:items-center lg:gap-16">
        <div>
          <p className="text-sm font-semibold text-commitment">As the Marketplace grows</p>
          <h2 id="grows-title" className="mt-3 text-balance text-[1.75rem] font-bold leading-tight tracking-tight text-foreground sm:text-4xl">More ways to build your business.</h2>
          <p className="mt-4 max-w-xl text-lg leading-relaxed text-muted-foreground">
            We’re building toward better tools for your day-to-day work and more ways to find projects that fit.
          </p>
          <figure className="mt-6">
            <img src={photo.src} srcSet={photo.srcSet} sizes="(min-width: 1024px) 28rem, (min-width: 640px) calc(100vw - 3rem), calc(100vw - 2rem)" width={photo.width} height={photo.height} alt={photo.alt} loading="lazy" decoding="async"
              className="aspect-[3/2] w-full rounded-2xl bg-secondary object-cover" />
            <figcaption className="mt-2 text-sm text-muted-foreground">Representative image</figcaption>
          </figure>
        </div>
        <div>
          <ul className="grid gap-x-10 sm:grid-cols-2">
            {plans.map(({ icon: Icon, title, body }) => (
              <li key={title} className="border-t border-border py-5">
                <h3 className="flex items-center gap-2.5 text-lg font-semibold leading-snug text-foreground">
                  <Icon aria-hidden="true" className="size-5 shrink-0 text-commitment" />{title}
                </h3>
                <p className="mt-1.5 leading-relaxed text-muted-foreground">{body}</p>
              </li>
            ))}
          </ul>
          <p className="border-t border-border pt-5 leading-relaxed text-foreground">
            These are plans, with no dates set. Today, homeowner booking opens by invitation, so expect few offers at first.
          </p>
        </div>
      </div>
    </section>
  );
}
