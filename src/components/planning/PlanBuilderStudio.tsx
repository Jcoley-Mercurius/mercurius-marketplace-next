"use client";

// TRACE-214 (provisional): the Plan Builder studio. Catalog on the left, the editable plan on the
// right; below 1024 px one of the two at a time with a count and action that stay in reach.

import type { ReactNode } from "react";
import { ArrowLeft, ArrowRight, RefreshCw, Search, X } from "lucide-react";
import { planningFrequencyLabel } from "@/components/planning/ServicePlanning";
import type { PlanBuilderModel } from "@/components/planning/planBuilderModel";
import {
  AddButton, CatalogNotice, CatalogPrice, CostSummary, Photo, ServiceMedia, StatusLabel, ZipField,
  chip, countLabel, eyebrowText, focusRing, panel, quietAction, scheduleNote, stepAction, textAction, visitPrice,
} from "@/components/planning/planBuilderUi";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select } from "@/components/ui/select";
import {
  ALL_SERVICES, PLAN_SECTIONS, SUGGESTED_SERVICES, catalogCategories, linePrice, matchesCatalog, planSection,
  type PlanLine, type PlanService, type PlanView,
} from "@/lib/planBuilder";
import { orderedSignals, signalLabel } from "@/lib/planBuilderGuide";
import { PLAN_HERO_IMAGE, servicePhoto } from "@/lib/planBuilderImagery";
import { cn } from "@/lib/utils";
import type { PricingFrequency } from "@/lib/vendorPricing";

const views: { id: PlanView; label: string }[] = [
  { id: "all", label: "All" },
  { id: "routine", label: "Routine care" },
  { id: "one-time", label: "One-time jobs" },
];

/** Count and action that stay in reach below 1024 px. The page reserves room so it covers nothing. */
export function BottomBar({ title, detail, children }: { title: string; detail: string; children: ReactNode }) {
  return (
    <div data-plan-bar className="fixed inset-x-0 bottom-0 z-40 border-t border-border-strong bg-background px-4 pt-3 shadow-[0_-12px_30px_-18px_hsl(215_25%_20%_/_0.35)] [padding-bottom:calc(0.75rem+env(safe-area-inset-bottom))] lg:hidden">
      <div className="mx-auto flex max-w-2xl items-center gap-3">
        <p className="min-w-0 flex-1 text-sm leading-5">
          <span className="block font-semibold">{title}</span>
          <span className="block truncate text-muted-foreground">{detail}</span>
        </p>
        {children}
      </div>
    </div>
  );
}

