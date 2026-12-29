"use client";
/* eslint-disable @next/next/no-img-element -- Reviewed, pre-generated WebP crops with their own srcset, as on /homeowners. */

import { Suspense, useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowRight, Search, ShieldCheck, X } from "lucide-react";
import { ProviderSpotlight } from "@/components/find-a-pro/ProviderSpotlight";
import { EarlyAccessLink } from "@/components/find-a-pro/EarlyAccessLink";
import { ProviderDirectoryCard } from "@/components/provider-profile/ProviderDirectoryCard";
import { Button, buttonVariants } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import { EARLY_ACCESS_CTA, EARLY_ACCESS_PATH, earlyAccessHref } from "@/lib/earlyAccessExperience";
import {
  ALL_FILTER,
  RESULTS_ANCHOR,
  RESULTS_PAGE,
  cardContextFor,
  categoriesWithProviders,
  directoryAddress,
  filterLabel,
  matchesSearch,
  pageSizeToReveal,
  providersForFilter,
  requestedFilter,
  resolveFilter,
  resultsSummary,
  sameFilter,
  spotlightDay,
  spotlightFor,
  spotlightPhotoFor,
  type DirectoryFilter,
} from "@/lib/findAPro/directory";
import { EXPLORE_SERVICE_IDS, EXPLORE_SERVICE_PHOTOS, FIND_A_PRO_HERO_IMAGE as hero } from "@/lib/findAPro/imagery";
import {
  cardOfferFor,
  profileServices,
  providerProfileHref,
  validProviderId,
  type ProfileMedia,
  type ProfileService,
} from "@/lib/providerProfile/model";
import { fetchPublicProviderServicePhotos } from "@/lib/providerProfile/publicMedia";
import { fetchPublicProviderOffers, type ProviderOffers } from "@/lib/providerProfile/publicOffers";

type Category = { id: string; name: string; description: string | null; icon: string | null };
type CatalogService = { id: string; name: string; category_id: string };
type Contractor = {
  id: string;
  name: string;
  logo_url: string | null;
  bio: string | null;
  location: string | null;
  badges: string[] | null;
  services: string[] | null;
  years_experience: number | null;
  our_promise: string | null;
  verified_specialty: string | null;
};

type DirectoryData = {
  categories: Category[];
  services: CatalogService[];
  contractors: Contractor[];
  /** Published offers for the listed providers, or the fact that they could not be read. */
  offers: ProviderOffers;
  /** Service-linked photos by provider. null: they could not be read, so every card keeps its logo. */
  photos: Map<string, ProfileMedia[]> | null;
};

/** Labels for the pictured services until the catalog has loaded; the catalog's own name replaces them. */
const EXPLORE_LABELS: Record<(typeof EXPLORE_SERVICE_IDS)[number], string> = {
  "lawn-mowing": "Lawn Care",
  "house-cleaning": "House Cleaning",
  "pool-service": "Pool Service",
  handyman: "Handyman",
  "pressure-washing": "Pressure Washing",
};

const NO_MEDIA: readonly ProfileMedia[] = [];

function formatServiceName(slug: string) {
  return slug.replace(/-/g, " ").replace(/\b\w/g, (character) => character.toUpperCase());
}

/**
 * Next.js navigations to this same page (the header link, a profile's return link) change the
 * address without remounting the directory. This reports every such change; the directory then
 * reads the address itself, so a stale value from a pending transition is never applied.
 */
function AddressWatcher({ onChange }: { onChange: () => void }) {
  const params = useSearchParams();
  useEffect(() => { onChange(); }, [params, onChange]);
  return null;
}

/**
 * TRACE-206: the Find a Pro hero, service tiles and results. One client component because the
 * hero's search, the tiles and the filters all drive the same result list. Its static parts are
 * in the prerendered page; the listing is read in the browser exactly as before.
 */
