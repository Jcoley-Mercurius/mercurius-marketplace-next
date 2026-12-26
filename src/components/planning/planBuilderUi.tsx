"use client";

// TRACE-214 (provisional): shared pieces of Plan Builder 2.0, Concept C+.
// Record: governance/PLAN-BUILDER-C-PLUS.md.

import { createElement, type ReactNode } from "react";
import { Check, CircleCheck, CircleDashed, FileText, Home, Leaf, Loader2, Plus, RefreshCw, Sparkles, Star, TriangleAlert, Wind, Wrench } from "lucide-react";
import { formatPlanningMoney, planningFrequencyLabel } from "@/components/planning/ServicePlanning";
import { buttonVariants } from "@/components/ui/button";
import { lineOutcome, lowestPublished, planTotals, type LineStatus, type PlanLine, type PlanService } from "@/lib/planBuilder";
import { servicePhoto } from "@/lib/planBuilderImagery";
import type { ResponsiveImage } from "@/lib/servicesPage/imagery";
import { cn } from "@/lib/utils";
import type { PricingFrequency } from "@/lib/vendorPricing";

export const focusRing = "outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground";
/** Navy step action: moves through the builder. The sage commitment action is kept for the handoff. */
export const stepAction = cn(buttonVariants({ variant: "default", size: "lg" }), "min-h-12 gap-2 rounded-xl px-5 text-base font-semibold");
export const handoffAction = cn(buttonVariants({ variant: "commitment", size: "lg" }), "min-h-12 gap-2 rounded-xl px-5 text-base font-semibold");
export const outlineAction = cn(buttonVariants({ variant: "outline", size: "lg" }), "min-h-12 gap-2 rounded-xl px-5 text-base font-semibold");
export const quietAction = cn(
  "inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg border border-border-strong bg-card px-3.5 text-sm font-semibold text-foreground transition-colors hover:bg-surface-hover",
  focusRing,
);
export const textAction = cn(
  "inline-flex min-h-11 items-center gap-1.5 rounded-md text-sm font-semibold text-foreground underline decoration-border-strong underline-offset-4 hover:decoration-foreground disabled:cursor-not-allowed disabled:opacity-50",
  focusRing,
);
export const chip = (on: boolean) => cn(
  "min-h-11 shrink-0 whitespace-nowrap rounded-full border px-4 text-sm font-medium transition-colors",
  on ? "border-foreground bg-foreground text-background" : "border-border-strong bg-card text-foreground hover:bg-surface-hover",
  focusRing,
);
export const panel = "rounded-2xl border border-border bg-card";
export const eyebrowText = "text-xs font-bold uppercase tracking-[0.16em] text-sage-dark";

/** What a line without a published cadence says about its schedule. Only a quote path promises a quote. */
export function scheduleNote(status: PlanLine["status"]): string {
  return lineOutcome(status) === "quote" ? "Schedule agreed with your quote" : "Schedule to be confirmed";
}

/** A price is per visit (DEC-2026-035); the cadence says how often, never how it is billed. */
export function visitPrice(amount: number, frequency: PricingFrequency): string {
  return `${formatPlanningMoney(amount)} ${frequency === "one-time" ? "one-time" : "per visit"}`;
}

export function countLabel(count: number): string {
  return `${count} ${count === 1 ? "service" : "services"}`;
}

export function Photo({ image, alt = "", sizes, eager = false, className }: { image: ResponsiveImage; alt?: string; sizes: string; eager?: boolean; className?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- reviewed static responsive files, as on /services
    <img
      src={image.src}
      srcSet={image.srcSet}
      sizes={sizes}
      width={image.width}
      height={image.height}
      alt={alt}
      loading={eager ? "eager" : "lazy"}
      decoding="async"
      className={cn("size-full object-cover", className)}
    />
  );
}

const categoryIcons: Record<string, typeof Home> = {
  "lawn-landscape": Leaf,
  cleaning: Sparkles,
  "hvac-mechanical": Wind,
  "repairs-trades": Wrench,
  "outdoor-exterior": Home,
  specialty: Star,
};

/** A service's reviewed photo, or its category icon when it has none. Always decorative. */
export function ServiceMedia({ service, sizes, iconClassName }: { service: PlanService; sizes: string; iconClassName?: string }) {
  const photo = servicePhoto(service.id);
  if (photo) return <Photo image={photo} sizes={sizes} />;
  const Icon = (Object.hasOwn(categoryIcons, service.categoryId) && categoryIcons[service.categoryId]) || Home;
  return (
    <span data-service-icon className="flex size-full items-center justify-center bg-slate-soft text-slate">
      {createElement(Icon, { "aria-hidden": true, className: cn("size-8", iconClassName) })}
    </span>
  );
}

