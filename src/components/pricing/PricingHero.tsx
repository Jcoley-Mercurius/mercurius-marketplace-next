/* eslint-disable @next/next/no-img-element -- Reviewed, pre-generated WebP crops with their own srcset, as on /homeowners. */
import { Check } from "lucide-react";
import { PRICING_ASSURANCES, PRICING_HEADLINE, PRICING_INTRO } from "@/lib/pricingPage/content";
import { PRICING_HERO_IMAGE as photo } from "@/lib/pricingPage/imagery";

// TRACE-203: a short white hero so the explorer starts within the first screen. The image is
// decoration beside the headline from 1024 px only; below that it is not rendered or fetched
// (lazy, and never displayed), so search comes first on a phone. Without an image the text keeps
// the same column.
export function PricingHero() {
  return (
    <section aria-labelledby="pricing-hero-title" className="band-white border-b border-border">
      <div className="container-wide flex items-center justify-between gap-12 py-8 sm:py-10 lg:py-12">
        <div className="min-w-0 max-w-2xl">
          <p className="text-sm font-semibold uppercase tracking-[0.11em] text-coral-dark">Marketplace pricing</p>
          <h1 id="pricing-hero-title" className="mt-3 text-balance text-[2.25rem] font-bold leading-[1.05] tracking-tight text-foreground sm:text-5xl xl:text-[3.5rem]">
            {PRICING_HEADLINE.lead} <span className="whitespace-nowrap text-coral-dark">{PRICING_HEADLINE.accent}</span>
          </h1>
          <p className="mt-4 max-w-xl text-lg leading-relaxed text-muted-foreground">{PRICING_INTRO}</p>
          <ul aria-label="How pricing works" className="mt-5 flex flex-wrap gap-x-6 gap-y-2 text-sm text-foreground">
            {PRICING_ASSURANCES.map((item) => (
              <li key={item} className="flex items-center gap-1.5"><Check aria-hidden="true" className="size-4 shrink-0 text-commitment" />{item}</li>
            ))}
          </ul>
        </div>
        {photo && (
          <figure data-pricing-hero-photo className="relative hidden aspect-[16/9] w-[26rem] shrink-0 overflow-hidden rounded-xl bg-secondary lg:block xl:w-[28rem]">
            <img src={photo.src} srcSet={photo.srcSet} sizes="28rem" width={photo.width} height={photo.height} alt={photo.alt} loading="lazy" decoding="async" className="absolute inset-0 h-full w-full object-cover" />
            <figcaption className="absolute bottom-2.5 right-2.5 rounded-md bg-brand-ink/80 px-2 py-1 text-xs font-medium text-brand-paper">Representative image</figcaption>
          </figure>
        )}
      </div>
    </section>
  );
}
