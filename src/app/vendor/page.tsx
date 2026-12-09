"use client";

import { useCallback, useEffect, useMemo, useState, type ComponentType, type ReactNode } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Circle,
  ExternalLink,
  Loader2,
  LockKeyhole,
  RefreshCw,
  Store,
  UserRound,
} from "lucide-react";
import { useAuth } from "@/components/providers/AuthProvider";
import { useVendorEarnings } from "@/components/vendor/VendorEarningsSummary";
import { VendorLast30Days } from "@/components/vendor/VendorLast30Days";
import { useVendorRenewal } from "@/components/vendor/VendorRenewalContext";
import { VendorPasswordNudge } from "@/components/vendor/VendorPasswordNudge";
import { OwnerChip, QuietCard, SectionHeading, StatusPill } from "@/components/vendor/portal/PortalPrimitives";
import { VendorDocumentsCard } from "@/components/vendor/portal/VendorDocumentsCard";
import { Button, buttonVariants } from "@/components/ui/button";
import { completionRateFromStatuses } from "@/lib/completedJobs";
import { STANDARD_COMMISSION_LABEL } from "@/lib/commission";
import { PUBLIC_BOOKING_OPEN } from "@/lib/planBuilder";
import type { MyProviderListing } from "@/lib/recruitingReadiness";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import type { ComplianceStatus } from "@/lib/vendorCompliance";
import { formatCents, summarizeEarnings } from "@/lib/vendorEarnings";
import { summarizeUpcomingWork, upcomingCandidates, upcomingStateLabel, type UpcomingRow, type UpcomingSchedule, type UpcomingSchedules, type UpcomingState, type UpcomingWork } from "@/lib/vendorUpcomingWork";
import { summarizeRenewalNotice } from "@/lib/renewalNotice";
import { countVendorQueues, offerQueueNote, summarizeOffers, vendorQueueHref, vendorQueueKeys, vendorQueueLabel, waitingOnHomeowner, type VendorQueueKey } from "@/lib/vendorJobQueues";
import { buildAttention, listingPresentation, offerGuidance, offerVisibility, type AttentionItem } from "@/lib/vendorPortalStatus";
import { offerCoverage, serviceOfferRows, type CatalogServiceRef, type ServiceOfferPackage } from "@/lib/vendorServiceOffers";

// Vendor portal prototype (local review slice). The first screen answers three questions:
// what needs my attention, can homeowners see my listing, and what work do I have right now.
// Every figure is read from the same records as before; the queue counts now use the rules of
// Jobs & Requests (vendorJobQueues) so each tile matches the queue it opens.

type Contractor = {
  id: string;
  name: string;
  is_active: boolean | null;
  bio: string | null;
  location: string | null;
  services: string[] | null;
};

type ServiceRequest = UpcomingRow & { match_expires_at: string | null; created_at: string; vendor_completed_at?: string | null };

type OperationalMetrics = {
  accepted_opportunities: number | string;
  decided_opportunities: number | string;
  win_rate: number | string | null;
  median_response_minutes: number | string | null;
  response_sample_size: number | string;
};

type Mode = "loading" | "live" | "unlinked" | "error";

const UPCOMING_READ_LIMIT = 12;
const UPCOMING_SHOWN = 4;

const queueNote: Record<Exclude<VendorQueueKey, "offers">, string> = {
  active: "Accepted, scheduled or in progress",
  closed: "Completed, resolved or cancelled",
};

