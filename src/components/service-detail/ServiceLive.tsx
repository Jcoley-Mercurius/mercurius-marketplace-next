"use client";

import { createContext, useContext, useMemo, type ReactNode } from "react";
import Link from "next/link";
import { ArrowRight, CircleAlert, Loader2, RefreshCw } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { useServiceCatalog } from "@/hooks/useServiceCatalog";
import { useTrialAccess } from "@/hooks/useTrialAccess";
import { NOT_OFFERED, type Availability, type PublicPriceCell } from "@/lib/pricingPage/model";
import type { Service } from "@/lib/serviceData";
import { PRICING_PANEL_COPY as copy, pricingStatus, servicePricing, type ServicePricing } from "@/lib/serviceDetail/model";
import { serviceAction, type ServiceAction } from "@/lib/servicesPage/catalog";
import { cn } from "@/lib/utils";

/**
 * TRACE-205: the live part of a service page. One browser catalog read (useServiceCatalog, the
 * read /pricing and /services use) and the visitor's own admission read (useTrialAccess) are
 * shared by the status line, the pricing panel and the page's actions, so they cannot disagree.
 *
 * The server HTML carries the early-access link and no price or state. A price or state appears
 * only after the catalog read succeeds; an invited account's action changes to the request only
 * after its own admission read succeeds (TRACE-171). Nothing here writes, requests or books.
 */
type Live = { pricing: ServicePricing; action: ServiceAction; retry: () => void; serviceName: string; read: { loading: boolean; error: boolean; empty: boolean; services: readonly Service[] } };

const LiveContext = createContext<Live | null>(null);

function useLive(): Live {
  const live = useContext(LiveContext);
  if (!live) throw new Error("ServiceLive components must be rendered inside ServiceLiveProvider");
  return live;
}

export function ServiceLiveProvider({ serviceId, serviceName, children }: { serviceId: string; serviceName: string; children: ReactNode }) {
  const { services, loading, error, empty, retry } = useServiceCatalog();
  const trial = useTrialAccess();
  const access = trial.status === "ready" ? trial.access : null;
  const value = useMemo<Live>(() => ({
    pricing: servicePricing(serviceId, { loading, error, empty, services }),
    action: serviceAction(serviceId, access),
    retry,
    serviceName,
    read: { loading, error, empty, services },
  }), [serviceId, serviceName, services, loading, error, empty, access, retry]);
  return <LiveContext.Provider value={value}>{children}</LiveContext.Provider>;
}

const statusTone: Record<Availability, string> = { fixed: "text-commitment", quote: "text-status-info", sourcing: "text-slate" };

/** The state beside the title. One line high in every state, so nothing moves when it arrives. */
export function ServiceStatus({ className }: { className?: string }) {
  const { pricing } = useLive();
  const status = pricingStatus(pricing);
  return (
    <p data-service-status={pricing.kind} className={cn("flex min-h-6 items-center gap-2 text-base font-semibold", status ? statusTone[status.availability] : "text-slate", className)}>
      {status ? (
        <><span aria-hidden="true" className="size-2 shrink-0 rounded-full bg-current" />{status.label}</>
      ) : pricing.kind === "loading" ? (
        <><Loader2 aria-hidden="true" className="size-4 animate-spin motion-reduce:animate-none" /><span className="font-normal">{copy.loading}</span></>
      ) : null}
    </p>
  );
}

/**
 * TRACE-206: the state of a related service, under its name, from the page's one catalog read.
 * It is shown only when that read holds the service; while loading, after a failed read or when
 * the service is not in it, the line stays empty (and keeps its height) and nothing is claimed.
 */
export function RelatedServiceStatus({ serviceId }: { serviceId: string }) {
  const { read } = useLive();
  const status = pricingStatus(servicePricing(serviceId, read));
  return (
    <span data-related-status={status?.availability ?? "unknown"} className={cn("mt-1 flex min-h-5 items-start gap-2 px-1 text-sm font-semibold leading-5", status ? statusTone[status.availability] : "text-slate")}>
      {status && <><span aria-hidden="true" className="mt-1.5 size-2 shrink-0 rounded-full bg-current" /><span><span className="sr-only">, </span>{status.label}</span></>}
    </span>
  );
}

