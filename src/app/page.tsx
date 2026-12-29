import type { Metadata } from "next";
import { FinalCTASection } from "@/components/home/FinalCTASection";
import { HeroSection } from "@/components/home/HeroSection";
import { LocalByDesign } from "@/components/home/LocalByDesign";
import { LocalProfessionals } from "@/components/home/LocalProfessionals";
import { ManagedDifference } from "@/components/home/ManagedDifference";
import { PlanBuilderCallout } from "@/components/home/PlanBuilderCallout";
import { PricingClarity } from "@/components/home/PricingClarity";
import { ServiceMosaic } from "@/components/home/ServiceMosaic";
import { VendorGateway } from "@/components/home/VendorGateway";
import { MarketingShell } from "@/components/marketing/MarketingShell";
import { homeServiceTiles } from "@/lib/homePage/services";
import { readPublicCatalog } from "@/lib/servicesPage/publicCatalogServer";

export const metadata: Metadata = {
  title: "Local home services in Lee County, Florida | Mercurius Marketplace",
  description: "Discover local home service professionals, explore pricing and plan your home’s care in one managed marketplace for Lee County, Florida. Booking opens by invitation.",
};

// TRACE-215: rendered per request, as /services is (TRACE-161), so the service tiles in the
// initial HTML name the current catalog and no build reads the database.
export const dynamic = "force-dynamic";

// TRACE-215 (Homepage 2.0 B+, founder-approved composition of 2026-12-26). The shared header and
// footer are unchanged. Section order is the approved one. Record: governance/HOMEPAGE-B-PLUS.md.
export default async function HomePage() {
  const catalog = await readPublicCatalog();
  return (
    <MarketingShell wide>
      <HeroSection />
      <ServiceMosaic tiles={homeServiceTiles(catalog)} />
      <ManagedDifference />
      <PlanBuilderCallout />
      <LocalProfessionals />
      <PricingClarity />
      <LocalByDesign />
      <VendorGateway />
      <FinalCTASection />
    </MarketingShell>
  );
}
