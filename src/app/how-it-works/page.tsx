import { GoodToKnow } from "@/components/how-it-works/GoodToKnow";
import { HowItWorksClosing } from "@/components/how-it-works/HowItWorksClosing";
import { HowItWorksHero } from "@/components/how-it-works/HowItWorksHero";
import { TodayAndInvited } from "@/components/how-it-works/TodayAndInvited";
import { Walkthrough } from "@/components/how-it-works/Walkthrough";
import { MarketingShell } from "@/components/marketing/MarketingShell";

export default function HowItWorksPage() {
  return (
    <MarketingShell>
      <HowItWorksHero />
      <TodayAndInvited />
      <Walkthrough />
      <GoodToKnow />
      <HowItWorksClosing />
    </MarketingShell>
  );
}