export function FindAProDirectory() {
  const supabase = useMemo(() => createClient(), []);
  const [data, setData] = useState<DirectoryData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [search, setSearch] = useState("");
  const [requested, setRequested] = useState<{ categoryId: string | null; serviceId: string | null }>({ categoryId: null, serviceId: null });
  const [visibleCount, setVisibleCount] = useState(RESULTS_PAGE);
  const resultsHeading = useRef<HTMLHeadingElement>(null);

  /**
   * TRACE-156, TRACE-206: search (?q=) and the one filter (?category= or ?service=) live in the
   * address, so a reload, a shared link, Back and a return from a profile all show the same list.
   */
  const readAddress = useCallback(() => {
    const params = new URLSearchParams(window.location.search);
    setSearch(params.get("q") ?? "");
    const next = requestedFilter(params);
    setRequested((current) => (current.categoryId === next.categoryId && current.serviceId === next.serviceId ? current : next));
  }, []);

  useEffect(() => {
    // The address is outside React; this reads it once on arrival and again on Back and Forward.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    readAddress();
    // Back and Forward show another list, so paging starts again.
    const onPop = () => { setVisibleCount(RESULTS_PAGE); readAddress(); };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [readAddress]);

  useEffect(() => {
    let cancelled = false;

    async function loadDirectory() {
      setIsLoading(true);
      setLoadError(false);

      try {
        const [categoriesResult, servicesResult, contractorsResult] = await Promise.all([
          supabase.from("service_categories").select("id, name, description, icon").eq("is_active", true).order("sort_order"),
          supabase.from("services_catalog").select("id, name, category_id").eq("is_active", true),
          // TRACE-104: only approved, eligible providers with real content (server-decided).
          supabase.rpc("r0_public_providers"),
        ]);

        if (categoriesResult.error) throw categoriesResult.error;
        if (servicesResult.error) throw servicesResult.error;
        if (contractorsResult.error) throw contractorsResult.error;

        const contractors = (contractorsResult.data ?? []) as Contractor[];
        const ids = contractors.map((contractor) => contractor.id);
        // TRACE-156: published offers for exactly the listed providers, read in batches. A
        // failure here leaves the directory standing with unpriced cards; it is not a reason to
        // hide a listed provider, and it never shows a lower amount. TRACE-206: their
        // service-linked photos are read the same way, and a failure there costs only the photos.
        const [offers, photos] = await Promise.all([
          fetchPublicProviderOffers(ids, supabase),
          fetchPublicProviderServicePhotos(ids, supabase).catch((reason) => {
            console.warn("Public provider service photos are unavailable", reason);
            return null;
          }),
        ]);

        if (!cancelled) {
          setData({
            categories: (categoriesResult.data ?? []) as Category[],
            services: (servicesResult.data ?? []) as CatalogService[],
            contractors,
            offers,
            photos,
          });
        }
      } catch (error) {
        console.error("Unable to load provider directory", error);
        if (!cancelled) setLoadError(true);
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    }

    void loadDirectory();
    return () => {
      cancelled = true;
    };
  }, [supabase]);

  const serviceNames = useMemo(() => new Map((data?.services ?? []).map((service) => [service.id, service.name])), [data]);
  const serviceName = useCallback((id: string) => serviceNames.get(id) ?? formatServiceName(id), [serviceNames]);

  /** The catalog names the shared profile model reads, as its own record. */
  const catalogNames = useMemo(() => Object.fromEntries((data?.services ?? []).map((service) => [service.id, service.name])), [data]);

  /**
   * Each listed provider's published services, from the one batched offer read. A provider with
   * no published offer simply has none; `offersUnavailable` is the separate case where the read
   * failed and no absence can be claimed.
   */
  const offersUnavailable = data?.offers.status === "unavailable";
  const servicesByProvider = useMemo(() => {
    const byProvider = new Map<string, ProfileService[]>();
    if (data?.offers.status !== "ready") return byProvider;
    for (const [providerId, packages] of data.offers.packages) {
      byProvider.set(providerId, profileServices({ packages, serviceNames: catalogNames }));
    }
    return byProvider;
  }, [data, catalogNames]);

  // Until the catalog is read a requested id cannot be checked, so nothing is narrowed yet.
  const filter = useMemo<DirectoryFilter>(() => (data ? resolveFilter(requested, data) : ALL_FILTER), [data, requested]);
  const activeLabel = data ? filterLabel(filter, data) : null;
  const chips = useMemo(() => (data ? categoriesWithProviders(data.categories, data.services, data.contractors) : []), [data]);
  const inFilter = useMemo(() => (data ? providersForFilter(data.contractors, filter, data.services) : []), [data, filter]);
  const results = useMemo(() => inFilter.filter((provider) => matchesSearch(provider, search, serviceName)), [inFilter, search, serviceName]);
  const context = useMemo(() => cardContextFor(filter, data?.services ?? []), [filter, data]);
  // TRACE-208: today's business in the owner-approved rotation. It is not affected by the search
  // or the filter, and the business keeps its ordinary card below.
  const spotlight = useMemo(() => (data ? spotlightFor(data.contractors, data.photos, spotlightDay(new Date())) : null), [data]);
  const totalVendors = data?.contractors.length ?? 0;
  const narrowed = filter.kind !== "all" || search.trim() !== "";

  /** Typing replaces the entry (Back leaves the directory); choosing a filter adds one. */
  const writeAddress = useCallback((state: { search: string; filter: DirectoryFilter }, mode: "push" | "replace") => {
    const address = directoryAddress(window.location.href, state);
    if (mode === "push") window.history.pushState(null, "", address);
    else window.history.replaceState(null, "", address);
  }, []);

  // Before the catalog is read the requested filter is unchecked but still the visitor's: typing
  // must not drop it from the address.
  const addressFilter = useMemo<DirectoryFilter>(() => {
    if (data) return filter;
    if (requested.serviceId) return { kind: "service", serviceId: requested.serviceId };
    if (requested.categoryId) return { kind: "category", categoryId: requested.categoryId };
    return ALL_FILTER;
  }, [data, filter, requested]);

  const updateSearch = useCallback((value: string) => {
    setSearch(value);
    setVisibleCount(RESULTS_PAGE);
    writeAddress({ search: value, filter: addressFilter }, "replace");
  }, [addressFilter, writeAddress]);

  // Once the catalog can check it, an unknown or doubled filter is dropped from the address too.
  useEffect(() => {
    if (!data) return;
    const url = new URL(window.location.href);
    const address = directoryAddress(url.href, { search: url.searchParams.get("q") ?? "", filter });
    if (address !== `${url.pathname}${url.search}${url.hash}`) window.history.replaceState(null, "", address);
  }, [data, filter]);

  /** A control that removes itself hands focus to the results, not to the top of the page. */
  const focusResults = useCallback(() => resultsHeading.current?.focus({ preventScroll: true }), []);

  const applyFilter = useCallback((next: DirectoryFilter) => {
    setVisibleCount(RESULTS_PAGE);
    if (sameFilter(next, filter)) return;
    setRequested({
      categoryId: next.kind === "category" ? next.categoryId : null,
      serviceId: next.kind === "service" ? next.serviceId : null,
    });
    writeAddress({ search, filter: next }, "push");
  }, [filter, search, writeAddress]);

  const clearAll = useCallback(() => {
    setSearch("");
    setRequested({ categoryId: null, serviceId: null });
    setVisibleCount(RESULTS_PAGE);
    writeAddress({ search: "", filter: ALL_FILTER }, filter.kind === "all" ? "replace" : "push");
    focusResults();
  }, [filter, writeAddress, focusResults]);

  const goToResults = useCallback(() => {
    document.getElementById(RESULTS_ANCHOR)?.scrollIntoView({ block: "start" });
    resultsHeading.current?.focus({ preventScroll: true });
  }, []);

  const submitSearch = useCallback((event: FormEvent) => {
    event.preventDefault();
    goToResults();
  }, [goToResults]);

  /**
   * TRACE-156 (P2B): the directory side of a profile's return. Opening a profile first records
   * which card was opened in this entry's address (replacing it), so the browser's Back returns
   * here with it; the profile's own "Providers" link builds the same address. Once the listing
   * has rendered, that card is brought back into view and its profile link takes focus, and the
   * marker is removed so a later reload starts at the top. Search and the filter stay.
   */
  const rememberOpened = useCallback((providerId: string) => {
    const url = new URL(window.location.href);
    url.searchParams.set("provider", providerId);
    window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
  }, []);

  const returnTo = useRef<string | null>(null);
  const goToReturnCard = useCallback(() => {
    if (!returnTo.current) return;
    const card = document.querySelector<HTMLElement>(`[data-provider-card="${CSS.escape(returnTo.current)}"]`);
    if (!card) return;
    returnTo.current = null;
    card.scrollIntoView({ block: "center" });
    card.querySelector<HTMLElement>("[data-provider-profile-link]")?.focus({ preventScroll: true });
  }, []);

  const positionRestored = useRef(false);
  useEffect(() => {
    if (isLoading || !data || positionRestored.current) return;
    positionRestored.current = true;
    const url = new URL(window.location.href);
    if (!url.searchParams.has("provider")) return;
    const providerId = validProviderId(url.searchParams.get("provider"));
    url.searchParams.delete("provider");
    window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
    const index = providerId ? results.findIndex((provider) => provider.id === providerId) : -1;
    if (index < 0 || !providerId) return;
    returnTo.current = providerId;
    // The card may sit past the first page of results: reveal that far, then go to it.
    if (index < visibleCount) goToReturnCard();
    // eslint-disable-next-line react-hooks/set-state-in-effect
    else setVisibleCount(pageSizeToReveal(index, visibleCount));
  }, [isLoading, data, results, visibleCount, goToReturnCard]);

  useEffect(() => { goToReturnCard(); }, [visibleCount, goToReturnCard]);

  const shown = results.slice(0, visibleCount);
  const revealMore = useCallback(() => {
    const first = visibleCount;
    setVisibleCount((current) => current + RESULTS_PAGE);
    // Focus moves to the first newly shown card's link, so keyboard users continue where they were.
    requestAnimationFrame(() => {
      document.querySelectorAll<HTMLElement>("[data-provider-card] [data-provider-profile-link]")[first]?.focus();
    });
  }, [visibleCount]);

  const exploreTiles = EXPLORE_SERVICE_IDS.filter((id) => !data || serviceNames.has(id));

  return (
    <>
      <Suspense fallback={null}><AddressWatcher onChange={readAddress} /></Suspense>

      <section aria-labelledby="find-a-pro-title" className="relative overflow-hidden bg-background">
        <div className="container-wide">
          <div className="relative z-10 pb-6 pt-8 sm:pb-8 sm:pt-12 lg:w-[46%] lg:py-20 xl:py-24">
            <h1 id="find-a-pro-title" className="text-balance text-[2.5rem] font-bold leading-[1.04] tracking-tight text-foreground sm:text-5xl xl:text-6xl">
              Find the right pro for your home.
            </h1>
            <p className="mt-4 max-w-md text-lg leading-relaxed text-muted-foreground sm:mt-5 sm:text-xl">
              Discover local professionals, explore their work and find services that fit your needs.
            </p>
            <form role="search" aria-label="Find professionals" onSubmit={submitSearch} className="mt-6 max-w-xl sm:mt-8">
              <label htmlFor="find-a-pro-search" className="block text-base font-semibold text-foreground">Service or professional</label>
              <div className="mt-2 flex flex-col gap-3 sm:flex-row">
                <div className="relative min-w-0 flex-1">
                  <Search aria-hidden="true" className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-muted-foreground" />
                  <input
                    id="find-a-pro-search"
                    type="search"
                    name="q"
                    autoComplete="off"
                    enterKeyHint="search"
                    maxLength={100}
                    placeholder="e.g. lawn care, pool service"
                    value={search}
                    onChange={(event) => updateSearch(event.target.value)}
                    className="h-12 w-full rounded-lg border border-border-strong bg-card pl-12 pr-4 text-base text-foreground placeholder:text-muted-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-commitment"
                  />
                </div>
                <Button type="submit" variant="commitment" size="lg" className="h-12 px-7 text-base">Find pros</Button>
              </div>
              <p className="mt-3 text-sm leading-5 text-muted-foreground">Search by business name, service or city. Results update as you type.</p>
            </form>
          </div>
          <figure className="mb-6 sm:mb-8 lg:absolute lg:inset-y-0 lg:right-0 lg:mb-0 lg:w-[58%]">
            <div data-find-a-pro-hero-photo className="relative aspect-[2/1] overflow-hidden rounded-2xl bg-secondary lg:absolute lg:inset-0 lg:aspect-auto lg:rounded-none lg:[mask-image:linear-gradient(to_right,transparent,black_24%)]">
              <picture>
                <source media="(min-width: 1024px)" type="image/webp" srcSet={hero.panel.srcSet} sizes="58vw" width={hero.panel.width} height={hero.panel.height} />
                <img
                  src={hero.banner.src}
                  srcSet={hero.banner.srcSet}
                  sizes="(min-width: 640px) calc(100vw - 3rem), calc(100vw - 2rem)"
                  width={hero.banner.width}
                  height={hero.banner.height}
                  alt={hero.alt}
                  fetchPriority="high"
                  decoding="async"
                  className="absolute inset-0 h-full w-full object-cover object-[60%_30%]"
                />
              </picture>
            </div>
            <figcaption className="mt-2 text-sm text-muted-foreground lg:absolute lg:bottom-3 lg:right-4 lg:mt-0 lg:rounded-md lg:bg-card lg:px-2 lg:py-1 lg:text-foreground">Representative image</figcaption>
          </figure>
        </div>
      </section>

      <section aria-labelledby="explore-by-service-title" className="bg-background py-8 md:py-10">
        <div className="container-wide">
          <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
            <h2 id="explore-by-service-title" className="text-[1.75rem] font-bold leading-tight tracking-tight text-foreground sm:text-4xl">Explore by service</h2>
            <Link href="/services" className="hidden min-h-11 items-center gap-1.5 text-base font-semibold text-commitment underline-offset-4 hover:underline sm:inline-flex">
              All services<ArrowRight aria-hidden="true" className="size-4" />
            </Link>
          </div>
          <ul className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-5 sm:gap-4">
            {exploreTiles.map((id) => {
              const photo = EXPLORE_SERVICE_PHOTOS[id];
              const current = filter.kind === "service" && filter.serviceId === id;
              return (
                <li key={id}>
                  <a
                    href={`/providers?service=${id}#${RESULTS_ANCHOR}`}
                    data-explore-service={id}
                    aria-current={current ? "true" : undefined}
                    onClick={(event) => {
                      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
                      event.preventDefault();
                      applyFilter({ kind: "service", serviceId: id });
                      goToResults();
                    }}
                    className={cn(
                      "group flex min-h-14 items-center gap-3 rounded-xl border border-border bg-card p-1.5 outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-commitment sm:block sm:border-0 sm:bg-transparent sm:p-0",
                      current && "border-commitment",
                    )}
                  >
                    <span className={cn("block size-12 shrink-0 overflow-hidden rounded-lg bg-secondary sm:aspect-[3/2] sm:size-auto sm:w-full sm:rounded-xl", current && "sm:outline sm:outline-2 sm:outline-offset-2 sm:outline-commitment")}>
                      <img src={photo.src} srcSet={photo.srcSet} sizes="(min-width: 1760px) 312px, (min-width: 1440px) 18vw, (min-width: 1280px) 15rem, (min-width: 640px) 19vw, 3rem" width={photo.width} height={photo.height} alt="" loading="lazy" decoding="async"
                        className={cn("h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03] motion-reduce:transition-none motion-reduce:group-hover:scale-100", photo.focus)} />
                    </span>
                    <span className="min-w-0 text-base font-semibold leading-snug text-foreground [overflow-wrap:anywhere] group-hover:underline group-hover:underline-offset-4 sm:mt-2.5 sm:block">
                      {serviceNames.get(id) ?? EXPLORE_LABELS[id]}
                      <span className="sr-only">: show professionals</span>
                    </span>
                  </a>
                </li>
              );
            })}
            <li className="sm:hidden">
              <Link href="/services" className="flex min-h-14 items-center justify-between gap-2 rounded-xl border border-border bg-card px-4 text-base font-semibold text-commitment">
                All services<ArrowRight aria-hidden="true" className="size-4 shrink-0" />
              </Link>
            </li>
          </ul>
          <p className="mt-3 text-sm text-muted-foreground">Representative images</p>
        </div>
      </section>

      {spotlight && data && (
        <ProviderSpotlight
          provider={spotlight}
          photo={spotlightPhotoFor(spotlight, data.photos?.get(spotlight.id))}
          services={(spotlight.services ?? []).map(serviceName)}
          href={providerProfileHref(spotlight.id, {})}
        />
      )}

      <section id={RESULTS_ANCHOR} aria-labelledby="find-a-professional-title" aria-busy={isLoading} className="scroll-mt-20 bg-background pb-12 pt-6 md:pb-16 md:pt-8">
        <div className="container-wide">
          <h2 id="find-a-professional-title" ref={resultsHeading} tabIndex={-1} className="text-[1.75rem] font-bold leading-tight tracking-tight text-foreground outline-none sm:text-4xl">Find a professional</h2>

          {isLoading ? (
            <>
              <p role="status" className="mt-3 text-base text-muted-foreground">Checking local availability</p>
              <DirectorySkeleton />
            </>
          ) : loadError || !data ? (
            <DirectoryUnavailable />
          ) : totalVendors === 0 ? (
            <GrowingNetwork />
          ) : (
            <>
              <div className="mt-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:gap-6">
                <p id="directory-filter-label" className="shrink-0 text-base text-muted-foreground">Explore professionals by service.</p>
                <ul aria-labelledby="directory-filter-label" data-directory-filters className="flex flex-wrap gap-2">
                  <li><FilterChip pressed={filter.kind === "all"} onClick={() => applyFilter(ALL_FILTER)}>All services</FilterChip></li>
                  {/* A service, or a category nobody is listed in, has no chip of its own. */}
                  {activeLabel && (filter.kind === "service" || (filter.kind === "category" && !chips.some(({ category }) => category.id === filter.categoryId))) && (
                    <li><FilterChip pressed onClick={() => { applyFilter(ALL_FILTER); focusResults(); }} removable>{activeLabel}</FilterChip></li>
                  )}
                  {chips.map(({ category, count }) => (
                    <li key={category.id}>
                      <FilterChip
                        pressed={filter.kind === "category" && filter.categoryId === category.id}
                        onClick={() => applyFilter({ kind: "category", categoryId: category.id })}
                        data-directory-category={category.id}
                      >
                        {category.name}
                        {/* The count is essential information, so it is not dimmed below the label. */}
                        <span className="ml-1.5 tabular-nums text-slate"><span aria-hidden="true">({count})</span><span className="sr-only">, {count} {count === 1 ? "professional" : "professionals"}</span></span>
                      </FilterChip>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="mt-5 flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-t border-border pt-4">
                <p role="status" data-results-summary className="text-base font-medium text-foreground">{resultsSummary(results.length, activeLabel, search)}</p>
                {narrowed && (
                  <button type="button" onClick={clearAll} className="inline-flex min-h-11 items-center gap-1.5 rounded-md text-base font-semibold text-commitment underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-commitment">
                    <X aria-hidden="true" className="size-4" />Clear search and filters
                  </button>
                )}
              </div>

              {results.length === 0 ? (
                <NoMatches
                  serviceId={filter.kind === "service" && inFilter.length === 0 ? filter.serviceId : null}
                  label={inFilter.length === 0 ? activeLabel : null}
                  onClear={clearAll}
                />
              ) : (
                <>
                  <ul className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 min-[1440px]:grid-cols-4!">
                    {shown.map((contractor) => {
                      const card = cardOfferFor(servicesByProvider.get(contractor.id) ?? [], context);
                      return (
                        <li key={contractor.id} className="min-w-0">
                          <ProviderDirectoryCard
                            anchorId={`provider-${contractor.id}`}
                            provider={contractor}
                            card={card}
                            unpriced={offersUnavailable ? "unavailable" : "no_offer"}
                            listedServices={(contractor.services ?? []).map(serviceName)}
                            // Only a photo the provider linked to the card's own service leads it.
                            media={data.photos?.get(contractor.id) ?? NO_MEDIA}
                            // A filtered card opens on the service it leads with; the profile offers
                            // All services from there. Search and the filter travel as validated
                            // values for the profile's return link.
                            href={providerProfileHref(contractor.id, {
                              serviceId: filter.kind === "service" ? filter.serviceId : filter.kind === "category" ? card?.service.id : null,
                              search,
                              categoryId: filter.kind === "category" ? filter.categoryId : null,
                              directoryServiceId: filter.kind === "service" ? filter.serviceId : null,
                            })}
                            onOpen={() => rememberOpened(contractor.id)}
                          />
                        </li>
                      );
                    })}
                  </ul>
                  {results.length > shown.length && (
                    <div className="mt-8 flex flex-col items-center gap-2">
                      <p className="text-sm text-muted-foreground">Showing {shown.length} of {results.length}</p>
                      <Button type="button" variant="outline" size="lg" onClick={revealMore} className="h-12 border-2 border-commitment px-7 text-base text-commitment hover:text-commitment">
                        Show more professionals
                      </Button>
                    </div>
                  )}
                </>
              )}
            </>
          )}
        </div>
      </section>
    </>
  );
}

function FilterChip({ pressed, removable = false, className, children, ...props }: React.ComponentProps<"button"> & { pressed: boolean; removable?: boolean }) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      className={cn(
        "inline-flex min-h-11 items-center rounded-full border px-4 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-commitment",
        pressed ? "border-commitment bg-commitment text-commitment-foreground" : "border-border-strong bg-card text-foreground hover:border-commitment",
        // The count keeps its own colour on a plain chip and takes the chip's on a pressed one.
        pressed && "[&_.text-slate]:text-commitment-foreground",
        className,
      )}
      {...props}
    >
      {children}
      {removable && <><X aria-hidden="true" className="ml-1.5 size-4" /><span className="sr-only">, remove filter</span></>}
    </button>
  );
}

function NoMatches({ serviceId, label, onClear }: { serviceId: string | null; label: string | null; onClear: () => void }) {
  return (
    <div data-directory-state="no-matches" className="mx-auto mt-8 max-w-2xl rounded-2xl border border-border bg-card p-8 text-center md:p-10">
      <Search aria-hidden="true" className="mx-auto size-9 text-muted-foreground" />
      <h3 className="mt-4 text-xl font-bold text-foreground">
        {label ? `No professionals are listed for ${label} yet.` : "No professionals match your search."}
      </h3>
      <p className="mx-auto mt-2 max-w-md text-base leading-relaxed text-muted-foreground">
        {label
          ? "Our local network is still growing. Join early access and we’ll let you know when services are ready in your area."
          : "Try a different business name, service or city, or clear your search to see every listed professional."}
      </p>
      <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
        <Button type="button" variant="commitment" size="lg" onClick={onClear} className="h-12 px-7 text-base">Clear search and filters</Button>
        {label
          ? <Link href={serviceId ? earlyAccessHref([serviceId]) : EARLY_ACCESS_PATH} className={cn(buttonVariants({ variant: "outline", size: "lg" }), "h-12 border-2 border-commitment px-7 text-base text-commitment hover:text-commitment")}>{EARLY_ACCESS_CTA}</Link>
          : <Link href="/services" className={cn(buttonVariants({ variant: "outline", size: "lg" }), "h-12 border-2 border-commitment px-7 text-base text-commitment hover:text-commitment")}>Browse services</Link>}
      </div>
    </div>
  );
}

function DirectorySkeleton() {
  return (
    <div aria-hidden="true" className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 min-[1440px]:grid-cols-4!">
      {/* Two full rows at every width: six placeholders, eight once the grid is four across. */}
      {Array.from({ length: 8 }).map((_, index) => (
        <div key={index} data-directory-placeholder className={cn("animate-pulse overflow-hidden rounded-xl ring-1 ring-border motion-reduce:animate-none", index >= 6 && "hidden min-[1440px]:block")}>
          <div className="aspect-[2/1] bg-muted" />
          <div className="space-y-4 p-6">
            <div className="h-5 w-2/3 rounded bg-muted" />
            <div className="h-4 w-1/2 rounded bg-muted" />
            <div className="h-4 w-full rounded bg-muted" />
          </div>
        </div>
      ))}
    </div>
  );
}

function DirectoryUnavailable() {
  return (
    <div data-directory-state="unavailable" className="mx-auto mt-8 max-w-2xl rounded-2xl border border-border bg-card p-8 text-center md:p-12">
      <ShieldCheck aria-hidden="true" className="mx-auto size-11 text-commitment" />
      <h3 className="mt-5 text-2xl font-bold text-foreground">Live provider availability is temporarily unavailable</h3>
      <p className="mx-auto mt-3 max-w-xl text-muted-foreground">
        We couldn&apos;t confirm current directory coverage. Please try again later. Booking is opening by invitation, and you can join early access now.
      </p>
      <div className="mt-7 flex flex-col justify-center gap-3 sm:flex-row">
        <EarlyAccessLink className={cn(buttonVariants({ variant: "commitment", size: "lg" }), "h-12 px-7 text-base")}>{EARLY_ACCESS_CTA}</EarlyAccessLink>
        <Link href="/contact" className={cn(buttonVariants({ variant: "outline", size: "lg" }), "h-12 border-2 border-commitment px-7 text-base text-commitment hover:text-commitment")}>Contact Us</Link>
      </div>
    </div>
  );
}

function GrowingNetwork() {
  return (
    <div data-directory-state="empty" className="mx-auto mt-8 max-w-2xl rounded-2xl border border-border bg-card p-8 text-center md:p-12">
      <ShieldCheck aria-hidden="true" className="mx-auto size-11 text-commitment" />
      <h3 className="mt-5 text-2xl font-bold text-foreground md:text-3xl">Our provider network is growing</h3>
      <p className="mx-auto mt-3 max-w-xl text-muted-foreground">
        We don&apos;t have public provider profiles to show in your area yet. Join early access to tell us what you need, and we&apos;ll let you know when services are ready in your area.
      </p>
      <div className="mt-7 flex flex-col justify-center gap-3 sm:flex-row">
        <EarlyAccessLink className={cn(buttonVariants({ variant: "commitment", size: "lg" }), "h-12 px-7 text-base")}>{EARLY_ACCESS_CTA}</EarlyAccessLink>
        <Link href="/vendors/apply" className={cn(buttonVariants({ variant: "outline", size: "lg" }), "h-12 border-2 border-commitment px-7 text-base text-commitment hover:text-commitment")}>Join as a Provider</Link>
      </div>
    </div>
  );
}
