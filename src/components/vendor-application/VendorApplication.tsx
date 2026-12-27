/* eslint-disable @next/next/no-img-element -- Reviewed, pre-generated WebP crops with their own srcset, as on /vendors. */
"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { ArrowLeft, ArrowRight, ArrowUpRight, Check, CircleCheck, Loader2 } from "lucide-react";
import { IntakeTrapField, useIntakeGuard } from "@/components/marketing/IntakeGuard";
import { Button } from "@/components/ui/button";
import { STANDARD_COMMISSION_LABEL } from "@/lib/commission";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import { VENDOR_DOCUMENT_BUCKET, type VendorDocumentKind } from "@/lib/vendorApplicationDocuments";
import { VENDORS_HERO_IMAGE as hero } from "@/lib/vendorsPage/imagery";
import {
  INITIAL_FORM,
  STEPS,
  buildApplicationPayload,
  documentDescriptors,
  firstInvalidStep,
  isDirty,
  partitionNewDocuments,
  validateStep,
  type ApplicationState,
  type Catalog,
  type FormState,
  type SelectedDocument,
  type StepId,
} from "@/lib/vendorApplication/form";
import { submitVendorApplication, type SubmissionProgress } from "@/lib/vendorApplication/submission";
import { APPLICATION_CONTAINER, ApplicationShell } from "./ApplicationShell";
import { ApplicationReceipt } from "./ApplicationReceipt";
import { CheckList, ErrorSummary, Notice } from "./fields";
import { ReviewStep } from "./ReviewStep";
import { BusinessStep, ContactStep, CredentialsStep, ServiceAreaStep, type CatalogStatus, type DocumentRejection } from "./steps";

// TRACE-216: Vendor Application 2.0 (A+) on /vendors/apply. Presentation and interaction only:
// the five steps, every field and rule, the request body, the intake guard, the private signed
// uploads and the finalize call are those of TRACE-105 and TRACE-088. Entries and File objects
// live in this component's memory; nothing is written to browser storage.

const CONTACT_PATH = "/contact";

const stepCopy: Record<StepId, { title: string; lead: string; guideTitle: string; guide: readonly string[]; note: string }> = {
  1: {
    title: "Tell us about your business.",
    lead: "Start with your business basics. Fields marked * are required.",
    guideTitle: "Before you apply",
    guide: ["Business name and primary service", "Business contact information", "Services and communities you cover", "License or business tax receipt number"],
    note: "Insurance and supporting documents are optional at application. Our team may request missing evidence during review.",
  },
  2: {
    title: "Who should we contact?",
    lead: "We will use this information to communicate about your application.",
    guideTitle: "Stay connected",
    guide: ["Use a monitored email address", "Check that contact information is accurate", "Set your preferred contact method"],
    note: "Your invitation is sent only if approved.",
  },
  3: {
    title: "Where and how do you serve?",
    lead: "Choose the Lee County communities and listed services your business can actually provide.",
    guideTitle: "Your selected coverage",
    guide: ["Select at least one Lee County area", "Choose at least one listed service", "Additional services can be described with Other"],
    note: "You can change your selections without restarting.",
  },
  4: {
    title: "Credentials & supporting documents",
    lead: "Help our team understand your current business credentials.",
    guideTitle: "Keep it clear",
    guide: ["A license or business tax receipt number is required", "Other credentials and documents are optional today", "Files are selected locally until submission"],
    note: "Application requirements do not replace any approval requirements.",
  },
  5: {
    title: "Review your application",
    lead: "Check your details before submitting. You can edit individual sections.",
    guideTitle: "What happens next",
    guide: ["Mercurius reviews your details", "The team follows up if needed", "If approved, a vendor portal invitation follows", "Profile setup and listing happen separately"],
    note: "Submitting an application is not approval or guaranteed work.",
  },
};

type Refusal = { reason: "validation" | "refused"; message: string | null };

function ContactLink({ className, children = "Contact Mercurius" }: { className?: string; children?: string }) {
  // A new tab, so asking for help never discards the entries held on this page.
  return (
    <a href={CONTACT_PATH} target="_blank" rel="noopener" className={cn("inline-flex min-h-11 items-center gap-1 font-semibold text-commitment underline-offset-4 hover:underline", className)}>
      {children}<ArrowUpRight aria-hidden="true" className="size-4" /><span className="sr-only"> (opens in a new tab)</span>
    </a>
  );
}

