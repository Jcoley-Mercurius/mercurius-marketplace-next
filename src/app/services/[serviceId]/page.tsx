import { cache } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { MarketingShell } from "@/components/marketing/MarketingShell";
import { RelatedServices, ServiceBreadcrumb, ServiceClosing, ServiceFactors, ServiceFaqs, ServiceHero, ServiceOverview, ServiceProvidersSection } from "@/components/service-detail/ServiceDetailSections";
import { ServiceLiveProvider } from "@/components/service-detail/ServiceLive";
import { resolveServiceDetail, serviceDetailId, serviceDetailMetadata } from "@/lib/serviceDetail/model";
import { readPublicCatalog } from "@/lib/servicesPage/publicCatalogServer";

// TRACE-205: one template for every reviewed service page. Rendered per request, like /services,
// so the catalog name in the initial HTML is the current one and no build reads the database.
//
// Only an id with a reviewed entry (registry.ts) has a page. Anything else is a 404, and so is a
// reviewed id the catalog read confirms is not active. A failed catalog read is neither: the
// reviewed page renders and says nothing about price or availability until the browser read loads.
export const dynamic = "force-dynamic";

type Props = { params: Promise<{ serviceId: string }> };

/** An unapproved id is refused before any read; an approved one is checked against the catalog. */
const resolve = cache(async (serviceId: string) => {
  if (!serviceDetailId(serviceId)) return resolveServiceDetail(null, null);
  return resolveServiceDetail(serviceId, await readPublicCatalog());
});

/** One catalog read serves the metadata and the page. */
const load = async (params: Props["params"]) => resolve((await params).serviceId);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return serviceDetailMetadata(await load(params));
}

export default async function ServiceDetailPage({ params }: Props) {
  const page = await load(params);
  if (page.status === "not_found") notFound();
  const { entry, name, related } = page;

  return (
    <MarketingShell>
      <div className="band-white" data-service-detail={entry.id} data-catalog-read={page.catalog}>
        <ServiceLiveProvider serviceId={entry.id} serviceName={name}>
          <ServiceBreadcrumb name={name} />
          <ServiceHero entry={entry} name={name} />
          <ServiceOverview entry={entry} />
          <RelatedServices related={related} />
          <ServiceFactors entry={entry} />
          <ServiceProvidersSection entry={entry} name={name} />
          <ServiceFaqs entry={entry} />
          <ServiceClosing entry={entry} />
        </ServiceLiveProvider>
      </div>
    </MarketingShell>
  );
}
