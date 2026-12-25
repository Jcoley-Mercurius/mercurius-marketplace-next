import Link from "next/link";
import { ArrowRight, CircleCheck, MapPin, ReceiptText, Tag } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { STANDARD_COMMISSION_LABEL } from "@/lib/commission";
import { VENDORS_HERO_IMAGE as hero } from "@/lib/vendorsPage/imagery";
import { cn } from "@/lib/utils";

export const VENDOR_APPLY_PATH = "/vendors/apply";
export const VENDOR_APPLY_CTA = "Apply as a provider";
/** The "See how it works" target. The id predates this page (TRACE-200) and stays linkable. */
export const VENDOR_GET_STARTED_ID = "how-it-works";

// TRACE-202: split hero in the Homeowners type and button styles. Below 1024 px the headline and
// both actions come first and the photo follows; from 1024 px the photo sits beside them and fades
// into the page on its left edge. The terms row under it states the commercial terms the
// application already carries: the commission comes from src/lib/commission.ts, never from copy.
const terms = [
  { icon: Tag, title: "Free to join", detail: "No setup fee or lead fees" },
  { icon: ReceiptText, title: `${STANDARD_COMMISSION_LABEL} commission`, detail: "On completed Marketplace jobs" },
  { icon: CircleCheck, title: "You choose the work", detail: "Accept or decline matched offers" },
];

export function VendorsHero() {
  return (
    <section aria-labelledby="vendors-hero-title" className="bg-background">
      <div className="container-wide">
        <div className="grid items-center gap-8 pb-8 pt-8 sm:pt-12 lg:grid-cols-[minmax(0,1.08fr)_minmax(0,1fr)] lg:gap-6 lg:pb-12 lg:pt-14">
          <div className="relative z-10">
            <p className="text-sm font-semibold text-commitment">For local service businesses</p>
            <h1 id="vendors-hero-title" className="mt-3 text-[2.5rem] font-bold leading-[1.04] tracking-tight text-foreground sm:text-5xl xl:text-[3.5rem]">
              {/* From 1024 px the three lines are fixed; below it the text wraps and "your terms." stays together. */}
              Reach local <br className="hidden lg:block" />homeowners, <br className="hidden lg:block" />grow on <span className="whitespace-nowrap">your terms.</span>
            </h1>
            <p className="mt-4 max-w-md text-lg leading-relaxed text-muted-foreground sm:mt-5">
              Showcase your services, choose the jobs that fit your business, and get Mercurius support from setup through job follow-up.
            </p>
            <div className="mt-6 flex flex-col gap-3 sm:mt-8 sm:flex-row">
              <Link href={VENDOR_APPLY_PATH} className={cn(buttonVariants({ variant: "commitment", size: "lg" }), "h-12 px-7 text-base")}>
                {VENDOR_APPLY_CTA}<ArrowRight aria-hidden="true" />
              </Link>
              {/* An in-page link is a plain anchor, so the browser moves focus to its section. */}
              <a href={`#${VENDOR_GET_STARTED_ID}`} className={cn(buttonVariants({ variant: "outline", size: "lg" }), "h-12 border-2 border-commitment px-7 text-base text-commitment hover:text-commitment")}>
                See how it works
              </a>
            </div>
            <p className="mt-6 flex items-start gap-2.5 text-base leading-snug text-foreground">
              <MapPin aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-commitment" />
              Cape Coral, Fort Myers &amp; greater Lee County
            </p>
          </div>
          <figure>
            <div data-vendors-hero-photo className="relative aspect-[3/2] overflow-hidden rounded-2xl bg-secondary lg:aspect-[5/4] lg:[mask-image:linear-gradient(to_right,transparent,black_22%)]">
              <picture>
                <source media="(min-width: 1024px)" type="image/webp" srcSet={hero.panel.srcSet} sizes="(min-width: 1280px) 37rem, 46vw" width={hero.panel.width} height={hero.panel.height} />
                <img
                  src={hero.banner.src}
                  srcSet={hero.banner.srcSet}
                  sizes="(min-width: 640px) calc(100vw - 3rem), calc(100vw - 2rem)"
                  width={hero.banner.width}
                  height={hero.banner.height}
                  alt={hero.alt}
                  fetchPriority="high"
                  decoding="async"
                  className="absolute inset-0 h-full w-full object-cover"
                />
              </picture>
            </div>
            <figcaption className="mt-2 text-sm text-muted-foreground lg:text-right">Representative image</figcaption>
          </figure>
        </div>

        <ul aria-label="Marketplace terms" className="grid grid-cols-1 divide-y divide-border border-y border-border min-[380px]:grid-cols-3 min-[380px]:divide-x min-[380px]:divide-y-0">
          {terms.map(({ icon: Icon, title, detail }) => (
            <li key={title} className="flex flex-col gap-2 px-0 py-4 min-[380px]:px-3 min-[380px]:first:pl-0 sm:flex-row sm:items-start sm:gap-3 sm:px-6 sm:py-5 lg:px-8">
              <Icon aria-hidden="true" className="size-5 shrink-0 text-commitment sm:mt-0.5" />
              <p className="text-sm leading-snug sm:text-base">
                <span className="block font-semibold text-foreground">{title}</span>
                <span className="mt-0.5 block text-muted-foreground">{detail}</span>
              </p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
