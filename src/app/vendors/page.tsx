import type { Metadata } from "next";
import { MarketingShell } from "@/components/marketing/MarketingShell";
import { AsTheMarketplaceGrows } from "@/components/vendors/AsTheMarketplaceGrows";
import { VendorPortalExample } from "@/components/vendors/VendorPortalExample";
import { VendorsGetStarted } from "@/components/vendors/VendorsGetStarted";
import { VendorsHero } from "@/components/vendors/VendorsHero";
import { WhatMercuriusHandles } from "@/components/vendors/WhatMercuriusHandles";

export const metadata: Metadata = {
  title: "For vendors | Mercurius Marketplace",
  description: "Showcase your services to local homeowners and choose the jobs that fit your business. Free to join for service businesses in Cape Coral, Fort Myers and greater Lee County, Florida.",
};

// TRACE-202: the white-first vendor recruitment page, in the approved Homeowners type, colour and
// spacing. A server component with no script of its own: no pointer effect, no entrance animation.
export default function VendorsPage() {
  return (
    <MarketingShell>
      <VendorsHero />
      <WhatMercuriusHandles />
      <VendorPortalExample />
      <AsTheMarketplaceGrows />
      <VendorsGetStarted />
    </MarketingShell>
  );
}
