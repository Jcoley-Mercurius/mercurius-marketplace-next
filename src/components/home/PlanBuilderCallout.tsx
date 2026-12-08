import Link from "next/link";
import { ArrowRight, CircleCheck, FileText } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { SERVICES_HERO_IMAGE } from "@/lib/servicesPage/imagery";
import { cn } from "@/lib/utils";

// TRACE-165: the homepage's Plan Builder section is a callout to the dedicated page, in that
// page's own look (navy band, toned home photo, white plan sheet). The `bundle-builder` anchor
// is kept so existing links to it still land here.
//
// The sheet is an example of the plan's shape, not an offer: it names kinds of service and says
// where a price appears, and it states no amount. Prices come only from the live catalog on
// /plan-builder (governance/PLAN-BUILDER-PAGE.md §2).
const exampleLines = [
  { name: "Pool care", cadence: "Weekly", priced: true },
  { name: "Driveway wash", cadence: "One-time", priced: true },
  { name: "House cleaning", cadence: "Schedule agreed with your quote", priced: false },
] as const;

export function PlanBuilderCallout() {
  return (
    <section id="bundle-builder" aria-labelledby="plan-builder-callout-title" className="relative isolate scroll-mt-20 overflow-hidden bg-[#14223a] text-white">
      <picture className="absolute inset-0 -z-10">
        <source media="(min-width: 1024px)" type="image/webp" srcSet={SERVICES_HERO_IMAGE.panel.srcSet} sizes="100vw" />
        <img
          src={SERVICES_HERO_IMAGE.banner.src}
          srcSet={SERVICES_HERO_IMAGE.banner.srcSet}
          sizes="100vw"
          width={SERVICES_HERO_IMAGE.banner.width}
          height={SERVICES_HERO_IMAGE.banner.height}
          alt=""
          loading="lazy"
          decoding="async"
          className="size-full object-cover object-[30%_62%] opacity-40 mix-blend-luminosity"
        />
      </picture>
      <div aria-hidden="true" className="absolute inset-0 -z-10 bg-[linear-gradient(90deg,#14223a_0%,#14223a_45%,rgb(20_34_58_/_0.7)_100%)]" />

      <div className="container-wide grid gap-10 py-14 sm:py-16 lg:grid-cols-[minmax(0,1fr)_minmax(0,26rem)] lg:items-center lg:gap-16 lg:py-20">
        <div className="min-w-0">
          <h2 id="plan-builder-callout-title" className="text-balance text-3xl font-bold tracking-tight text-white sm:text-4xl lg:text-5xl lg:leading-[1.05]">Build your home service plan</h2>
          <p className="mt-4 max-w-xl text-lg leading-8 text-white/85">
            Put recurring care and one-time jobs in one plan. See prices where a provider has published one, and check each service for your ZIP code.
          </p>
          <Link href="/plan-builder" className={cn(buttonVariants({ variant: "commitment", size: "lg" }), "mt-8 h-12 px-7 text-base focus-visible:outline-white")}>
            Build my home plan<ArrowRight aria-hidden="true" />
          </Link>
        </div>

        <div className="rounded-2xl border border-border bg-card p-5 text-foreground shadow-[0_30px_60px_-30px_rgb(0_0_0_/_0.6)] sm:p-7 lg:rotate-1">
          <p className="text-sm font-semibold text-muted-foreground">Example plan</p>
          <ul className="mt-3 divide-y divide-border border-y border-border">
            {exampleLines.map((line) => (
              <li key={line.name} className="flex items-start justify-between gap-4 py-3.5">
                <div className="min-w-0">
                  <p className="font-semibold leading-6">{line.name}</p>
                  <p className="text-sm text-muted-foreground">{line.cadence}</p>
                </div>
                {line.priced ? (
                  <p className="flex shrink-0 items-center gap-1.5 text-sm font-medium text-sage-dark"><CircleCheck aria-hidden="true" className="size-4" />Price shown</p>
                ) : (
                  <p className="flex shrink-0 items-center gap-1.5 text-sm font-medium text-blue-800"><FileText aria-hidden="true" className="size-4" />Quote required</p>
                )}
              </li>
            ))}
          </ul>
          <p className="mt-4 text-sm leading-6 text-muted-foreground">Your plan shows current prices and what is available at your ZIP code.</p>
        </div>
      </div>
    </section>
  );
}