/** The page's action: early access with this service selected, or the request for an invited account. */
export function ServiceActionLink({ size = "lg", className, withArrow = false, placement }: { size?: "lg" | "default"; className?: string; withArrow?: boolean; placement: string }) {
  const { action, serviceName } = useLive();
  return (
    <Link
      href={action.href}
      data-service-action={action.kind}
      data-placement={placement}
      aria-label={`${action.label}: ${serviceName}`}
      className={cn(buttonVariants({ variant: "commitment", size }), "h-12 px-7 text-base", className)}
    >
      {action.label}{withArrow && <ArrowRight aria-hidden="true" />}
    </Link>
  );
}

function Rate({ label, price }: { label: string; price: PublicPriceCell | null }) {
  return (
    <div data-rate={price?.frequency ?? "none"} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5 border-t border-border py-3 first:border-t-0 first:pt-0">
      <dt className="text-base text-slate">{label}</dt>
      <dd className="text-right">
        {price ? (
          <>
            <span className="text-lg font-semibold tabular-nums text-foreground">
              {price.base && <><span className="sr-only">Regular price </span><s className="mr-1.5 text-sm font-normal text-slate">{price.base}</s><span className="sr-only">, now </span></>}
              {price.amount}{price.suffix}
            </span>
            {price.promotionLabel && <span className="block text-sm font-medium text-coral-dark">{price.promotionLabel}</span>}
          </>
        ) : <span className="text-base text-slate">{NOT_OFFERED}</span>}
      </dd>
    </div>
  );
}

/** Current pricing for this service, in the words and rates of the pricing explorer. */
export function ServicePricingPanel({ titleId }: { titleId: string }) {
  const { pricing, retry } = useLive();
  return (
    <div data-pricing-panel={pricing.kind} aria-live="polite" className="mt-4">
      {pricing.kind === "loading" && (
        <p role="status" className="flex min-h-24 items-center gap-2 text-base text-slate">
          <Loader2 aria-hidden="true" className="size-4 animate-spin motion-reduce:animate-none" />{copy.loading}
        </p>
      )}
      {pricing.kind === "error" && (
        <div role="alert">
          <p className="flex items-start gap-2 font-semibold text-foreground"><CircleAlert aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-status-info" />{copy.error.title}</p>
          <p className="mt-2 leading-relaxed text-slate">{copy.error.body}</p>
          <Button type="button" variant="outline" onClick={retry} className="mt-4 h-11"><RefreshCw aria-hidden="true" />{copy.error.retry}</Button>
        </div>
      )}
      {pricing.kind === "unlisted" && (
        <>
          <p className="font-semibold text-foreground">{copy.unlisted.title}</p>
          <p className="mt-2 leading-relaxed text-slate">{copy.unlisted.body}</p>
        </>
      )}
      {pricing.kind === "fixed" && (
        <>
          <dl aria-labelledby={titleId}>
            <Rate label="One-time" price={pricing.oneTime} />
            {pricing.recurring.length === 0
              ? <Rate label="Recurring" price={null} />
              : pricing.recurring.map((price) => <Rate key={price.frequency} label="Recurring" price={price} />)}
          </dl>
          <p className="mt-3 text-sm leading-relaxed text-slate">{copy.fixed.note}</p>
        </>
      )}
      {(pricing.kind === "quote" || pricing.kind === "sourcing") && (
        <>
          <p className="text-2xl font-bold leading-tight tracking-tight text-foreground">{copy[pricing.kind].title}</p>
          <p className="mt-2 leading-relaxed text-slate">{copy[pricing.kind].body}</p>
        </>
      )}
      {pricing.kind !== "loading" && pricing.kind !== "error" && <p className="mt-3 text-sm leading-relaxed text-slate">{copy.coverage}</p>}
    </div>
  );
}
