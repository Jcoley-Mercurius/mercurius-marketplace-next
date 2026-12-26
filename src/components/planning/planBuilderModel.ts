// TRACE-214 (provisional): what each view of Plan Builder 2.0 reads and can do. The draft itself
// is held by PlanBuilder.tsx; the views only present it. Record: governance/PLAN-BUILDER-C-PLUS.md.

import type { CatalogState } from "@/components/planning/planBuilderUi";
import type { PlanLine, PlanService, PlanView } from "@/lib/planBuilder";
import type { HomeSignal, Suggestion } from "@/lib/planBuilderGuide";
import type { ServiceCategory } from "@/lib/serviceData";
import type { PricingFrequency } from "@/lib/vendorPricing";

export type PlanStep = "welcome" | "guide" | "suggestions" | "studio" | "review";
/** Below 1024 px the studio shows one of these at a time; from 1024 px both are visible. */
export type PlanPane = "explore" | "plan";

export type PlanBuilderModel = {
  step: PlanStep;
  go: (step: PlanStep, options?: { pane?: PlanPane; focus?: string }) => void;
  pane: PlanPane;
  showPane: (pane: PlanPane) => void;

  catalogState: CatalogState;
  retryCatalog: () => void;
  services: PlanService[];
  categories: ServiceCategory[];

  zip: string;
  setZip: (zip: string) => void;
  zipReady: boolean;
  zipSummary: string;

  signals: HomeSignal[];
  toggleSignal: (signal: HomeSignal) => void;
  clearSignals: () => void;
  suggestions: Suggestion[];
  starters: PlanService[];

  isSelected: (serviceId: string) => boolean;
  toggle: (service: PlanService) => void;
  remove: (service: PlanService) => void;
  lines: PlanLine[];
  /** Chosen services a later catalog read no longer lists. */
  missingCount: number;
  dropMissing: () => void;
  setFrequency: (service: PlanService, frequency: PricingFrequency) => void;
  retryLine: (line: PlanLine) => void;

  scope: string;
  setScope: (scope: string) => void;
  view: PlanView;
  setView: (view: PlanView) => void;
  query: string;
  setQuery: (query: string) => void;

  openDetails: (service: PlanService) => void;

  /** The one handoff action. Its destination is decided by `planHandoff`, unchanged. */
  action: { label: string; note: string; disabled: boolean; busy: boolean; run: () => void };
};