export default function VendorOverviewPage() {
  const { user } = useAuth();
  const [contractor, setContractor] = useState<Contractor | null>(null);
  const [requests, setRequests] = useState<ServiceRequest[]>([]);
  const [schedules, setSchedules] = useState<UpcomingSchedules>({});
  const [operationalMetrics, setOperationalMetrics] = useState<OperationalMetrics | null>(null);
  const [packages, setPackages] = useState<ServiceOfferPackage[]>([]);
  const [catalogServices, setCatalogServices] = useState<CatalogServiceRef[]>([]);
  const [mode, setMode] = useState<Mode>("loading");
  const [errorMessage, setErrorMessage] = useState("");
  const [listing, setListing] = useState<MyProviderListing | null>(null);
  const [listingUnavailable, setListingUnavailable] = useState(false);
  const [compliance, setCompliance] = useState<ComplianceStatus | null>(null);
  const [complianceUnavailable, setComplianceUnavailable] = useState(false);
  // The browser clock only decides whether an offer still reads as answerable; the server decides expiry.
  const [now, setNow] = useState(0);
  const renewal = useVendorRenewal();
  // One earnings read for the page: the Earnings card and Last 30 days show the same statements.
  const earningsState = useVendorEarnings();
  const setOverviewCoverage = renewal.setOverview;

  const loadOverview = useCallback(async () => {
    if (!user) return;
    setMode("loading");
    setErrorMessage("");

    try {
      const supabase = createClient();
      // Same first step as Jobs & Requests: stale offers are expired before the queues are read,
      // so a tile and the queue it opens start from the same records.
      const expiryResult = await supabase.rpc("expire_stale_matches");
      if (expiryResult.error) console.warn("Unable to expire stale offers", expiryResult.error.message);
      const contractorResult = await supabase
        .from("contractors")
        .select("id, name, is_active, bio, location, services")
        .eq("user_id", user.id)
        .maybeSingle();

      if (contractorResult.error) throw contractorResult.error;
      if (!contractorResult.data) {
        setContractor(null);
        setRequests([]);
        setOperationalMetrics(null);
        setMode("unlinked");
        return;
      }

      const contractorData = contractorResult.data as Contractor;
      // TRACE-104: the server decides public listing; a failed read is shown as unavailable
      // rather than guessed. TRACE-135: the same for the provider's own checklist.
      const [listingResult, complianceResult] = await Promise.all([
        supabase.rpc("r0_my_provider_listing"),
        supabase.rpc("vendor_own_compliance_status"),
      ]);
      setListing(listingResult.error ? null : (listingResult.data as MyProviderListing));
      setListingUnavailable(Boolean(listingResult.error));
      setCompliance(complianceResult.error ? null : (complianceResult.data as unknown as ComplianceStatus));
      setComplianceUnavailable(Boolean(complianceResult.error));

      const [requestsResult, operationalResult, packagesResult, catalogResult] = await Promise.all([
        supabase
          .from("service_requests")
          .select("id, status, matching_status, match_expires_at, created_at, service_type, scheduled_start_at, frequency, recurrence_parent_id, vendor_completed_at")
          .eq("contractor_id", contractorData.id)
          .order("created_at", { ascending: false }),
        supabase.rpc("get_vendor_operational_metrics", { _contractor_id: contractorData.id }).maybeSingle(),
        supabase
          .from("vendor_packages")
          .select("id, service_id, is_active, pricing_mode, needs_review, deposit_amount")
          .eq("contractor_id", contractorData.id),
        supabase.from("services_catalog").select("id, name").eq("is_active", true).order("name"),
      ]);

      if (requestsResult.error) throw requestsResult.error;
      if (packagesResult.error) throw packagesResult.error;
      if (catalogResult.error) throw catalogResult.error;

      const packageRows = (packagesResult.data ?? []) as Omit<ServiceOfferPackage, "tiers">[];
      const packageIds = packageRows.map((item) => item.id);
      const tiersResult = packageIds.length
        ? await supabase.from("package_tiers").select("package_id, price").in("package_id", packageIds)
        : { data: [] as Array<{ package_id: string; price: number }>, error: null };
      if (tiersResult.error) throw tiersResult.error;
      const tiers = (tiersResult.data ?? []) as Array<{ package_id: string; price: number }>;

      // TRACE-167: an open request for a different time is only in the per-job schedule readback.
      // A failed read is kept as null so the panel says it could not check, not "no proposal".
      const requestRows = (requestsResult.data ?? []) as ServiceRequest[];
      const scheduleReads = await Promise.all(upcomingCandidates(requestRows).slice(0, UPCOMING_READ_LIMIT).map(async (row) => {
        const read = await supabase.rpc("job_schedule", { _job_id: row.id });
        return [row.id, read.error ? null : (read.data as unknown as UpcomingSchedule)] as const;
      }));
      setSchedules(Object.fromEntries(scheduleReads));

      setContractor(contractorData);
      setRequests(requestRows);
      if (operationalResult.error) {
        console.warn("Vendor operational metrics are unavailable", operationalResult.error);
        setOperationalMetrics(null);
      } else {
        setOperationalMetrics(operationalResult.data as OperationalMetrics | null);
      }
      setPackages(packageRows.map((item) => ({
        ...item,
        deposit_amount: item.deposit_amount === null ? null : Number(item.deposit_amount),
        tiers: tiers.filter((tier) => tier.package_id === item.id).map((tier) => ({ price: Number(tier.price) })),
      })));
      setCatalogServices((catalogResult.data ?? []) as CatalogServiceRef[]);
      setNow(Date.now());
      setMode("live");
    } catch (error) {
      console.error("Unable to load vendor overview", error);
      setContractor(null);
      setRequests([]);
      setOperationalMetrics(null);
      setPackages([]);
      setCatalogServices([]);
      setErrorMessage(error instanceof Error ? error.message : "Your live vendor data could not be loaded.");
      setMode("error");
    }
  }, [user]);

  useEffect(() => {
    if (!user) return;
    // Refresh every input when the authenticated vendor changes.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void loadOverview();
  }, [loadOverview, user]);

  // TRACE-166: the page-level renewal notice stands down only while this page is showing the
  // same warning itself. In its error and no-business states it says so, and the notice returns.
  useEffect(() => {
    setOverviewCoverage(mode === "live" ? "covers" : mode === "loading" ? "unknown" : "cannot");
    return () => setOverviewCoverage("unknown");
  }, [mode, setOverviewCoverage]);

  const renewalSummary = useMemo(() => summarizeRenewalNotice(renewal.notice), [renewal.notice]);

  const model = useMemo(() => {
    if (!contractor) return null;
    const queues = countVendorQueues(requests);
    const offers = summarizeOffers(requests, now);
    const upcoming = summarizeUpcomingWork(requests, schedules, now);
    const presentation = listingPresentation(listing, listingUnavailable);
    const services = serviceOfferRows(contractor.services ?? [], catalogServices, packages, Boolean(presentation?.shareable));
    const offer = offerGuidance(offerCoverage(packages), offerVisibility(presentation));
    const attention = buildAttention({
      offers,
      waitingOnHomeowner: requests.filter(waitingOnHomeowner).length,
      listing: presentation,
      compliance,
      complianceUnavailable,
      renewal: renewalSummary,
      offer,
      servicesNeedingOffer: services.filter((service) => !service.isCovered).map((service) => service.label),
    });
    const linked = listing?.linked ? listing : null;
    // A renewal that is coming due is not an unfinished setup step: the document was submitted.
    const renewing = new Set((compliance?.items ?? []).filter((item) => item.state === "expiring").map((item) => `doc-${item.kind}`));
    const documentsOutstanding = attention.filter((item) => item.id.startsWith("doc-") && item.owner === "you" && !renewing.has(item.id)).length;
    const setup = [
      {
        id: "description", label: "Business name and description", href: "/vendor/profile",
        done: linked ? linked.has_name && linked.has_description : Boolean(contractor.name.trim() && contractor.bio?.trim()),
      },
      {
        id: "services", label: "A service from the Mercurius catalog", href: "/vendor/profile",
        done: linked ? linked.has_catalog_service : (contractor.services?.length ?? 0) > 0,
      },
      { id: "offer", label: "A fixed price or quote option for homeowners", href: "/vendor/packages", done: offer.done },
      {
        id: "documents", label: complianceUnavailable ? "Documents (status could not be checked)" : "Documents submitted", href: "/vendor/compliance",
        done: !complianceUnavailable && compliance !== null && documentsOutstanding === 0,
      },
    ];
    const completion = completionRateFromStatuses(requests.map((request) => request.status));
    return { queues, offers, upcoming, services, offer, presentation, attention, setup, completion };
  }, [catalogServices, compliance, complianceUnavailable, contractor, listing, listingUnavailable, now, packages, renewalSummary, requests, schedules]);

  if (mode === "loading") return <PageLoading />;
  if (mode === "unlinked") return <UnlinkedState />;
  if (mode === "error") return <ErrorState message={errorMessage} retry={() => void loadOverview()} />;
  if (!contractor || !model) return null;

  const { queues, offers, upcoming, services, offer, presentation, attention, setup, completion } = model;
  const mine = attention.filter((item) => item.owner === "you");
  const waiting = attention.filter((item) => item.owner !== "you");
  const [primary, ...secondary] = mine;
  const setupDone = setup.filter((step) => step.done);
  const setupOpen = setup.filter((step) => !step.done);
  const covered = services.filter((service) => service.isCovered).length;

  return (
    <div className="mx-auto w-full max-w-6xl space-y-8 px-4 py-6 sm:space-y-10 sm:px-6 sm:py-8 md:px-8">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <p className="mb-2 text-xs font-semibold uppercase tracking-[0.2em] text-sage-dark">Vendor overview</p>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <h1 className="break-words font-heading text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">{contractor.name}</h1>
            {presentation && <StatusPill tone={presentation.tone} className="text-sm">{presentation.label}</StatusPill>}
          </div>
          {contractor.location && <p className="mt-2 text-sm text-muted-foreground">{contractor.location}</p>}
        </div>
        {presentation?.shareable && presentation.action && (
          <Link href={presentation.action.href} className={cn(buttonVariants({ variant: "outline" }), "hidden shrink-0 sm:inline-flex")}>
            <ExternalLink />View public profile
          </Link>
        )}
      </header>

      <VendorPasswordNudge />

      {/* 1. What needs my attention? */}
      <section aria-labelledby="needs-attention" className="rounded-2xl border border-accent-border bg-accent-subtle px-4 pb-1 pt-4 shadow-sm sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="needs-attention" className="font-heading text-xl font-semibold tracking-tight text-foreground sm:text-2xl">Needs attention</h2>
          <StatusPill tone={mine.length ? "warning" : "success"}>
            {mine.length ? `${mine.length} for you` : "Nothing for you right now"}
          </StatusPill>
        </div>

        {primary ? (
          <div className={cn("mt-3 flex flex-col gap-3 rounded-xl bg-card p-4 ring-1 sm:mt-4 sm:flex-row sm:items-center sm:justify-between sm:gap-4 sm:p-5", primary.tone === "danger" ? "ring-status-danger" : "ring-accent-border")}>
            <div className="min-w-0">
              <p className={cn("text-base font-semibold leading-snug sm:text-lg", primary.tone === "danger" ? "text-status-danger" : "text-foreground")}>{primary.title}</p>
              <AttentionLines item={primary} />
              <p className="mt-1 max-w-2xl text-sm leading-6 text-foreground/75">{primary.detail}</p>
            </div>
            {primary.action && (
              <div className="flex shrink-0 flex-col items-stretch gap-1 sm:items-end">
                <Link href={primary.action.href} className={cn(buttonVariants({ variant: "commitment", size: "lg" }), "min-h-12 w-full px-5 text-base sm:w-auto")}>
                  {primary.action.label}<ArrowRight />
                </Link>
                {primary.secondaryAction && <QuietLink action={primary.secondaryAction} className="justify-center sm:justify-end" />}
              </div>
            )}
          </div>
        ) : (
          <p className="mt-2 max-w-2xl text-sm leading-6 text-foreground/80">
            {waiting.length
              ? "You have no open steps. The items below are with someone else."
              : "You’re caught up. New offers and document requests appear here first."}
          </p>
        )}

        {(secondary.length > 0 || waiting.length > 0) && (
          <ul className="mt-1 divide-y divide-accent-border sm:mt-2" aria-label="More items">
            {[...secondary, ...waiting].map((item) => <AttentionRow key={item.id} item={item} />)}
          </ul>
        )}
      </section>

      {/* 3. What work do I have right now? */}
      <section aria-labelledby="work-now">
        <SectionHeading id="work-now" title="Work right now" description="Each tile opens its queue in Jobs & Requests and counts the same records." />
        <div className="grid gap-4 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
        <div>
        <div className="grid grid-cols-3 gap-2.5 sm:gap-4 lg:grid-cols-1 lg:gap-3">
          {vendorQueueKeys.map((key) => (
            <Link
              key={key}
              href={vendorQueueHref(key)}
              aria-label={`${vendorQueueLabel[key]}: ${queues[key]}. ${key === "offers" ? offerQueueNote(offers) : queueNote[key]}. Open queue.`}
              className={cn(
                "group flex min-h-24 flex-col justify-between rounded-2xl border bg-card p-3 transition-colors hover:border-accent-border hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-focus-ring sm:p-5 lg:min-h-0 lg:grid lg:grid-cols-[3.5rem_minmax(0,1fr)] lg:items-center lg:gap-x-4 lg:px-5 lg:py-4",
                key === "offers" && offers.respondable > 0 ? "border-accent-border" : "border-border",
              )}
            >
              <span className="flex items-start justify-between gap-1 text-[13px] font-medium leading-5 text-foreground sm:text-sm lg:col-start-2 lg:row-start-1">
                {vendorQueueLabel[key]}
                <ArrowRight className="mt-0.5 hidden h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 sm:block" aria-hidden="true" />
              </span>
              <span className="mt-2 block text-3xl font-semibold tabular-nums tracking-tight text-foreground sm:text-4xl lg:col-start-1 lg:row-span-2 lg:row-start-1 lg:mt-0">{queues[key]}</span>
              <span className="mt-1 hidden text-xs leading-5 text-muted-foreground sm:block lg:col-start-2 lg:row-start-2 lg:mt-0">{key === "offers" ? offerQueueNote(offers) : queueNote[key]}</span>
            </Link>
          ))}
        </div>
        {/* On a phone the tiles show only the number, so what the Offers count is made of is said here. */}
        {offers.queue > 0 && offers.respondable !== offers.queue && (
          <p className="mt-2 text-xs leading-5 text-muted-foreground sm:hidden">Offers: {offerQueueNote(offers)}.</p>
        )}
        </div>
        <UpcomingWorkPanel work={upcoming} />
        </div>
      </section>

      {/* TRACE-169: what happened in the last 30 days, each number linked to its records. */}
      <VendorLast30Days contractorId={contractor.id} requests={requests} now={now} earnings={earningsState.earnings} earningsError={earningsState.error} />

      {/* 2. Can homeowners see my listing? Three separate facts. */}
      <section aria-labelledby="account-status">
        <SectionHeading id="account-status" title="Listing and access" description="Setup, public visibility and booking are separate. One does not imply another." />
        <div className="grid gap-3 md:grid-cols-3 md:gap-4">
          <Fact icon={CheckCircle2} label="Setup" value={`${setupDone.length} of ${setup.length} complete`} tone={setupOpen.length ? "warning" : "success"}>
            {setupOpen.length > 0 && (
              <ul className="mt-2 space-y-1" aria-label="Setup steps to finish">
                {setupOpen.map((step) => (
                  <li key={step.id} className="flex items-start gap-2 text-sm text-foreground">
                    <Circle className="mt-1 h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
                    <Link href={step.href} className="underline decoration-border-strong underline-offset-4 hover:decoration-foreground">{step.label}</Link>
                  </li>
                ))}
              </ul>
            )}
            {setupDone.length > 0 && (
              <details className="group mt-2 text-sm">
                <summary className="flex min-h-11 cursor-pointer items-center gap-1 font-medium text-sage-dark marker:content-none [&::-webkit-details-marker]:hidden">
                  <span className="group-open:hidden">Show {setupDone.length} completed {setupDone.length === 1 ? "step" : "steps"}</span>
                  <span className="hidden group-open:inline">Hide completed steps</span>
                </summary>
                <ul className="space-y-1.5 pb-1">
                  {setupDone.map((step) => (
                    <li key={step.id} className="flex items-start gap-2 text-muted-foreground">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-status-success" aria-hidden="true" />
                      <span>{step.label}<span className="sr-only"> — complete</span></span>
                    </li>
                  ))}
                </ul>
              </details>
            )}
            <p className="mt-1 text-xs leading-5 text-muted-foreground">Setup is your part. It does not approve or list your business.</p>
          </Fact>

          <Fact icon={Store} label="Public listing" value={presentation?.label ?? "No business linked"} tone={presentation?.tone ?? "neutral"}>
            {presentation && (
              <>
                <p className="mt-2 text-sm leading-6 text-foreground/80">{presentation.heading}. {presentation.description}</p>
                {presentation.owner && presentation.owner !== "you" && <OwnerChip owner={presentation.owner} className="mt-2" />}
                {presentation.state === "unavailable" && <Button variant="outline" size="sm" className="mt-2" onClick={() => void loadOverview()}><RefreshCw />Check again</Button>}
                {presentation.shareable && presentation.action && (
                  <Link href={presentation.action.href} className="mt-1 inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-sage-dark hover:underline sm:hidden">
                    View public profile<ExternalLink className="h-4 w-4" aria-hidden="true" />
                  </Link>
                )}
              </>
            )}
          </Fact>

          {/* TRACE-104: the public-booking disclosure stays on the page as a labelled landmark. */}
          <Fact as="aside" labelledBy={PUBLIC_BOOKING_OPEN ? undefined : "booking-disclosure"} icon={LockKeyhole} label="Marketplace booking" value={PUBLIC_BOOKING_OPEN ? "Open to homeowners" : "By invitation"} tone="info">
            {PUBLIC_BOOKING_OPEN ? (
              <p className="mt-2 text-sm leading-6 text-foreground/80">Homeowners in your service area can request your published services.</p>
            ) : (
              <>
                <p id="booking-disclosure" className="mt-2 text-sm font-medium leading-6 text-foreground">Homeowner booking has not opened to the public yet</p>
                <p className="text-sm leading-6 text-foreground/80">Only homeowners Mercurius invites can book, so offers are rare and may not arrive at all.</p>
              </>
            )}
          </Fact>
        </div>
      </section>

      {/* Supporting information, in quieter cards. */}
      <section aria-labelledby="your-account">
        <SectionHeading id="your-account" title="Your account" />
        <div className="grid gap-4 lg:grid-cols-3">
          <div className="lg:col-span-2 [&>*]:h-full">
            <VendorDocumentsCard status={compliance} unavailable={complianceUnavailable} />
          </div>
          <EarningsCard state={earningsState} />
          <QuietCard aria-labelledby="overview-profile" className="lg:col-span-3">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between lg:gap-8">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 id="overview-profile" className="font-heading text-base font-semibold">Business profile</h3>
                  {presentation && <StatusPill tone={presentation.tone}>{presentation.label}</StatusPill>}
                </div>
                <p className="mt-2 text-sm leading-6 text-muted-foreground"><span className="font-medium text-foreground">{offer.title}.</span> {offer.detail}</p>
                {services.length > 0 && (
                  <p className="mt-1 text-sm text-foreground">
                    <span className="font-semibold tabular-nums">{covered} of {services.length}</span> listed {services.length === 1 ? "service has" : "services have"} {presentation?.shareable ? "an offer homeowners can use" : "a saved offer"}.
                  </p>
                )}
              </div>
              <div className="flex shrink-0 flex-col sm:flex-row sm:gap-6 lg:flex-col lg:gap-0">
                <Link href="/vendor/profile" className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-sage-dark hover:underline">
                  Open business profile<ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                <Link href="/vendor/packages" className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-sage-dark hover:underline">
                  {offer.cta}<ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>
            </div>
          </QuietCard>
        </div>
      </section>

      <TrackRecord metrics={operationalMetrics} completion={completion} />
    </div>
  );
}

