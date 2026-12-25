import Link from "next/link";
import { ArrowRight, CalendarDays, ChevronDown, Home, Wrench } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { EARLY_ACCESS_CTA, EARLY_ACCESS_PATH } from "@/lib/earlyAccessExperience";
import { CLOSING, PRICE_FACTORS, PRICING_QUESTIONS } from "@/lib/pricingPage/content";
import { cn } from "@/lib/utils";

// TRACE-203: what follows the explorer. The factors and answers carry the disclosure of the
// previous page and of the "negotiated rates" section it showed; that shared section is no longer
// rendered on this route and is itself unchanged. The answers are native <details>: they open
// without script and by keyboard. One early-access action closes the page (MDS §7).
const factorIcons = { size: Home, frequency: CalendarDays, scope: Wrench } as const;

export function PriceFactors() {
  return (
    <section aria-labelledby="price-factors-title" className="band-white py-12 md:py-16">
      <div className="container-wide">
        <h2 id="price-factors-title" className="text-[1.75rem] font-bold leading-tight tracking-tight text-foreground sm:text-4xl">What goes into your price?</h2>
        <p className="mt-2 max-w-2xl leading-relaxed text-muted-foreground">Every home and job is different. These factors can affect the final quote.</p>
        <ul className="mt-8 grid gap-x-8 md:grid-cols-3">
          {PRICE_FACTORS.map((factor) => {
            const Icon = factorIcons[factor.key];
            return (
              <li key={factor.key} className="border-t border-border py-6">
                <Icon aria-hidden="true" className="size-6 text-coral-dark" />
                <h3 className="mt-3 text-xl font-semibold tracking-tight text-foreground">{factor.title}</h3>
                <p className="mt-2 leading-relaxed text-muted-foreground">{factor.body}</p>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}

export function PricingQuestions() {
  return (
    <section aria-labelledby="pricing-questions-title" className="band-white pb-12 md:pb-20">
      <div className="container-wide grid gap-x-12 gap-y-6 lg:grid-cols-[2fr_3fr]">
        <div>
          <h2 id="pricing-questions-title" className="text-[1.75rem] font-bold leading-tight tracking-tight text-foreground sm:text-4xl">Pricing questions</h2>
          <p className="mt-2 max-w-md leading-relaxed text-muted-foreground">How Mercurius presents pricing, before you join early access.</p>
        </div>
        <div className="border-b border-border">
          {PRICING_QUESTIONS.map(({ question, answer }) => (
            <details key={question} className="group border-t border-border">
              <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-4 py-3 text-base font-semibold text-foreground outline-none hover:text-commitment focus-visible:ring-3 focus-visible:ring-focus-ring [&::-webkit-details-marker]:hidden">
                {question}
                <ChevronDown aria-hidden="true" className="size-5 shrink-0 text-commitment transition-transform group-open:rotate-180 motion-reduce:transition-none" />
              </summary>
              <p className="max-w-2xl pb-5 leading-relaxed text-muted-foreground">{answer}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

export function PricingClosing() {
  return (
    <section aria-labelledby="pricing-closing-title" className="bg-cta-section py-12 md:py-14">
      <div className="container-wide flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
        <div>
          <h2 id="pricing-closing-title" className="text-[1.75rem] font-bold leading-tight tracking-tight text-white sm:text-4xl">{CLOSING.title}</h2>
          <p className="mt-2 max-w-xl text-lg leading-relaxed text-white/80">{CLOSING.body}</p>
        </div>
        <Link href={EARLY_ACCESS_PATH} className={cn(buttonVariants({ size: "lg" }), "h-12 shrink-0 bg-accent px-7 text-base text-accent-foreground hover:bg-accent-hover active:bg-accent-active")}>
          {EARLY_ACCESS_CTA}<ArrowRight aria-hidden="true" />
        </Link>
      </div>
    </section>
  );
}
