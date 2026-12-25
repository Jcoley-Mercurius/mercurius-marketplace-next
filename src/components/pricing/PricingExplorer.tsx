"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, CircleAlert, Info, Loader2, RefreshCw, Search, X } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select } from "@/components/ui/select";
import { useServiceCatalog } from "@/hooks/useServiceCatalog";
import { EARLY_ACCESS_CTA, EARLY_ACCESS_PATH } from "@/lib/earlyAccessExperience";
import { DETAIL_COPY, EMPTY_CATALOG, EXPLORER_AREA, EXPLORER_DISCLOSURE, EXPLORER_INTRO, EXPLORER_TITLE, LOADING_LABEL, LOOKUP_ERROR, NO_RESULTS } from "@/lib/pricingPage/content";
import {
  ALL_CATEGORIES, AVAILABILITY_COPY, AVAILABILITY_ORDER, FILTER_OPTIONS, INITIAL_STATE, NOT_OFFERED, PAGE_SIZE,
  availabilityOf, catalogView, categoryOptions, countLabel, explore, hasFilters, oneTimePrice, quickSearchState, quickSearches,
  recurringPrice, resultsLabel, serviceInterestHref, summarize, toggleAvailability,
  type Availability, type AvailabilityFilter, type ExplorerState, type PublicPriceCell, type SortOrder,
} from "@/lib/pricingPage/model";
import { priceText } from "@/lib/pricingPage/model";
import type { Service } from "@/lib/serviceData";
import { serviceDetailHrefFor } from "@/lib/serviceDetail/routes";
import { cn } from "@/lib/utils";

/**
 * TRACE-203: search, filter and compare the public catalog's published starting rates.
 *
 * Everything shown comes from one successful run of the existing catalog read. While it loads, and
 * whenever it fails (including a later background refresh), the explorer shows no count, rate or
 * availability at all: a failed lookup is reported with a retry, never as "not available".
 * Opening a service's details reads nothing and creates nothing; its one link is the existing
 * early-access link with the service preselected.
 */
export function PricingExplorer() {
  const { services, categories, loading, error, retry, empty } = useServiceCatalog();
  const view = catalogView({ loading, error, empty, count: services.length });

  return (
    <section aria-labelledby="pricing-explorer-title" className="border-b border-border bg-slate-soft py-8 sm:py-10">
      <div className="container-wide">
        <div className="flex flex-col gap-x-6 gap-y-1 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <h2 id="pricing-explorer-title" className="text-[1.75rem] font-bold leading-tight tracking-tight text-foreground sm:text-3xl">{EXPLORER_TITLE}</h2>
            <p className="mt-1.5 leading-relaxed text-slate">{EXPLORER_INTRO}</p>
          </div>
          <p className="text-sm text-slate">{EXPLORER_AREA}</p>
        </div>

        {view === "loading" && (
          <div role="status" data-pricing-state="loading" className="band-white mt-5 flex min-h-64 items-center justify-center gap-3 rounded-xl border border-border p-6 text-foreground">
            <Loader2 aria-hidden="true" className="size-5 animate-spin text-commitment motion-reduce:animate-none" />
            {LOADING_LABEL}
          </div>
        )}

        {view === "error" && (
          <div role="alert" data-pricing-state="error" className="band-white mt-5 rounded-xl border border-border-strong p-6">
            <CircleAlert aria-hidden="true" className="size-6 text-status-danger" />
            <h3 className="mt-3 text-xl font-semibold text-foreground">{LOOKUP_ERROR.title}</h3>
            <p className="mt-2 max-w-2xl leading-relaxed text-slate">{LOOKUP_ERROR.body}</p>
            <div className="mt-5 flex flex-col gap-3 sm:flex-row">
              <Button type="button" variant="commitment" onClick={retry}><RefreshCw aria-hidden="true" />{LOOKUP_ERROR.retry}</Button>
              <Link href={EARLY_ACCESS_PATH} className={buttonVariants({ variant: "outline" })}>{EARLY_ACCESS_CTA}</Link>
            </div>
          </div>
        )}

        {view === "empty" && (
          <div data-pricing-state="empty" className="band-white mt-5 rounded-xl border border-border p-6">
            <h3 className="text-xl font-semibold text-foreground">{EMPTY_CATALOG.title}</h3>
            <p className="mt-2 max-w-2xl leading-relaxed text-slate">{EMPTY_CATALOG.body}</p>
            <Link href={EARLY_ACCESS_PATH} className={cn(buttonVariants({ variant: "commitment" }), "mt-5")}>{EARLY_ACCESS_CTA}<ArrowRight aria-hidden="true" /></Link>
          </div>
        )}

        {view === "ready" && <Catalog services={services} categories={categories} />}
      </div>
    </section>
  );
}

