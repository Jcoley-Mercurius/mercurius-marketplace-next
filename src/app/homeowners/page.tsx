import type { Metadata } from "next";
import { HomeownersClosing } from "@/components/homeowners/HomeownersClosing";
import { HomeownersHero } from "@/components/homeowners/HomeownersHero";
import { LocalProfessionals } from "@/components/homeowners/LocalProfessionals";
import { OnePlace } from "@/components/homeowners/OnePlace";
import { ServiceMosaic } from "@/components/homeowners/ServiceMosaic";
import { WithoutTheRunaround } from "@/components/homeowners/WithoutTheRunaround";
import { MarketingShell } from "@/components/marketing/MarketingShell";

export const metadata: Metadata = {
  title: "For homeowners | Mercurius Marketplace",
  description: "Local professionals, coordinated home services and job updates in one place. Booking is opening by invitation in Cape Coral and Fort Myers, Florida.",
};

// TRACE-201: the approved "A+ — Homeowner Lifestyle" composition. A server component with no
// script of its own: no carousel, no pointer effect, no entrance animation.
export default function HomeownersPage() {
  return (
    <MarketingShell>
      <HomeownersHero />
      <WithoutTheRunaround />
      <ServiceMosaic />
      <OnePlace />
      <LocalProfessionals />
      <HomeownersClosing />
    </MarketingShell>
  );
}
