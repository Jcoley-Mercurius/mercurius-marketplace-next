"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, BarChart3, Camera, Copy, Eye, ExternalLink, MapPin, PenLine, RefreshCw, Share2 } from "lucide-react";
import { toast } from "sonner";
import { Button, buttonVariants } from "@/components/ui/button";
import type { GalleryPhoto } from "@/lib/providerProfile/photoServices";
import type { MyProviderListing } from "@/lib/recruitingReadiness";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import { listingPresentation, offerGuidance, offerVisibility, type ListingPresentation } from "@/lib/vendorPortalStatus";
import { vendorCoverageReadback } from "@/lib/vendorServiceAreas";
import { offerCoverage, serviceOfferRows, type CatalogServiceRef, type ServiceOfferPackage, type ServiceOfferRow } from "@/lib/vendorServiceOffers";
import { OwnerChip, PrototypeTag, QuietCard, StatusPill, type PillTone } from "./PortalPrimitives";

// Vendor portal prototype: the Profile's listing status, per-service offers, homeowner preview,
// sharing and sample performance. Offers and coverage are read-only here; pricing is edited in
// Pricing & Packages and the service area is set by Mercurius, exactly as today.

type Coverage = ReturnType<typeof vendorCoverageReadback>;

export type ProfileContext = {
  loading: boolean;
  presentation: ListingPresentation | null;
  packages: ServiceOfferPackage[] | null;
  catalog: CatalogServiceRef[];
  coverage: Coverage | null;
  reload: () => void;
};

