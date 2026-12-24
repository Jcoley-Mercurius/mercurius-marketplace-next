import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { EARLY_ACCESS_CTA, EARLY_ACCESS_PATH } from "@/lib/earlyAccessExperience";
import { HOMEOWNERS_CLOSING_IMAGE as photo } from "@/lib/homeownersPage/imagery";
import { cn } from "@/lib/utils";

// TRACE-201: the page's one closing action, over a full-width photo. The dark layer under the text
// is solid enough for white text wherever the photo is light, and the section keeps its dark
// colour if the photo fails to load.
export function HomeownersClosing() {
  return (
    <section aria-labelledby="homeowners-closing-title" className="relative isolate overflow-hidden bg-cta-section text-white">
      <picture>
        <source media="(min-width: 640px)" type="image/webp" srcSet={photo.wide.srcSet} sizes="100vw" width={photo.wide.width} height={photo.wide.height} />
        <img src={photo.tall.src} srcSet={photo.tall.srcSet} sizes="100vw" width={photo.tall.width} height={photo.tall.height} alt="" loading="lazy" decoding="async"
          className="absolute inset-0 -z-20 h-full w-full object-cover object-[50%_70%]" />
      </picture>
      <div aria-hidden="true" className="absolute inset-0 -z-10 bg-black/55 lg:bg-transparent lg:bg-gradient-to-r lg:from-black/80 lg:via-black/55 lg:to-black/10" />
      <div className="container-wide py-14 sm:py-16 lg:py-20">
        <h2 id="homeowners-closing-title" className="max-w-md text-balance text-3xl font-bold leading-[1.1] tracking-tight text-white sm:text-4xl lg:text-[2.75rem]">A better way to care for your home.</h2>
        <Link href={EARLY_ACCESS_PATH} className={cn(buttonVariants({ variant: "commitment", size: "lg" }), "mt-7 h-12 w-full border border-white/70 px-7 text-base focus-visible:outline-white sm:w-auto")}>
          {EARLY_ACCESS_CTA}<ArrowRight aria-hidden="true" />
        </Link>
      </div>
    </section>
  );
}
