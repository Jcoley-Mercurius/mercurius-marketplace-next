"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, CircleAlert, Loader2, RefreshCw } from "lucide-react";
import { ProviderDirectoryCard } from "@/components/provider-profile/ProviderDirectoryCard";
import { Button, buttonVariants } from "@/components/ui/button";
import { cardOfferFor, profileServices, providerProfileHref } from "@/lib/providerProfile/model";
import { fetchPublicProviderOffers, type ProviderOffers } from "@/lib/providerProfile/publicOffers";
import { PROVIDER_CARD_LIMIT, PROVIDER_COPY as copy, providersForService } from "@/lib/serviceDetail/model";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";

type Listed = { id: string; name: string; logo_url: string | null; location: string | null; services: string[] | null };

type State =
  | { status: "loading" }
  /** The public listing could not be read. Nothing is said about who offers the service. */
  | { status: "error" }
  | { status: "ready"; providers: Listed[]; offers: ProviderOffers };

/**
 * TRACE-205: the listed providers for this service, from the provider directory's own reads.
 *
 * Who appears is the public listing (r0_public_providers) filtered by its per-provider `services`
 * membership for exactly this service. Prices come from the directory's one batched offer read
 * for those providers (fetchPublicProviderOffers); if that read fails the cards stay, unpriced,
 * and say so. A failed listing read, an empty result and a failed offer read are three different
 * states. Cards and profile links are the directory's (ProviderDirectoryCard, providerProfileHref).
 */
export function ServiceProviders({ serviceId, serviceName, earlyAccessHref }: { serviceId: string; serviceName: string; earlyAccessHref: string }) {
  const [state, setState] = useState<State>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const supabase = createClient();
        const { data, error } = await supabase.rpc("r0_public_providers");
        if (error) throw error;
        const providers = providersForService((data ?? []) as Listed[], serviceId);
        const offers = await fetchPublicProviderOffers(providers.map((provider) => provider.id), supabase);
        if (active) setState({ status: "ready", providers, offers });
      } catch (failure) {
        console.warn("Unable to load providers for the service page", failure);
        if (active) setState({ status: "error" });
      }
    })();
    return () => { active = false; };
  }, [serviceId, attempt]);

  const retry = useCallback(() => {
    setState({ status: "loading" });
    setAttempt((value) => value + 1);
  }, []);

  const browse = (
    <Link href="/providers" className={cn(buttonVariants({ variant: "outline" }), "h-11")}>{copy.browse}<ArrowRight aria-hidden="true" /></Link>
  );

  if (state.status === "loading") {
    return <p role="status" data-service-providers="loading" className="mt-6 flex min-h-24 items-center gap-2 text-slate"><Loader2 aria-hidden="true" className="size-4 animate-spin motion-reduce:animate-none" />{copy.loading}</p>;
  }
  if (state.status === "error") {
    return (
      <div role="alert" data-service-providers="error" className="mt-6 rounded-xl border border-border p-5">
        <p className="flex items-start gap-2 font-semibold text-foreground"><CircleAlert aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-status-info" />{copy.error.title}</p>
        <p className="mt-2 leading-relaxed text-slate">{copy.error.body}</p>
        <div className="mt-4 flex flex-col gap-3 sm:flex-row">
          <Button type="button" variant="outline" onClick={retry} className="h-11"><RefreshCw aria-hidden="true" />Try again</Button>
          {browse}
        </div>
      </div>
    );
  }
  if (state.providers.length === 0) {
    return (
      <div data-service-providers="empty" className="mt-6 rounded-xl border border-border p-5">
        <p className="leading-relaxed text-foreground">{copy.empty.body}</p>
        <div className="mt-4 flex flex-col gap-3 sm:flex-row">
          <Link href={earlyAccessHref} aria-label={`Join early access: ${serviceName}`} className={cn(buttonVariants({ variant: "commitment" }), "h-11")}>Join early access</Link>
          {browse}
        </div>
      </div>
    );
  }

  const { providers, offers } = state;
  const shown = providers.slice(0, PROVIDER_CARD_LIMIT);
  return (
    <div data-service-providers="ready" data-offers={offers.status}>
      <ul className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {shown.map((provider) => {
          const packages = offers.status === "ready" ? offers.packages.get(provider.id) ?? [] : [];
          const card = cardOfferFor(profileServices({ packages, serviceNames: { [serviceId]: serviceName } }), { kind: "service", serviceId });
          return (
            <li key={provider.id}>
              <ProviderDirectoryCard
                provider={provider}
                card={card}
                unpriced={offers.status === "unavailable" ? "unavailable" : "no_offer"}
                listedServices={[serviceName]}
                media={[]}
                href={providerProfileHref(provider.id, { serviceId })}
              />
            </li>
          );
        })}
      </ul>
      <p className="mt-4 text-sm leading-relaxed text-slate">
        {providers.length > shown.length ? `Showing ${shown.length} of ${providers.length} listed providers. ` : ""}{copy.membership}
      </p>
      <div className="mt-4">{browse}</div>
    </div>
  );
}
