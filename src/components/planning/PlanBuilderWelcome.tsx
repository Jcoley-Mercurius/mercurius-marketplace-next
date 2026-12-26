"use client";

// TRACE-214 (provisional): Plan Builder 2.0 welcome. Two ways to start, an optional ZIP, no account.

import { ArrowRight, SlidersHorizontal, Sparkles } from "lucide-react";
import type { PlanBuilderModel } from "@/components/planning/planBuilderModel";
import { Photo, ZipField, eyebrowText, outlineAction, panel, stepAction } from "@/components/planning/planBuilderUi";
import { BENEFIT_PHOTOS, PLAN_HERO_IMAGE } from "@/lib/planBuilderImagery";
import { cn } from "@/lib/utils";

const benefits = [
  { photo: BENEFIT_PHOTOS.routine, title: "Build your routine", detail: "Put regular care, like lawn mowing or cleaning, on a schedule you choose." },
  { photo: BENEFIT_PHOTOS.projects, title: "Plan one-time projects", detail: "Keep repairs and exterior jobs in the same plan." },
  { photo: BENEFIT_PHOTOS.costs, title: "Understand your costs", detail: "See published prices apart from services that need a quote." },
];

export function PlanBuilderWelcome({ model }: { model: PlanBuilderModel }) {
  return (
    <div className="container-wide pb-16 pt-8 sm:pt-12 lg:pb-24 lg:pt-16">
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] lg:items-stretch lg:gap-14">
        <div className="min-w-0 lg:py-4">
          <p className={eyebrowText}>Mercurius Plan Builder</p>
          <h1 id="plan-builder-title" tabIndex={-1} className="mt-4 scroll-mt-24 text-[2.75rem] font-bold leading-[1.02] tracking-[-0.035em] outline-none sm:text-6xl lg:text-[4.25rem]">
            Your home.<br />Your needs.<br /><span className="text-sage-dark">Your plan.</span>
          </h1>
          <p className="mt-5 max-w-xl text-lg leading-8 text-muted-foreground">
            Choose the home services you need, from everyday routines to one-time projects, and see them in one plan.
          </p>

          <ul aria-label="Ways to start your plan" className="mt-8 grid gap-3 sm:grid-cols-2">
            <li className={cn(panel, "flex flex-col gap-2 p-5")}>
              <Sparkles aria-hidden="true" className="size-5 text-sage-dark" />
              <h2 className="text-xl font-semibold">Guide me</h2>
              <p className="text-sm leading-6 text-muted-foreground">Tell us a little about your home and see services to consider.</p>
              <button type="button" className={cn(stepAction, "mt-auto w-full")} onClick={() => model.go("guide")}>
                Get started<ArrowRight aria-hidden="true" className="size-4" />
              </button>
            </li>
            <li className={cn(panel, "flex flex-col gap-2 p-5")}>
              <SlidersHorizontal aria-hidden="true" className="size-5 text-sage-dark" />
              <h2 className="text-xl font-semibold">Customize my plan</h2>
              <p className="text-sm leading-6 text-muted-foreground">Browse every service and build your own plan.</p>
              <button type="button" className={cn(outlineAction, "mt-auto w-full")} onClick={() => model.go("studio", { pane: "explore" })}>
                Build my plan<ArrowRight aria-hidden="true" className="size-4" />
              </button>
            </li>
          </ul>

          <ZipField id="plan-zip" zip={model.zip} onChange={model.setZip} summary={model.zipSummary} className="mt-7 max-w-md" />
          <p className="mt-4 text-sm text-muted-foreground">No account is needed to explore and build your plan.</p>
        </div>

        <figure className="relative min-h-[15rem] overflow-hidden rounded-2xl bg-slate-soft sm:min-h-[20rem] lg:min-h-[30rem]">
          <picture data-plan-builder-photo className="absolute inset-0">
            <source media="(min-width: 1024px)" type="image/webp" srcSet={PLAN_HERO_IMAGE.panel.srcSet} sizes="(min-width: 1280px) 590px, 46vw" />
            <Photo image={PLAN_HERO_IMAGE.banner} alt={PLAN_HERO_IMAGE.alt} sizes="100vw" eager className="object-[60%_58%]" />
          </picture>
          <figcaption className="absolute inset-x-3 bottom-3 rounded-xl border border-border bg-card px-4 py-3 shadow-[0_14px_42px_rgb(21_38_56_/_0.12)] sm:inset-x-auto sm:bottom-5 sm:left-5 sm:max-w-[19rem] sm:px-5 sm:py-4">
            <p className="font-semibold">One place for your home care</p>
            <ul className="mt-2 hidden gap-1.5 text-sm sm:grid">
              <li className="flex items-center gap-2"><span aria-hidden="true" className="size-2 rounded-full bg-sage" />Recurring care</li>
              <li className="flex items-center gap-2"><span aria-hidden="true" className="size-2 rounded-full bg-sage" />One-time projects</li>
              <li className="flex items-center gap-2"><span aria-hidden="true" className="size-2 rounded-full bg-coral" />Quotes kept apart from prices</li>
            </ul>
          </figcaption>
        </figure>
      </div>

      <section aria-labelledby="plan-benefits" className="mt-12 border-t border-border pt-10 lg:mt-16">
        <h2 id="plan-benefits" className="text-2xl font-bold tracking-tight sm:text-3xl">Make home care easier to plan.</h2>
        <p className="mt-2 text-muted-foreground">Start with a few services. Change your plan whenever you need to.</p>
        <ul className="mt-7 grid gap-6 md:grid-cols-3">
          {benefits.map((benefit) => (
            <li key={benefit.title} className="grid grid-cols-[6rem_minmax(0,1fr)] items-center gap-4">
              <span className="block aspect-[6/5] overflow-hidden rounded-xl bg-slate-soft"><Photo image={benefit.photo} sizes="96px" /></span>
              <span>
                <span className="block font-semibold">{benefit.title}</span>
                <span className="mt-1 block text-sm leading-6 text-muted-foreground">{benefit.detail}</span>
              </span>
            </li>
          ))}
        </ul>
        <p className="mt-6 text-xs text-muted-foreground">Photos are representative. They are not a provider’s work or a home Mercurius has served.</p>
      </section>
    </div>
  );
}
