"use client";
/* eslint-disable @next/next/no-img-element -- Reviewed, pre-generated WebP crops with their own srcset (scripts/build-services-page-imagery.mjs). */

import { useEffect, useLayoutEffect, useMemo, useRef, useState, type MouseEvent, type ReactNode } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, CircleAlert, Loader2, RefreshCw, Star } from "lucide-react";
import { CatalogLink } from "@/components/services/CatalogLink";
import { Button, buttonVariants } from "@/components/ui/button";
import { useServiceCatalog } from "@/hooks/useServiceCatalog";
import { useTrialAccess } from "@/hooks/useTrialAccess";
import type { Service } from "@/lib/serviceData";
import { serviceDetailHrefFor } from "@/lib/serviceDetail/routes";
import { categoryPhoto } from "@/lib/servicesPage/imagery";
import { browseCategoryLabel, groupByCategory, livePriceFor, serviceAction, type CatalogGroup, type PublicCatalog, type ServiceAction } from "@/lib/servicesPage/catalog";
import {
  ALL_SERVICES_ANCHOR,
  ALL_SERVICES_HREF,
  OPEN_CATALOG_EVENT,
  catalogTargetFromHash,
  categoryAnchor,
  categoryHref,
  serviceRowAnchor,
  serviceRowHref,
  type CatalogTarget,
} from "@/lib/servicesPage/rowAnchor";
import { cn } from "@/lib/utils";

type Row = { id: string; name: string; categoryId: string; descriptor: string };
type Group = CatalogGroup<Row>;

const PREVIEW_COUNT = 3;
const SWITCHER_ID = "service-category-switcher";
const categoryTitleId = (id: string) => `${categoryAnchor(id)}-title`;
const panelLinkId = (id: string) => `${categoryAnchor(id)}-panel`;
const countLabel = (count: number) => `${count} service${count === 1 ? "" : "s"}`;

/**
 * TRACE-198: "All home services" as a directory of category panels, each opening that category's
 * full service list in place.
 *
 * What is open follows the URL fragment (rowAnchor.ts), so categories and services can be linked,
 * and Back returns to the previous view. Every category's rows stay in the document whatever is
 * open: names, descriptions and links from the server read (`initial`) are in the initial HTML, and
 * the fragment opens the right category there without scripts (globals.css).
 *
 * TRACE-161: pricing and availability appear only after the browser catalog read succeeds, because
 * only that read applies the provider-listing and package-eligibility rules. If it fails, the rows
 * stay and say nothing about price or availability rather than claiming that nothing is available.
 */
