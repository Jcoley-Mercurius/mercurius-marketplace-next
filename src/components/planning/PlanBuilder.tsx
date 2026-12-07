"use client";

// TRACE-165: the dedicated Plan Builder (/plan-builder). The plan is the page: a ledger of
// recurring care and one-time jobs that the homeowner edits directly, with the catalog as a
// rail that adds lines to it. Record: governance/PLAN-BUILDER-PAGE.md.

import { useEffect, useId, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Check, CircleCheck, CircleDashed, FileText, Loader2, Plus, RefreshCw, Repeat, Search, TriangleAlert, Wrench, X } from "lucide-react";
import { formatPlanningMoney, planningFrequencyLabel } from "@/components/planning/ServicePlanning";
import { buttonVariants } from "@/components/ui/button";
import { useServiceCatalog } from "@/hooks/useServiceCatalog";
import { useTrialAccess } from "@/hooks/useTrialAccess";
import { EARLY_ACCESS_CTA, earlyAccessHref } from "@/lib/earlyAccessExperience";
import {
  PLAN_DRAFT_KEY,
  buildPlanDraft,
  linePrice,
  localStatus,
  matchesView,
  networkStatus,
  planFrequency,
  planGroup,
  planHandoff,
  planTotals,
  toPlanService,
  type EligibleRow,
  type LineStatus,
  type PlanLine,
  type PlanService,
  type PlanView,
} from "@/lib/planBuilder";
import { SERVICES_HERO_IMAGE } from "@/lib/servicesPage/imagery";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import type { PricingFrequency } from "@/lib/vendorPricing";

// Revision 2: a deep navy band with a toned home photo holds the heading and ZIP; the plan is a
// white sheet laid over it. Below the band the public light tokens apply (DESIGN.md): sage
// carries actions and "available", blue marks a quote.
const paper = "rounded-2xl border border-border bg-card shadow-[0_30px_60px_-30px_rgb(20_34_58_/_0.45)]";
const focus = "outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground";
const primaryAction = cn(buttonVariants({ variant: "commitment", size: "lg" }), "min-h-12 gap-2 rounded-xl px-6 text-base font-semibold");
const quietAction = cn(
  "inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg border border-border-strong bg-card px-3.5 text-sm font-semibold text-foreground transition-colors hover:bg-surface-hover",
  focus,
);
const field = "border border-border-strong bg-card text-foreground placeholder:text-muted-foreground";
const pill = (on: boolean) => cn(
  "min-h-11 rounded-full border px-3.5 text-sm font-medium transition-colors",
  on ? "border-foreground bg-foreground text-background" : "border-border-strong bg-card text-foreground hover:bg-surface-hover",
  focus,
);

const cadenceUnit: Record<PricingFrequency, string> = {
  weekly: "per week",
  "bi-monthly": "every two weeks",
  monthly: "per month",
  "every-two-months": "every two months",
  quarterly: "per quarter",
  "one-time": "one-time",
};

const views: { id: PlanView; label: string }[] = [
  { id: "all", label: "All" },
  { id: "routine", label: "Routine care" },
  { id: "one-time", label: "One-time jobs" },
];

const startingPoints: { id: PlanView; icon: typeof Repeat; title: string; detail: string }[] = [
  { id: "routine", icon: Repeat, title: "Keep up with routine care", detail: "Services on a schedule, like pool care, cleaning or lawn mowing." },
  { id: "one-time", icon: Wrench, title: "Get a one-time job done", detail: "A single visit, like a driveway wash or a repair." },
  { id: "all", icon: Search, title: "I know what I need", detail: "Search and browse every service." },
];

function focusPlan() {
  document.getElementById("plan-heading")?.focus();
}

function lineKey(serviceId: string, frequency: PricingFrequency, zip: string) {
  return `${serviceId}:${frequency}:${zip}`;
}

