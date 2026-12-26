"use client";

// TRACE-165: the dedicated Plan Builder (/plan-builder).
// TRACE-214 (provisional): Plan Builder 2.0, Concept C+. One draft, five views of it: welcome,
// optional home details, suggestions, the studio (catalog beside the plan) and review.
// Records: governance/PLAN-BUILDER-PAGE.md, governance/PLAN-BUILDER-C-PLUS.md.
//
// The draft lives in this component only. Nothing is stored, sent or put in a link until the
// homeowner takes the one action on the review, which uses the existing handoff unchanged:
// `planHandoff`, then `earlyAccessHref` or the `homePlanSelection` session draft for /request.

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { PlanBuilderGuide, PlanBuilderSuggestions } from "@/components/planning/PlanBuilderGuide";
import { PlanBuilderReview } from "@/components/planning/PlanBuilderReview";
import { PlanBuilderStudio, ServiceDetails } from "@/components/planning/PlanBuilderStudio";
import { PlanBuilderWelcome } from "@/components/planning/PlanBuilderWelcome";
import type { PlanBuilderModel, PlanPane, PlanStep } from "@/components/planning/planBuilderModel";
import type { CatalogState } from "@/components/planning/planBuilderUi";
import { useServiceCatalog } from "@/hooks/useServiceCatalog";
import { useTrialAccess } from "@/hooks/useTrialAccess";
import { EARLY_ACCESS_CTA, earlyAccessHref } from "@/lib/earlyAccessExperience";
import {
  ALL_SERVICES,
  PLAN_DRAFT_KEY,
  buildPlanDraft,
  localStatus,
  networkStatus,
  planFrequency,
  planHandoff,
  planTotals,
  toPlanService,
  type EligibleRow,
  type LineStatus,
  type PlanLine,
  type PlanService,
  type PlanView,
} from "@/lib/planBuilder";
import { commonStartingPoints, suggestionsFor, type HomeSignal } from "@/lib/planBuilderGuide";
import type { Service, ServiceCategory } from "@/lib/serviceData";
import { createClient } from "@/lib/supabase/client";
import type { PricingFrequency } from "@/lib/vendorPricing";

const TITLE_ID = "plan-builder-title";

function lineKey(serviceId: string, frequency: PricingFrequency, zip: string) {
  return `${serviceId}:${frequency}:${zip}`;
}