function AttentionLines({ item }: { item: AttentionItem }) {
  if (!item.lines?.length) return null;
  return (
    <ul className="mt-1 space-y-0.5 text-sm text-foreground">
      {item.lines.map((line) => <li key={line.key} className="break-words"><span className="font-medium">{line.label}</span>{" · "}{line.text}</li>)}
    </ul>
  );
}

const upcomingTone: Record<UpcomingState, string> = {
  confirmed: "border-status-success bg-status-success-bg text-status-success",
  proposed: "border-status-warning bg-status-warning-bg text-status-warning",
  unscheduled: "border-border bg-muted text-foreground",
};

// TRACE-167 (prototype): a confirmed appointment, a proposed time and work without a date are
// three different facts and are never merged. No homeowner name or address is shown here.
function UpcomingWorkPanel({ work }: { work: UpcomingWork }) {
  const shown = work.items.slice(0, UPCOMING_SHOWN);
  const more = work.items.length - shown.length;
  const summary = (["confirmed", "proposed", "unscheduled"] as const)
    .filter((state) => work.counts[state] > 0)
    .map((state) => `${work.counts[state]} ${upcomingStateLabel[state].toLowerCase()}`)
    .join(" · ");
  return (
    <section aria-labelledby="upcoming-work" className="rounded-2xl border border-border bg-card p-4 sm:p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <h3 id="upcoming-work" className="font-heading text-base font-semibold">Upcoming work</h3>
        {summary && <p className="text-xs text-muted-foreground">{summary}</p>}
      </div>
      {work.items.length === 0 ? (
        <p className="mt-3 text-sm leading-6 text-muted-foreground">
          No accepted work is waiting to start. Visits appear here after you accept an offer. Times are shown in Eastern Time.
        </p>
      ) : (
        <>
          <ul className="mt-2 divide-y divide-border" aria-label="Accepted work that has not started">
            {shown.map((item) => (
              <li key={item.id} className="py-2.5">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span className={cn("rounded-full border px-2 py-0.5 text-xs font-medium", upcomingTone[item.state])}>{upcomingStateLabel[item.state]}</span>
                  <span className="text-sm font-medium text-foreground">{item.when ?? (item.state === "proposed" ? "Waiting for the homeowner" : "No time yet")}</span>
                </div>
                <p className="mt-1 text-sm text-foreground">
                  {item.service}{item.recurringVisit && <span className="text-muted-foreground"> · recurring visit</span>}
                </p>
                <p className="text-xs leading-5 text-muted-foreground">{item.detail}</p>
              </li>
            ))}
          </ul>
          <p className="mt-1 text-xs leading-5 text-muted-foreground">
            {more > 0 ? `${more} more in Active jobs. ` : ""}Times are Eastern Time.
            {work.unchecked > 0 ? ` Proposed times couldn’t be checked for ${work.unchecked} ${work.unchecked === 1 ? "job" : "jobs"}.` : ""}
          </p>
        </>
      )}
      {work.items.length > 0 && <QuietLink action={{ label: "Open active jobs", href: vendorQueueHref("active") }} />}
    </section>
  );
}

