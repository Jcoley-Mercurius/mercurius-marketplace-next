import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { EARLY_ACCESS_CTA, EARLY_ACCESS_PATH } from "@/lib/earlyAccessExperience";
import { SERVICES_CLOSING_IMAGE as photo } from "@/lib/servicesPage/imagery";
import { cn } from "@/lib/utils";

// TRACE-199: the page's one closing early-access section, full width above the footer. The text
// always sits on the solid colour: the photo is above it on small screens and beside it from 1024 px.
export function ServicesClosing() {
  return (
    <section aria-labelledby="booking-opens-title" className="relative isolate overflow-hidden bg-cta-section text-white">
      <div
        data-services-closing-photo
        className="relative aspect-[3/2] overflow-hidden sm:aspect-[5/2] lg:absolute lg:inset-y-0 lg:right-0 lg:-z-10 lg:aspect-auto lg:w-[55%] lg:[mask-image:linear-gradient(to_right,transparent,black_30%)]"
      >
        <picture>
          <source media="(min-width: 1024px)" type="image/webp" srcSet={photo.wide.srcSet} sizes="55vw" width={photo.wide.width} height={photo.wide.height} />
          <img
            src={photo.banner.src}
            srcSet={photo.banner.srcSet}
            sizes="100vw"
            width={photo.banner.width}
            height={photo.banner.height}
            alt=""
            loading="lazy"
            decoding="async"
            className="absolute inset-0 h-full w-full object-cover object-[50%_65%] lg:object-[30%_50%]"
          />
        </picture>
      </div>
      <div className="container-wide">
        <div className="py-12 sm:py-16 lg:w-1/2 lg:py-28 lg:pr-12">
          <h2 id="booking-opens-title" className="text-balance text-[1.75rem] font-bold leading-tight tracking-tight text-white sm:text-4xl">Want to know when booking opens?</h2>
          <p className="mt-4 max-w-md text-lg leading-relaxed text-white/85">
            Join early access and tell us which services you need. We’ll email you if your area and service are selected.
          </p>
          <Link href={EARLY_ACCESS_PATH} className={cn(buttonVariants({ variant: "commitment", size: "lg" }), "mt-8 h-12 w-full px-7 text-base focus-visible:outline-white sm:w-auto")}>
            {EARLY_ACCESS_CTA}<ArrowRight aria-hidden="true" />
          </Link>
        </div>
      </div>
    </section>
  );
}
