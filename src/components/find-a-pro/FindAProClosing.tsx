import { ArrowRight } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { EarlyAccessLink } from "@/components/find-a-pro/EarlyAccessLink";
import { EARLY_ACCESS_CTA } from "@/lib/earlyAccessExperience";
import { FIND_A_PRO_CLOSING_IMAGE as photo } from "@/lib/findAPro/imagery";
import { cn } from "@/lib/utils";

// TRACE-206: the page's one closing action, centred under a wide photo. The heading and sentence
// are the directory's existing early-access wording; the action is the existing early-access link.
// The photo is decorative and generated, so it is labelled; the section reads the same if it fails to load.
export function FindAProClosing() {
  return (
    <section aria-labelledby="find-a-pro-closing-title" className="bg-background pb-14 md:pb-20">
      <div className="container-wide">
        <figure>
          <picture>
            <source media="(min-width: 640px)" type="image/webp" srcSet={photo.wide.srcSet} sizes="(min-width: 1760px) 1620px, (min-width: 1440px) 92vw, (min-width: 1280px) 77rem, calc(100vw - 3rem)" width={photo.wide.width} height={photo.wide.height} />
            <img src={photo.banner.src} srcSet={photo.banner.srcSet} sizes="calc(100vw - 2rem)" width={photo.banner.width} height={photo.banner.height} alt="" loading="lazy" decoding="async"
              className="aspect-[3/2] w-full rounded-2xl bg-secondary object-cover sm:aspect-[21/9] lg:aspect-[4/1]" />
          </picture>
          <figcaption className="mt-2 text-sm text-muted-foreground">Representative image</figcaption>
        </figure>
        <div className="mx-auto mt-8 max-w-2xl text-center md:mt-10">
          <h2 id="find-a-pro-closing-title" className="text-balance text-3xl font-bold leading-[1.1] tracking-tight text-foreground sm:text-4xl lg:text-[2.75rem]">Booking is opening by invitation.</h2>
          <p className="mx-auto mt-4 max-w-xl text-lg leading-relaxed text-muted-foreground">
            Join early access and we&apos;ll invite Lee County homeowners in stages as approved providers and services are ready in their area.
          </p>
          <EarlyAccessLink className={cn(buttonVariants({ variant: "commitment", size: "lg" }), "mt-7 h-12 w-full px-7 text-base sm:w-auto")}>
            {EARLY_ACCESS_CTA}<ArrowRight aria-hidden="true" />
          </EarlyAccessLink>
        </div>
      </div>
    </section>
  );
}