function QuietLink({ action, className }: { action: { label: string; href: string }; className?: string }) {
  return (
    <Link href={action.href} className={cn("inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-sage-dark hover:underline", className)}>
      {action.label}<ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
    </Link>
  );
}

// Every row after the first is deliberately quiet: text and a link, so the page keeps one
// dominant action. The link still has a 44 px touch target.
function AttentionRow({ item }: { item: AttentionItem }) {
  return (
    <li className="flex flex-col py-2.5 sm:flex-row sm:items-center sm:justify-between sm:gap-4 sm:py-3">
      <div className="min-w-0">
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-semibold text-foreground">
          {item.title}
          {item.owner !== "you" && <OwnerChip owner={item.owner} />}
        </p>
        <AttentionLines item={item} />
        <p className="mt-0.5 max-w-2xl text-sm leading-6 text-foreground/75">{item.detail}</p>
      </div>
      <div className="flex shrink-0 flex-wrap gap-x-5 sm:flex-col sm:items-end">
        {item.action && <QuietLink action={item.action} />}
        {item.secondaryAction && <QuietLink action={item.secondaryAction} />}
      </div>
    </li>
  );
}

const factTone = {
  success: "text-status-success",
  info: "text-status-info",
  warning: "text-status-warning",
  danger: "text-status-danger",
  neutral: "text-muted-foreground",
} as const;

