/* eslint-disable @next/next/no-img-element -- Reviewed, pre-generated WebP crops with their own srcset, as on /services and /homeowners. */
import Link from "next/link";
import { ArrowRight, ArrowUpFromLine, CalendarDays, ChevronDown, Grid2x2, Home, ListChecks, Package, Ruler, Wrench, type LucideIcon } from "lucide-react";
import { RelatedServiceStatus, ServiceActionLink, ServicePricingPanel, ServiceStatus } from "@/components/service-detail/ServiceLive";
import { ServiceProviders } from "@/components/service-detail/ServiceProviders";
import { earlyAccessHref } from "@/lib/earlyAccessExperience";
import type { RelatedService } from "@/lib/serviceDetail/model";
import type { FactorIcon, ServiceDetailEntry } from "@/lib/serviceDetail/registry";
import { cn } from "@/lib/utils";

// TRACE-205: the sections of a service page, in order. Everything here is in the server HTML:
// identity, reviewed copy, photos and links. Prices, state and the visitor's action come from the
// client components in ServiceLive.tsx; listed providers from ServiceProviders.tsx.

const sentence = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
const h2 = "text-balance text-[1.75rem] font-bold leading-tight tracking-tight text-foreground sm:text-4xl";
const section = "border-t border-border py-10 md:py-14";

export function ServiceBreadcrumb({ name }: { name: string }) {
  return (
    <nav aria-label="Breadcrumb" className="container-wide pt-4">
      <ol className="flex flex-wrap items-center gap-x-2 text-sm text-slate">
        <li><Link href="/services" className="inline-flex min-h-11 items-center rounded-sm font-medium text-commitment underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-focus-ring">Services</Link></li>
        <li aria-hidden="true">/</li>
        <li aria-current="page" className="font-semibold text-foreground">{name}</li>
      </ol>
    </nav>
  );
}

export function ServiceHero({ entry, name }: { entry: ServiceDetailEntry; name: string }) {
  const photo = entry.photos.hero;
  return (
    <section aria-labelledby="service-title" className="container-wide grid items-center gap-x-12 gap-y-8 pb-10 pt-2 md:pb-14 lg:grid-cols-[5fr_6fr]">
      <div className="min-w-0">
        <p className="text-sm font-semibold uppercase tracking-[0.11em] text-coral-dark">{name}</p>
        <h1 id="service-title" className="mt-3 text-balance text-[2.25rem] font-bold leading-[1.05] tracking-tight text-foreground sm:text-5xl">
          {entry.headline.lead} {/* A short accent stays on one line; a longer one (TRACE-211) may wrap so it never leaves a narrow screen. */}
          <span data-headline-accent className={cn("text-coral-dark", entry.headline.accent.length <= 16 && "whitespace-nowrap")}>{entry.headline.accent}</span>
        </h1>
        <p className="mt-4 max-w-xl text-lg leading-relaxed text-muted-foreground">{entry.intro}</p>
        <ServiceStatus className="mt-5" />
        <ServiceActionLink placement="hero" className="mt-5 w-full sm:w-auto" />
      </div>
      <figure data-service-hero-photo>
        <div className="aspect-[16/9] overflow-hidden rounded-xl bg-secondary sm:aspect-[3/2]">
          <img src={photo.src} srcSet={photo.srcSet} sizes="(min-width: 1280px) 640px, (min-width: 1024px) 52vw, calc(100vw - 2rem)" width={photo.width} height={photo.height} alt={photo.alt} fetchPriority="high" decoding="async" className="h-full w-full object-cover" />
        </div>
        <figcaption className="mt-2 text-sm italic text-slate">Representative image</figcaption>
      </figure>
    </section>
  );
}

export function ServiceOverview({ entry }: { entry: ServiceDetailEntry }) {
  return (
    <div className="container-wide">
      <div className={`${section} grid gap-x-12 gap-y-8 lg:grid-cols-[3fr_2fr]`}>
        <section aria-labelledby="service-overview-title">
          <h2 id="service-overview-title" className={h2}>{entry.overview.title}</h2>
          <p className="mt-4 max-w-2xl text-lg leading-relaxed text-muted-foreground">{entry.overview.body}</p>
          <ul className="mt-6 space-y-3">
            {entry.overview.points.map((point) => (
              <li key={point} className="border-l-2 border-coral pl-4 text-base font-semibold text-foreground">{point}</li>
            ))}
          </ul>
        </section>
        <section aria-labelledby="service-pricing-title" data-service-pricing className="self-start rounded-xl border border-border-strong p-5 sm:p-6">
          <h2 id="service-pricing-title" className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">{sentence(entry.noun)} pricing</h2>
          <ServicePricingPanel titleId="service-pricing-title" />
          <ServiceActionLink placement="pricing" className="mt-5 w-full" />
        </section>
      </div>
    </div>
  );
}

