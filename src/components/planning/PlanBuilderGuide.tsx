"use client";

// TRACE-214 (provisional): the optional "About your home" details and the suggestions they lead to.
// A detail never adds a service; a suggestion is added only by its own button.

import type { ReactNode } from "react";
import { ArrowLeft, ArrowRight, Check, X } from "lucide-react";
import type { PlanBuilderModel } from "@/components/planning/planBuilderModel";
import { AddButton, CatalogNotice, CatalogPrice, Notice, Photo, ServiceMedia, ZipField, countLabel, focusRing, panel, stepAction, textAction } from "@/components/planning/planBuilderUi";
import { HOME_SIGNALS, orderedSignals, signalLabel, type Suggestion } from "@/lib/planBuilderGuide";
import { SIGNAL_PHOTOS } from "@/lib/planBuilderImagery";
import type { PlanService } from "@/lib/planBuilder";
import { cn } from "@/lib/utils";

function StepBar({ current }: { current: "guide" | "suggestions" }) {
  const item = (id: "guide" | "suggestions", label: string) => (
    <li aria-current={current === id ? "step" : undefined} className={cn(current === id ? "font-bold text-sage-dark" : "text-muted-foreground")}>{label}</li>
  );
  return (
    <ol aria-label="Guided start" className="flex items-center gap-3 text-sm font-medium">
      {item("guide", "About your home")}
      <li aria-hidden="true" className={cn("h-1 w-12 rounded-full", current === "suggestions" ? "bg-sage" : "bg-border")} />
      {item("suggestions", "Suggestions")}
    </ol>
  );
}

function Heading({ back, onBack, title, children }: { back: string; onBack: () => void; title: string; children: ReactNode }) {
  return (
    <div className="mt-5">
      <button type="button" className={textAction} onClick={onBack}><ArrowLeft aria-hidden="true" className="size-4" />{back}</button>
      <h1 id="plan-builder-title" tabIndex={-1} className="mt-2 scroll-mt-24 text-4xl font-bold leading-tight tracking-[-0.03em] outline-none sm:text-5xl">{title}</h1>
      <p className="mt-3 max-w-2xl text-lg leading-8 text-muted-foreground">{children}</p>
    </div>
  );
}

