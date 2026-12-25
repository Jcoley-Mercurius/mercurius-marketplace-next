import Link from "next/link";
import { ArrowRight, MapPin } from "lucide-react";
import { ProviderCover, ProviderLogo } from "@/components/provider-profile/ProviderCover";
import { buttonVariants } from "@/components/ui/button";
import type { ProfileMedia } from "@/lib/providerProfile/model";
import { cn } from "@/lib/utils";

export type SpotlightProvider = {
  id: string;
  name: string;
  logo_url: string | null;
  bio: string | null;
  location: string | null;
};

/**
 * TRACE-205: "Discover local businesses", one wide business introduction. NOT on /providers: no
 * rule for choosing the business is approved, so the live page omits the section and this
 * component is shown only in the gated review gallery (/mds/find-a-pro-spotlight) with a made-up
 * business. It takes what a public listing row and the provider's own service-linked photo would
 * supply, and adds no rating, badge, endorsement or availability claim. `example` labels a
 * fixture; a real business would be labelled by the approved wording, which does not exist yet.
 */
export function ProviderSpotlight({ provider, photo, services, href, example = false }: {
  provider: SpotlightProvider;
  /** The provider's own photo linked to one of the listed services, or null for the logo cover. */
  photo: ProfileMedia | null;
  /** Catalog names of the services the listing returns. */
  services: readonly string[];
  href: string;
  example?: boolean;
}) {
  return (
    <section aria-labelledby="discover-local-businesses-title" className="bg-background py-8 md:py-10">
      <div className="container-wide">
        <h2 id="discover-local-businesses-title" className="text-[1.75rem] font-bold leading-tight tracking-tight text-foreground sm:text-4xl">Discover local businesses</h2>
        <article data-provider-spotlight={provider.id} className="mt-5 grid overflow-hidden rounded-2xl bg-card ring-1 ring-border-strong lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
          <div className="relative">
            <ProviderCover name={provider.name} logoUrl={photo ? null : provider.logo_url} photo={photo} lazy className="h-full min-h-48 lg:aspect-auto" />
            {example && <p className="absolute left-3 top-3 rounded-md bg-card px-2.5 py-1 text-sm font-semibold text-foreground ring-1 ring-border">Example spotlight</p>}
          </div>
          <div className="flex flex-col justify-center p-6 sm:p-8">
            <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
              <ProviderLogo name={provider.name} logoUrl={provider.logo_url} size="header" />
              <h3 className="min-w-0 text-2xl font-bold leading-tight text-foreground [overflow-wrap:anywhere] sm:text-3xl">{provider.name}</h3>
            </div>
            {provider.location && (
              <p className="mt-3 flex items-center gap-2 text-base text-muted-foreground">
                <MapPin aria-hidden="true" className="size-4 shrink-0 text-commitment" />Based in {provider.location}
              </p>
            )}
            {provider.bio && <p className="mt-3 line-clamp-3 text-base leading-relaxed text-foreground [overflow-wrap:anywhere]">{provider.bio}</p>}
            {services.length > 0 && (
              <p className="mt-3 text-base text-muted-foreground [overflow-wrap:anywhere]">
                <span className="font-semibold text-foreground">Services: </span>
                {services.slice(0, 3).join(" · ")}{services.length > 3 ? ` and ${services.length - 3} more` : ""}
              </p>
            )}
            <div className="mt-6">
              <Link href={href} className={cn(buttonVariants({ variant: "commitment", size: "lg" }), "h-12 w-full px-7 text-base sm:w-auto")}>
                View profile<span className="sr-only">: {provider.name}</span><ArrowRight aria-hidden="true" />
              </Link>
            </div>
          </div>
        </article>
      </div>
    </section>
  );
}
