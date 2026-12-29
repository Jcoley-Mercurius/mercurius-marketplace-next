import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Eyebrow, HEADING_2, LEAD, Photo } from "@/components/home/HomeParts";
import { buttonVariants } from "@/components/ui/button";
import { EARLY_ACCESS_CTA, EARLY_ACCESS_PATH } from "@/lib/earlyAccessExperience";
import { HOME_CLOSING_IMAGE } from "@/lib/homePage/imagery";
import { cn } from "@/lib/utils";

// TRACE-215 (Homepage 2.0 B+): the one closing invitation (MDS §7), a bordered white panel. Its
// action is the R0 early-access link; it names no date and opens no request. The photo is decorative.
export function FinalCTASection() {
  return (
    <section aria-labelledby="home-closing-title" className="container-wide">
      <div className="border-t border-border pb-12 pt-10 sm:pb-14 sm:pt-12 lg:pb-16 lg:pt-14">
        <div className="grid gap-6 rounded-2xl border border-border-strong bg-card p-4 sm:p-6 lg:grid-cols-[minmax(0,1.02fr)_minmax(0,1fr)] lg:items-center lg:gap-10 lg:p-6 lg:pl-8">
          <div className="px-0.5 pt-2 sm:px-0 sm:pt-0">
            <Eyebrow>Join the marketplace</Eyebrow>
            <h2 id="home-closing-title" className={cn(HEADING_2, "mt-4")}>A better home service experience starts here.</h2>
            <p className={cn(LEAD, "mt-2 max-w-xl")}>Explore services today and register your interest. Invitations open in stages as services are ready.</p>
            <Link href={EARLY_ACCESS_PATH} className={cn(buttonVariants({ size: "lg" }), "mt-5 h-12 px-6 text-base")}>
              {EARLY_ACCESS_CTA}<ArrowRight aria-hidden="true" />
            </Link>
          </div>
          <Photo
            photo={HOME_CLOSING_IMAGE}
            alt=""
            sizes="(min-width: 1920px) 747px, (min-width: 1440px) 43vw, (min-width: 1280px) 590px, (min-width: 1024px) 46vw, calc(100vw - 4rem)"
            frame="aspect-[11/4] rounded-xl lg:aspect-[2/1]"
            position="object-center"
          />
        </div>
      </div>
    </section>
  );
}