export function PlanBuilder() {
  const { services: catalog, categories, loading, error: catalogError, retry: retryCatalog, empty } = useServiceCatalog();
  const trial = useTrialAccess();
  const router = useRouter();

  const [step, setStep] = useState<PlanStep>("welcome");
  const [pane, setPane] = useState<PlanPane>("explore");
  const [zip, setZip] = useState("");
  const [signals, setSignals] = useState<HomeSignal[]>([]);
  const [scope, setScope] = useState<string>(ALL_SERVICES);
  const [view, setView] = useState<PlanView>("all");
  const [query, setQuery] = useState("");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [frequencies, setFrequencies] = useState<Record<string, PricingFrequency>>({});
  const [results, setResults] = useState<Record<string, LineStatus>>({});
  const [announcement, setAnnouncement] = useState("");
  const [detailId, setDetailId] = useState<string | null>(null);
  const [focusTick, setFocusTick] = useState(0);
  // Every combination already asked for. A key leaves only when the homeowner retries its line.
  const requested = useRef(new Set<string>());
  const focusTarget = useRef<string | null>(null);
  const stickyFocus = useRef<string | null>(null);

  // The last successful catalog read is what the page shows. The hook stands a built-in list in
  // for a failed or empty read; that list is never presented here as the current catalog, and a
  // failed refresh never turns a plan line into "not available".
  const live = !loading && !catalogError && !empty;
  const [snapshot, setSnapshot] = useState<{ catalog: Service[]; categories: ServiceCategory[] } | null>(null);
  if (live && (snapshot?.catalog !== catalog || snapshot?.categories !== categories)) setSnapshot({ catalog, categories });
  const catalogState: CatalogState = snapshot
    ? (live || loading ? "ready" : "stale")
    : loading ? "loading" : catalogError ? "error" : empty ? "empty" : "loading";

  const services = useMemo(() => (snapshot?.catalog ?? []).map(toPlanService), [snapshot]);
  const zipReady = /^\d{5}$/.test(zip);

  const lines = useMemo<PlanLine[]>(() => selectedIds.flatMap((id) => {
    const service = services.find((item) => item.id === id);
    if (!service) return [];
    const frequency = planFrequency(service, frequencies[id]);
    const status: LineStatus = zipReady
      ? results[lineKey(id, frequency, zip)] ?? { kind: "checking" }
      : networkStatus(service, frequency);
    return [{ service, frequency, status }];
  }), [frequencies, results, selectedIds, services, zip, zipReady]);

  // A chosen service that a later catalog read no longer lists. It is named and kept until the
  // homeowner removes it; it is never priced, checked or handed on.
  const missingIds = snapshot ? selectedIds.filter((id) => !services.some((service) => service.id === id)) : [];

  // Each plan line is checked against the entered ZIP and cadence, once per combination.
  useEffect(() => {
    if (!zipReady) return;
    for (const { service, frequency } of lines) {
      const key = lineKey(service.id, frequency, zip);
      // The key stays recorded after its answer arrives: a render that began before the answer
      // was stored would otherwise find neither the result nor the request and ask a second time.
      if (results[key] || requested.current.has(key)) continue;
      requested.current.add(key);
      const settle = (status: LineStatus) => setResults((current) => ({ ...current, [key]: status }));
      void createClient()
        .rpc("find_public_eligible_providers", { _service_id: service.id, _frequency: frequency, _zip_code: zip })
        .then(
          ({ data, error }) => settle(error ? { kind: "error" } : localStatus((data ?? []) as EligibleRow[])),
          () => settle({ kind: "error" }),
        );
    }
  }, [lines, results, zip, zipReady]);

  // Moving between views puts focus on the view's heading (or a named target).
  useEffect(() => {
    const id = focusTarget.current;
    if (!id) return;
    focusTarget.current = null;
    if (id === TITLE_ID) window.scrollTo(0, 0);
    document.getElementById(id)?.focus({ preventScroll: id === TITLE_ID });
  }, [focusTick]);

  // A line moves between plan groups when its cadence or ZIP result changes, which rebuilds its
  // row. Keep focus on the cadence control the homeowner was using until they move elsewhere.
  useEffect(() => {
    const release = (event: FocusEvent) => {
      if ((event.target as HTMLElement | null)?.id !== stickyFocus.current) stickyFocus.current = null;
    };
    document.addEventListener("focusin", release);
    return () => document.removeEventListener("focusin", release);
  }, []);
  useLayoutEffect(() => {
    const id = stickyFocus.current;
    if (id && document.activeElement === document.body) document.getElementById(id)?.focus({ preventScroll: true });
  });

  const focusOn = (id: string) => {
    focusTarget.current = id;
    setFocusTick((value) => value + 1);
  };

  const go = (next: PlanStep, options?: { pane?: PlanPane; focus?: string }) => {
    if (options?.pane) setPane(options.pane);
    setStep(next);
    focusOn(options?.focus ?? TITLE_ID);
  };

  const showPane = (next: PlanPane) => {
    setPane(next);
    focusOn(next === "plan" ? "plan-heading" : "catalog-heading");
  };

  const toggle = (service: PlanService) => {
    const adding = !selectedIds.includes(service.id);
    setSelectedIds((current) => adding ? [...current, service.id] : current.filter((id) => id !== service.id));
    setAnnouncement(`${service.name} ${adding ? "added to" : "removed from"} your plan.`);
  };

  const remove = (service: PlanService) => {
    setSelectedIds((current) => current.filter((id) => id !== service.id));
    setAnnouncement(`${service.name} removed from your plan.`);
    focusOn("plan-heading");
  };

  const dropMissing = () => {
    setSelectedIds((current) => current.filter((id) => !missingIds.includes(id)));
    setAnnouncement("Services no longer listed were removed from your plan.");
    focusOn("plan-heading");
  };

  const setFrequency = (service: PlanService, frequency: PricingFrequency) => {
    stickyFocus.current = `cadence-${service.id}`;
    setFrequencies((current) => ({ ...current, [service.id]: frequency }));
  };

  const retryLine = (line: PlanLine) => {
    const key = lineKey(line.service.id, line.frequency, zip);
    requested.current.delete(key);
    setResults((current) => {
      const next = { ...current };
      delete next[key];
      return next;
    });
  };

  const toggleSignal = (signal: HomeSignal) => setSignals((current) => current.includes(signal) ? current.filter((id) => id !== signal) : [...current, signal]);

  const handoff = planHandoff(trial.status === "ready" ? trial.access : null);
  const checkingAccess = trial.status === "loading";

  const continuePlan = () => {
    if (lines.length === 0 || checkingAccess) return;
    if (handoff.kind === "early_access") return router.push(earlyAccessHref(lines.map((line) => line.service.id)));
    try {
      window.sessionStorage.setItem(PLAN_DRAFT_KEY, JSON.stringify(buildPlanDraft(lines, zip)));
    } catch {
      // Without session storage the request starts empty; the request page says so itself.
    }
    router.push("/request");
  };

  const totals = planTotals(lines);
  const zipSummary = zip.length === 0
    ? "Add the ZIP where you need service to check each service you choose. Until then, prices are the lowest published."
    : !zipReady
      ? "Enter all five digits, or leave it blank."
      : lines.length === 0
        ? `Each service you add is checked for ${zip}.`
        : lines.some((line) => line.status.kind === "checking")
          ? `Checking your plan for ${zip}…`
          : totals.pending > 0
            ? `Some services couldn’t be checked for ${zip}.`
            : `Checked for ${zip}.`;

  const suggestions = useMemo(() => suggestionsFor(signals, services), [signals, services]);
  const starters = useMemo(() => commonStartingPoints(services), [services]);

  const categoryList = snapshot?.categories ?? [];

  const model: PlanBuilderModel = {
    step, go, pane, showPane,
    catalogState, retryCatalog,
    services, categories: categoryList,
    zip, setZip, zipReady, zipSummary,
    signals, toggleSignal, clearSignals: () => setSignals([]),
    suggestions, starters,
    isSelected: (id) => selectedIds.includes(id),
    toggle, remove,
    lines, missingCount: missingIds.length, dropMissing,
    setFrequency, retryLine,
    scope, setScope, view, setView, query, setQuery,
    openDetails: (service) => setDetailId(service.id),
    action: {
      label: checkingAccess ? "Checking booking access…" : handoff.kind === "request" ? "Continue to request" : EARLY_ACCESS_CTA,
      note: handoff.kind === "request"
        ? "Next you’ll confirm your address and details. Each service and price is checked again there. Nothing is booked or charged yet."
        : "Booking opens by invitation. Your selected services come with you. Joining early access is not a booking.",
      disabled: lines.length === 0 || checkingAccess,
      busy: checkingAccess,
      run: continuePlan,
    },
  };

  const detail = detailId ? services.find((service) => service.id === detailId) ?? null : null;

  return (
    <div data-plan-builder={step} className="min-h-[70vh] bg-background text-foreground">
      {step === "welcome" && <PlanBuilderWelcome model={model} />}
      {step === "guide" && <PlanBuilderGuide model={model} />}
      {step === "suggestions" && <PlanBuilderSuggestions model={model} />}
      {step === "studio" && <PlanBuilderStudio model={model} />}
      {step === "review" && <PlanBuilderReview model={model} />}
      <ServiceDetails
        service={detail}
        categoryName={detail ? categoryList.find((category) => category.id === detail.categoryId)?.name : undefined}
        selected={detail ? selectedIds.includes(detail.id) : false}
        onToggle={() => { if (detail) toggle(detail); }}
        onClose={() => setDetailId(null)}
      />
      <p role="status" data-plan-announcement className="sr-only">{announcement}</p>
    </div>
  );
}
