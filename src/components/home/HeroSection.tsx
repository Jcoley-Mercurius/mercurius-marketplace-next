import Link from "next/link";
import { ArrowRight, ClipboardCheck, MapPin, Tag } from "lucide-react";
import { CAPTION, Eyebrow, Photo } from "@/components/home/HomeParts";
import { buttonVariants } from "@/components/ui/button";
import { EARLY_ACCESS_CTA, EARLY_ACCESS_PATH } from "@/lib/earlyAccessExperience";
import { HOME_HERO_IMAGE } from "@/lib/homePage/imagery";
import { cn } from "@/lib/utils";

// TRACE-215 (Homepage 2.0 B+): split hero. Text and both actions come first; the photo follows on
// small screens and sits beside them from 1024 px. The primary action is the R0 early-access link
// (TRACE-103); nothing here opens a request. The service area is worded as CFG-001 and TRACE-209
// approved it, in place of the composition's "Cape Coral & Fort Myers" (record, deviation D-1).
const values = [
  { icon: MapPin, title: "Local professionals", short: "Local pros", detail: "Discover businesses in your area." },
  { icon: Tag, title: "Pricing clarity", short: "Clear pricing", detail: "Published rates or a scope-based quote." },
  { icon: ClipboardCheck, title: "Managed service", short: "Managed care", detail: "Coordination and documentation, when admitted." },
];

export function HeroSection() {
  return (
    <section aria-labelledby="home-hero-title" className="container-wide">
      <div className="grid items-center gap-7 pb-8 pt-8 sm:pt-12 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] lg:gap-10 lg:pb-11 lg:pt-14">
        <div>
          <Eyebrow>Lee County&rsquo;s managed marketplace</Eyebrow>
          <h1 id="home-hero-title" className="mt-4 text-[2.375rem] font-bold leading-[1.08] tracking-tight text-foreground sm:text-5xl lg:text-[3.25rem] xl:text-[3.75rem] xl:leading-[1.06]">
            Local home services. <span className="block">One managed <span className="text-commitment">experience.</span></span>
          </h1>
          <p className="mt-4 max-w-xl text-lg leading-relaxed text-muted-foreground sm:mt-5">
            Discover local professionals, explore transparent pricing, and organize your home&rsquo;s care in one place.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link href={EARLY_ACCESS_PATH} className={cn(buttonVariants({ size: "lg" }), "h-12 flex-auto whitespace-nowrap px-3 text-[0.9375rem] sm:flex-none sm:px-6 sm:text-base")}>
              {EARLY_ACCESS_CTA}<ArrowRight aria-hidden="true" />
            </Link>
            <Link href="/services" className={cn(buttonVariants({ variant: "outline", size: "lg" }), "h-12 flex-auto whitespace-nowrap px-3 text-[0.9375rem] sm:flex-none sm:px-6 sm:text-base")}>
              Explore services<ArrowRight aria-hidden="true" />
            </Link>
          </div>
          <p className="mt-5 flex items-start gap-2.5 text-sm leading-6">
            <MapPin aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-commitment" />
            <span>
              <span className="block font-semibold text-foreground">Lee County, Florida</span>
              <span className="block text-muted-foreground">Booking opens by invitation as services are ready.</span>
            </span>
          </p>
        </div>
        <figure>
          <Photo
            photo={HOME_HERO_IMAGE}
            alt={HOME_HERO_IMAGE.alt}
            sizes="(min-width: 1920px) 765px, (min-width: 1440px) 44vw, (min-width: 1280px) 620px, (min-width: 1024px) 50vw, calc(100vw - 2rem)"
            frame="aspect-[5/3] lg:aspect-[7/5]"
            position="object-[57%_25%] lg:object-[64%_50%]"
            priority
          />
          <figcaption className={CAPTION}>Representative imagery</figcaption>
        </figure>
      </div>

      <ul aria-label="What Mercurius brings together" className="grid grid-cols-3 divide-x divide-border border-y border-border py-4 sm:gap-6 sm:divide-x-0 sm:py-7">
        {values.map(({ icon: Icon, title, short, detail }) => (
          <li key={title} className="flex flex-col items-center gap-2 px-1 text-center sm:flex-row sm:items-start sm:gap-4 sm:px-0 sm:text-left">
            <Icon aria-hidden="true" className="size-7 shrink-0 text-commitment sm:mt-0.5 sm:size-8" strokeWidth={1.5} />
            <span>
              <span className="block text-[0.8125rem] font-semibold leading-5 text-foreground sm:hidden">{short}</span>
              <span className="hidden text-lg font-semibold leading-6 text-foreground sm:block">{title}</span>
              <span className="hidden text-[0.9375rem] leading-6 text-muted-foreground sm:block">{detail}</span>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
