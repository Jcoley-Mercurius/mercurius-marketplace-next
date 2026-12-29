import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { ArrowLink, CAPTION, Eyebrow, HEADING_2, LEAD, Photo, SECTION_RULE } from "@/components/home/HomeParts";
import { buttonVariants } from "@/components/ui/button";
import { VENDOR_APPLY_CTA, VENDOR_APPLY_PATH } from "@/components/vendors/VendorsHero";
import { HOME_VENDOR_IMAGE } from "@/lib/homePage/imagery";
import { cn } from "@/lib/utils";

// TRACE-215 (Homepage 2.0 B+): the gateway for service businesses. The headline is the approved
// /vendors headline; the terms themselves (fee, commission, payouts) stay on /vendors and the
// application, and none is restated here.
export function VendorGateway() {
  return (
    <section aria-labelledby="home-vendors-title" className="container-wide">
      {/* Text and actions come first in the page; from 1024 px the photo sits to their left. */}
      <div className={cn(SECTION_RULE, "grid gap-6 lg:grid-cols-[minmax(0,0.83fr)_minmax(0,1fr)] lg:items-center lg:gap-16")}>
        <div className="lg:order-last">
          <Eyebrow>For local service businesses</Eyebrow>
          <h2 id="home-vendors-title" className={cn(HEADING_2, "mt-4")}>Reach local homeowners, grow on <span className="whitespace-nowrap">your terms.</span></h2>
          <p className={cn(LEAD, "mt-2 max-w-xl")}>Showcase your services, choose work that fits your business, and explore Mercurius support.</p>
          <div className="mt-5 flex flex-col items-start gap-1.5">
            <Link href="/vendors" className={cn(buttonVariants({ variant: "commitment", size: "lg" }), "h-12 px-5 text-base")}>
              Explore the vendor experience<ArrowRight aria-hidden="true" />
            </Link>
            <ArrowLink href={VENDOR_APPLY_PATH}>{VENDOR_APPLY_CTA}</ArrowLink>
          </div>
        </div>
        <figure>
          <Photo
            photo={HOME_VENDOR_IMAGE}
            alt={HOME_VENDOR_IMAGE.alt}
            sizes="(min-width: 1920px) 700px, (min-width: 1440px) 40vw, (min-width: 1280px) 560px, (min-width: 1024px) 45vw, calc(100vw - 2rem)"
            frame="aspect-[9/5] lg:aspect-[5/3]"
            position="object-[57%_22%] lg:object-[55%_32%]"
          />
          <figcaption className={CAPTION}>Representative imagery</figcaption>
        </figure>
      </div>
    </section>
  );
}
