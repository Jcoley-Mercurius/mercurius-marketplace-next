import type { Metadata } from "next";
import { FindAProClosing } from "@/components/find-a-pro/FindAProClosing";
import { FindAProDirectory } from "@/components/find-a-pro/FindAProDirectory";
import { GetToKnowYourPro } from "@/components/find-a-pro/GetToKnowYourPro";
import { MarketingShell } from "@/components/marketing/MarketingShell";

export const metadata: Metadata = {
  title: "Find a Pro | Mercurius Marketplace",
  description: "Find local home-service professionals in Lee County, Florida. Explore their services, published prices and work. Booking is opening by invitation.",
  // One address for search engines: a filter or search is a view of this page, not another page.
  alternates: { canonical: "https://www.mercuriusmarketplace.com/providers" },
};

// TRACE-206: the approved C+ composition. The hero, service tiles and results are one client
// component because they drive the same list; the listing is read in the browser from the public
// listing exactly as before (TRACE-104, TRACE-156). "Discover local businesses" is not rendered:
// no selection rule is approved (see governance/FIND-A-PRO-C-PLUS.md).
export default function ProvidersPage() {
  return (
    <MarketingShell>
      {/* Pure white surfaces for the redesigned public pages (founder direction, MDS 3.4). */}
      <div className="public-white" data-public-surface="white">
        <FindAProDirectory />
        <GetToKnowYourPro />
        <FindAProClosing />
      </div>
    </MarketingShell>
  );
}
