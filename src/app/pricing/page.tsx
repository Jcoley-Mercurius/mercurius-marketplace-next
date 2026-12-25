import { MarketingShell } from "@/components/marketing/MarketingShell";
import { PriceFactors, PricingClosing, PricingQuestions } from "@/components/pricing/PricingAfterExplorer";
import { PricingExplorer } from "@/components/pricing/PricingExplorer";
import { PricingHero } from "@/components/pricing/PricingHero";

// TRACE-203: the Concept C pricing explorer. The page is a server component; only the explorer
// runs in the browser, where the existing catalog read (useServiceCatalog) applies the listing,
// eligibility and price rules. The route, its title and its description are unchanged.
export default function PricingPage() {
  return (
    <MarketingShell>
      <PricingHero />
      <PricingExplorer />
      <PriceFactors />
      <PricingQuestions />
      <PricingClosing />
    </MarketingShell>
  );
}