export function PlanBuilderGuide({ model }: { model: PlanBuilderModel }) {
  const chosen = orderedSignals(model.signals);
  const pictured = HOME_SIGNALS.filter((signal) => SIGNAL_PHOTOS[signal.id]);
  const plain = HOME_SIGNALS.filter((signal) => !SIGNAL_PHOTOS[signal.id]);
  return (
    <div className="container-wide pb-16 pt-8 sm:pt-10 lg:pb-24">
      <StepBar current="guide" />
      <Heading back="Plan Builder" onBack={() => model.go("welcome")} title="Tell us about your home.">
        Choose what applies. These details help us suggest services. They don’t add anything to your plan.
      </Heading>

      <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1.6fr)_minmax(18rem,0.75fr)] lg:items-start">
        <div className="min-w-0">
          <div role="group" aria-label="About your home" className="grid grid-cols-2 gap-3 sm:gap-4">
            {pictured.map((signal) => {
              const on = model.signals.includes(signal.id);
              return (
                <button
                  key={signal.id}
                  type="button"
                  aria-pressed={on}
                  onClick={() => model.toggleSignal(signal.id)}
                  className={cn("block overflow-hidden rounded-2xl border bg-card text-left transition-colors", on ? "border-sage-dark ring-1 ring-sage-dark" : "border-border hover:border-border-strong", focusRing)}
                >
                  <span className="block aspect-[5/3] bg-slate-soft sm:aspect-[12/5]"><Photo image={SIGNAL_PHOTOS[signal.id]!} sizes="(min-width: 1024px) 420px, 50vw" /></span>
                  <span className="flex min-h-12 items-center justify-between gap-2 px-3 py-2.5 text-sm font-semibold sm:px-4 sm:text-base">
                    {signal.label}
                    <span aria-hidden="true" className={cn("flex size-6 shrink-0 items-center justify-center rounded-md border", on ? "border-sage-dark bg-sage-dark text-white" : "border-border-strong bg-card text-transparent")}><Check className="size-4" /></span>
                  </span>
                </button>
              );
            })}
          </div>
          <div role="group" aria-label="Other optional details" className="mt-5 flex flex-wrap gap-2">
            {plain.map((signal) => {
              const on = model.signals.includes(signal.id);
              return (
                <button
                  key={signal.id}
                  type="button"
                  aria-pressed={on}
                  onClick={() => model.toggleSignal(signal.id)}
                  className={cn("inline-flex min-h-11 items-center gap-1.5 rounded-lg border px-4 text-sm font-semibold transition-colors", on ? "border-sage-dark bg-accent-soft text-sage-dark" : "border-border-strong bg-card hover:bg-surface-hover", focusRing)}
                >
                  {on && <Check aria-hidden="true" className="size-4" />}{signal.label}
                </button>
              );
            })}
          </div>
          <div className="mt-7 flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-t border-border pt-5">
            <button type="button" className={textAction} disabled={chosen.length === 0} onClick={model.clearSignals}>Clear answers</button>
            <button type="button" className={textAction} onClick={() => model.go("studio", { pane: "explore" })}>Skip to services</button>
            <button type="button" className={cn(stepAction, "w-full sm:w-auto")} onClick={() => model.go("suggestions")}>See suggestions<ArrowRight aria-hidden="true" className="size-4" /></button>
          </div>
        </div>

        <aside aria-labelledby="guide-aside" className={cn(panel, "p-5 sm:p-6 lg:sticky lg:top-24")}>
          <h2 id="guide-aside" className="text-xl font-semibold">Your home, your choices.</h2>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">You don’t need to answer anything to build a plan, and you can come back to these details at any time. They stay on this page.</p>
          <ZipField id="plan-zip" zip={model.zip} onChange={model.setZip} summary={model.zipSummary} className="mt-5" />
          <div className="mt-5 border-t border-border pt-4">
            <h3 className="text-sm font-semibold">Current selections</h3>
            <p role="status" className="mt-1 text-sm leading-6 text-muted-foreground">{chosen.length > 0 ? chosen.map(signalLabel).join(" · ") : "No details selected."}</p>
            <p className="mt-3 text-sm leading-6 text-muted-foreground">{countLabel(model.lines.length)} in your plan. Your answers never add a service or send a request.</p>
          </div>
        </aside>
      </div>
    </div>
  );
}

function SuggestionCard({ service, why, model }: { service: PlanService; why: string; model: PlanBuilderModel }) {
  return (
    <li className={cn(panel, "grid grid-cols-[5.25rem_minmax(0,1fr)] items-start gap-x-3 gap-y-3 p-3 sm:grid-cols-[11rem_minmax(0,1fr)_auto] sm:items-center sm:gap-x-5")}>
      <span className="block aspect-square overflow-hidden rounded-xl bg-slate-soft sm:aspect-[3/2]"><ServiceMedia service={service} sizes="(min-width: 640px) 176px, 84px" /></span>
      <div className="min-w-0">
        <h3 className="text-lg font-semibold leading-6">{service.name}</h3>
        <p className="mt-1 text-sm leading-6 text-muted-foreground">{service.descriptor}</p>
        <p className="mt-1 text-sm font-medium leading-6 text-sage-dark">{why}</p>
        <CatalogPrice service={service} className="mt-2" />
      </div>
      <div className="col-span-2 flex flex-wrap items-center gap-2 sm:col-span-1 sm:flex-col sm:items-stretch">
        <AddButton service={service} selected={model.isSelected(service.id)} onToggle={() => model.toggle(service)} className="min-w-[7rem]" />
        <button type="button" className={cn(textAction, "justify-center")} onClick={() => model.openDetails(service)}>Details<span className="sr-only"> for {service.name}</span></button>
      </div>
    </li>
  );
}

