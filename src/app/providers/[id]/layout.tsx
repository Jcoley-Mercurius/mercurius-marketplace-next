import type { Metadata } from "next";
import { providerMetadata } from "@/lib/providerProfile/metadata";
import { readPublicListing } from "@/lib/providerProfile/publicListingServer";

// TRACE-156: the profile page is a client component, so its title, description and share
// preview are produced here from the same public listing read. The page still makes its own
// reads and decides what is shown; this adds no content to it.
export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  return providerMetadata(await readPublicListing(id));
}

export default function ProviderProfileLayout({ children }: { children: React.ReactNode }) {
  return children;
}