function Fact({ as: Tag = "div", labelledBy, icon: Icon, label, value, tone, children }: { as?: "div" | "aside"; labelledBy?: string; icon: ComponentType<{ className?: string }>; label: string; value: string; tone: keyof typeof factTone; children?: ReactNode }) {
  return (
    <Tag aria-labelledby={labelledBy} className="rounded-2xl border border-border bg-card p-4 sm:p-5">
      <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">{label}</p>
      <p className="mt-1.5 flex items-center gap-2 text-lg font-semibold tracking-tight text-foreground">
        <Icon className={cn("h-5 w-5 shrink-0", factTone[tone])} aria-hidden="true" />{value}
      </p>
      {children}
    </Tag>
  );
}

function EarningsCard({ state }: { state: ReturnType<typeof useVendorEarnings> }) {
  const { earnings, error, loading, load } = state;
  const summary = earnings ? summarizeEarnings(earnings.totals) : null;
  const tiles = summary ? [
    ["Paid to you", summary.paid], ["Eligible", summary.eligible], ["On the way", summary.onTheWay], ["On hold", summary.held],
  ] as const : [];

  return (
    <QuietCard aria-labelledby="overview-earnings">
      <h3 id="overview-earnings" className="font-heading text-base font-semibold">Earnings</h3>
      <p className="mt-1 text-sm text-muted-foreground">From payments Mercurius has collected for your jobs.</p>
      <div className="mt-4">
        {!earnings || !summary ? (
          error && !loading ? (
            <div className="space-y-3">
              <p role="alert" className="text-sm text-foreground">Your earnings could not be loaded. No amount is estimated.</p>
              <Button variant="outline" size="sm" onClick={() => void load()}><RefreshCw />Try again</Button>
            </div>
          ) : <p role="status" className="text-sm text-muted-foreground">Loading your earnings…</p>
        ) : earnings.jobs.length === 0 ? (
          <p className="text-sm leading-6 text-muted-foreground">No payouts yet. Jobs appear here once a homeowner pays for work assigned to you.</p>
        ) : (
          <>
            <dl className="grid grid-cols-2 gap-2.5">
              {tiles.map(([label, amount]) => (
                <div key={label} className="rounded-xl bg-muted/50 p-3">
                  <dt className="text-xs font-medium text-muted-foreground">{label}</dt>
                  <dd className="mt-1 text-lg font-semibold tabular-nums tracking-tight text-foreground">{formatCents(amount)}</dd>
                </div>
              ))}
            </dl>
            {summary.attention > 0 && (
              <p className="mt-3 rounded-lg border border-status-danger bg-status-danger-bg p-3 text-sm text-status-danger">
                {summary.attention} {summary.attention === 1 ? "transfer was" : "transfers were"} not paid or returned. See your earnings for details.
              </p>
            )}
          </>
        )}
      </div>
      <p className="mt-3 text-xs leading-5 text-muted-foreground">Weekly direct deposit. No vendor subscriptions during soft launch. Mercurius charges {STANDARD_COMMISSION_LABEL} commission on completed jobs.</p>
      <Link href="/vendor/earnings" className="mt-auto inline-flex min-h-11 items-center gap-1.5 pt-2 text-sm font-semibold text-sage-dark hover:underline">
        View earnings<ArrowRight className="h-4 w-4" aria-hidden="true" />
      </Link>
    </QuietCard>
  );
}