export function ServicesCatalog({ initial, icons, categoryIcons }: {
  initial: PublicCatalog | null;
  icons: Record<string, ReactNode>;
  categoryIcons: Record<string, ReactNode>;
}) {
  const { services, categories, loading, error, retry } = useServiceCatalog();
  const live = !loading && !error;
  // TRACE-171: the server HTML always carries the early-access link; an invited account's rows
  // switch to the request only after its own admission read succeeds.
  const trial = useTrialAccess();
  const access = trial.status === "ready" ? trial.access : null;

  const rows: Row[] = useMemo(() => (live ? services : initial?.services ?? (loading ? [] : services)), [live, services, initial, loading]);
  const shownCategories = live ? categories : initial?.categories ?? categories;
  const groups = useMemo(() => groupByCategory(shownCategories, rows), [shownCategories, rows]);
  const liveById = useMemo(() => new Map<string, Service>(live ? services.map((service) => [service.id, service]) : []), [live, services]);
  const covered = (list: Row[]) => list.filter((row) => (liveById.get(row.id)?.availability ?? "sourcing") !== "sourcing").length;
  const waiting = loading && !initial;

  const { open, hydrated } = useCatalogTarget(groups);
  const coverage = (list: Row[]) => live && <> · {covered(list)} with live provider coverage</>;
  const checking = <span className="inline-flex items-center gap-1.5"><Loader2 aria-hidden="true" className="size-3.5 animate-spin" />Checking current pricing and availability…</span>;

  return (
    <section aria-labelledby={ALL_SERVICES_ANCHOR} data-services-catalog={hydrated ? "ready" : "static"} className="pb-16 pt-14 md:pb-24 md:pt-20">
      <div className="container-wide">
        <h2 id={ALL_SERVICES_ANCHOR} tabIndex={-1} className="w-fit scroll-mt-24 rounded-sm text-[1.75rem] font-bold leading-tight tracking-tight outline-none focus-visible:ring-3 focus-visible:ring-focus-ring sm:text-4xl">All home services</h2>

        {!waiting && <CategorySwitcher groups={groups} openId={open?.id ?? null} hidden={hydrated && !open} />}

        {error && (
          <div role="alert" className="mt-5 flex flex-col gap-3 rounded-xl border border-status-info bg-status-info-bg p-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="flex items-start gap-2 text-sm text-foreground">
              <CircleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-status-info" />
              <span><strong className="font-semibold">We couldn’t load current pricing and availability.</strong> Services are listed without prices until it loads.</span>
            </p>
            <Button type="button" variant="outline" onClick={retry} className="shrink-0"><RefreshCw aria-hidden="true" />Try again</Button>
          </div>
        )}

        {waiting ? (
          <div role="status" className="flex items-center justify-center py-20">
            <Loader2 aria-hidden="true" className="size-8 animate-spin text-accent" />
            <span className="sr-only">Loading service catalog</span>
          </div>
        ) : (
          <>
            <div data-catalog-directory hidden={hydrated && open !== null}>
              <CatalogStatus>
                Showing {countLabel(rows.length)} in {groups.length} categor{groups.length === 1 ? "y" : "ies"}{coverage(rows)}{loading && <> {checking}</>}
              </CatalogStatus>
              <ul className="mt-6 grid gap-5 sm:mt-8 sm:grid-cols-2 lg:grid-cols-3 lg:gap-6">
                {groups.map((group) => <CategoryPanel key={group.id} group={group} icon={categoryIcons[group.id]} />)}
              </ul>
              {groups.some((group) => categoryPhoto(group.id)) && <p className="mt-4 px-1 text-sm text-muted-foreground">Representative photos</p>}
            </div>

            {groups.map((group) => (
              <section
                key={group.id}
                id={categoryAnchor(group.id)}
                aria-labelledby={categoryTitleId(group.id)}
                data-catalog-category={group.id}
                hidden={hydrated && open?.id !== group.id}
                className="mt-6 scroll-mt-52 lg:scroll-mt-40"
              >
                <h3 id={categoryTitleId(group.id)} tabIndex={-1} className="w-fit rounded-sm text-xl font-bold tracking-tight outline-none focus-visible:ring-3 focus-visible:ring-focus-ring sm:text-2xl">{group.name}</h3>
                {/* One line either way, so a row reached before pricing loads does not move when it arrives. */}
                <CatalogStatus>{loading && open?.id === group.id ? checking : <>{countLabel(group.services.length)}{coverage(group.services)}</>}</CatalogStatus>
                {group.services.length === 0 ? (
                  <div className="mt-4 border-t border-border py-6">
                    <p className="font-semibold text-foreground">No services are listed in this category yet.</p>
                    <CatalogLink href={ALL_SERVICES_HREF} className={cn(buttonVariants({ variant: "outline" }), "mt-4")}>Show all categories</CatalogLink>
                  </div>
                ) : (
                  <ul className="mt-4 grid gap-x-10 lg:grid-cols-2">
                    {group.services.map((row) => (
                      <ServiceRow key={row.id} row={row} icon={icons[row.id]} live={liveById.get(row.id) ?? null} loading={loading} action={serviceAction(row.id, access)} />
                    ))}
                  </ul>
                )}
              </section>
            ))}
          </>
        )}
      </div>
    </section>
  );
}

/**
 * The category the URL fragment opens, and the scroll and focus that go with it. A featured card, a
 * panel or the switcher asks through OPEN_CATALOG_EVENT; a link opened directly is read on mount;
 * Back and Forward arrive as `hashchange`. A service opens the category that holds it, which may
 * only be known once the browser catalog read arrives. Fragments that are not the catalog's (the
 * skip link) leave the view alone.
 */
function useCatalogTarget(groups: Group[]) {
  const [view, setView] = useState<{ target: CatalogTarget; request: number; hydrated: boolean }>({ target: { kind: "directory" }, request: 0, hydrated: false });
  const pending = useRef<(() => boolean) | null>(null);
  const openId = useRef<string | null>(null);

  const { target, request, hydrated } = view;
  const open = groups.find((group) => (target.kind === "category" && group.id === target.id)
    || (target.kind === "service" && group.services.some((service) => service.id === target.id))) ?? null;

  useLayoutEffect(() => {
    const show = (hash: string, source: "load" | "link" | "history") => {
      const next = catalogTargetFromHash(hash);
      if (next) {
        const left = openId.current;
        if (next.kind === "service") pending.current = () => reveal(serviceRowAnchor(next.id));
        else if (next.kind === "category") pending.current = () => reveal(categoryTitleId(next.id), SWITCHER_ID);
        // Back to the directory returns to the panel the homeowner came from; a link goes to its heading.
        else if (source === "history") pending.current = left ? () => reveal(panelLinkId(left), null) : null;
        else pending.current = source === "link" || hash ? () => reveal(ALL_SERVICES_ANCHOR) : null;
      }
      setView((current) => ({ target: next ?? current.target, request: current.request + 1, hydrated: true }));
    };
    const fromHistory = () => show(window.location.hash, "history");
    const fromLink = (event: Event) => show((event as CustomEvent<string>).detail, "link");
    show(window.location.hash, "load");
    window.addEventListener("hashchange", fromHistory);
    window.addEventListener(OPEN_CATALOG_EVENT, fromLink);
    return () => {
      window.removeEventListener("hashchange", fromHistory);
      window.removeEventListener(OPEN_CATALOG_EVENT, fromLink);
    };
  }, []);

  useEffect(() => {
    openId.current = open?.id ?? null;
    // A destination that is not rendered yet stays pending until the catalog read brings it.
    if (pending.current?.()) pending.current = null;
  }, [request, groups, open]);

  return { open, hydrated };
}