export function PlanBuilderSuggestions({ model }: { model: PlanBuilderModel }) {
  const chosen = orderedSignals(model.signals);
  const ready = model.catalogState === "ready" || model.catalogState === "stale";
  const matched: Suggestion[] = model.suggestions;
  const fallback = matched.length === 0;
  const cards: { service: PlanService; why: string }[] = fallback
    ? model.starters.map((service) => ({ service, why: "A common starting point in the current catalog." }))
    : matched.map(({ service, reasons }) => ({ service, why: reasons.join(" ") }));
  const title = !fallback ? "Suggestions for your home." : "Common starting points.";
  return (
    <div className="container-wide pb-16 pt-8 sm:pt-10 lg:pb-24">
      <StepBar current="suggestions" />
      <Heading back="Edit home details" onBack={() => model.go("guide")} title={title}>
        Add only the services you want, or browse every service. Nothing is added for you.
      </Heading>

      <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1.6fr)_minmax(18rem,0.75fr)] lg:items-start">
        <div className="min-w-0">
          {chosen.length > 0 && (
            <div className="mb-5 flex flex-wrap items-center gap-2">
              <ul aria-label="Your home details" className="flex flex-wrap gap-2">
                {chosen.map((signal) => <li key={signal} className="rounded-full border border-border px-3 py-1 text-sm font-medium text-muted-foreground">{signalLabel(signal)}</li>)}
              </ul>
              <button type="button" className={textAction} onClick={() => model.go("guide")}>Change answers</button>
            </div>
          )}

          <CatalogNotice state={model.catalogState} onRetry={model.retryCatalog} className="mb-5" />

          {ready && fallback && chosen.length > 0 && (
            <p data-suggestions-none className="mb-5 text-sm leading-6 text-muted-foreground">
              No service in the current catalog matches those details.{cards.length > 0 ? " These are common starting points instead." : ""}
            </p>
          )}
          {ready && cards.length > 0 && (
            <ul aria-label={fallback ? "Common starting points" : "Suggested services"} className="grid gap-3">
              {cards.map(({ service, why }) => <SuggestionCard key={service.id} service={service} why={why} model={model} />)}
            </ul>
          )}
          {ready && cards.length === 0 && (
            <div className={cn(panel, "p-6 text-center")}>
              <p className="font-semibold">There is nothing to suggest yet.</p>
              <p className="mt-1 text-sm leading-6 text-muted-foreground">Browse every service, or change your answers.</p>
            </div>
          )}

          <div className="mt-7 flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-t border-border pt-5">
            <button type="button" className={textAction} onClick={() => model.go("studio", { pane: "explore" })}>Browse all services</button>
            <button type="button" className={cn(stepAction, "w-full sm:w-auto")} onClick={() => model.go("studio", { pane: model.lines.length > 0 ? "plan" : "explore" })}>Continue to my plan<ArrowRight aria-hidden="true" className="size-4" /></button>
          </div>
        </div>

        <aside aria-labelledby="suggestions-aside" className={cn(panel, "p-5 sm:p-6 lg:sticky lg:top-24")}>
          <h2 id="suggestions-aside" className="text-xl font-semibold">My plan so far</h2>
          <p className="mt-1 text-sm text-muted-foreground">{countLabel(model.lines.length)} selected.</p>
          {model.lines.length > 0 ? (
            <ul className="mt-3 divide-y divide-border border-y border-border">
              {model.lines.map(({ service }) => (
                <li key={service.id} className="flex items-center gap-3 py-2">
                  <span className="block size-11 shrink-0 overflow-hidden rounded-lg bg-slate-soft"><ServiceMedia service={service} sizes="44px" iconClassName="size-5" /></span>
                  <span className="min-w-0 flex-1 text-sm font-semibold">{service.name}</span>
                  <button type="button" className={textAction} onClick={() => model.toggle(service)}><X aria-hidden="true" className="size-4" />Remove<span className="sr-only"> {service.name}</span></button>
                </li>
              ))}
            </ul>
          ) : <p className="mt-3 text-sm leading-6 text-muted-foreground">Add a suggestion to start your plan.</p>}
          <Notice title="Nothing is booked." className="mt-4">Prices and availability are confirmed before any request.</Notice>
        </aside>
      </div>
    </div>
  );
}
