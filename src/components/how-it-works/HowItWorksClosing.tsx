import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { EARLY_ACCESS_CTA, EARLY_ACCESS_PATH } from "@/lib/earlyAccessExperience";
import { cn } from "@/lib/utils";

export function HowItWorksClosing() {
  return (
    <section aria-labelledby="how-it-works-closing-title" className="bg-cta-section py-14 text-white md:py-20">
      <div className="container-wide grid gap-8 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center lg:gap-16">
        <div>
          <h2 id="how-it-works-closing-title" className="text-balance text-[1.75rem] font-bold leading-tight tracking-tight text-white sm:text-4xl">Tell us what your home needs</h2>
          <p className="mt-4 max-w-xl text-lg leading-relaxed text-white/85">Join early access with your ZIP code and services. We’ll email you if your area and service are selected.</p>
        </div>
        <div className="flex flex-col gap-3 sm:flex-row">
          <Link href={EARLY_ACCESS_PATH} className={cn(buttonVariants({ variant: "commitment", size: "lg" }), "h-12 px-7 text-base focus-visible:outline-white")}>
            {EARLY_ACCESS_CTA}<ArrowRight aria-hidden="true" />
          </Link>
          <Link href="/services" className={cn(buttonVariants({ variant: "outline", size: "lg" }), "h-12 border-2 border-white/60 bg-transparent px-7 text-base text-white hover:bg-white/10 hover:text-white focus-visible:outline-white")}>
            Browse services
          </Link>
        </div>
      </div>
    </section>
  );
}