/** Listing, offers and coverage for the vendor's own profile. A failed read stays "unavailable". */
export function useVendorProfileContext(contractorId: string | null): ProfileContext {
  const [state, setState] = useState<Omit<ProfileContext, "reload">>({ loading: true, presentation: null, packages: null, catalog: [], coverage: null });

  const load = useCallback(async () => {
    if (!contractorId) return;
    const supabase = createClient();
    const [listingResult, packagesResult, catalogResult, zipResult, areaResult] = await Promise.all([
      supabase.rpc("r0_my_provider_listing"),
      supabase.from("vendor_packages").select("id, service_id, is_active, pricing_mode, needs_review, deposit_amount, name, description").eq("contractor_id", contractorId),
      supabase.from("services_catalog").select("id, name").eq("is_active", true).order("name"),
      supabase.from("contractor_service_zips").select("zip_code").eq("contractor_id", contractorId),
      supabase.from("coverage_areas").select("zip_code, city").eq("is_active", true),
    ]);
    let packages: ServiceOfferPackage[] | null = null;
    if (!packagesResult.error) {
      const rows = (packagesResult.data ?? []) as Omit<ServiceOfferPackage, "tiers">[];
      const ids = rows.map((row) => row.id);
      const tiersResult = ids.length
        ? await supabase.from("package_tiers").select("package_id, price").in("package_id", ids)
        : { data: [] as Array<{ package_id: string; price: number }>, error: null };
      if (!tiersResult.error) {
        const tiers = (tiersResult.data ?? []) as Array<{ package_id: string; price: number }>;
        packages = rows.map((row) => ({
          ...row,
          deposit_amount: row.deposit_amount === null ? null : Number(row.deposit_amount),
          tiers: tiers.filter((tier) => tier.package_id === row.id).map((tier) => ({ price: Number(tier.price) })),
        }));
      }
    }
    setState({
      loading: false,
      presentation: listingPresentation(listingResult.error ? null : (listingResult.data as MyProviderListing), Boolean(listingResult.error)),
      packages,
      catalog: catalogResult.error ? [] : ((catalogResult.data ?? []) as CatalogServiceRef[]),
      coverage: zipResult.error || areaResult.error ? null : vendorCoverageReadback(
        ((zipResult.data ?? []) as { zip_code: string }[]).map((row) => row.zip_code),
        (areaResult.data ?? []) as { zip_code: string; city: string }[],
      ),
    });
  }, [contractorId]);

  useEffect(() => {
    const timer = window.setTimeout(() => { void load(); }, 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  return { ...state, reload: () => { void load(); } };
}

export function profileServiceRows(services: readonly string[], context: ProfileContext) {
  return serviceOfferRows(services, context.catalog, context.packages ?? [], Boolean(context.presentation?.shareable));
}

function coverageLine(coverage: Coverage | null) {
  if (!coverage) return "Service area unavailable";
  if (coverage.covered.length === 0) return "No service ZIP codes on file";
  const zips = coverage.covered.reduce((total, area) => total + area.zips.length, 0);
  return `${coverage.covered.map((area) => area.city).join(", ")} · ${zips} ZIP ${zips === 1 ? "code" : "codes"}`;
}

const photosFor = (photos: readonly GalleryPhoto[], row: ServiceOfferRow) =>
  row.serviceId ? photos.filter((photo) => photo.service_ids.includes(row.serviceId as string)) : [];

/** Confirmed listing status and the next step, shown directly under the business name. */
export function ListingStatusCard({ context, onPreview }: { context: ProfileContext; onPreview: () => void }) {
  const { presentation, packages } = context;
  if (context.loading) return <p role="status" className="rounded-2xl border border-border bg-card p-5 text-sm text-muted-foreground">Checking your listing status…</p>;
  if (!presentation) return null;
  const offer = packages ? offerGuidance(offerCoverage(packages), offerVisibility(presentation)) : null;
  const tone = { success: "border-status-success bg-status-success-bg", info: "border-status-info bg-status-info-bg", warning: "border-status-warning bg-status-warning-bg", neutral: "border-border-strong bg-muted" }[presentation.tone];

  return (
    <section aria-labelledby="profile-listing-status" className={cn("rounded-2xl border p-4 sm:p-5", tone)}>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h2 id="profile-listing-status" className="font-heading text-lg font-semibold tracking-tight text-foreground">{presentation.heading}</h2>
          <p className="mt-1 max-w-2xl text-sm leading-6 text-foreground/80">{presentation.description}</p>
          {presentation.owner && presentation.owner !== "you" && <OwnerChip owner={presentation.owner} className="mt-2" />}
        </div>
        <div className="flex shrink-0 flex-col gap-2 sm:flex-row">
          {presentation.state === "unavailable"
            ? <Button variant="outline" className="bg-card" onClick={context.reload}><RefreshCw />Check again</Button>
            : presentation.owner === "you" && presentation.action
              ? <Link href={presentation.action.href} className={buttonVariants({ variant: "commitment" })}>{presentation.action.label}<ArrowRight /></Link>
              : presentation.action && <Link href={presentation.action.href} className={cn(buttonVariants({ variant: "outline" }), "bg-card")}>{presentation.action.label}{presentation.shareable && <ExternalLink />}</Link>}
          <Button variant="outline" className="bg-card lg:hidden" onClick={onPreview}><Eye />Preview homeowner view</Button>
        </div>
      </div>
      {offer && (offer.kind !== "fixed" || !presentation.shareable) && (
        <p className="mt-3 border-t border-foreground/10 pt-3 text-sm leading-6 text-foreground/80">
          <span className="font-semibold text-foreground">{offer.title}.</span> {offer.detail}
        </p>
      )}
    </section>
  );
}

const offerPill: Record<ServiceOfferRow["state"], { label: string; tone: PillTone }> = {
  fixed: { label: "Fixed price", tone: "success" },
  quote: { label: "Quote only", tone: "info" },
  in_review: { label: "Price in review", tone: "warning" },
  none: { label: "No offer yet", tone: "neutral" },
};

/** One row per service: offer or quote terms, coverage and project proof, tied to the preview. */
export function ServicesOffersCard({ rows, selected, onSelect, photos, context }: {
  rows: ServiceOfferRow[]; selected: string | null; onSelect: (key: string) => void; photos: readonly GalleryPhoto[]; context: ProfileContext;
}) {
  return (
    <section aria-labelledby="profile-services" className="rounded-2xl border border-border bg-card p-4 sm:p-6">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 id="profile-services" className="font-heading text-lg font-semibold tracking-tight">Services &amp; offers</h2>
          <p className="mt-1 text-sm text-muted-foreground">Select a service to see it in the homeowner preview.</p>
        </div>
        <Link href="/vendor/packages" className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-sage-dark hover:underline">Pricing &amp; Packages<ArrowRight className="h-4 w-4" aria-hidden="true" /></Link>
      </div>
      {context.packages === null && !context.loading && (
        <p role="alert" className="mt-3 rounded-lg border border-status-warning bg-status-warning-bg p-3 text-sm text-status-warning">Your offers could not be loaded, so no offer is shown for any service. <button type="button" className="font-semibold underline underline-offset-4" onClick={context.reload}>Try again</button></p>
      )}
      {rows.length === 0 ? (
        <p className="mt-4 text-sm text-muted-foreground">No services yet. Add the services you offer under “Essentials for your listing” below.</p>
      ) : (
        <ul className="mt-4 space-y-3" aria-label="Your services">
          {rows.map((row) => {
            const proof = photosFor(photos, row);
            const active = row.key === selected;
            const pill = context.packages === null ? { label: "Offer unavailable", tone: "neutral" as const } : offerPill[row.state];
            return (
              <li key={row.key} className={cn("rounded-xl border transition-colors", active ? "border-accent-border bg-accent-subtle" : "border-border bg-background")}>
                <button
                  type="button"
                  aria-pressed={active}
                  onClick={() => onSelect(row.key)}
                  className="block w-full rounded-t-xl px-4 pb-2 pt-4 text-left focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-focus-ring"
                >
                  <span className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                    <span className="text-base font-semibold text-foreground">{row.label}</span>
                    <StatusPill tone={pill.tone}>{pill.label}</StatusPill>
                    {active && <span className="text-xs font-medium text-sage-dark">Shown in preview</span>}
                  </span>
                  {context.packages !== null && <span className="mt-1.5 block text-sm font-medium text-foreground">{row.terms}</span>}
                  {context.packages !== null && <span className="mt-0.5 block text-sm leading-6 text-foreground/75">{row.guidance}</span>}
                </button>
                <ul className="grid gap-x-6 gap-y-1.5 px-4 text-sm sm:grid-cols-2">
                  <li className="flex items-start gap-2 text-foreground/80">
                    <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                    <span><span className="sr-only">Coverage: </span>{coverageLine(context.coverage)}</span>
                  </li>
                  <li className="flex items-start gap-2 text-foreground/80">
                    <Camera className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                    <span><span className="sr-only">Project proof: </span>
                      {proof.length ? `${proof.length} project ${proof.length === 1 ? "photo" : "photos"}${proof[0].caption ? ` · ${proof[0].caption}` : ""}` : "No project photos for this service"}
                    </span>
                  </li>
                </ul>
                <div className="flex flex-col gap-2 p-4 pt-3 sm:flex-row">
                  <Link href="/vendor/packages" aria-label={`Edit ${row.label} offer`} className={cn(buttonVariants({ variant: "outline", size: "sm" }), "bg-card")}>
                    <PenLine />{row.state === "none" ? "Add offer" : row.state === "quote" ? "Edit quote option" : "Edit offer"}
                  </Link>
                  <a href="#profile-media" aria-label={`${proof.length ? "Manage" : "Add"} project proof for ${row.label}`} className={buttonVariants({ variant: "ghost", size: "sm" })}>
                    <Camera />{proof.length ? "Manage project proof" : "Add project proof"}
                  </a>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      <p className="mt-3 text-xs leading-5 text-muted-foreground">One service area applies to every service. Mercurius sets it during review.</p>
    </section>
  );
}

export type PreviewBusiness = { name: string; location: string | null; bio: string | null };

/**
 * What a homeowner would see for the selected service. "Private draft" follows the form on this
 * page, including unsaved edits. "Last saved preview" shows the fields as last saved; it is this
 * page's rendering of them, not the homeowner page itself, and is offered only when the server
 * confirmed the listing is public.
 */
export function HomeownerPreview({ draft, published, rows, selected, onSelect, photos, context, idPrefix }: {
  draft: PreviewBusiness; published: PreviewBusiness; rows: ServiceOfferRow[]; selected: string | null; onSelect: (key: string) => void;
  photos: readonly GalleryPhoto[]; context: ProfileContext; idPrefix: string;
}) {
  const listed = Boolean(context.presentation?.shareable);
  const [mode, setMode] = useState<"draft" | "published">("draft");
  const showing = listed && mode === "published" ? "published" : "draft";
  const business = showing === "published" ? published : draft;
  const row = rows.find((item) => item.key === selected) ?? rows[0] ?? null;
  const proof = row ? photosFor(photos, row) : [];

  return (
    <section aria-labelledby={`${idPrefix}-heading`} className="rounded-2xl border border-accent-border bg-accent-subtle p-3 sm:p-4">
      <div className="flex flex-wrap items-center justify-between gap-2 px-1 pb-3">
        <h2 id={`${idPrefix}-heading`} className="font-heading text-base font-semibold tracking-tight">Homeowner preview</h2>
        <StatusPill tone={showing === "published" ? "success" : "neutral"}>{showing === "published" ? "Last saved preview" : "Private draft · only you see this"}</StatusPill>
      </div>
      {listed && (
        <div role="group" aria-label="Preview version" className="mb-3 grid grid-cols-2 gap-1 rounded-lg bg-card p-1 ring-1 ring-border">
          {(["draft", "published"] as const).map((value) => (
            <button key={value} type="button" aria-pressed={showing === value} onClick={() => setMode(value)}
              className={cn("min-h-11 rounded-md px-2 text-sm font-medium focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-focus-ring", showing === value ? "bg-accent-soft text-commitment" : "text-muted-foreground hover:text-foreground")}>
              {value === "draft" ? "Your draft" : "Last saved"}
            </button>
          ))}
        </div>
      )}
      <div className="overflow-hidden rounded-xl bg-card ring-1 ring-border">
        <div className="bg-commitment px-4 py-4 text-commitment-foreground">
          <p className="break-words text-lg font-semibold leading-snug">{business.name.trim() || "Your business name"}</p>
          <p className="mt-0.5 text-sm opacity-85">{business.location?.trim() || "Location not set"}</p>
        </div>
        <div className="space-y-4 p-4">
          {business.bio?.trim() && <p className="line-clamp-3 text-sm leading-6 text-foreground/80">{business.bio}</p>}
          {rows.length > 0 && row ? (
            <>
              <label className="block text-sm font-medium text-foreground" htmlFor={`${idPrefix}-service`}>
                Service
                <select id={`${idPrefix}-service`} value={row.key} onChange={(event) => onSelect(event.target.value)}
                  className="mt-1.5 block min-h-11 w-full rounded-lg border border-border-strong bg-background px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-focus-ring">
                  {rows.map((item) => <option key={item.key} value={item.key}>{item.label}</option>)}
                </select>
              </label>
              <div className="rounded-xl bg-muted/60 p-4">
                <p className="text-sm font-semibold text-foreground">{row.label}</p>
                <p className="mt-1 text-xl font-semibold tracking-tight text-foreground">
                  {context.packages === null ? "Offer unavailable" : row.isCovered ? row.terms : "Not available yet"}
                </p>
                {row.summary && <p className="mt-1.5 text-sm leading-6 text-foreground/80">{row.summary}</p>}
                {row.state === "quote" && (
                  <ol className="mt-3 space-y-1 border-t border-border pt-3 text-sm text-foreground/80">
                    <li>1. Send a request. Nothing is charged with the request.</li>
                    <li>2. The provider looks at the job and confirms the scope.</li>
                    <li>3. You see the itemized price before anything is booked.</li>
                  </ol>
                )}
                <p className="mt-3 flex items-start gap-2 text-sm text-foreground/80"><MapPin className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />{coverageLine(context.coverage)}</p>
              </div>
              <div>
                <p className="text-sm font-semibold text-foreground">Project proof</p>
                {proof.length ? (
                  <ul className="mt-2 grid grid-cols-2 gap-2" aria-label={`${row.label} project photos`}>
                    {proof.slice(0, 2).map((photo) => (
                      <li key={photo.id} className="min-w-0">
                        {/* eslint-disable-next-line @next/next/no-img-element -- vendor media is rendered as stored, as in the gallery manager */}
                        <img src={photo.image_url} alt={photo.caption ?? `${row.label} project photo`} className="aspect-[4/3] w-full rounded-lg bg-secondary object-cover" />
                        {photo.caption && <p className="mt-1 text-xs leading-5 text-muted-foreground">{photo.caption}</p>}
                      </li>
                    ))}
                  </ul>
                ) : <p className="mt-1 text-sm text-muted-foreground">No photos are linked to this service yet.</p>}
              </div>
            </>
          ) : <p className="text-sm text-muted-foreground">Add a service to preview its offer.</p>}
          <Button variant="commitment" className="w-full" disabled>{row?.state === "quote" ? "Request a quote" : "Request this service"}</Button>
          <p className="text-xs leading-5 text-muted-foreground">Preview only. Booking actions are disabled, and the public page may arrange these details differently.</p>
        </div>
      </div>
    </section>
  );
}

/** Sharing appears only when the server confirmed the listing is public. */
export function SharePanel({ context, contractorId, row }: { context: ProfileContext; contractorId: string; row: ServiceOfferRow | null }) {
  const listed = Boolean(context.presentation?.shareable);
  const copy = async (path: string, title: string) => {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}${path}`);
      toast.success(title);
    } catch {
      toast.error("Copy failed", { description: "Your browser did not allow clipboard access." });
    }
  };
  return (
    <QuietCard aria-labelledby="profile-share">
      <h2 id="profile-share" className="flex items-center gap-2 font-heading text-base font-semibold"><Share2 className="h-4 w-4 text-sage-dark" aria-hidden="true" />Share your listing</h2>
      {listed ? (
        <>
          <p className="mt-1 text-sm leading-6 text-muted-foreground">Your listing is public. Copy the profile link, or send homeowners straight to the selected service.</p>
          <div className="mt-3 flex flex-col gap-2 sm:flex-row">
            <Button variant="outline" onClick={() => void copy(`/providers/${contractorId}`, "Profile link copied")}><Copy />Copy profile link</Button>
            {row?.serviceId && row.isCovered && (
              <Button variant="outline" onClick={() => void copy(`/providers/${contractorId}?service=${encodeURIComponent(row.serviceId as string)}`, `${row.label} link copied`)}><Copy />Copy {row.label.toLowerCase()} link</Button>
            )}
          </div>
        </>
      ) : (
        <p className="mt-1 text-sm leading-6 text-muted-foreground">
          {context.presentation?.state === "unavailable"
            ? "Sharing is off because public visibility could not be confirmed. Check your listing status again."
            : "Sharing becomes available when Mercurius confirms the listing is public. A link shared before then would not open your profile."}
        </p>
      )}
    </QuietCard>
  );
}

// Sample figures for the prototype only. No profile-view or selection events are recorded for
// vendors today; these numbers are fixed and do not describe any business.
const SAMPLE_VIEWS = 84;
const SAMPLE_SELECTIONS = [19, 11, 6, 4, 3];

export function PerformancePanel({ context, rows }: { context: ProfileContext; rows: ServiceOfferRow[] }) {
  const listed = Boolean(context.presentation?.shareable);
  const selections = rows.map((row, index) => ({ row, count: SAMPLE_SELECTIONS[index] ?? 2 }));
  const total = selections.reduce((sum, item) => sum + item.count, 0);
  const max = Math.max(1, ...selections.map((item) => item.count));
  return (
    <QuietCard aria-labelledby="profile-performance">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="profile-performance" className="flex items-center gap-2 font-heading text-base font-semibold"><BarChart3 className="h-4 w-4 text-sage-dark" aria-hidden="true" />Performance</h2>
        <PrototypeTag>Sample data · not your activity</PrototypeTag>
      </div>
      {listed ? (
        <>
          <p className="mt-1 text-sm text-muted-foreground">Illustrative last-30-days view. Mercurius does not report profile activity to vendors yet.</p>
          <dl className="mt-4 grid grid-cols-2 gap-2.5">
            <div className="rounded-xl bg-muted/50 p-3"><dt className="text-xs font-medium text-muted-foreground">Profile views · sample</dt><dd className="mt-1 text-2xl font-semibold tabular-nums tracking-tight">{SAMPLE_VIEWS}</dd></div>
            <div className="rounded-xl bg-muted/50 p-3"><dt className="text-xs font-medium text-muted-foreground">Service selections · sample</dt><dd className="mt-1 text-2xl font-semibold tabular-nums tracking-tight">{total}</dd></div>
          </dl>
          <ul className="mt-4 space-y-3" aria-label="Sample selections by service">
            {selections.map(({ row, count }) => (
              <li key={row.key}>
                <div className="flex items-baseline justify-between gap-3 text-sm"><span className="min-w-0 break-words">{row.label}</span><span className="font-semibold tabular-nums">{count}</span></div>
                <div className="mt-1 h-1.5 rounded-full bg-muted" aria-hidden="true"><div className="h-full rounded-full bg-accent" style={{ width: `${Math.round((count / max) * 100)}%` }} /></div>
              </li>
            ))}
          </ul>
          <p className="mt-4 rounded-lg bg-accent-subtle px-3 py-2 text-sm leading-6 text-foreground/80">A selection is a homeowner choosing a service on your profile. It shows interest, not a request. Conversion figures are held back until a request can be attributed to a verified provider.</p>
        </>
      ) : (
        <p className="mt-1 text-sm leading-6 text-muted-foreground">There is no public activity to show while the listing is not confirmed public.</p>
      )}
    </QuietCard>
  );
}
