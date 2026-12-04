import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ProfileProjectsPrototype } from "@/components/mds/profiles/ProfileProjectsPrototype";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Project presentation prototype | Mercurius", robots: { index: false, follow: false } };

// Same gate as /mds: a local review surface, never a public route.
export default function ProfileProjectsPage() {
  if (process.env.MDS_CATALOG_ENABLED !== "1") notFound();
  return <ProfileProjectsPrototype />;
}