/** Status is always words plus an icon, never color alone. */
export function StatusLabel({ status, zip, className }: { status: LineStatus; zip: string; className?: string }) {
  const base = cn("flex items-start gap-1.5 text-sm font-medium leading-5", className);
  const icon = "mt-0.5 size-4 shrink-0";
  if (status.kind === "checking") return <p className={cn(base, "text-muted-foreground")}><Loader2 aria-hidden="true" className={cn(icon, "animate-spin motion-reduce:animate-none")} />Checking {zip}…</p>;
  if (status.kind === "error") return <p className={cn(base, "text-foreground")}><TriangleAlert aria-hidden="true" className={cn(icon, "text-coral-dark")} />We couldn’t check {zip} for this service.</p>;
  const outcome = lineOutcome(status);
  if (outcome === "priced") {
    return status.kind === "local"
      ? <p className={cn(base, "text-sage-dark")}><CircleCheck aria-hidden="true" className={icon} />Available in {zip}</p>
      : <p className={cn(base, "text-muted-foreground")}><CircleCheck aria-hidden="true" className={cn(icon, "text-sage-dark")} />Lowest published price. Your area isn’t checked yet.</p>;
  }
  if (outcome === "quote") return <p className={cn(base, "text-foreground")}><FileText aria-hidden="true" className={cn(icon, "text-coral-dark")} />Quote required</p>;
  return <p className={cn(base, "text-muted-foreground")}><CircleDashed aria-hidden="true" className={icon} />{status.kind === "local" ? "Not available yet in your area" : "Not available yet"}</p>;
}

/** The catalog's own state for a service, before any ZIP: a published price, a quote, or not available yet. */
export function CatalogPrice({ service, className }: { service: PlanService; className?: string }) {
  const lowest = lowestPublished(service);
  if (lowest) {
    return (
      <p className={cn("text-sm leading-5", className)}>
        <span className="font-semibold tabular-nums text-foreground">{lowest.several ? "From " : ""}{visitPrice(lowest.price, lowest.frequency)}</span>
        <span className="block text-muted-foreground">{lowest.frequency === "one-time" ? "Lowest published price" : `${planningFrequencyLabel(lowest.frequency)} · lowest published price`}</span>
      </p>
    );
  }
  return service.availability === "sourcing"
    ? <p className={cn("flex items-center gap-1.5 text-sm font-medium text-muted-foreground", className)}><CircleDashed aria-hidden="true" className="size-4 shrink-0" />Not available yet</p>
    : <p className={cn("flex items-center gap-1.5 text-sm font-medium text-foreground", className)}><FileText aria-hidden="true" className="size-4 shrink-0 text-coral-dark" />Quote required</p>;
}

/** The accessible name carries the state, so the visible word is always part of it. */
export function AddButton({ service, selected, onToggle, className }: { service: PlanService; selected: boolean; onToggle: () => void; className?: string }) {
  return (
    <button
      type="button"
      data-plan-toggle={service.id}
      data-selected={selected}
      onClick={onToggle}
      className={cn(
        "inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 rounded-lg border px-3.5 text-sm font-semibold transition-colors",
        selected ? "border-accent-border bg-accent-soft text-sage-dark" : "border-border-strong bg-card text-foreground hover:bg-surface-hover",
        focusRing,
        className,
      )}
    >
      {selected ? <Check aria-hidden="true" className="size-4" /> : <Plus aria-hidden="true" className="size-4" />}
      {selected ? "Added" : "Add"}
      <span className="sr-only"> {service.name}{selected ? ". Remove from plan" : ""}</span>
    </button>
  );
}

export function ZipField({ id, zip, onChange, summary, className }: { id: string; zip: string; onChange: (value: string) => void; summary: string; className?: string }) {
  return (
    <div className={className}>
      <label htmlFor={id} className="block text-sm font-semibold">Service ZIP <span className="font-normal text-muted-foreground">(optional)</span></label>
      <input
        id={id}
        type="text"
        inputMode="numeric"
        autoComplete="postal-code"
        maxLength={5}
        placeholder="ZIP code"
        value={zip}
        onChange={(event) => onChange(event.target.value.replace(/\D/g, "").slice(0, 5))}
        aria-describedby={`${id}-hint`}
        className={cn("mt-2 h-12 w-full max-w-[11rem] scroll-mt-24 rounded-xl border border-border-strong bg-card px-4 text-base tabular-nums text-foreground placeholder:text-muted-foreground", focusRing)}
      />
      <p id={`${id}-hint`} role="status" className="mt-2 text-sm leading-6 text-muted-foreground">{summary}</p>
    </div>
  );
}

