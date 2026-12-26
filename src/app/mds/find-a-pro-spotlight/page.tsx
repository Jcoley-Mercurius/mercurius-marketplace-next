import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ProviderSpotlight } from "@/components/find-a-pro/ProviderSpotlight";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Find a Pro spotlight prototype | Mercurius", robots: { index: false, follow: false } };

// TRACE-206, TRACE-207. Same gate as /mds: a local review surface, never a public route. The business below
// is made up; it has no logo or photo, so the cover shows the initials fallback.
export default function FindAProSpotlightPage() {
  if (process.env.MDS_CATALOG_ENABLED !== "1") notFound();
  return (
    <main id="main-content" className="min-h-screen bg-background py-8">
      <div className="container-wide">
        <h1 className="text-2xl font-bold text-foreground">Find a Pro spotlight prototype</h1>
        <p className="mt-2 max-w-3xl text-base text-muted-foreground">
          A review copy of the section on /providers. The business is made up. On the live page the business comes from the daily alphabetical rotation the owner approved on 2026-12-26.
        </p>
      </div>
      <ProviderSpotlight
        example
        provider={{
          id: "00000000-0000-4000-8000-00000000f001",
          name: "Example Outdoor Care",
          logo_url: null,
          location: "Cape Coral, FL",
          bio: "A made-up local landscaping and outdoor care business, written to show how a real business's own introduction would sit in this space.",
        }}
        photo={null}
        services={["Lawn Care", "Shrub & Hedge Trimming", "Mulching & Bed Care"]}
        href="/providers"
      />
    </main>
  );
}