function Welcome() {
  return (
    <section aria-labelledby="application-welcome-title" className="grid items-center gap-x-12 gap-y-5 pt-6 pb-6 sm:pt-8 sm:pb-7 lg:grid-cols-[minmax(0,1fr)_minmax(0,540px)] lg:pt-9">
      <div>
        <p className="text-sm font-semibold text-commitment">Join the Mercurius network</p>
        <h1 id="application-welcome-title" className="mt-2 text-[1.625rem] font-bold leading-[1.08] tracking-tight text-foreground min-[360px]:text-[1.9375rem] sm:text-5xl lg:text-[3.375rem]">
          Grow your business. <br />Build with <span className="text-coral-dark">Mercurius.</span>
        </h1>
        <p className="mt-4 max-w-[30rem] text-[0.9375rem] leading-relaxed sm:mt-5 sm:text-lg text-muted-foreground">Take the first step toward connecting your business with homeowners throughout Lee County.</p>
        <ul aria-label="Marketplace terms" className="mt-4 flex flex-wrap gap-x-8 gap-y-3 sm:mt-5 sm:gap-x-12">
          {[["Free to join", "No setup fee"], [`${STANDARD_COMMISSION_LABEL} commission`, "On completed jobs"]].map(([title, detail]) => (
            <li key={title} className="flex items-start gap-2.5">
              <CircleCheck aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-commitment" />
              <p className="text-[0.9375rem] leading-snug"><span className="block font-semibold text-foreground">{title}</span><span className="block text-sm text-muted-foreground">{detail}</span></p>
            </li>
          ))}
        </ul>
      </div>
      <figure>
        <div className="relative aspect-[12/5] overflow-hidden rounded-xl bg-secondary sm:aspect-[5/2] lg:aspect-[2/1]">
          <img src={hero.banner.src} srcSet={hero.banner.srcSet} sizes="(min-width: 1024px) 540px, calc(100vw - 2.5rem)" width={hero.banner.width} height={hero.banner.height}
            alt={hero.alt} fetchPriority="high" decoding="async" className="absolute inset-0 h-full w-full object-cover object-[62%_38%]" />
        </div>
        <figcaption className="mt-2 text-right text-xs text-muted-foreground">Representative image</figcaption>
      </figure>
    </section>
  );
}