export function PlanBuilderStudio({ model }: { model: PlanBuilderModel }) {
  const chosen = orderedSignals(model.signals);
  const count = model.lines.length;
  return (
    <div className="container-wide pb-32 pt-8 sm:pt-10 lg:pb-24">
      <p className={eyebrowText}>Plan Builder Studio</p>
      <h1 id="plan-builder-title" tabIndex={-1} className="mt-3 scroll-mt-24 text-4xl font-bold leading-tight tracking-[-0.03em] outline-none sm:text-5xl">Make it yours.</h1>
      <p className="mt-3 max-w-2xl text-lg leading-8 text-muted-foreground">Explore services, choose what you need and shape your home care at your own pace.</p>

      <div className="mt-6 flex flex-col gap-5 border-y border-border py-4 md:flex-row md:items-start md:justify-between md:gap-10">
        <div className="flex min-w-0 items-start gap-3">
          <span className="block size-12 shrink-0 overflow-hidden rounded-xl bg-slate-soft"><Photo image={PLAN_HERO_IMAGE.banner} sizes="48px" eager className="object-[60%_60%]" /></span>
          <div className="min-w-0">
            <p className="font-semibold">Your home</p>
            <p className="text-sm leading-6 text-muted-foreground">{chosen.length > 0 ? chosen.map(signalLabel).join(" · ") : "Add optional home details to see suggestions."}</p>
            <button type="button" className={textAction} onClick={() => model.go("guide")}>{chosen.length > 0 ? "Edit details" : "Personalize"}</button>
          </div>
        </div>
        <ZipField id="plan-zip" zip={model.zip} onChange={model.setZip} summary={model.zipSummary} className="md:w-80 md:shrink-0" />
      </div>

      <div role="group" aria-label="Studio views" className="mt-6 grid grid-cols-2 overflow-hidden rounded-xl border border-border-strong lg:hidden">
        {([["explore", "Explore services"], ["plan", `My plan (${count})`]] as const).map(([id, label]) => (
          <button
            key={id}
            type="button"
            aria-pressed={model.pane === id}
            onClick={() => model.showPane(id)}
            className={cn("min-h-11 px-3 text-sm font-semibold transition-colors", model.pane === id ? "bg-foreground text-background" : "bg-card text-muted-foreground", focusRing, "focus-visible:-outline-offset-2")}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="mt-6 grid gap-7 lg:mt-8 lg:grid-cols-[minmax(0,1.7fr)_minmax(21rem,1fr)] lg:items-start">
        <Catalog model={model} className={cn(model.pane !== "explore" && "hidden lg:block")} />
        <PlanPanel model={model} className={cn(model.pane !== "plan" && "hidden lg:block")} />
      </div>

      <BottomBar title={countLabel(count)} detail={count > 0 ? "Draft plan. Nothing is booked." : "Start by adding a service"}>
        {model.pane === "plan"
          ? <button type="button" className={cn(stepAction, "shrink-0 px-4 text-sm")} disabled={count === 0} onClick={() => model.go("review")}>Review plan</button>
          : <button type="button" className={cn(stepAction, "shrink-0 px-4 text-sm")} onClick={() => model.showPane("plan")}>View my plan<ArrowRight aria-hidden="true" className="size-4" /></button>}
      </BottomBar>
    </div>
  );
}

function Catalog({ model, className }: { model: PlanBuilderModel; className?: string }) {
  const ready = model.catalogState === "ready" || model.catalogState === "stale";
  const searching = model.query.trim().length > 0;
  const suggestedIds = new Set(model.suggestions.map((suggestion) => suggestion.service.id));
  const categories = catalogCategories(model.categories, model.services);
  const scopes = [{ id: ALL_SERVICES, name: "All services" }, { id: SUGGESTED_SERVICES, name: "Suggested" }, ...categories];
  const matching = model.services.filter((service) => matchesCatalog(service, model.scope, model.view, model.query, suggestedIds));
  // Suggestions lead the full list; nothing else is reordered.
  const visible = !searching && model.scope === ALL_SERVICES
    ? [...matching.filter((service) => suggestedIds.has(service.id)), ...matching.filter((service) => !suggestedIds.has(service.id))]
    : matching;
  const heading = searching ? "Search results" : scopes.find((scope) => scope.id === model.scope)?.name ?? "All services";
  const showAll = () => { model.setScope(ALL_SERVICES); model.setView("all"); model.setQuery(""); };
  const noSuggestions = !searching && model.scope === SUGGESTED_SERVICES && suggestedIds.size === 0;

  return (
    <section aria-labelledby="catalog-heading" className={cn("min-w-0", className)}>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 id="catalog-heading" tabIndex={-1} className="scroll-mt-24 text-2xl font-bold tracking-tight outline-none">Explore your options</h2>
          <p className="mt-1 text-sm text-muted-foreground">Add a service and it appears in your plan.</p>
        </div>
        <div className="relative sm:w-64">
          <Search aria-hidden="true" className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <input
            type="search"
            aria-label="Search all services"
            placeholder="Search all services"
            value={model.query}
            onChange={(event) => model.setQuery(event.target.value)}
            className={cn("h-11 w-full rounded-lg border border-border-strong bg-card pl-10 pr-3 text-sm text-foreground placeholder:text-muted-foreground", focusRing)}
          />
        </div>
      </div>

      <CatalogNotice state={model.catalogState} onRetry={model.retryCatalog} className="mt-5" />

      {ready && (
        <>
          {/* The row scrolls inside itself on a small screen and never widens the page. */}
          <div role="group" aria-label="Service categories" className="-mx-4 mt-5 flex gap-2 overflow-x-auto px-4 pb-2 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 sm:pb-0">
            {scopes.map((scope) => {
              const on = !searching && model.scope === scope.id;
              return <button key={scope.id} type="button" aria-pressed={on} className={chip(on)} onClick={() => { model.setScope(scope.id); model.setQuery(""); }}>{scope.name}</button>;
            })}
          </div>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
            <div role="group" aria-label="Show" className="flex flex-wrap items-center gap-x-1 gap-y-1">
              {views.map((item) => {
                const on = !searching && model.view === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={on}
                    onClick={() => { model.setView(item.id); model.setQuery(""); }}
                    className={cn("min-h-11 rounded-lg px-3 text-sm font-medium transition-colors", on ? "bg-slate-soft font-semibold text-foreground" : "text-muted-foreground hover:text-foreground", focusRing)}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
            <p role="status" data-catalog-count className="text-sm text-muted-foreground"><span className="font-semibold text-foreground">{heading}</span> · {countLabel(visible.length)}</p>
          </div>

          <ul aria-label="Services" className="mt-4 grid gap-3 sm:grid-cols-2 sm:gap-4">
            {visible.map((service) => (
              <ServiceCard key={service.id} service={service} suggested={suggestedIds.has(service.id)} selected={model.isSelected(service.id)} onToggle={() => model.toggle(service)} onDetails={() => model.openDetails(service)} />
            ))}
          </ul>

          {visible.length === 0 && (
            <div data-catalog-empty className={cn(panel, "mt-4 p-6 text-center")}>
              <p className="font-semibold">{noSuggestions ? "Tell us a little about your home." : searching ? `No service matches “${model.query.trim()}”.` : "Nothing matches this view."}</p>
              <p className="mt-1 text-sm leading-6 text-muted-foreground">{noSuggestions ? "Add optional home details to see suggestions here." : "Try another word, or show all services."}</p>
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                {noSuggestions && <button type="button" className={quietAction} onClick={() => model.go("guide")}>Add home details</button>}
                <button type="button" className={quietAction} onClick={showAll}>Show all services</button>
              </div>
            </div>
          )}

          <p className="mt-5 text-xs leading-5 text-muted-foreground">
            Prices here are the lowest a provider has published and aren’t checked for your area. Quote required means a provider confirms the price before anything is booked. Photos are representative.
          </p>
        </>
      )}
    </section>
  );
}

function ServiceCard({ service, suggested, selected, onToggle, onDetails }: { service: PlanService; suggested: boolean; selected: boolean; onToggle: () => void; onDetails: () => void }) {
  return (
    <li data-service-card={service.id} className={cn("grid min-w-0 grid-cols-[6rem_minmax(0,1fr)] overflow-hidden rounded-2xl border bg-card sm:flex sm:flex-col", selected ? "border-accent-border" : "border-border")}>
      <span className="block overflow-hidden bg-slate-soft sm:aspect-[11/5]"><ServiceMedia service={service} sizes="(min-width: 1280px) 400px, (min-width: 640px) 46vw, 96px" /></span>
      <div className="flex min-w-0 flex-1 flex-col gap-1.5 p-3 sm:p-4">
        <h3 className="text-base font-semibold leading-6 sm:text-lg">{service.name}</h3>
        <p className="text-sm leading-5 text-muted-foreground">{service.descriptor}</p>
        {suggested && <p className="text-xs font-semibold text-sage-dark">Suggested for your home</p>}
        <div className="mt-auto flex flex-wrap items-end justify-between gap-x-3 gap-y-2 pt-2">
          <CatalogPrice service={service} className="min-w-0" />
          <AddButton service={service} selected={selected} onToggle={onToggle} />
        </div>
        <button type="button" className={cn(textAction, "self-start")} onClick={onDetails}>Details<span className="sr-only"> for {service.name}</span></button>
      </div>
    </li>
  );
}

function Cadence({ line, onFrequency }: { line: PlanLine; onFrequency: (frequency: PricingFrequency) => void }) {
  const { service, frequency } = line;
  if (service.availability !== "fixed") return <p className="mt-1 text-sm text-muted-foreground">{scheduleNote(line.status)}</p>;
  if (service.frequencies.length < 2) return <p className="mt-1 text-sm text-muted-foreground">{planningFrequencyLabel(frequency)}</p>;
  return (
    <>
      <label htmlFor={`cadence-${service.id}`} className="sr-only">How often for {service.name}</label>
      <Select id={`cadence-${service.id}`} value={frequency} onChange={(event) => onFrequency(event.target.value as PricingFrequency)} className="mt-2 max-w-[13rem] text-sm">
        {service.frequencies.map((option) => <option key={option} value={option}>{planningFrequencyLabel(option)}</option>)}
      </Select>
    </>
  );
}

function PlanLineRow({ line, model }: { line: PlanLine; model: PlanBuilderModel }) {
  const { service, frequency, status } = line;
  const price = linePrice(status);
  return (
    <li data-plan-line={service.id} className="grid grid-cols-[2.75rem_minmax(0,1fr)] gap-x-3 py-3.5">
      <span className="block size-11 overflow-hidden rounded-lg bg-slate-soft"><ServiceMedia service={service} sizes="44px" iconClassName="size-5" /></span>
      <div className="min-w-0">
        <div className="flex items-start justify-between gap-3">
          <p className="font-semibold leading-6">{service.name}</p>
          {price > 0 && (
            <p className="shrink-0 text-right text-sm font-semibold tabular-nums leading-6">
              {status.kind === "network" && <span className="font-normal text-muted-foreground">from </span>}{visitPrice(price, frequency)}
            </p>
          )}
        </div>
        <Cadence line={line} onFrequency={(value) => model.setFrequency(service, value)} />
        <StatusLabel status={status} zip={model.zip} className="mt-2" />
        <div className="mt-1 flex flex-wrap items-center gap-x-4">
          {status.kind === "error" && <button type="button" className={textAction} onClick={() => model.retryLine(line)}><RefreshCw aria-hidden="true" className="size-4" />Check again</button>}
          <button type="button" className={cn(textAction, "font-medium text-muted-foreground")} onClick={() => model.remove(service)}><X aria-hidden="true" className="size-4" />Remove<span className="sr-only"> {service.name}</span></button>
        </div>
      </div>
    </li>
  );
}

export function MissingNotice({ model, className }: { model: PlanBuilderModel; className?: string }) {
  if (model.missingCount === 0) return null;
  const one = model.missingCount === 1;
  return (
    <div role="alert" data-plan-missing className={cn(panel, "border-border-strong p-4 text-sm leading-6", className)}>
      <p className="font-semibold">{one ? "A service you chose is" : `${model.missingCount} services you chose are`} no longer listed.</p>
      <p className="mt-1 text-muted-foreground">{one ? "It isn’t" : "They aren’t"} priced or counted here and won’t be carried forward.</p>
      <button type="button" className={cn(quietAction, "mt-3")} onClick={model.dropMissing}>Remove from plan</button>
    </div>
  );
}

function PlanPanel({ model, className }: { model: PlanBuilderModel; className?: string }) {
  const count = model.lines.length;
  return (
    <section aria-labelledby="plan-heading" className={cn("min-w-0 rounded-2xl border border-border-strong border-t-[3px] border-t-foreground bg-card p-5 shadow-[0_14px_42px_rgb(21_38_56_/_0.07)] lg:sticky lg:top-24", className)}>
      <button type="button" className={cn(textAction, "lg:hidden")} onClick={() => model.showPane("explore")}><ArrowLeft aria-hidden="true" className="size-4" />Explore services</button>
      <h2 id="plan-heading" tabIndex={-1} className="scroll-mt-24 text-2xl font-bold tracking-tight outline-none">My home plan</h2>
      <p data-plan-count className="mt-1 text-sm text-muted-foreground">{countLabel(count)} · Draft</p>

      <MissingNotice model={model} className="mt-4" />

      {count === 0 ? (
        <div className="mt-4 border-t border-border py-8 text-center">
          <p className="font-semibold">Make this plan yours.</p>
          <p className="mt-1 text-sm leading-6 text-muted-foreground">Add any service to start. Your choices are organized here.</p>
          <button type="button" className={cn(quietAction, "mt-4 lg:hidden")} onClick={() => model.showPane("explore")}>Explore services</button>
        </div>
      ) : (
        <>
          {PLAN_SECTIONS.map((section) => {
            const items = model.lines.filter((line) => planSection(line) === section.id);
            if (items.length === 0) return null;
            return (
              <div key={section.id} data-plan-section={section.id} className="mt-4 border-t border-border pt-3">
                <h3 className="text-sm font-semibold text-muted-foreground">{section.title}</h3>
                <ul className="divide-y divide-border">{items.map((line) => <PlanLineRow key={line.service.id} line={line} model={model} />)}</ul>
              </div>
            );
          })}
          <CostSummary lines={model.lines} zip={model.zip} zipReady={model.zipReady} className="mt-4 border-t border-border pt-4" />
        </>
      )}

      <button type="button" className={cn(stepAction, "mt-5 w-full")} disabled={count === 0} onClick={() => model.go("review")}>Review my plan<ArrowRight aria-hidden="true" className="size-4" /></button>
      <p className="mt-2.5 text-center text-xs text-muted-foreground">Planning doesn’t book or request a service.</p>
    </section>
  );
}

/** Service details in a local dialog. It reads nothing new and the draft stays as it is. */
export function ServiceDetails({ service, categoryName, selected, onToggle, onClose }: { service: PlanService | null; categoryName?: string; selected: boolean; onToggle: () => void; onClose: () => void }) {
  const photo = service ? servicePhoto(service.id) : null;
  const priced = service && service.availability === "fixed"
    ? service.frequencies.map((frequency) => ({ frequency, price: Number(service.prices[frequency]) || 0 })).filter((item) => item.price > 0)
    : [];
  return (
    <Dialog open={service !== null} onOpenChange={(next) => { if (!next) onClose(); }}>
      {service && (
        <DialogContent className="gap-0 p-0 sm:max-w-lg" data-plan-details={service.id}>
          {photo && <span className="block aspect-[5/2] overflow-hidden rounded-t-xl bg-slate-soft"><Photo image={photo} sizes="(min-width: 640px) 512px, 100vw" /></span>}
          <div className="p-6">
            <DialogHeader>
              {categoryName && <p className={eyebrowText}>{categoryName}</p>}
              <DialogTitle className="pr-10 text-2xl font-bold leading-tight tracking-tight">{service.name}</DialogTitle>
              {service.descriptor && <DialogDescription className="text-base text-muted-foreground">{service.descriptor}</DialogDescription>}
            </DialogHeader>
            {priced.length > 0 ? (
              <div className="mt-4">
                <h3 className="text-sm font-semibold">Lowest published prices</h3>
                <dl className="mt-2 divide-y divide-border border-y border-border">
                  {priced.map(({ frequency, price }) => (
                    <div key={frequency} className="flex items-baseline justify-between gap-4 py-2 text-sm">
                      <dt>{planningFrequencyLabel(frequency)}</dt>
                      <dd className="font-semibold tabular-nums">{visitPrice(price, frequency)}</dd>
                    </div>
                  ))}
                </dl>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">Each is the price of one visit and isn’t checked for your area. Add a ZIP and the service to check it.</p>
              </div>
            ) : (
              <p className="mt-4 text-sm leading-6 text-muted-foreground">
                {service.availability === "sourcing"
                  ? "Not available yet. You can keep it in your plan to tell us you’re interested; it can’t be booked."
                  : "Quote required. A provider confirms the scope, schedule and price before anything is booked."}
              </p>
            )}
            {photo && <p className="mt-3 text-xs text-muted-foreground">Representative photo.</p>}
            <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
              <button type="button" className={quietAction} onClick={onClose}>Close</button>
              <AddButton service={service} selected={selected} onToggle={onToggle} className="min-w-[7rem]" />
            </div>
          </div>
        </DialogContent>
      )}
    </Dialog>
  );
}