/**
 * Focuses an element, first scrolling it (or the element named by `scrollTo`) to the top, where its
 * scroll margin clears the sticky header. `null` scrolls only as far as needed to show it. Returns
 * whether the element took focus.
 */
function reveal(id: string, scrollTo: string | null = id): boolean {
  const element = document.getElementById(id);
  if (!element) return false;
  if (scrollTo) document.getElementById(scrollTo)?.scrollIntoView({ block: "start" });
  else element.scrollIntoView({ block: "nearest" });
  element.focus({ preventScroll: true });
  // TRACE-198 fix: a row or heading in a category that is not shown yet cannot take focus. That happens when the
  // catalog read arrives between a request and the render that opens its category: the effect of
  // the earlier render runs first. Reporting it as not done keeps it pending for the next render.
  return document.activeElement === element;
}

function CatalogStatus({ children }: { children: ReactNode }) {
  return <p aria-live="polite" className="mt-2 text-sm text-muted-foreground">{children}</p>;
}

/** Shown only inside a category: the way back, and the other categories in one line that scrolls sideways on a phone. */
function CategorySwitcher({ groups, openId, hidden }: { groups: Group[]; openId: string | null; hidden: boolean }) {
  const strip = useRef<HTMLUListElement>(null);
  useEffect(() => {
    const current = strip.current?.querySelector<HTMLElement>("[aria-current]");
    if (strip.current && current) strip.current.scrollLeft = current.offsetLeft - (strip.current.clientWidth - current.offsetWidth) / 2;
  }, [openId]);
  const link = "inline-flex min-h-11 items-center gap-1.5 whitespace-nowrap rounded-lg px-3 text-sm outline-none focus-visible:ring-3 focus-visible:ring-inset focus-visible:ring-focus-ring";
  return (
    <nav
      id={SWITCHER_ID}
      aria-label="Service categories"
      data-catalog-switcher
      hidden={hidden}
      className="mt-4 flex scroll-mt-20 flex-col gap-1 border-b border-border pb-2 lg:flex-row lg:items-center lg:gap-3"
    >
      <CatalogLink href={ALL_SERVICES_HREF} className={cn(link, "-ml-3 shrink-0 self-start font-semibold text-commitment underline-offset-4 hover:underline lg:self-auto")}>
        <ArrowLeft aria-hidden="true" className="size-4" />All categories
      </CatalogLink>
      <ul ref={strip} className="relative -mx-4 flex gap-1 overflow-x-auto px-4 sm:-mx-6 sm:px-6 lg:mx-0 lg:flex-wrap lg:border-l lg:border-border lg:px-0 lg:pl-3">
        {groups.map(({ id, name }) => (
          <li key={id} className="shrink-0">
            <CatalogLink
              href={categoryHref(id)}
              aria-current={id === openId ? "true" : undefined}
              className={cn(link, "font-medium", id === openId ? "bg-sage-light text-sage-dark" : "text-foreground hover:bg-surface-hover")}
            >
              {name}
            </CatalogLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/** One category: its photo (or icon), name, count and first services. Its single link covers the whole panel. */
function CategoryPanel({ group, icon }: { group: Group; icon: ReactNode }) {
  const preview = group.services.slice(0, PREVIEW_COUNT);
  const photo = categoryPhoto(group.id);
  return (
    <li
      data-category-panel={group.id}
      className="group relative flex flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-sm transition-colors hover:border-border-strong motion-reduce:transition-none"
    >
      <div aria-hidden="true" className="flex aspect-[2/1] items-center justify-center overflow-hidden bg-secondary text-sage-dark sm:aspect-[3/2]">
        {photo ? (
          <img
            src={photo.src}
            srcSet={photo.srcSet}
            sizes="(min-width: 1280px) 389px, (min-width: 1024px) calc((100vw - 7rem) / 3), (min-width: 640px) calc((100vw - 4.25rem) / 2), calc(100vw - 2rem)"
            width={photo.width}
            height={photo.height}
            alt=""
            loading="lazy"
            decoding="async"
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
          />
        ) : <span className="[&_svg]:size-10">{icon ?? <Star />}</span>}
      </div>
      <div className="flex flex-1 flex-col p-5 sm:p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3">
          <h3 className="text-xl font-semibold leading-snug text-foreground">{group.name}</h3>
          {group.services.length > 0 && <p className="text-sm text-muted-foreground">{countLabel(group.services.length)}</p>}
        </div>
        {preview.length > 0 ? (
          <ul aria-label={`Some ${group.name} services`} className="mt-3 space-y-1.5 text-base text-foreground">
            {preview.map((service) => <li key={service.id}>{service.name}</li>)}
          </ul>
        ) : (
          <p className="mt-3 text-base text-muted-foreground">No services listed yet</p>
        )}
        <div className="-mb-2 mt-auto pt-3">
          <CatalogLink
            id={panelLinkId(group.id)}
            href={categoryHref(group.id)}
            className="inline-flex min-h-11 scroll-mb-8 scroll-mt-64 items-center gap-1.5 font-semibold text-commitment underline-offset-4 outline-none after:absolute after:inset-0 after:rounded-2xl focus-visible:after:ring-3 focus-visible:after:ring-focus-ring group-hover:underline"
          >
            {browseCategoryLabel(group.name)}<ArrowRight aria-hidden="true" className="size-4 shrink-0" />
          </CatalogLink>
        </div>
      </div>
    </li>
  );
}

/** Leaving from a row points this history entry at the row, so Back returns to it rather than to the top of its category. */
function rememberRow(event: MouseEvent, serviceId: string) {
  if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  window.history.replaceState(null, "", serviceRowHref(serviceId));
}

function ServiceRow({ row, icon, live, loading, action }: { row: Row; icon: ReactNode; live: Service | null; loading: boolean; action: ServiceAction }) {
  // TRACE-205: a service with a reviewed page links to it from its name. The row's action is unchanged.
  const page = serviceDetailHrefFor(row.id);
  return (
    <li
      id={serviceRowAnchor(row.id)}
      tabIndex={-1}
      aria-labelledby={`${serviceRowAnchor(row.id)}-name`}
      data-service-row={row.id}
      className="relative -mx-3 flex scroll-mt-24 gap-3 px-3 pb-2 pt-4 outline-none before:absolute before:inset-x-3 before:top-0 before:h-px before:bg-border focus:before:hidden sm:pb-4 focus:ring-3 focus:ring-inset focus:ring-focus-ring"
    >
      <span aria-hidden="true" className="mt-0.5 shrink-0 text-sage-dark [&_svg]:size-5">
        {icon ?? <Star />}
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-1 sm:flex-row sm:justify-between sm:gap-6">
        <div className="min-w-0">
          <h4 id={`${serviceRowAnchor(row.id)}-name`} className="text-base font-semibold text-foreground">
            {page ? (
              <Link href={page} data-service-page-link={row.id} aria-label={`${row.name}: view service`} onClick={(event) => rememberRow(event, row.id)} className="-my-2.5 inline-flex min-h-11 items-center gap-1 rounded-sm underline decoration-border-strong underline-offset-4 outline-none hover:decoration-commitment focus-visible:ring-3 focus-visible:ring-focus-ring">
                {row.name}
              </Link>
            ) : row.name}
          </h4>
          {row.descriptor && <p className="mt-0.5 text-sm leading-relaxed text-muted-foreground">{row.descriptor}</p>}
          {live ? <Availability service={live} /> : loading && <p aria-hidden="true" className="mt-1 text-sm">&nbsp;</p>}
        </div>
        <Link
          href={action.href}
          onClick={(event) => rememberRow(event, row.id)}
          aria-label={`${action.label} for ${row.name}`}
          className="inline-flex min-h-11 shrink-0 items-center gap-1.5 self-start rounded-lg text-sm font-semibold text-commitment underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-focus-ring sm:self-center sm:px-2"
        >
          {action.label}<ArrowRight aria-hidden="true" className="size-4" />
        </Link>
      </div>
    </li>
  );
}

function Availability({ service }: { service: Service }) {
  const availability = service.availability ?? "sourcing";
  const price = availability === "fixed" ? livePriceFor(service) : null;
  if (price) {
    return <p data-availability="fixed" className="mt-1 text-sm text-muted-foreground">
      Package pricing from <span className="font-semibold text-foreground">${price.price}</span>{price.suffix}
    </p>;
  }
  if (availability === "quote") {
    return <p data-availability="quote" className="mt-1 text-sm text-muted-foreground">
      <span className="font-semibold text-foreground">Quote available</span> · price confirmed before work begins
    </p>;
  }
  if (availability === "fixed") return null;
  return <p data-availability="sourcing" className="mt-1 text-sm text-muted-foreground">Not available yet in your area</p>;
}