function TrackRecord({ metrics, completion }: { metrics: OperationalMetrics | null; completion: ReturnType<typeof completionRateFromStatuses> }) {
  const winRate = safeNullableNumber(metrics?.win_rate);
  const decided = safeCount(metrics?.decided_opportunities);
  const accepted = safeCount(metrics?.accepted_opportunities);
  const median = safeNullableNumber(metrics?.median_response_minutes);
  const sample = safeCount(metrics?.response_sample_size);
  const rows = [
    {
      label: "Completion rate", value: completion.completionRate === null ? "—" : `${completion.completionRate}%`,
      note: completion.completionRate === null ? "No job history yet" : `${completion.completedJobs} of ${completion.actionableJobs} accepted ${completion.actionableJobs === 1 ? "request" : "requests"} completed`,
    },
    {
      label: "Offers accepted", value: winRate === null ? "—" : `${winRate}%`,
      note: !metrics ? "History unavailable; no rate is estimated" : decided === 0 ? "No decided offers yet" : `${accepted} of ${decided} decided ${decided === 1 ? "offer" : "offers"}`,
    },
    {
      label: "Median response", value: median === null ? "—" : formatResponseDuration(median),
      note: !metrics ? "History unavailable; no time is estimated" : sample === 0 ? "No measurable responses yet" : `From ${sample} measurable ${sample === 1 ? "record" : "records"}`,
    },
  ];
  return (
    <section aria-labelledby="track-record" className="border-t border-border pt-6">
      <SectionHeading id="track-record" title="Track record" description="All time, from your recorded Mercurius request history. Nothing here is estimated." />
      <dl className="grid gap-x-8 gap-y-4 sm:grid-cols-3">
        {rows.map((row) => (
          <div key={row.label}>
            <dt className="text-sm text-muted-foreground">{row.label}</dt>
            <dd className="mt-0.5 text-2xl font-semibold tabular-nums tracking-tight text-foreground">{row.value}</dd>
            <dd className="text-xs leading-5 text-muted-foreground">{row.note}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

function safeCount(value: unknown) {
  const count = Number(value);
  return Number.isFinite(count) && count >= 0 ? Math.floor(count) : 0;
}

function safeNullableNumber(value: unknown) {
  if (value === null || value === undefined) return null;
  const number = Number(value);
  return Number.isFinite(number) && number >= 0 ? Math.round(number) : null;
}

function formatResponseDuration(minutes: number) {
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  const remainder = minutes % 60;
  if (hours < 24) return remainder ? `${hours}h ${remainder}m` : `${hours}h`;
  const days = Math.floor(hours / 24);
  const remainingHours = hours % 24;
  return remainingHours ? `${days}d ${remainingHours}h` : `${days}d`;
}

function PageLoading() {
  return <div className="flex min-h-[60vh] items-center justify-center"><Loader2 className="mr-3 h-6 w-6 animate-spin text-accent" /><span className="text-muted-foreground">Loading your vendor overview...</span></div>;
}

function UnlinkedState() {
  return <PortalState icon={UserRound} title="No contractor profile linked" description="Your vendor account has access, but no contractor record is linked to it yet. Contact Mercurius onboarding so your approved business can be connected." />;
}

function ErrorState({ message, retry }: { message: string; retry: () => void }) {
  return (
    <PortalState icon={AlertCircle} title="We couldn’t load your overview" description={`No preview figures have been substituted. ${message || "Please try again."}`}>
      <Button variant="outline" onClick={retry}><RefreshCw />Try again</Button>
    </PortalState>
  );
}

function PortalState({ icon: Icon, title, description, children }: { icon: ComponentType<{ className?: string }>; title: string; description: string; children?: ReactNode }) {
  return (
    <div className="mx-auto max-w-lg px-6 py-20 text-center">
      <span className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-muted"><Icon className="h-7 w-7 text-muted-foreground" /></span>
      <h1 className="font-heading text-xl font-semibold">{title}</h1>
      <p className="mt-2 text-sm leading-6 text-muted-foreground">{description}</p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">{children}<Link href="/contact" className={buttonVariants({ variant: "outline" })}>Contact Mercurius</Link></div>
    </div>
  );
}