export type CatalogState = "loading" | "error" | "empty" | "ready" | "stale";

/** Loading, a failed read and an empty catalog are said plainly; none is shown as "not available". */
export function CatalogNotice({ state, onRetry, className }: { state: CatalogState; onRetry: () => void; className?: string }) {
  if (state === "ready") return null;
  if (state === "loading") {
    return (
      <p role="status" data-catalog-state="loading" className={cn("flex items-center gap-2 text-sm text-muted-foreground", className)}>
        <Loader2 aria-hidden="true" className="size-4 animate-spin motion-reduce:animate-none" />Loading services and current prices…
      </p>
    );
  }
  if (state === "empty") {
    return (
      <div data-catalog-state="empty" className={cn(panel, "p-5 text-sm leading-6", className)}>
        <p className="font-semibold">No services are listed right now.</p>
        <p className="mt-1 text-muted-foreground">Please check back soon.</p>
      </div>
    );
  }
  return (
    <div role="alert" data-catalog-state={state} className={cn(panel, "border-border-strong p-5 text-sm leading-6", className)}>
      <p className="font-semibold">{state === "stale" ? "Services and prices couldn’t be refreshed." : "Services and prices couldn’t be loaded."}</p>
      <p className="mt-1 text-muted-foreground">
        {state === "stale" ? "Your plan is unchanged. What you see is the last list we loaded, so a price may be out of date." : "Nothing is wrong with your plan. Try again in a moment."}
      </p>
      <button type="button" className={cn(quietAction, "mt-3")} onClick={onRetry}><RefreshCw aria-hidden="true" className="size-4" />Try again</button>
    </div>
  );
}

/**
 * Known costs. Amounts are added only within one cadence; a quote, an unavailable service and an
 * unfinished check are counted in words and never as an amount.
 */
export function CostSummary({ lines, zip, zipReady, className }: { lines: readonly PlanLine[]; zip: string; zipReady: boolean; className?: string }) {
  const totals = planTotals(lines);
  const pricedCount = (frequency: PricingFrequency) => lines.filter((line) => line.frequency === frequency && lineOutcome(line.status) === "priced").length;
  const notes = [
    totals.quotes > 0 && `${totals.quotes} ${totals.quotes === 1 ? "service needs" : "services need"} a quote. No price is included for ${totals.quotes === 1 ? "it" : "them"}.`,
    totals.unavailable > 0 && `${totals.unavailable} ${totals.unavailable === 1 ? "service isn’t" : "services aren’t"} available yet${zipReady ? " in your area" : ""}. No price is included for ${totals.unavailable === 1 ? "it" : "them"}.`,
    totals.pending > 0 && `${totals.pending} ${totals.pending === 1 ? "service is" : "services are"} still being checked.`,
  ].filter((note): note is string => Boolean(note));
  return (
    <div data-plan-costs className={className}>
      <h3 className="text-base font-semibold">Known costs</h3>
      <p className="mt-1 text-sm leading-6 text-muted-foreground">{zipReady ? `Prices checked for ${zip}.` : "Lowest published prices. Add a ZIP to check your area."}</p>
      {totals.priced.length > 0 ? (
        <dl className="mt-3 divide-y divide-border border-y border-border">
          {totals.priced.map(({ frequency, amount }) => {
            const count = pricedCount(frequency);
            return (
              <div key={frequency} className="flex items-baseline justify-between gap-4 py-2.5">
                <dt className="text-sm">{planningFrequencyLabel(frequency)}{count > 1 && <span className="text-muted-foreground"> · {count} services</span>}</dt>
                <dd className="text-right text-base font-semibold tabular-nums">{count > 1 && frequency !== "one-time" ? `${formatPlanningMoney(amount)} for ${count} visits` : visitPrice(amount, frequency)}</dd>
              </div>
            );
          })}
        </dl>
      ) : <p className="mt-3 text-sm">Nothing is priced yet.</p>}
      {notes.map((note) => (
        <p key={note} className="mt-2.5 flex items-start gap-2 text-sm leading-6">
          <span aria-hidden="true" className="mt-2 size-2 shrink-0 rounded-full bg-coral" />{note}
        </p>
      ))}
      <p className="mt-3 text-xs leading-5 text-muted-foreground">Each amount is the price of one visit. Different schedules are never added together.</p>
    </div>
  );
}

export function Notice({ title, children, className }: { title: string; children: ReactNode; className?: string }) {
  return (
    <div className={cn(panel, "p-4 text-sm leading-6", className)}>
      <p className="font-semibold">{title}</p>
      <div className="mt-1 text-muted-foreground">{children}</div>
    </div>
  );
}
