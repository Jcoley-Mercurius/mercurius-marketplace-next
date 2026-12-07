import Link from "next/link";
import { ArrowRight, ClipboardList } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

// TRACE-165: the homepage's Plan Builder section is now a callout to the dedicated page.
// The `bundle-builder` anchor is kept so existing links to it still land here.
export function PlanBuilderCallout() {
  return (
    <section id="bundle-builder" aria-labelledby="plan-builder-callout-title" className="scroll-mt-20 py-12 md:py-16">
      <div className="container-wide">
        <div className="flex flex-col gap-6 rounded-2xl border border-accent-border bg-sage-light p-6 sm:p-8 lg:flex-row lg:items-center lg:justify-between lg:gap-12 lg:p-10">
          <div className="flex items-start gap-4 sm:gap-6">
            <ClipboardList aria-hidden="true" className="mt-1 size-9 shrink-0 text-commitment sm:size-10" />
            <div className="min-w-0">
              <h2 id="plan-builder-callout-title" className="text-balance text-2xl font-bold tracking-tight text-foreground sm:text-3xl">Build your home service plan</h2>
              <p className="mt-2 max-w-xl text-base leading-7 text-foreground">
                Put recurring care and one-time jobs in one plan. See prices where a provider has published one, and check each service for your ZIP code.
              </p>
            </div>
          </div>
          <Link href="/plan-builder" className={cn(buttonVariants({ variant: "commitment", size: "lg" }), "h-12 shrink-0 px-7 text-base")}>
            Build my home plan<ArrowRight aria-hidden="true" />
          </Link>
        </div>
      </div>
    </section>
  );
}
