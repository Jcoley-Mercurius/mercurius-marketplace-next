import type { Metadata } from "next";
import { Footer } from "@/components/layout/Footer";
import { Header } from "@/components/layout/Header";
import { PlanBuilder } from "@/components/planning/PlanBuilder";

export const metadata: Metadata = {
  alternates: { canonical: "https://www.mercuriusmarketplace.com/plan-builder" },
  title: "Build your home service plan | Mercurius Marketplace",
  description: "Put recurring home care and one-time jobs in one plan for a Lee County home. See prices where a provider has published one and check services for your ZIP code.",
};

// TRACE-165: the dedicated Plan Builder. Record: governance/PLAN-BUILDER-PAGE.md.
export default function PlanBuilderPage() {
  return (
    <div className="flex min-h-screen flex-col">
      <Header />
      <main id="main-content" tabIndex={-1} className="flex-1">
        <PlanBuilder />
      </main>
      <Footer />
    </div>
  );
}