export function PlanBuilder() {
  const { services: catalog, loading, error: catalogError, retry: retryCatalog } = useServiceCatalog();
  const trial = useTrialAccess();
  const router = useRouter();
  const zipId = useId();
  const zipHintId = useId();

  const [zip, setZip] = useState("");
  const [view, setView] = useState<PlanView | null>(null);
  const [query, setQuery] = useState("");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [frequencies, setFrequencies] = useState<Record<string, PricingFrequency>>({});
  const [results, setResults] = useState<Record<string, LineStatus>>({});
  const [announcement, setAnnouncement] = useState("");
  const inFlight = useRef(new Set<string>());

  const services = useMemo(() => catalog.map(toPlanService), [catalog]);
  const zipReady = /^\d{5}$/.test(zip);
  const started = view !== null || selectedIds.length > 0;
  const ready = !loading && !catalogError;

  const lines = useMemo<PlanLine[]>(() => selectedIds.flatMap((id) => {
    const service = services.find((item) => item.id === id);
    if (!service) return [];
    const frequency = planFrequency(service, frequencies[id]);
    const status: LineStatus = zipReady
      ? results[lineKey(id, frequency, zip)] ?? { kind: "checking" }
      : networkStatus(service, frequency);
    return [{ service, frequency, status }];
  }), [frequencies, results, selectedIds, services, zip, zipReady]);

  // Each plan line is checked against the entered ZIP and cadence, once per combination.
  useEffect(() => {
    if (!zipReady) return;
    for (const { service, frequency } of lines) {
      const key = lineKey(service.id, frequency, zip);
      if (results[key] || inFlight.current.has(key)) continue;
      inFlight.current.add(key);
      const settle = (status: LineStatus) => {
        inFlight.current.delete(key);
        setResults((current) => ({ ...current, [key]: status }));
      };
      void createClient()
        .rpc("find_public_eligible_providers", { _service_id: service.id, _frequency: frequency, _zip_code: zip })
        .then(
          ({ data, error }) => settle(error ? { kind: "error" } : localStatus((data ?? []) as EligibleRow[])),
          () => settle({ kind: "error" }),
        );
    }
  }, [lines, results, zip, zipReady]);

  const totals = planTotals(lines);
  const grouped = (group: ReturnType<typeof planGroup>) => lines
    .filter((line) => planGroup(line.service, line.frequency) === group)
    .map((line) => <Line key={line.service.id} line={line} zip={zip} onFrequency={(value) => setFrequencies((current) => ({ ...current, [line.service.id]: value }))} onRemove={() => remove(line.service)} onRetry={() => retryLine(line)} />);
  const open = grouped("open");
  const visible = services.filter((service) => matchesView(service, view ?? "all", query));
  const suggestions = services.filter((service) => catalog.find((item) => item.id === service.id)?.popular).slice(0, 4);

  const handoff = planHandoff(trial.status === "ready" ? trial.access : null);
  const checkingAccess = trial.status === "loading";
  const actionLabel = handoff.kind === "request" ? "Continue to request" : EARLY_ACCESS_CTA;
  const actionNote = handoff.kind === "request"
    ? "Next you’ll confirm your address and details. Nothing is booked or charged yet."
    : "Booking opens by invitation. Your selected services come with you.";

  const toggle = (service: PlanService) => {
    const adding = !selectedIds.includes(service.id);
    setSelectedIds((current) => adding ? [...current, service.id] : current.filter((id) => id !== service.id));
    setAnnouncement(`${service.name} ${adding ? "added to" : "removed from"} your plan.`);
  };

  const remove = (service: PlanService) => {
    setSelectedIds((current) => current.filter((id) => id !== service.id));
    setAnnouncement(`${service.name} removed from your plan.`);
    focusPlan();
  };

  const retryLine = (line: PlanLine) => setResults((current) => {
    const next = { ...current };
    delete next[lineKey(line.service.id, line.frequency, zip)];
    return next;
  });

  const start = (next: PlanView) => {
    setView(next);
    setQuery("");
    // The workspace replaces the starting points; move focus to it once it has rendered.
    window.requestAnimationFrame(() => focusPlan());
  };

  const continuePlan = () => {
    if (handoff.kind === "early_access") return router.push(earlyAccessHref(selectedIds));
    try {
      window.sessionStorage.setItem(PLAN_DRAFT_KEY, JSON.stringify(buildPlanDraft(lines, zip)));
    } catch {
      // Without session storage the request starts empty; the request page says so itself.
    }
    router.push("/request");
  };

  const zipSummary = !zipReady
    ? "Add the ZIP where you need service to check each line at your address. Until then, prices are the lowest published."
    : lines.length === 0
      ? `Each service you add is checked for ${zip}.`
      : totals.pending > 0 && lines.some((line) => line.status.kind === "checking")
        ? `Checking your plan for ${zip}…`
        : `Checked for ${zip}.`;

  // The ZIP sits on the navy band once the plan is open, and on the paper before that.
  const zipField = (onBand: boolean) => (
    <>
      <label htmlFor={zipId} className="block text-sm font-semibold">Where is the home?</label>
      <input
        id={zipId}
        type="text"
        inputMode="numeric"
        autoComplete="postal-code"
        maxLength={5}
        placeholder="ZIP code"
        value={zip}
        onChange={(event) => setZip(event.target.value.replace(/\D/g, "").slice(0, 5))}
        aria-describedby={zipHintId}
        className={cn("mt-2 h-12 w-40 rounded-xl px-4 text-base tabular-nums", field, onBand ? "border-transparent outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white" : focus)}
      />
      <p id={zipHintId} role="status" className={cn("mt-2 text-sm leading-6", onBand ? "text-white/85" : "text-muted-foreground")}>{zipSummary}</p>
    </>
  );

  const action = (className?: string) => (
    <button type="button" className={cn(primaryAction, className)} disabled={lines.length === 0 || checkingAccess} onClick={continuePlan}>
      {checkingAccess ? "Checking booking access…" : actionLabel}
      {!checkingAccess && <ArrowRight aria-hidden="true" className="size-4" />}
    </button>
  );

  return (
    <div className="min-h-[70vh] bg-cream pb-28 text-foreground lg:pb-20">
      <div className="relative isolate overflow-hidden bg-[#14223a] text-white">
        {/* Decorative: a representative local home, toned into the band. The heading carries the meaning. */}
        <picture data-plan-builder-photo className="absolute inset-0 -z-10">
          <source media="(min-width: 1024px)" type="image/webp" srcSet={SERVICES_HERO_IMAGE.panel.srcSet} sizes="100vw" />
          <img
            src={SERVICES_HERO_IMAGE.banner.src}
            srcSet={SERVICES_HERO_IMAGE.banner.srcSet}
            sizes="100vw"
            width={SERVICES_HERO_IMAGE.banner.width}
            height={SERVICES_HERO_IMAGE.banner.height}
            alt=""
            decoding="async"
            className="size-full object-cover object-[70%_62%] opacity-45 mix-blend-luminosity"
          />
        </picture>
        <div aria-hidden="true" className="absolute inset-0 -z-10 bg-[linear-gradient(90deg,#14223a_0%,#14223a_38%,rgb(20_34_58_/_0.72)_70%,rgb(20_34_58_/_0.55)_100%)]" />
        <div className={cn("container-wide", started ? "pb-24 pt-9 sm:pt-12 lg:pb-32" : "pb-28 pt-12 sm:pb-32 sm:pt-16 lg:pb-40 lg:pt-20")}>
          <div className={cn("flex flex-col gap-7", started && "lg:flex-row lg:items-end lg:justify-between lg:gap-10")}>
            <div className="min-w-0">
              <h1 className={cn("text-balance font-bold tracking-tight text-white", started ? "text-3xl sm:text-4xl" : "text-4xl sm:text-5xl lg:text-6xl lg:leading-[1.02]")}>
                Build your home service plan
              </h1>
              <p className={cn("mt-3 max-w-xl text-white/85", started ? "text-base" : "text-lg leading-8")}>
                Put recurring care and one-time jobs in one plan. Prices show where a provider has published one.
              </p>
            </div>
            {started && <div className="shrink-0 lg:w-80">{zipField(true)}</div>}
          </div>
        </div>
      </div>

      <div className="container-wide">
        {!started && (
          <div className={cn(paper, "relative -mt-16 grid gap-8 p-6 sm:-mt-20 sm:p-8 lg:-mt-24 lg:grid-cols-[minmax(0,19rem)_minmax(0,1fr)] lg:gap-12 lg:p-10")}>
            <div>{zipField(false)}</div>
            <nav aria-label="Ways to start your plan">
              <ul className="divide-y divide-border border-y border-border">
                {startingPoints.map((point) => (
                  <li key={point.id}>
                    <button type="button" onClick={() => start(point.id)} className={cn("group flex w-full items-center gap-4 py-5 text-left", focus)}>
                      <point.icon aria-hidden="true" className="size-6 shrink-0 text-sage-dark" />
                      <span className="min-w-0 flex-1">
                        <span className="block text-lg font-semibold">{point.title}</span>
                        <span className="mt-0.5 block text-sm leading-6 text-muted-foreground">{point.detail}</span>
                      </span>
                      <ArrowRight aria-hidden="true" className="size-5 shrink-0 text-muted-foreground transition-transform duration-200 ease-out group-hover:translate-x-1 group-hover:text-foreground motion-reduce:transition-none" />
                    </button>
                  </li>
                ))}
              </ul>
            </nav>
          </div>
        )}

        {started && (
          <div className="relative -mt-14 grid gap-10 lg:-mt-20 lg:grid-cols-[minmax(0,1fr)_minmax(0,23rem)] lg:gap-10">
            <section aria-labelledby="plan-heading" className={cn(paper, "min-w-0 p-5 sm:p-8")}>
              <h2 id="plan-heading" tabIndex={-1} className="scroll-mt-24 text-xl font-semibold outline-none">
                Your plan
                <span className="ml-2 text-base font-normal text-muted-foreground">
                  {lines.length} {lines.length === 1 ? "service" : "services"}
                </span>
              </h2>

              <LedgerGroup title="Recurring care" empty="Nothing yet. Add pool care, cleaning or another regular service.">{grouped("recurring")}</LedgerGroup>
              <LedgerGroup title="One-time jobs" empty="Nothing yet. Add a single visit, like a wash or a repair.">{grouped("one-time")}</LedgerGroup>
              {open.length > 0 && <LedgerGroup title="Quote or provider needed" empty="">{open}</LedgerGroup>}

              {lines.length === 0 && (
                <a href="#add-heading" className={cn(quietAction, "mt-6 lg:hidden")}><Plus aria-hidden="true" className="size-4" />Browse services to add</a>
              )}

              {lines.length === 0 && ready && suggestions.length > 0 && (
                <div className="mt-8">
                  <h3 className="text-sm font-semibold text-muted-foreground">Common starting points</h3>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {suggestions.map((service) => (
                      <button key={service.id} type="button" className={quietAction} onClick={() => toggle(service)}>
                        <Plus aria-hidden="true" className="size-4" />{service.name}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="mt-8 border-t border-border pt-6">
                <Totals lines={lines} zipReady={zipReady} />
                <div className="mt-6 hidden flex-wrap items-center gap-x-6 gap-y-3 lg:flex">
                  {action()}
                  <p className="max-w-sm text-sm leading-6 text-muted-foreground">{lines.length === 0 ? "Add a service to continue." : actionNote}</p>
                </div>
              </div>
            </section>

            <section aria-labelledby="add-heading" className="min-w-0 lg:sticky lg:top-24 lg:mt-28 lg:self-start">
              <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
                <h2 id="add-heading" className="scroll-mt-24 text-lg font-semibold">Add services</h2>
                <div className="relative mt-4">
                  <Search aria-hidden="true" className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                  <input
                    type="search"
                    aria-label="Search all services"
                    placeholder="Search all services"
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    className={cn("h-11 w-full rounded-lg pl-10 pr-3 text-sm", field, focus)}
                  />
                </div>
                <div role="group" aria-label="Show" className="mt-3 flex flex-wrap gap-2">
                  {views.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      aria-pressed={!query.trim() && (view ?? "all") === item.id}
                      onClick={() => { setView(item.id); setQuery(""); }}
                      className={pill(!query.trim() && (view ?? "all") === item.id)}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>

                {loading && (
                  <p role="status" className="mt-6 flex items-center gap-2 text-sm text-muted-foreground">
                    <Loader2 aria-hidden="true" className="size-4 animate-spin motion-reduce:animate-none" />Loading services and current prices…
                  </p>
                )}
                {!loading && catalogError && (
                  <div role="alert" className="mt-6 text-sm leading-6">
                    <p className="font-semibold">Services and prices couldn’t be loaded.</p>
                    <p className="mt-1 text-muted-foreground">Nothing is wrong with your plan. Try again in a moment.</p>
                    <button type="button" className={cn(quietAction, "mt-3")} onClick={retryCatalog}><RefreshCw aria-hidden="true" className="size-4" />Try again</button>
                  </div>
                )}
                {ready && (
                  <>
                    <ul className="mt-4 divide-y divide-border lg:max-h-[26rem] lg:overflow-y-auto lg:pr-1">
                      {visible.map((service) => <RailRow key={service.id} service={service} selected={selectedIds.includes(service.id)} onToggle={() => toggle(service)} />)}
                    </ul>
                    {visible.length === 0 && <p className="mt-4 text-sm leading-6 text-muted-foreground">No service matches “{query.trim()}”. Try another word, or show all services.</p>}
                    <p className="mt-4 border-t border-border pt-4 text-sm leading-6 text-muted-foreground">
                      Quote required means a provider confirms the price before anything is booked.
                    </p>
                  </>
                )}
              </div>
            </section>
          </div>
        )}
      </div>

      {started && lines.length > 0 && (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-border-strong bg-background px-4 pt-3 shadow-[0_-12px_30px_-18px_hsl(215_25%_20%_/_0.35)] [padding-bottom:calc(0.75rem+env(safe-area-inset-bottom))] lg:hidden">
          <div className="mx-auto flex max-w-2xl items-center gap-4">
            <p className="min-w-0 flex-1 text-sm leading-5">
              <span className="block font-semibold">{lines.length} {lines.length === 1 ? "service" : "services"}</span>
              <span className="block truncate text-muted-foreground">{barSummary(totals)}</span>
            </p>
            {action("min-h-12 shrink-0 px-4 text-sm")}
          </div>
        </div>
      )}

      <p role="status" className="sr-only">{announcement}</p>
    </div>
  );
}

function barSummary(totals: ReturnType<typeof planTotals>) {
  const parts = totals.priced.map(({ frequency, amount }) => `${formatPlanningMoney(amount)} ${cadenceUnit[frequency]}`);
  if (totals.quotes > 0) parts.push(`${totals.quotes} to quote`);
  return parts.join(" · ") || "Price confirmed before booking";
}

function LedgerGroup({ title, empty, children }: { title: string; empty: string; children: ReactNode[] }) {
  return (
    <div className="mt-7">
      <h3 className="text-sm font-semibold text-muted-foreground">{title}</h3>
      {children.length > 0
        ? <ul className="mt-2 divide-y divide-border border-y border-border">{children}</ul>
        : <p className="mt-2 rounded-xl border border-dashed border-border px-4 py-4 text-sm leading-6 text-muted-foreground">{empty}</p>}
    </div>
  );
}

function Line({ line, zip, onFrequency, onRemove, onRetry }: { line: PlanLine; zip: string; onFrequency: (frequency: PricingFrequency) => void; onRemove: () => void; onRetry: () => void }) {
  const { service, frequency, status } = line;
  const price = linePrice(status);
  return (
    <li className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-3 py-4">
      <div className="min-w-0">
        <p className="text-lg font-semibold leading-6">{service.name}</p>
        <p className="mt-1 text-sm text-muted-foreground">{service.availability === "fixed" ? planningFrequencyLabel(frequency) : "Schedule agreed with your quote"}</p>
        <StatusLabel status={status} zip={zip} className="mt-1.5" />
        {status.kind === "error" && <button type="button" className={cn(quietAction, "mt-2")} onClick={onRetry}><RefreshCw aria-hidden="true" className="size-4" />Check again</button>}
      </div>
      <div className="text-right">
        {price > 0 ? (
          <p className="text-lg font-semibold tabular-nums leading-6">
            {status.kind === "network" && <span className="mr-1 text-sm font-normal text-muted-foreground">from</span>}
            {formatPlanningMoney(price)}
            <span className="block text-sm font-normal text-muted-foreground">{cadenceUnit[frequency]}</span>
          </p>
        ) : status.kind === "checking" || status.kind === "error" ? null : (
          <p className="ml-auto max-w-[9rem] text-sm leading-5 text-muted-foreground">
            {(status.kind === "local" ? status.path === "unavailable" : status.availability === "sourcing") ? "No price yet" : "Price confirmed before booking"}
          </p>
        )}
        <button type="button" onClick={onRemove} aria-label={`Remove ${service.name}`} className={cn("-mr-2 mt-1 inline-flex min-h-11 items-center gap-1.5 rounded-lg px-2 text-sm font-medium text-muted-foreground hover:text-foreground", focus)}>
          <X aria-hidden="true" className="size-4" />Remove
        </button>
      </div>
      {service.frequencies.length > 1 && (
        <div role="group" aria-label={`How often for ${service.name}`} className="col-span-2 flex flex-wrap gap-2">
          {service.frequencies.map((option) => (
            <button
              key={option}
              type="button"
              aria-pressed={option === frequency}
              onClick={() => onFrequency(option)}
              className={pill(option === frequency)}
            >
              {planningFrequencyLabel(option)}
            </button>
          ))}
        </div>
      )}
    </li>
  );
}

/** Status is always words plus an icon, never color alone. */
function StatusLabel({ status, zip, className }: { status: LineStatus; zip: string; className?: string }) {
  const base = cn("flex items-start gap-1.5 text-sm font-medium leading-5", className);
  if (status.kind === "checking") return <p className={cn(base, "text-muted-foreground")}><Loader2 aria-hidden="true" className="mt-0.5 size-4 shrink-0 animate-spin motion-reduce:animate-none" />Checking {zip}…</p>;
  if (status.kind === "error") return <p className={cn(base, "text-foreground")}><TriangleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-coral-dark" />We couldn’t check {zip} for this service.</p>;
  const kind = status.kind === "local" ? status.path : status.availability === "sourcing" ? "unavailable" : status.availability;
  if (kind === "fixed") return <p className={cn(base, "text-sage-dark")}><CircleCheck aria-hidden="true" className="mt-0.5 size-4 shrink-0" />{status.kind === "local" ? `Available in ${zip}` : "Available now"}</p>;
  if (kind === "quote") return <p className={cn(base, "text-blue-800")}><FileText aria-hidden="true" className="mt-0.5 size-4 shrink-0" />Quote required</p>;
  return <p className={cn(base, "text-muted-foreground")}><CircleDashed aria-hidden="true" className="mt-0.5 size-4 shrink-0" />{status.kind === "local" ? "Not available yet in your area" : "Not available yet"}</p>;
}

function Totals({ lines, zipReady }: { lines: PlanLine[]; zipReady: boolean }) {
  const totals = planTotals(lines);
  if (lines.length === 0) return <p className="text-sm leading-6 text-muted-foreground">Your plan is empty.</p>;
  const notes = [
    totals.quotes > 0 && `${totals.quotes} ${totals.quotes === 1 ? "service needs" : "services need"} a quote. No price is included for ${totals.quotes === 1 ? "it" : "them"}.`,
    totals.unavailable > 0 && `${totals.unavailable} ${totals.unavailable === 1 ? "service isn’t" : "services aren’t"} available yet${zipReady ? " in your area" : ""}. You can keep ${totals.unavailable === 1 ? "it" : "them"} in the plan and ask to be notified in the request.`,
    totals.pending > 0 && `${totals.pending} ${totals.pending === 1 ? "service is" : "services are"} still being checked.`,
  ].filter((note): note is string => Boolean(note));
  return (
    <div>
      <h3 className="text-sm font-semibold text-muted-foreground">{zipReady ? "Priced today" : "Priced today, from published prices"}</h3>
      {totals.priced.length > 0 ? (
        <dl className="mt-2 flex flex-wrap gap-x-10 gap-y-3">
          {totals.priced.map(({ frequency, amount }) => (
            <div key={frequency}>
              <dt className="sr-only">{planningFrequencyLabel(frequency)}</dt>
              <dd className="text-2xl font-semibold tabular-nums">
                {formatPlanningMoney(amount)}
                <span className="ml-1.5 text-sm font-normal text-muted-foreground">{cadenceUnit[frequency]}</span>
              </dd>
            </div>
          ))}
        </dl>
      ) : <p className="mt-2 text-base">Nothing is priced yet.</p>}
      {notes.map((note) => <p key={note} className="mt-2 max-w-xl text-sm leading-6 text-muted-foreground">{note}</p>)}
    </div>
  );
}

function RailRow({ service, selected, onToggle }: { service: PlanService; selected: boolean; onToggle: () => void }) {
  const prices = service.frequencies.map((frequency) => ({ frequency, price: Number(service.prices[frequency]) || 0 })).filter((item) => item.price > 0);
  const lowest = prices.reduce<typeof prices[number] | null>((best, item) => !best || item.price < best.price ? item : best, null);
  return (
    <li className="flex items-center gap-3 py-3">
      <div className="min-w-0 flex-1">
        <p className="font-semibold leading-6">{service.name}</p>
        {service.availability === "fixed" && lowest ? (
          <p className="flex items-center gap-1.5 text-sm font-medium text-sage-dark">
            <CircleCheck aria-hidden="true" className="size-4 shrink-0" />
            {prices.length > 1 ? "From " : ""}{formatPlanningMoney(lowest.price)} {cadenceUnit[lowest.frequency]}
          </p>
        ) : service.availability === "sourcing" ? (
          <p className="flex items-center gap-1.5 text-sm font-medium text-muted-foreground"><CircleDashed aria-hidden="true" className="size-4 shrink-0" />Not available yet</p>
        ) : (
          <p className="flex items-center gap-1.5 text-sm font-medium text-blue-800"><FileText aria-hidden="true" className="size-4 shrink-0" />Quote required</p>
        )}
      </div>
      <button
        type="button"
        aria-pressed={selected}
        aria-label={`${selected ? "Remove" : "Add"} ${service.name}`}
        onClick={onToggle}
        className={cn(
          "inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-lg border px-3 text-sm font-semibold transition-colors",
          selected ? "border-accent-border bg-accent-soft text-sage-dark" : "border-border-strong bg-card text-foreground hover:bg-surface-hover",
          focus,
        )}
      >
        {selected ? <><Check aria-hidden="true" className="size-4" />In plan</> : <><Plus aria-hidden="true" className="size-4" />Add</>}
      </button>
    </li>
  );
}
