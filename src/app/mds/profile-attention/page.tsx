import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Header } from "@/components/layout/Header";
import { ProfileAttentionPanel } from "@/components/mds/profiles/ProfileAttentionPanel";
import { PROFILE_SCENARIOS } from "@/components/mds/profiles/profileFixtures";
import { PageHeader } from "@/components/ui/page-header";
import { profileAttention } from "@/lib/providerProfile/attention";
import type { ProfileData } from "@/lib/providerProfile/model";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Profile guidance prototype | Mercurius", robots: { index: false, follow: false } };

const business = (yearsExperience: number | null) => ({ yearsExperience, ourPromise: null, verifiedSpecialty: null, videoUrl: null, completedJobs: null });

// SYNTHETIC variants of the gallery's fictional providers, to show each state of the panel.
function cases(): { key: string; name: string; note: string; data: ProfileData }[] {
  const palmetto = PROFILE_SCENARIOS.find((item) => item.slug === "palmetto-exterior-care")!.data;
  const harborline = PROFILE_SCENARIOS.find((item) => item.slug === "harborline-remodeling")!.data;
  const services = [...new Set(palmetto.packages.map((item) => item.service_id))];
  return [
    { key: "sparse", name: harborline.provider.name, note: "New listing: logo only, quoted services with no description, experience not provided.",
      data: { ...harborline, provider: { ...harborline.provider, bio: null }, media: [], business: business(0),
        packages: harborline.packages.map((item) => ({ ...item, description: null })) } },
    { key: "partial", name: palmetto.provider.name, note: "Established listing: photos exist but some lack captions or a service, and no before and after pair.",
      data: { ...palmetto, business: business(9),
        media: palmetto.media.map((photo, index) => ({ ...photo, caption: index === 0 ? null : photo.caption, service_ids: index === 1 ? [services[0]] : [] })) } },
    { key: "complete", name: palmetto.provider.name, note: "Nothing missing.",
      data: { ...palmetto, business: business(9),
        packages: palmetto.packages.map((item) => ({ ...item, description: item.description ?? "Synthetic scope description." })),
        media: palmetto.media.map((photo, index) => ({ ...photo, caption: photo.caption ?? "Synthetic caption", service_ids: [services[index % services.length]],
          ...(index < 2 ? { pair_id: "synthetic-pair", pair_role: index === 0 ? "before" as const : "after" as const } : {}) })) } },
  ];
}

// Same gate as /mds: a local review surface, never a public route.
export default function ProfileAttentionPrototypePage() {
  if (process.env.MDS_CATALOG_ENABLED !== "1") notFound();
  return <>
    <Header />
    <main id="main-content" tabIndex={-1} className="mx-auto max-w-3xl space-y-10 px-4 py-8 sm:px-8">
      <PageHeader
        eyebrow="Mercurius Design System · Prototype, not approved"
        title="Profile needs attention"
        description="A private panel for a provider's own profile: content that is missing and the existing editor section where it is added. Synthetic providers. Not connected to the vendor or admin portal."
      />
      <Link href="/mds/profiles" className="inline-flex min-h-11 items-center text-sm underline underline-offset-4">Back to the profile gallery</Link>
      {cases().map((item) => <section key={item.key} data-attention-case={item.key} className="space-y-3">
        <p className="text-sm text-muted-foreground"><span className="font-medium text-foreground">{item.name}</span> · {item.note}</p>
        <ProfileAttentionPanel items={profileAttention(item.data)} headingId={`attention-${item.key}`} />
      </section>)}
    </main>
  </>;
}
