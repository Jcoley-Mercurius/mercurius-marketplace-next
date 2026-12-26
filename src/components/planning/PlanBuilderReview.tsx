"use client";

// TRACE-214 (provisional): review of the same draft. Reading it submits nothing; the one action
// below uses the existing handoff (`planHandoff`), which decides where it leads.

import { ArrowLeft, ArrowRight, Loader2, RefreshCw } from "lucide-react";
import { planningFrequencyLabel } from "@/components/planning/ServicePlanning";
import { BottomBar, MissingNotice } from "@/components/planning/PlanBuilderStudio";
import type { PlanBuilderModel } from "@/components/planning/planBuilderModel";
import { CostSummary, Notice, Photo, ServiceMedia, StatusLabel, countLabel, handoffAction, outlineAction, panel, scheduleNote, stepAction, textAction, visitPrice } from "@/components/planning/planBuilderUi";
import { PLAN_SECTIONS, linePrice, planSection, type PlanLine } from "@/lib/planBuilder";
import { PLAN_HERO_IMAGE } from "@/lib/planBuilderImagery";
import { cn } from "@/lib/utils";

function ReviewItem({ line, model }: { line: PlanLine; model: PlanBuilderModel }) {
  const { service, frequency, status } = line;
  const price = linePrice(status);
  return (
    <li data-review-line={service.id} className="grid grid-cols-[4.5rem_minmax(0,1fr)] items-start gap-x-3 py-4 sm:grid-cols-[6.5rem_minmax(0,1fr)_auto] sm:gap-x-4">
      <span className="block aspect-[4/3] overflow-hidden rounded-xl bg-slate-soft"><ServiceMedia service={service} sizes="104px" iconClassName="size-6" /></span>
      <div className="min-w-0">
        <h3 className="text-base font-semibold leading-6">{service.name}</h3>
        <p className="mt-0.5 text-sm text-muted-foreground">{service.availability === "fixed" ? planningFrequencyLabel(frequency) : scheduleNote(status)}</p>
        {price > 0 && (
          <p className="mt-1 text-sm font-semibold tabular-nums">
            {status.kind === "network" && <span className="font-normal text-muted-foreground">from </span>}{visitPrice(price, frequency)}
          </p>
        )}
        <StatusLabel status={status} zip={model.zip} className="mt-1" />
        {status.kind === "error" && <button type="button" className={textAction} onClick={() => model.retryLine(line)}><RefreshCw aria-hidden="true" className="size-4" />Check again</button>}
      </div>
      <button type="button" className={cn(textAction, "col-start-2 sm:col-start-3")} onClick={() => model.go("studio", { pane: "plan", focus: "plan-heading" })}>Edit<span className="sr-only"> {service.name}</span></button>
    </li>
  );
}

export function PlanBuilderReview({ model }: { model: PlanBuilderModel }) {
  const count = model.lines.length;
  const { action } = model;
  const handoffButton = (className?: string) => (
    <button type="button" className={cn(handoffAction, className)} disabled={action.disabled} onClick={action.run}>
      {action.busy && <Loader2 aria-hidden="true" className="size-4 animate-spin motion-reduce:animate-none" />}
      {action.label}
      {!action.busy && <ArrowRight aria-hidden="true" className="size-4" />}
    </button>
  );
  return (
    <div className="container-wide pb-32 pt-8 sm:pt-10 lg:pb-24">
      <button type="button" className={textAction} onClick={() => model.go("studio", { pane: "plan" })}><ArrowLeft aria-hidden="true" className="size-4" />Back to my plan</button>
      <div className="mt-2 flex flex-wrap items-end justify-between gap-3">
        <h1 id="plan-builder-title" tabIndex={-1} className="scroll-mt-24 text-4xl font-bold leading-tight tracking-[-0.03em] outline-none sm:text-5xl">Review your home plan.</h1>
        <p className="rounded-full border border-accent-border bg-accent-soft px-3 py-1 text-sm font-semibold text-sage-dark">Draft plan</p>
      </div>
      <p className="mt-3 max-w-2xl text-lg leading-8 text-muted-foreground">Check the services you chose. You can make changes before the next step. Nothing has been requested or booked.</p>

      <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1.55fr)_minmax(21rem,1fr)] lg:items-start">
        <div className="min-w-0">
          <MissingNotice model={model} className="mb-6" />
          {count === 0 ? (
            <div data-review-empty className={cn(panel, "p-8 text-center")}>
              <p className="text-lg font-semibold">Your plan is empty.</p>
              <p className="mt-1 text-sm leading-6 text-muted-foreground">Choose at least one service before the next step.</p>
              <button type="button" className={cn(stepAction, "mt-5")} onClick={() => model.go("studio", { pane: "explore" })}>Explore services</button>
            </div>
          ) : PLAN_SECTIONS.map((section) => {
            const items = model.lines.filter((line) => planSection(line) === section.id);
            if (items.length === 0) return null;
            return (
              <section key={section.id} data-review-section={section.id} aria-labelledby={`review-${section.id}`} className="mb-8">
                <h2 id={`review-${section.id}`} className="text-xl font-bold tracking-tight sm:text-2xl">{section.title}</h2>
                {section.id === "unresolved" && <p className="mt-1 text-sm leading-6 text-muted-foreground">These have no price in your plan yet. None is booked or confirmed with a provider.</p>}
                <ul className="mt-2 divide-y divide-border border-y border-border">{items.map((line) => <ReviewItem key={line.service.id} line={line} model={model} />)}</ul>
              </section>
            );
          })}

          <Notice title="Location and coverage">
            <p data-review-zip>
              {model.zipReady
                ? `Service ZIP ${model.zip}. ${model.zipSummary} Nothing has been confirmed with a provider.`
                : "No ZIP entered. Prices are the lowest published and your area hasn’t been checked."}
            </p>
            <button type="button" className={textAction} onClick={() => model.go("studio", { pane: "plan", focus: "plan-zip" })}>{model.zipReady ? "Change ZIP" : "Add a ZIP"}</button>
          </Notice>
        </div>

        <aside aria-labelledby="review-glance" className="overflow-hidden rounded-2xl border border-border bg-card shadow-[0_14px_42px_rgb(21_38_56_/_0.07)] lg:sticky lg:top-24">
          <span className="block aspect-[4/1] bg-slate-soft"><Photo image={PLAN_HERO_IMAGE.banner} sizes="(min-width: 1024px) 420px, 100vw" className="object-[60%_58%]" /></span>
          <div className="p-5 sm:p-6">
            <h2 id="review-glance" className="text-2xl font-bold tracking-tight">Your plan at a glance</h2>
            <p className="mt-1 text-sm text-muted-foreground">{countLabel(count)}</p>
            {count > 0 && <CostSummary lines={model.lines} zip={model.zip} zipReady={model.zipReady} className="mt-4 border-t border-border pt-4" />}
            <div data-review-action>
              {handoffButton("mt-5 w-full")}
              <p className="mt-2.5 text-sm leading-6 text-muted-foreground">{count === 0 ? "Add a service to continue." : action.note}</p>
            </div>
            <button type="button" className={cn(outlineAction, "mt-3 w-full")} onClick={() => model.go("studio", { pane: "plan" })}>Continue editing</button>
          </div>
        </aside>
      </div>

      {count > 0 && (
        <BottomBar title={countLabel(count)} detail="Nothing is booked.">
          {handoffButton("shrink-0 px-4 text-sm")}
        </BottomBar>
      )}
    </div>
  );
}