export function RelatedServices({ related }: { related: RelatedService[] }) {
  if (related.length === 0) return null;
  return (
    <div className="container-wide">
      <section aria-labelledby="related-services-title" className={section}>
        <h2 id="related-services-title" className={h2}>Explore related services</h2>
        <ul className="mt-6 grid grid-cols-1 gap-x-5 gap-y-6 min-[420px]:grid-cols-2 lg:grid-cols-3">
          {related.map((service) => (
            <li key={service.id}>
              <Link href={service.href} data-related-service={service.id} data-related-kind={service.kind} className="group block rounded-xl outline-none focus-visible:ring-3 focus-visible:ring-focus-ring focus-visible:ring-offset-4 focus-visible:ring-offset-background">
                <span className="block aspect-[3/2] overflow-hidden rounded-xl bg-secondary">
                  <img src={service.photo.src} srcSet={service.photo.srcSet} sizes="(min-width: 1280px) 392px, (min-width: 1024px) calc((100vw - 6.5rem) / 3), (min-width: 420px) calc((100vw - 3.25rem) / 2), calc(100vw - 2rem)" width={service.photo.width} height={service.photo.height} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03] motion-reduce:transition-none motion-reduce:group-hover:scale-100" />
                </span>
                <span className="mt-3 flex min-h-6 items-center justify-between gap-2 px-1">
                  <span className="text-lg font-semibold text-foreground group-hover:underline group-hover:underline-offset-4">{service.name}</span>
                  <ArrowRight aria-hidden="true" className="size-5 shrink-0 text-commitment" />
                </span>
                <RelatedServiceStatus serviceId={service.id} />
                {service.kind === "catalog_row" && <span className="sr-only">, view in All home services</span>}
              </Link>
            </li>
          ))}
        </ul>
        <p className="mt-4 px-1 text-sm text-slate">Representative photos. A related service is a separate service, not part of this one.</p>
      </section>
    </div>
  );
}

const factorIcons: Record<FactorIcon, LucideIcon> = { size: Ruler, frequency: CalendarDays, condition: Home, scope: ListChecks, equipment: Package, access: Wrench, windows: Grid2x2, height: ArrowUpFromLine };

export function ServiceFactors({ entry }: { entry: ServiceDetailEntry }) {
  return (
    <div className="container-wide">
      <section aria-labelledby="service-factors-title" className={section}>
        <h2 id="service-factors-title" className={h2}>What affects your price?</h2>
        <ul className="mt-6 grid gap-y-6 md:grid-cols-3 md:divide-x md:divide-border">
          {entry.factors.map((factor) => {
            const Icon = factorIcons[factor.icon];
            return (
              <li key={factor.title} className="flex gap-4 md:px-6 md:first:pl-0 md:last:pr-0">
                <Icon aria-hidden="true" className="mt-0.5 size-7 shrink-0 text-commitment" />
                <div>
                  <h3 className="text-lg font-semibold tracking-tight text-foreground">{factor.title}</h3>
                  <p className="mt-1 leading-relaxed text-muted-foreground">{factor.body}</p>
                </div>
              </li>
            );
          })}
        </ul>
        <p className="mt-6 leading-relaxed text-muted-foreground">These affect a provider’s price. Your scope and total are confirmed before work begins.</p>
      </section>
    </div>
  );
}

export function ServiceProvidersSection({ entry, name }: { entry: ServiceDetailEntry; name: string }) {
  return (
    <div className="container-wide">
      <section aria-labelledby="service-providers-title" className={section}>
        <h2 id="service-providers-title" className={h2}>{entry.providers.title}</h2>
        <p className="mt-2 max-w-2xl leading-relaxed text-muted-foreground">{entry.providers.intro}</p>
        <ServiceProviders serviceId={entry.id} serviceName={name} earlyAccessHref={earlyAccessHref([entry.id])} />
      </section>
    </div>
  );
}

export function ServiceFaqs({ entry }: { entry: ServiceDetailEntry }) {
  return (
    <div className="container-wide">
      <section aria-labelledby="service-faqs-title" className={section}>
        <h2 id="service-faqs-title" className={h2}>{sentence(entry.noun)} questions</h2>
        <div className="mt-6 space-y-3">
          {entry.faqs.map(({ question, answer }) => (
            <details key={question} className="group rounded-lg border border-border-strong">
              <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-4 rounded-lg px-4 py-3 text-base font-semibold text-foreground outline-none hover:text-commitment focus-visible:ring-3 focus-visible:ring-focus-ring sm:px-5 [&::-webkit-details-marker]:hidden">
                {question}
                <ChevronDown aria-hidden="true" className="size-5 shrink-0 text-commitment transition-transform group-open:rotate-180 motion-reduce:transition-none" />
              </summary>
              <p className="max-w-3xl px-4 pb-4 leading-relaxed text-muted-foreground sm:px-5">{answer}</p>
            </details>
          ))}
        </div>
      </section>
    </div>
  );
}

/** The centered closing: a wide photo, then the heading, action and way back, all on white. */
export function ServiceClosing({ entry }: { entry: ServiceDetailEntry }) {
  const photo = entry.photos.closing;
  return (
    <div className="container-wide">
      <section aria-labelledby="service-closing-title" className="border-t border-border pb-14 pt-10 md:pb-20 md:pt-14">
        <figure data-service-closing-photo>
          <div className="aspect-[2/1] overflow-hidden rounded-xl bg-secondary sm:aspect-[3/1] lg:aspect-[7/2]">
            <img src={photo.src} srcSet={photo.srcSet} sizes="(min-width: 1280px) 1216px, calc(100vw - 2rem)" width={photo.width} height={photo.height} alt={photo.alt} loading="lazy" decoding="async" className="h-full w-full object-cover" />
          </div>
          <figcaption className="mt-2 text-sm italic text-slate">Representative image</figcaption>
        </figure>
        <div className="mx-auto mt-8 flex max-w-2xl flex-col items-center text-center">
          <span aria-hidden="true" className="h-1 w-14 rounded-full bg-coral" />
          <h2 id="service-closing-title" className={`${h2} mt-5`}>{entry.closing.title}</h2>
          <p className="mt-3 text-lg leading-relaxed text-muted-foreground">Join early access to share your interest. Booking opens by invitation.</p>
          <ServiceActionLink placement="closing" withArrow className="mt-6 w-full sm:w-auto" />
          <Link href="/pricing" className="mt-3 inline-flex min-h-11 items-center rounded-sm font-semibold text-commitment underline underline-offset-4 outline-none focus-visible:ring-3 focus-visible:ring-focus-ring">Back to pricing</Link>
        </div>
      </section>
    </div>
  );
}
