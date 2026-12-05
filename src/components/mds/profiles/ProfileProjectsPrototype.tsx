"use client";

import Link from "next/link";
import { Header } from "@/components/layout/Header";
import { ProfileProjectShowcase } from "@/components/mds/profiles/ProfileProjectShowcase";
import { PROJECT_PROTOTYPE_CASES, PROJECT_PROTOTYPE_MEDIA, PROJECT_PROTOTYPE_PROVIDER } from "@/components/mds/profiles/projectFixtures";
import { PageHeader } from "@/components/ui/page-header";
import { serviceProjects } from "@/lib/providerProfile/projects";
import { serviceImageFor } from "@/lib/providerProfile/serviceImagery";

/** Gated review page: service-specific project presentation, three synthetic cases. */
export function ProfileProjectsPrototype() {
  return <>
    <Header />
    <main id="main-content" tabIndex={-1} className="mx-auto max-w-4xl space-y-10 px-4 py-8 sm:px-8">
      <PageHeader
        eyebrow="Mercurius Design System · Review gallery"
        title="Service project presentation"
        description="Prototype for owner and Codex review, not an accepted design and not on any public profile. Every business, project title, caption and image below is synthetic. It regroups what a provider can already save: photo-to-service assignments, captions and before/after pairs."
      />
      <Link href="/mds/profiles" className="inline-flex min-h-11 items-center text-sm underline underline-offset-4">Back to the profile gallery</Link>
      {PROJECT_PROTOTYPE_CASES.map((item) => <section key={item.id} data-project-case={item.id} aria-labelledby={`case-${item.id}`} className="space-y-4 border-t border-border pt-8">
        <div className="rounded-lg bg-secondary px-4 py-3">
          <h2 id={`case-${item.id}`} className="text-base font-semibold text-foreground">Synthetic case · {item.label}</h2>
          <p className="mt-1 text-sm text-foreground">{item.note}</p>
        </div>
        <ProfileProjectShowcase
          id={`showcase-${item.id}`}
          providerName={PROJECT_PROTOTYPE_PROVIDER}
          serviceName={item.serviceName}
          view={serviceProjects(PROJECT_PROTOTYPE_MEDIA, item.serviceId)}
          illustration={serviceImageFor(item.serviceId)}
        />
      </section>)}
    </main>
  </>;
}
