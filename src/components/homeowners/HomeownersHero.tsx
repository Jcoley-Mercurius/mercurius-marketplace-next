import Link from "next/link";
import { ArrowRight, CircleCheck, Leaf, MapPin } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { EARLY_ACCESS_CTA, EARLY_ACCESS_PATH } from "@/lib/earlyAccessExperience";
import { HOMEOWNERS_HERO_IMAGE as hero } from "@/lib/homeownersPage/imagery";
import { cn } from "@/lib/utils";

// TRACE-201: split hero. Below 1024 px the headline and both actions come first and the photo
// follows as a 2:1 banner; from 1024 px the photo fills the right of the section and fades into the
// page on its left edge. The notice over the photo is an illustration and is labelled "Example".
export function HomeownersHero() {
  return (
    <section aria-labelledby="homeowners-hero-title" className="relative overflow-hidden bg-background">
      <div className="container-wide">
        <div className="relative z-10 pb-6 pt-8 sm:pb-8 sm:pt-12 lg:w-[44%] lg:py-24 xl:py-28">
          <h1 id="homeowners-hero-title" className="text-balance text-[2.5rem] font-bold leading-[1.04] tracking-tight text-foreground sm:text-5xl xl:text-6xl">
            More time for the home you love.
          </h1>
          <p className="mt-4 max-w-md text-lg leading-relaxed text-muted-foreground sm:mt-5 sm:text-xl">
            Local professionals, coordinated services, and job updates in one place.
          </p>
          <div className="mt-6 flex flex-col gap-3 sm:mt-8 sm:flex-row">
            <Link href={EARLY_ACCESS_PATH} className={cn(buttonVariants({ variant: "commitment", size: "lg" }), "h-12 px-7 text-base")}>
              {EARLY_ACCESS_CTA}<ArrowRight aria-hidden="true" />
            </Link>
            <Link href="/services" className={cn(buttonVariants({ variant: "outline", size: "lg" }), "h-12 border-2 border-commitment px-7 text-base text-commitment hover:text-commitment")}>
              Browse services
            </Link>
          </div>
          <p className="mt-6 flex max-w-xs items-start gap-2.5 text-base leading-snug text-foreground">
            <MapPin aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-commitment" />
            Opening by invitation in Cape Coral &amp; Fort Myers.
          </p>
        </div>
        <div className="relative mb-6 aspect-[2/1] sm:mb-8 lg:absolute lg:inset-y-0 lg:right-0 lg:mb-0 lg:aspect-auto lg:w-[62%]">
          <div data-homeowners-hero-photo className="absolute inset-0 overflow-hidden rounded-2xl bg-secondary lg:rounded-none lg:[mask-image:linear-gradient(to_right,transparent,black_26%)]">
            <picture>
              <source media="(min-width: 1024px)" type="image/webp" srcSet={hero.panel.srcSet} sizes="62vw" width={hero.panel.width} height={hero.panel.height} />
              <img
                src={hero.banner.src}
                srcSet={hero.banner.srcSet}
                sizes="(min-width: 640px) calc(100vw - 3rem), calc(100vw - 2rem)"
                width={hero.banner.width}
                height={hero.banner.height}
                alt={hero.alt}
                fetchPriority="high"
                decoding="async"
                className="absolute inset-0 h-full w-full object-cover object-[60%_40%]"
              />
            </picture>
          </div>
          <p className="absolute bottom-3 left-3 flex items-center gap-3 rounded-xl border border-border bg-card py-2 pl-2.5 pr-3 shadow-lg sm:bottom-5 sm:left-5 sm:py-2.5 lg:bottom-8 lg:left-auto lg:right-8 xl:right-[max(2rem,calc((100vw-80rem)/2+2rem))]">
            <span aria-hidden="true" className="flex size-9 shrink-0 items-center justify-center rounded-full bg-secondary text-commitment"><Leaf className="size-4.5" /></span>
            <span className="text-sm leading-tight">
              <span className="block text-xs text-muted-foreground">Example</span>
              <span className="block font-semibold text-foreground">Lawn Care</span>
              <span className="block text-muted-foreground">Service completed</span>
            </span>
            <CircleCheck aria-hidden="true" className="size-5 shrink-0 text-commitment" />
          </p>
        </div>
      </div>
    </section>
  );
}