function Progress({ step, passed, locked, onSelect }: { step: StepId; passed: ReadonlySet<number>; locked: boolean; onSelect: (step: StepId) => void }) {
  const current = STEPS[step - 1];
  return (
    <nav id="application-progress" aria-label="Application progress" className="scroll-mt-4 border-y border-border py-4">
      <div className="flex items-baseline justify-between gap-4 lg:hidden">
        <p className="text-[0.9375rem] font-semibold text-foreground">Step {step} of {STEPS.length}</p>
        <p className="text-[0.9375rem] font-semibold text-commitment">{current.label}</p>
      </div>
      <ol className="mt-3 flex gap-2 lg:mt-0 lg:gap-0">
        {STEPS.map(({ id, label }) => {
          const isCurrent = id === step;
          const done = !isCurrent && passed.has(id);
          const reachable = done && id < step && !locked;
          const marker = (
            <>
              <span aria-hidden="true" className={cn("hidden size-9 shrink-0 items-center justify-center rounded-full border-2 text-[0.8125rem] font-bold lg:flex",
                isCurrent ? "border-commitment bg-commitment text-commitment-foreground" : done ? "border-commitment text-commitment" : "border-border-strong text-muted-foreground")}>
                {done ? <Check className="size-4" strokeWidth={3} /> : id}
              </span>
              <span className={cn("sr-only lg:not-sr-only lg:text-[0.9375rem]", isCurrent ? "lg:font-semibold lg:text-foreground" : "lg:text-muted-foreground")}>
                {label}<span className="sr-only">{isCurrent ? ", current step" : done ? ", completed" : ", not started"}</span>
              </span>
            </>
          );
          return (
            <li key={id} aria-current={isCurrent ? "step" : undefined} className="flex min-w-0 flex-1 items-center lg:last:flex-none">
              <span aria-hidden="true" className={cn("h-1 w-full rounded-full lg:hidden", id <= step ? "bg-commitment" : "bg-border")} />
              {reachable
                ? <button type="button" onClick={() => onSelect(id)} className="flex items-center gap-2.5 rounded-lg lg:min-h-11 lg:pr-2 hover:lg:[&>span:last-child]:underline">{marker}</button>
                : <span className="flex items-center gap-2.5 lg:min-h-11 lg:pr-2">{marker}</span>}
              {id < STEPS.length && <span aria-hidden="true" className="mx-3 hidden h-px min-w-6 flex-1 bg-border-strong lg:block" />}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

export function VendorApplication() {
  const [step, setStep] = useState<StepId>(1);
  const [form, setForm] = useState<FormState>(INITIAL_FORM);
  const [areas, setAreas] = useState<string[]>([]);
  const [services, setServices] = useState<string[]>([]);
  const [otherSelected, setOtherSelected] = useState(false);
  const [credentials, setCredentials] = useState<string[]>([]);
  const [documents, setDocuments] = useState<SelectedDocument[]>([]);
  const [rejections, setRejections] = useState<DocumentRejection[]>([]);
  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [catalogStatus, setCatalogStatus] = useState<CatalogStatus>("loading");
  const [knownServiceNames, setKnownServiceNames] = useState<Record<string, string>>({});
  const [passed, setPassed] = useState<ReadonlySet<number>>(new Set());
  const [showErrors, setShowErrors] = useState(false);
  const [returnToReview, setReturnToReview] = useState(false);
  const [progress, setProgress] = useState<SubmissionProgress | null>(null);
  const [refusal, setRefusal] = useState<Refusal | null>(null);
  const [unconfirmed, setUnconfirmed] = useState(false);
  const [receipt, setReceipt] = useState<{ selected: number; confirmed: number } | null>(null);
  // What to focus after the next render: the step heading, the error summary or the result notice.
  const [focusRequest, setFocusRequest] = useState<{ target: "heading" | "summary" | "result"; tick: number } | null>(null);
  const { trapRef, intakePayload } = useIntakeGuard();
  // Set synchronously on Submit, before any state update, so a second click or Enter in the same
  // tick cannot start a second request. It stays set once the outcome is unconfirmed or received.
  const submitLock = useRef(false);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const summaryRef = useRef<HTMLDivElement>(null);
  const resultRef = useRef<HTMLDivElement>(null);

  const loadCatalog = useCallback(async () => {
    setCatalogStatus("loading");
    try {
      const supabase = createClient();
      const [categories, catalogServices] = await Promise.all([
        supabase.from("service_categories").select("id, name").eq("is_active", true).order("sort_order"),
        supabase.from("services_catalog").select("id, name, category_id").eq("is_active", true).order("sort_order"),
      ]);
      if (categories.error || catalogServices.error || !categories.data?.length) {
        setCatalogStatus("failed");
        return;
      }
      const next: Catalog = { categories: categories.data, services: catalogServices.data ?? [] };
      setCatalog(next);
      setKnownServiceNames((current) => ({ ...current, ...Object.fromEntries(next.services.map((service) => [service.id, service.name])) }));
      setCatalogStatus("ready");
    } catch {
      setCatalogStatus("failed");
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => void loadCatalog(), 0);
    return () => window.clearTimeout(timer);
  }, [loadCatalog]);

  useEffect(() => {
    if (!focusRequest) return;
    if (focusRequest.target === "heading") {
      document.getElementById("application-progress")?.scrollIntoView({ block: "start" });
      headingRef.current?.focus({ preventScroll: true });
    } else {
      const target = focusRequest.target === "summary" ? summaryRef.current : resultRef.current;
      target?.focus({ preventScroll: true });
      target?.scrollIntoView({ block: "center" });
    }
  }, [focusRequest]);

  const state: ApplicationState = useMemo(
    () => ({ form, areas, services, otherSelected, credentials, catalog: catalogStatus === "ready" ? catalog : null }),
    [form, areas, services, otherSelected, credentials, catalog, catalogStatus],
  );
  const errors = showErrors && step !== 5 ? validateStep(step, state) : {};
  const busy = progress !== null;
  const locked = busy || unconfirmed;
  const serviceName = useCallback((id: string) => knownServiceNames[id] ?? "Unlisted service", [knownServiceNames]);
  const requestFocus = (target: "heading" | "summary" | "result") => setFocusRequest((current) => ({ target, tick: (current?.tick ?? 0) + 1 }));

  function setField<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  function goTo(next: StepId) {
    setShowErrors(false);
    setStep(next);
    if (next === 5) setReturnToReview(false);
    requestFocus("heading");
  }

  function continueStep() {
    if (busy || step === 5) return;
    if (Object.keys(validateStep(step, state)).length > 0) {
      setShowErrors(true);
      requestFocus("summary");
      return;
    }
    setPassed((current) => new Set(current).add(step));
    goTo(returnToReview ? 5 : ((step + 1) as StepId));
  }

  function back() {
    if (busy || step === 1) return;
    setReturnToReview(false);
    goTo((step - 1) as StepId);
  }

  function addDocuments(files: File[], kind: VendorDocumentKind) {
    if (files.length === 0) return;
    const { accepted, rejected } = partitionNewDocuments(files, documents.length);
    setRejections(rejected);
    if (accepted.length === 0) return;
    setDocuments((current) => [
      ...current,
      ...accepted.map((file, index) => ({ id: globalThis.crypto?.randomUUID?.() ?? `document-${Date.now()}-${index}`, file, kind })),
    ]);
  }

  async function submit() {
    if (submitLock.current) return;
    const invalid = firstInvalidStep(state);
    if (invalid) {
      setReturnToReview(true);
      setStep(invalid);
      setShowErrors(true);
      requestFocus("summary");
      return;
    }
    submitLock.current = true;
    setRefusal(null);
    const selectedDocuments = documents;
    const supabase = createClient();
    const outcome = await submitVendorApplication(
      { application: buildApplicationPayload(state), documents: documentDescriptors(selectedDocuments), intake: intakePayload() },
      selectedDocuments,
      {
        fetch: (input, init) => fetch(input, init),
        onProgress: setProgress,
        upload: async (instruction, document) => {
          const { error } = await supabase.storage.from(VENDOR_DOCUMENT_BUCKET).uploadToSignedUrl(
            instruction.path, instruction.token, document.file, { cacheControl: "3600", contentType: document.file.type, upsert: false },
          );
          // The storage error can name the private path, so only the fact is logged.
          if (error) console.error("Credential document upload failed");
          return !error;
        },
      },
    );
    setProgress(null);
    if (outcome.kind === "received") {
      setReceipt({ selected: outcome.selected, confirmed: outcome.confirmed });
      return;
    }
    if (outcome.kind === "unconfirmed") {
      // The lock stays: a second request could create a duplicate application.
      setUnconfirmed(true);
    } else {
      setRefusal({ reason: outcome.reason, message: outcome.message });
      submitLock.current = false;
      // A refused service or category usually means the list changed; reading it again marks the
      // affected selection on its step instead of dropping it.
      if (outcome.reason === "validation") void loadCatalog();
    }
    requestFocus("result");
  }

  function onFormSubmit(event: FormEvent) {
    event.preventDefault();
    if (step === 5) void submit(); else continueStep();
  }

  if (receipt) {
    return (
      <ApplicationShell warnOnLeave={false}>
        <ApplicationReceipt firstName={form.firstName} businessName={form.businessName} selected={receipt.selected} confirmed={receipt.confirmed} />
      </ApplicationShell>
    );
  }

  const copy = stepCopy[step];
  const StepTitle = step === 1 ? "h2" : "h1";
  const listedServiceNames = services.map(serviceName);

  return (
    <ApplicationShell warnOnLeave={isDirty(state, documents.length)}>
      <main id="main-content" tabIndex={-1} className={cn(APPLICATION_CONTAINER, "pb-10 outline-none")}>
        <IntakeTrapField inputRef={trapRef} />
        {step === 1 ? <Welcome /> : (
          <div className="flex items-baseline justify-between gap-4 pt-6 pb-3">
            <p className="text-sm font-semibold text-commitment">Provider application</p>
            <p className="hidden text-sm text-muted-foreground lg:block">Lee County, Florida</p>
          </div>
        )}
        <Progress step={step} passed={passed} locked={locked} onSelect={(target) => { setReturnToReview(false); goTo(target); }} />

        <div className="grid gap-x-7 lg:grid-cols-[minmax(0,765px)_minmax(0,1fr)]">
          <form noValidate onSubmit={onFormSubmit} aria-labelledby="application-step-title" className="min-w-0 pt-6 lg:pt-8">
            <StepTitle id="application-step-title" ref={headingRef} tabIndex={-1} className="text-[1.5rem] font-bold leading-[1.15] tracking-tight text-foreground outline-none sm:text-[2.125rem]">{copy.title}</StepTitle>
            <p className="mt-2.5 text-[0.9375rem] leading-relaxed text-muted-foreground sm:mt-3 sm:text-[1.0625rem]">{copy.lead}</p>

            {step === 1 && (
              <details className="group mt-5 border-b border-border pb-3 lg:hidden">
                <summary className="flex min-h-11 cursor-pointer list-none items-center gap-1.5 rounded-lg text-[0.9375rem] font-semibold text-commitment [&::-webkit-details-marker]:hidden">
                  <span aria-hidden="true" className="group-open:hidden">+</span><span aria-hidden="true" className="hidden group-open:inline">−</span>{copy.guideTitle}
                </summary>
                <CheckList items={copy.guide} className="mt-2" />
                <p className="mt-3 text-[0.9375rem] leading-relaxed text-muted-foreground">{copy.note}</p>
              </details>
            )}

            <div className="mt-7 space-y-6">
              <ErrorSummary ref={summaryRef} errors={errors} />
              {step === 5 && unconfirmed && (
                <Notice ref={resultRef} tabIndex={-1} tone="warning" role="alert" headingLevel="h2" title="We could not confirm whether your application was saved.">
                  <p>It may have been saved. Keep this page open and do not send a second application. Your entries are still here.</p>
                  <ContactLink className="text-status-warning">Contact Mercurius for help</ContactLink>
                </Notice>
              )}
              {step === 5 && refusal && (
                <Notice ref={resultRef} tabIndex={-1} tone="danger" role="alert" headingLevel="h2" title="Your application was not submitted.">
                  <p>
                    {refusal.message?.replace(" Refresh the page and choose again.", " Edit your services and remove it.") ?? "Nothing was saved."}{" "}
                    {refusal.reason === "validation" ? "Nothing was saved. Edit the section that needs a change, then submit again." : "Nothing was saved. Your entries are still here."}
                  </p>
                </Notice>
              )}

              {step === 1 && <BusinessStep form={form} setField={setField} errors={errors} catalog={catalog} catalogStatus={catalogStatus} retryCatalog={() => void loadCatalog()} />}
              {step === 2 && <ContactStep form={form} setField={setField} errors={errors} />}
              {step === 3 && <ServiceAreaStep form={form} setField={setField} errors={errors} areas={areas} setAreas={setAreas} services={services} setServices={setServices} otherSelected={otherSelected} setOtherSelected={setOtherSelected} catalog={catalogStatus === "ready" ? catalog : null} catalogStatus={catalogStatus} retryCatalog={() => void loadCatalog()} serviceName={serviceName} />}
              {step === 4 && <CredentialsStep form={form} setField={setField} errors={errors} credentials={credentials} setCredentials={setCredentials} documents={documents} rejections={rejections} addDocuments={addDocuments} removeDocument={(id) => { setRejections([]); setDocuments((current) => current.filter((document) => document.id !== id)); }} />}
              {step === 5 && <ReviewStep form={form} areas={areas} serviceNames={listedServiceNames} otherSelected={otherSelected} credentials={credentials} documents={documents} progress={progress} locked={locked} onEdit={(target) => { if (locked) return; setReturnToReview(true); goTo(target); }} />}
            </div>

            <div className="mt-7 flex items-center justify-between gap-3 border-t border-border pt-6">
              {step === 1
                ? <p className="text-sm text-muted-foreground">Step 1 of {STEPS.length}</p>
                : <Button type="button" variant="outline" disabled={busy} onClick={back} className="h-[50px] shrink-0 border-border-strong px-5 text-[0.9375rem] font-semibold text-commitment hover:text-commitment sm:px-6"><ArrowLeft aria-hidden="true" />Back</Button>}
              {step === 5 ? (
                <Button type="submit" variant="commitment" disabled={locked} className="h-[50px] min-w-0 flex-1 px-6 text-[0.9375rem] font-semibold sm:min-w-[186px] sm:flex-none">
                  {busy && <Loader2 aria-hidden="true" className="animate-spin" />}{busy ? "Submitting…" : "Submit application"}
                </Button>
              ) : (
                <Button type="submit" variant="commitment" className="h-[50px] min-w-0 flex-1 px-6 text-[0.9375rem] font-semibold sm:min-w-[171px] sm:flex-none">
                  {returnToReview ? "Return to review" : "Continue"}<ArrowRight aria-hidden="true" />
                </Button>
              )}
            </div>
          </form>

          <aside aria-label="Application help" className="mt-8 border-t border-border pt-6 lg:mt-10 lg:mb-6 lg:self-start lg:border-t-0 lg:border-l lg:pt-0 lg:pl-7">
            <section aria-labelledby="application-guide-title" className="hidden border-b border-border pb-7 lg:block">
              <h2 id="application-guide-title" className="text-xl font-semibold tracking-tight text-foreground">{copy.guideTitle}</h2>
              <CheckList items={copy.guide} className="mt-4" />
              <p className="mt-4 text-[0.9375rem] leading-relaxed text-muted-foreground">{copy.note}</p>
            </section>
            <section aria-labelledby="application-help-title" className="lg:pt-6">
              <h2 id="application-help-title" className="text-xl font-semibold tracking-tight text-foreground">Need assistance?</h2>
              <p className="mt-3 text-[0.9375rem] leading-relaxed text-muted-foreground">Your information remains in this session while you move between steps. Leaving or refreshing may clear an unfinished application.</p>
              <ContactLink className="mt-1 text-[0.9375rem]" />
            </section>
          </aside>
        </div>
      </main>
    </ApplicationShell>
  );
}
