import { ClipboardCheck, Tag } from "lucide-react";
import { ArrowLink, Eyebrow, HEADING_2, LEAD, SECTION_RULE } from "@/components/home/HomeParts";
import { cn } from "@/lib/utils";

// TRACE-215 (Homepage 2.0 B+): "Know what to expect before work begins." Explains the two ways a
// price is reached and states no amount, rate, cadence, discount or fee: /pricing owns those.
const rows = [
  { icon: Tag, tone: "text-commitment", title: "Published package pricing", detail: "View rates and applicable frequency where a provider has published them." },
  { icon: ClipboardCheck, tone: "text-coral-dark", title: "Customized quotes", detail: "Review scope-specific pricing when a service needs a quote." },
];

export function PricingClarity() {
  return (
    <section aria-labelledby="home-pricing-title" className="container-wide">
      <div className={cn(SECTION_RULE, "grid gap-6 lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1fr)] lg:gap-20")}>
        <div>
          <Eyebrow>Transparent pricing</Eyebrow>
          <h2 id="home-pricing-title" className={cn(HEADING_2, "mt-4")}>Know what to expect before work begins.</h2>
          <p className={cn(LEAD, "mt-2 max-w-xl")}>Mercurius helps you distinguish published package rates from work that needs a customized quote.</p>
          <ArrowLink href="/pricing" className="mt-1">Explore pricing</ArrowLink>
        </div>
        <ul className="self-start border-t border-border">
          {rows.map(({ icon: Icon, tone, title, detail }) => (
            <li key={title} className="flex items-start gap-4 border-b border-border py-4 lg:py-5">
              <Icon aria-hidden="true" className={cn("mt-0.5 size-8 shrink-0", tone)} strokeWidth={1.5} />
              <span>
                <span className="block text-lg font-semibold leading-6 text-foreground sm:text-xl">{title}</span>
                <span className="mt-0.5 block text-base leading-6 text-muted-foreground">{detail}</span>
              </span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
