/* eslint-disable @next/next/no-img-element -- Reviewed, pre-generated WebP files with their own srcset (scripts/build-services-page-imagery.mjs --set=home), as on /services. */
import Link from "next/link";
import { ArrowRight, Check } from "lucide-react";
import { CAPTION, Eyebrow, HEADING_2, LEAD, SECTION_RULE } from "@/components/home/HomeParts";
import { buttonVariants } from "@/components/ui/button";
import { homeServicePhoto } from "@/lib/homePage/imagery";
import type { FeaturedPhotoKey } from "@/lib/servicesPage/imagery";
import { cn } from "@/lib/utils";

// TRACE-165, TRACE-215 (Homepage 2.0 B+): the home page's gateway to the dedicated Plan Builder.
// The `bundle-builder` anchor is kept so existing links to it still land here.
//
// The panel is a picture of a plan's shape, not the product and not an offer. It is static text:
// no control, no selection, no ZIP check, no amount, no cadence, no provider and no total, and it
// reads or writes nothing. Its service names are examples, not catalog rows; the group labels are
// examples, not statuses. Prices, coverage and requests exist only on /plan-builder
// (governance/PLAN-BUILDER-PAGE.md §2), which this section does not depend on.
const PLAN_BUILDER_PATH = "/plan-builder";

const points = ["Discover services that fit your needs", "Combine recurring and one-time care", "Review pricing and unresolved quotes"];

const selections: { photo: FeaturedPhotoKey; name: string; kind: string }[] = [
  { photo: "lawn-mowing", name: "Lawn care", kind: "Recurring care" },
  { photo: "house-cleaning", name: "House cleaning", kind: "Recurring care" },
  { photo: "handyman", name: "Handyman", kind: "One-time project" },
  { photo: "pool-service", name: "Pool service", kind: "Quote to review" },
];

const groups = [
  { label: "Recurring care", tone: "text-commitment", lines: [{ name: "Lawn care", note: "Frequency to select" }, { name: "House cleaning", note: "Frequency to select" }] },
  { label: "One-time project", tone: "text-commitment", lines: [{ name: "Handyman", note: "Scope to review" }] },
  { label: "Quote / coverage to resolve", tone: "text-coral-dark", lines: [{ name: "Pool service", note: "Needs review" }] },
];

export function PlanBuilderCallout() {
  return (
    <section id="bundle-builder" aria-labelledby="plan-builder-callout-title" className="container-wide scroll-mt-20">
      <div className={SECTION_RULE}>
        <div className="grid gap-8 lg:grid-cols-[minmax(0,0.78fr)_minmax(0,1fr)] lg:gap-16">
          <div>
            <Eyebrow>Mercurius Plan Builder</Eyebrow>
            <h2 id="plan-builder-callout-title" className={cn(HEADING_2, "mt-4")}>Your home. Your plan.</h2>
            <p className={cn(LEAD, "mt-2")}>Build a plan around the services your home needs, from recurring maintenance to one-time projects.</p>
            <ul className="mt-3 space-y-1.5">
              {points.map((point) => (
                <li key={point} className="flex items-start gap-2.5 text-base leading-7 text-foreground sm:text-[1.0625rem]">
                  <Check aria-hidden="true" className="mt-1 size-5 shrink-0 text-commitment" />
                  {point}
                </li>
              ))}
            </ul>
            <Link href={PLAN_BUILDER_PATH} className={cn(buttonVariants({ variant: "commitment", size: "lg" }), "mt-6 h-12 px-7 text-base")}>
              Build my home plan<ArrowRight aria-hidden="true" />
            </Link>
            <p className="mt-4 max-w-md text-sm leading-6 text-muted-foreground">Explore the dedicated Plan Builder. No request is placed by viewing this preview.</p>
          </div>

          <div data-plan-preview className="overflow-hidden rounded-2xl border border-border-strong bg-card">
            <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5 bg-primary px-5 py-4 text-primary-foreground">
              <p className="whitespace-nowrap text-lg font-semibold">Mercurius Plan Builder</p>
              <p className="whitespace-nowrap text-sm">Illustrative preview</p>
            </div>
            <div className="grid lg:grid-cols-[minmax(0,0.72fr)_minmax(0,1fr)]">
              {/* The service rail and its four thumbnails are a wide-screen detail; phones show the plan alone. */}
              <div data-plan-rail className="hidden border-r border-border p-5 lg:block">
                <p className="text-lg font-semibold text-foreground">Explore services</p>
                <p className="mt-0.5 text-sm text-muted-foreground">Example selections</p>
                <ul className="mt-4 space-y-3.5">
                  {selections.map(({ photo, name, kind }) => {
                    const thumb = homeServicePhoto(photo);
                    return (
                      <li key={name} className="flex items-center gap-3">
                        <span className="block aspect-[4/3] w-14 shrink-0 overflow-hidden rounded-md bg-secondary">
                          <img src={thumb.src} srcSet={thumb.srcSet} sizes="64px" width={thumb.width} height={thumb.height} alt="" loading="lazy" decoding="async" className="size-full object-cover" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-[0.9375rem] font-semibold leading-5 text-foreground">{name}</span>
                          <span className="block text-sm leading-5 text-muted-foreground">{kind}</span>
                        </span>
                        <Check aria-hidden="true" className="size-4 shrink-0 text-commitment" />
                      </li>
                    );
                  })}
                </ul>
              </div>
              <div className="p-5">
                <p className="text-xl font-semibold text-foreground">My home plan</p>
                <p className="mt-0.5 text-sm text-muted-foreground">Illustrative example · not a quote</p>
                {groups.map(({ label, tone, lines }) => (
                  <div key={label} className="mt-4">
                    <p className={cn("text-sm font-semibold", tone)}>{label} <span className="sr-only">(example)</span></p>
                    <ul className="mt-1.5 border-t border-border">
                      {lines.map(({ name, note }) => (
                        <li key={name} className="flex flex-wrap items-baseline justify-between gap-x-4 border-b border-border py-2">
                          <span className="text-[0.9375rem] font-semibold text-foreground">{name}</span>
                          <span className="text-sm text-muted-foreground">{note}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
                <Link href={PLAN_BUILDER_PATH} className="mt-5 flex min-h-11 items-center rounded-lg bg-sage-light px-3 text-sm font-semibold text-commitment underline-offset-4 hover:underline">
                  Review details in Plan Builder
                </Link>
              </div>
            </div>
          </div>
        </div>
        <p className={cn(CAPTION, "mt-5")}>Illustrative plan. Service details, pricing and coverage must be reviewed in Plan Builder.</p>
      </div>
    </section>
  );
}