const statusTone: Record<Availability, string> = { fixed: "text-commitment", quote: "text-status-info", sourcing: "text-slate" };

/** The state in words, with a dot that only repeats it. */
function StatusLabel({ availability, className }: { availability: Availability; className?: string }) {
  return (
    <span data-availability={availability} className={cn("inline-flex items-start gap-1.5 text-sm font-semibold", statusTone[availability], className)}>
      <span aria-hidden="true" className="mt-[0.5em] size-1.5 shrink-0 rounded-full bg-current" />
      {AVAILABILITY_COPY[availability].label}
    </span>
  );
}

function Catalog({ services, categories }: { services: Service[]; categories: { id: string; name: string }[] }) {
  const [state, setState] = useState<ExplorerState>(INITIAL_STATE);
  const [detailId, setDetailId] = useState<string | null>(null);
  // The dialog stays mounted and keeps its service while it closes, so focus is managed by one
  // dialog for the life of the page rather than by a new one per service.
  const [detailOpen, setDetailOpen] = useState(false);
  const ids = { search: useId(), availability: useId(), category: useId(), sort: useId(), results: useId() };
  const searchRef = useRef<HTMLInputElement>(null);
  const tableRef = useRef<HTMLTableSectionElement>(null);
  /** The row to focus once "Show more" has added it. */
  const focusRow = useRef<number | null>(null);

  const summary = useMemo(() => summarize(services), [services]);
  const options = useMemo(() => categoryOptions(categories, services), [categories, services]);
  const shortcuts = useMemo(() => quickSearches(services), [services]);
  // A category that a later catalog refresh no longer returns falls back to the whole catalog.
  const category = options.some((option) => option.id === state.category) ? state.category : ALL_CATEGORIES;
  const current = useMemo(() => ({ ...state, category }), [state, category]);
  const results = useMemo(() => explore(services, categories, current), [services, categories, current]);
  const categoryName = options.find((option) => option.id === category)?.name ?? null;
  const detail = detailId ? services.find((service) => service.id === detailId) ?? null : null;

  /** Any change to what is searched or filtered starts again from the first page. */
  const change = (patch: Partial<ExplorerState>) => setState((previous) => ({ ...previous, ...patch, shown: PAGE_SIZE }));
  const clear = () => { setState((previous) => ({ ...INITIAL_STATE, sort: previous.sort })); searchRef.current?.focus(); };
  const showMore = () => { focusRow.current = results.visible.length; setState((previous) => ({ ...previous, shown: Math.max(PAGE_SIZE, previous.shown) + PAGE_SIZE })); };

  useEffect(() => {
    if (focusRow.current === null) return;
    const button = tableRef.current?.querySelectorAll<HTMLButtonElement>("[data-details]")[focusRow.current];
    focusRow.current = null;
    button?.focus();
  }, [results.visible.length]);

  return (
    <>
      <form role="search" aria-label="Service pricing" onSubmit={(event) => event.preventDefault()} className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_14rem]">
        <div className="relative sm:col-span-2 lg:col-span-1">
          <label htmlFor={ids.search} className="sr-only">Search services</label>
          <Search aria-hidden="true" className="pointer-events-none absolute left-3.5 top-1/2 size-5 -translate-y-1/2 text-slate" />
          <input
            ref={searchRef} id={ids.search} type="search" value={state.query} autoComplete="off" enterKeyHint="search"
            onChange={(event) => change({ query: event.target.value })}
            placeholder="Search services (e.g. cleaning, AC repair)"
            className="mds-control h-12 pl-11 outline-none focus-visible:ring-3 focus-visible:ring-focus-ring [&::-webkit-search-cancel-button]:hidden"
          />
        </div>
        <div>
          <label htmlFor={ids.availability} className="sr-only">Pricing availability</label>
          <Select id={ids.availability} value={state.availability} onChange={(event) => change({ availability: event.target.value as AvailabilityFilter })} className="h-12">
            {FILTER_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
          </Select>
        </div>
        <div className="lg:hidden">
          <label htmlFor={ids.category} className="sr-only">Category</label>
          <Select id={ids.category} value={category} onChange={(event) => change({ category: event.target.value })} className="h-12">
            <option value={ALL_CATEGORIES}>All services ({summary.total})</option>
            {options.map((option) => <option key={option.id} value={option.id}>{option.name} ({option.count})</option>)}
          </Select>
        </div>
      </form>

      {shortcuts.length > 0 && (
        <div role="group" aria-label="Quick searches" className="mt-3 flex flex-wrap items-center gap-2">
          <span aria-hidden="true" className="mr-1 text-sm font-semibold text-foreground">Quick searches:</span>
          {shortcuts.map((shortcut) => (
            <button key={shortcut.id} type="button" data-quick-search={shortcut.id} onClick={() => setState((previous) => quickSearchState(previous, shortcut.name))}
              className="band-white inline-flex min-h-11 items-center rounded-lg border border-border-strong px-3.5 text-sm font-medium text-foreground outline-none hover:bg-surface-hover focus-visible:ring-3 focus-visible:ring-focus-ring">
              {shortcut.name}
            </button>
          ))}
        </div>
      )}

      <div role="group" aria-label="Catalog totals by pricing availability" className="mt-5 grid grid-cols-3 gap-2 sm:gap-3">
        {AVAILABILITY_ORDER.map((availability) => {
          const pressed = state.availability === availability;
          return (
            <button key={availability} type="button" aria-pressed={pressed} data-summary={availability} onClick={() => setState((previous) => toggleAvailability(previous, availability))}
              className={cn("band-white flex min-h-20 flex-col justify-between gap-2 rounded-xl border p-3 text-left outline-none hover:bg-surface-hover focus-visible:ring-3 focus-visible:ring-focus-ring sm:flex-row sm:items-center sm:p-4",
                pressed ? "border-foreground shadow-[inset_0_-3px_0_var(--color-coral)]" : "border-border")}>
              <span className="min-w-0">
                <StatusLabel availability={availability} className="text-xs sm:text-sm" />
                <span className="mt-1 hidden text-sm text-slate sm:block">{AVAILABILITY_COPY[availability].summary}</span>
              </span>
              <span className="text-2xl font-bold tabular-nums leading-none text-foreground sm:text-3xl">
                {summary[availability]}<span className="sr-only"> of {countLabel(summary.total)} in the catalog{pressed ? ", shown now" : ""}</span>
              </span>
            </button>
          );
        })}
      </div>

      <div className="mt-5 grid items-start gap-5 lg:grid-cols-[15rem_minmax(0,1fr)]">
        <aside className="band-white hidden rounded-xl border border-border p-4 lg:block">
          <nav aria-label="Service categories">
            <h3 className="px-2 text-sm font-semibold text-foreground">Categories</h3>
            <ul className="mt-2 space-y-0.5">
              {[{ id: ALL_CATEGORIES, name: "All services", count: summary.total }, ...options].map((option) => {
                const selected = category === option.id;
                return (
                  <li key={option.id}>
                    <button type="button" aria-pressed={selected} data-category={option.id} onClick={() => change({ category: option.id })}
                      className={cn("flex min-h-11 w-full items-center justify-between gap-3 rounded-md border-l-[3px] px-2.5 text-left text-sm outline-none hover:bg-surface-hover focus-visible:ring-3 focus-visible:ring-focus-ring",
                        selected ? "border-coral bg-slate-soft font-semibold text-foreground" : "border-transparent text-slate")}>
                      <span>{option.name}</span>
                      <span className="text-xs tabular-nums text-slate">{option.count}<span className="sr-only"> services</span></span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </nav>
          <div className="mt-4 border-t border-border px-2 pt-4">
            <h3 className="text-sm font-semibold text-foreground">Looking for a service?</h3>
            <p className="mt-1.5 text-sm leading-relaxed text-slate">Join early access to share your interest. Booking opens by invitation as services become ready.</p>
            <Link href={EARLY_ACCESS_PATH} className="mt-1 inline-flex min-h-11 items-center gap-1.5 rounded-sm text-sm font-semibold text-commitment underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-focus-ring">
              {EARLY_ACCESS_CTA}<ArrowRight aria-hidden="true" className="size-4" />
            </Link>
          </div>
        </aside>

        <div className="min-w-0">
          <p className="band-white flex items-start gap-2.5 rounded-xl border border-border px-4 py-3 text-sm leading-relaxed text-slate">
            <Info aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-commitment" />
            {EXPLORER_DISCLOSURE}
          </p>

          <div className="mt-4 flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
            <div className="min-w-0">
              <p id={ids.results} role="status" aria-atomic="true" data-result-count className="font-semibold text-foreground">{resultsLabel(results.matching.length, current, categoryName)}</p>
              {hasFilters(current) && (
                <button type="button" onClick={clear} className="inline-flex min-h-11 items-center gap-1 rounded-sm text-sm font-semibold text-commitment underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-focus-ring">
                  <X aria-hidden="true" className="size-4" />Clear filters
                </button>
              )}
            </div>
            <div className="w-full sm:w-52">
              <label htmlFor={ids.sort} className="sr-only">Sort services</label>
              <Select id={ids.sort} value={state.sort} onChange={(event) => setState((previous) => ({ ...previous, sort: event.target.value as SortOrder }))}>
                <option value="availability">Live prices first</option>
                <option value="name">Service name A–Z</option>
              </Select>
            </div>
          </div>

          {results.matching.length === 0 ? (
            <div data-pricing-state="no-results" className="band-white mt-3 rounded-xl border border-border p-6">
              <h3 className="text-lg font-semibold text-foreground">{NO_RESULTS.title}</h3>
              <p className="mt-1.5 leading-relaxed text-slate">{NO_RESULTS.body}</p>
              <Button type="button" variant="outline" onClick={clear} className="mt-4">Clear filters</Button>
            </div>
          ) : (
            <div className="band-white mt-3 overflow-hidden rounded-xl border border-border">
              <table role="table" aria-labelledby={ids.results} className="block w-full border-collapse text-left lg:table">
                <thead role="rowgroup" className="sr-only lg:not-sr-only lg:table-header-group">
                  <tr role="row" className="border-b border-border bg-slate-soft/60 text-xs font-semibold uppercase tracking-wider text-slate">
                    <th role="columnheader" scope="col" className="px-5 py-3 font-semibold">Service / availability</th>
                    <th role="columnheader" scope="col" className="px-3 py-3 font-semibold">One-time</th>
                    <th role="columnheader" scope="col" className="px-3 py-3 font-semibold">Recurring</th>
                    <th role="columnheader" scope="col" className="px-5 py-3"><span className="sr-only">Details</span></th>
                  </tr>
                </thead>
                <tbody ref={tableRef} role="rowgroup" className="block lg:table-row-group">
                  {results.visible.map((service) => <ResultRow key={service.id} service={service} onDetails={() => { setDetailId(service.id); setDetailOpen(true); }} />)}
                </tbody>
              </table>
              {results.remaining > 0 && (
                <div className="flex justify-center border-t border-border p-4">
                  <Button type="button" variant="outline" onClick={showMore} data-show-more>Show more services ({results.remaining} remaining)</Button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      <ServiceDetails service={detail} open={detailOpen && detail !== null} onClose={() => setDetailOpen(false)} />
    </>
  );
}

/** The mobile label that makes a rate's meaning explicit when the column headers are not on screen. */
function CellLabel({ children }: { children: string }) {
  return <span className="block text-xs font-semibold uppercase tracking-wider text-slate lg:hidden">{children}</span>;
}

function Price({ price }: { price: PublicPriceCell | null }) {
  if (!price) return <span className="text-slate">{NOT_OFFERED}</span>;
  return (
    <>
      <span className="font-semibold tabular-nums text-foreground">
        {price.base && <><span className="sr-only">Regular price </span><s className="mr-1.5 text-sm font-normal text-slate">{price.base}</s><span className="sr-only">, now </span></>}
        {price.amount}{price.suffix}
      </span>
      {price.promotionLabel && <span className="mt-0.5 block text-sm font-medium text-coral-dark">{price.promotionLabel}</span>}
    </>
  );
}

const pageLink = "-my-2.5 inline-flex min-h-11 items-center rounded-sm underline decoration-border-strong underline-offset-4 outline-none hover:decoration-commitment focus-visible:ring-3 focus-visible:ring-focus-ring";

/** A rate that leads to the service's page when it has one (TRACE-205); otherwise the rate alone. */
function PriceCell({ label, price, page, name }: { label: string; price: PublicPriceCell | null; page: string | null; name: string }) {
  if (!page || !price) return <Price price={price} />;
  return (
    <Link href={page} data-service-page-link="price" aria-label={`View service: ${name}, ${label.toLowerCase()} ${priceText(price)}`} className={cn(pageLink, "flex-col items-start justify-center")}>
      <Price price={price} />
    </Link>
  );
}

function ResultRow({ service, onDetails }: { service: Service; onDetails: () => void }) {
  const availability = availabilityOf(service);
  const copy = AVAILABILITY_COPY[availability];
  // TRACE-205: a service with a reviewed page links to it from its name and its rate or quote.
  const page = serviceDetailHrefFor(service.id);
  return (
    <tr role="row" data-pricing-row={service.id} className="grid grid-cols-2 gap-x-4 gap-y-3 border-b border-border p-4 last:border-b-0 lg:table-row lg:p-0">
      <th role="rowheader" scope="row" className="col-span-2 font-normal lg:w-[38%] lg:px-5 lg:py-4 lg:align-middle">
        <span className="block font-semibold text-foreground">
          {page ? <Link href={page} data-service-page-link="name" aria-label={`${service.name}: view service`} className={pageLink}>{service.name}</Link> : service.name}
        </span>
        {service.descriptor && <span className="mt-0.5 block text-sm leading-snug text-slate">{service.descriptor}</span>}
        <StatusLabel availability={availability} className="mt-1" />
      </th>
      {availability === "fixed" ? (
        <>
          <td role="cell" className="lg:px-3 lg:py-4 lg:align-middle"><CellLabel>One-time</CellLabel><PriceCell label="One-time" price={oneTimePrice(service)} page={page} name={service.name} /></td>
          <td role="cell" className="lg:px-3 lg:py-4 lg:align-middle"><CellLabel>Recurring</CellLabel><PriceCell label="Recurring" price={recurringPrice(service)} page={page} name={service.name} /></td>
        </>
      ) : (
        <td role="cell" colSpan={2} className="col-span-2 lg:px-3 lg:py-4 lg:align-middle">
          <span className="block font-semibold text-foreground">
            {page ? <Link href={page} data-service-page-link="price" aria-label={`View service: ${service.name}, ${copy.rowTitle}`} className={pageLink}>{copy.rowTitle}</Link> : copy.rowTitle}
          </span>
          <span className="block text-sm text-slate">{copy.rowDetail}</span>
        </td>
      )}
      <td role="cell" className="col-span-2 lg:w-px lg:whitespace-nowrap lg:px-5 lg:py-2 lg:text-right lg:align-middle">
        <button type="button" data-details aria-haspopup="dialog" aria-label={`Details: ${service.name}`} onClick={onDetails}
          className="-my-1 inline-flex min-h-11 items-center gap-1.5 rounded-sm text-sm font-semibold text-commitment underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-focus-ring">
          Details<ArrowRight aria-hidden="true" className="size-4" />
        </button>
      </td>
    </tr>
  );
}

/**
 * A service's pricing in a dialog. It shows only what the row shows; opening it reads nothing and
 * creates no request or booking. The link is the existing early-access link with the service
 * preselected, for every availability state.
 */
function ServiceDetails({ service, open, onClose }: { service: Service | null; open: boolean; onClose: () => void }) {
  return (
    <Dialog open={open} onOpenChange={(next) => { if (!next) onClose(); }}>
      {service && <ServiceDetailsContent shown={service} />}
    </Dialog>
  );
}

function ServiceDetailsContent({ shown }: { shown: Service }) {
  const availability = availabilityOf(shown);
  const oneTime = oneTimePrice(shown);
  const recurring = recurringPrice(shown);

  return (
      <DialogContent className="gap-0 p-6 sm:max-w-lg" data-pricing-details={shown.id}>
        <DialogHeader>
          <StatusLabel availability={availability} />
          <DialogTitle className="text-2xl font-bold leading-tight tracking-tight">{shown.name}</DialogTitle>
          {shown.descriptor && <DialogDescription className="text-base text-slate">{shown.descriptor}</DialogDescription>}
        </DialogHeader>

        {availability === "fixed" ? (
          <dl className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
            {[{ label: "One-time rate", price: oneTime }, { label: "Recurring rate", price: recurring }].map(({ label, price }) => (
              <div key={label} className="rounded-lg border border-border bg-slate-soft p-4">
                <dt className="text-sm text-slate">{label}</dt>
                <dd className="mt-1 text-lg"><Price price={price} /></dd>
              </div>
            ))}
          </dl>
        ) : (
          <div className="mt-5 rounded-lg border border-border bg-slate-soft p-4">
            <p className="text-lg font-semibold text-foreground">{AVAILABILITY_COPY[availability].rowTitle}</p>
          </div>
        )}
        <p className="mt-4 leading-relaxed text-slate">{DETAIL_COPY[availability]}</p>
        <p className="mt-3 leading-relaxed text-slate">{DETAIL_COPY.invitation}</p>

        <div className="mt-6 flex flex-col gap-3 sm:flex-row">
          <Link href={serviceInterestHref(shown.id)} aria-label={`${EARLY_ACCESS_CTA}: ${shown.name}`} className={buttonVariants({ variant: "commitment" })}>
            {EARLY_ACCESS_CTA}<ArrowRight aria-hidden="true" />
          </Link>
          {serviceDetailHrefFor(shown.id) && (
            <Link href={serviceDetailHrefFor(shown.id)!} data-service-page-link="details" aria-label={`View service: ${shown.name}`} className={buttonVariants({ variant: "outline" })}>View service</Link>
          )}
          <DialogClose render={<Button type="button" variant="outline" />}>Keep exploring</DialogClose>
        </div>
      </DialogContent>
  );
}
