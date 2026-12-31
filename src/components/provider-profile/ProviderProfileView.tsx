"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, BadgeCheck, Check, MapPin, MessageSquare, RefreshCw, Star } from "lucide-react";
import { useKeepActionClearOfConsent } from "@/components/analytics/consentLayout";
import { ProfileBusinessFacts } from "@/components/provider-profile/ProfileBusinessFacts";
import { ProfileMediaGallery } from "@/components/provider-profile/ProfileMediaGallery";
import { BusinessSummary, OfferSummary, PackageSelector, QuoteSteps, ServiceCards, ServiceList, servicesSummaryLine } from "@/components/provider-profile/ProfileOfferPanels";
import { ProfileServiceArea } from "@/components/provider-profile/ProfileServiceArea";
import { ProfileServiceIllustration } from "@/components/provider-profile/ProfileServiceIllustration";
import { ProviderLogo } from "@/components/provider-profile/ProviderCover";
import { PublicReviewAuthor } from "@/components/reviews/PublicReviewAuthor";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { displayedProviderBadges } from "@/lib/providerBadges";
import {
  cadenceLabel,
  cadencePriceLabel,
  catalogServiceName,
  mediaForService,
  nextStepCopy,
  pricePreview,
  profileServices,
  questionsForService,
  reconcileOfferSelection,
  resolveServiceSelection,
  selectedOffer,
  selectionAnnouncement,
  serviceDisplayName,
  statedYearsExperience,
  validSlug,
  type NextStepKind,
  type OfferSelection,
  type ProfileData,
  type ProfileViewer,
} from "@/lib/providerProfile/model";
import { FIND_A_PRO_CLOSING_IMAGE as closingPhoto } from "@/lib/findAPro/imagery";
import { serviceIllustration } from "@/lib/providerProfile/serviceImagery";
import { summaryLine } from "@/lib/reviews/serviceReview";
import { cn } from "@/lib/utils";

export type NextStepContext = {
  serviceId: string | null;
  offerId: string | null;
  frequency: string | null;
  addons: Record<string, number>;
  /** What the action does for this viewer (see nextStepCopy). */
  kind: NextStepKind;
};

const anywhere = "[overflow-wrap:anywhere]";

/**
 * Shared provider profile composition. It follows the profile interior reference (visual
 * direction approved by the owner, 2026-11-05) and the initial gallery layout/design the owner
 * approved on 2026-11-17 as the implementation baseline. The live route (/providers/[id],
 * TRACE-156 P2B) and the gated review gallery both render it. It renders only what it is given:
 * eligibility, prices, reviews, coverage and admission are decided before the data arrives here.
 */
export function ProviderProfileView({
  data, requestedServiceId, onServiceChange, viewer, directoryHref, onNextStep,
  onRetryReviews, onRetryCoverage, onRetryOffers, interactiveExtras = true,
}: {
  data: ProfileData;
  /** The URL's service choice; null or empty is All services. */
  requestedServiceId: string | null;
  onServiceChange: (serviceId: string | null) => void;
  viewer: ProfileViewer;
  directoryHref: string;
  onNextStep: (context: NextStepContext) => void;
  onRetryReviews?: () => void;
  onRetryCoverage?: () => void;
  onRetryOffers?: () => void;
  /**
   * true (the gallery): optional extras are chosen here with a local service-subtotal preview.
   * false (live profiles): extras are published information and are chosen in the request step,
   * whose server calculation is the only price authority (TRACE-112).
   */
  interactiveExtras?: boolean;
}) {
  const id = useId();
  const { provider } = data;
  const offersUnavailable = data.offersStatus === "unavailable";
  const services = useMemo(() => (offersUnavailable ? [] : profileServices(data)), [data, offersUnavailable]);
  // With unreadable offers a linked service can be neither shown nor called withdrawn.
  const uncheckedId = offersUnavailable ? validSlug(requestedServiceId) : null;
  const selection = resolveServiceSelection(offersUnavailable ? null : requestedServiceId, services);
  const service = selection.kind === "service" ? selection.service : null;
  const viewKey = service?.id
    ?? (selection.kind === "unavailable" ? `unavailable:${selection.requestedId}` : uncheckedId ? `unchecked:${uncheckedId}` : "all");

  // Package, cadence and extras belong to one service view. Any change of view, including
  // Back and Forward, discards them, so a choice made for one service never prices another.
  const [stored, setStored] = useState<OfferSelection | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const [seenView, setSeenView] = useState(viewKey);
  if (seenView !== viewKey) {
    setSeenView(viewKey);
    setStored(null);
    setAnnouncement(uncheckedId
      ? `Prices for ${provider.name} couldn't be read, so the linked service can't be shown right now.`
      : selectionAnnouncement(provider.name, selection, services));
  }
  const offerSelection = service ? reconcileOfferSelection(service, stored) : null;
  const chosen = service && offerSelection ? selectedOffer(service, offerSelection) : null;

  // The phone action bar reports its height so the analytics prompt sits above it.
  const actionBar = useRef<HTMLDivElement>(null);
  useKeepActionClearOfConsent(actionBar);

  // One service choice, two controls: a dropdown on phones and tablets, chips on desktop. Both
  // read and write the same value, so the choice is the same whichever is on screen.
  // Selecting from a list that then leaves the page returns focus to whichever is displayed.
  const dropdown = useRef<HTMLSelectElement>(null);
  const chips = useRef<HTMLFieldSetElement>(null);
  const focusChooser = useRef(false);
  useEffect(() => {
    if (!focusChooser.current) return;
    focusChooser.current = false;
    if (dropdown.current && dropdown.current.getClientRects().length > 0) dropdown.current.focus();
    else chips.current?.querySelector<HTMLInputElement>("input:checked")?.focus();
  }, [viewKey]);
  const selectFromList = (serviceId: string | null) => {
    focusChooser.current = true;
    onServiceChange(serviceId);
  };

  const changeOffer = (next: OfferSelection) => {
    if (!service) return;
    const reconciled = reconcileOfferSelection(service, next);
    setStored(reconciled);
    const { offer, cadence } = selectedOffer(service, reconciled);
    setAnnouncement(cadence
      ? interactiveExtras
        ? `${offer.name}, ${cadenceLabel(cadence.frequency).toLowerCase()}: ${pricePreview(offer, cadence, reconciled.addons).totalLabel} service subtotal.`
        : `${offer.name}, ${cadenceLabel(cadence.frequency).toLowerCase()}: ${cadencePriceLabel(cadence)}.`
      : `${offer.name}: quote after walkthrough.`);
  };

  const media = mediaForService(data.media, service?.id ?? null);
  const illustration = serviceIllustration(service?.id ?? null, media.general);
  const questions = service ? questionsForService(data.questions, service.id) : [];
  const badges = displayedProviderBadges(provider.badges);
  const step = nextStepCopy(viewer, chosen ? chosen.offer.kind : "all", { hasServices: services.length > 0 });
  const next = () => {
    if (step.kind === "pending") return;
    if (step.kind === "choose_service") {
      // The request must stay bound to a service of this provider, so one is chosen here first.
      focusChooser.current = true;
      if (services.length === 1) onServiceChange(services[0].id);
      else {
        focusChooser.current = false;
        if (dropdown.current && dropdown.current.getClientRects().length > 0) dropdown.current.focus();
        else chips.current?.querySelector<HTMLInputElement>("input:checked, input")?.focus();
        setAnnouncement(`Choose a service to request from ${provider.name}.`);
      }
      return;
    }
    onNextStep({
      serviceId: service?.id ?? null,
      offerId: chosen?.offer.id ?? null,
      frequency: chosen?.cadence?.frequency ?? null,
      addons: interactiveExtras ? offerSelection?.addons ?? {} : {},
      kind: step.kind,
    });
  };
  // The requested id comes from the link: it is only ever looked up as an own catalog name.
  const unavailableName = selection.kind === "unavailable" ? catalogServiceName(data.serviceNames, selection.requestedId) : null;
  const uncheckedName = uncheckedId ? catalogServiceName(data.serviceNames, uncheckedId) : null;
  const listedServices = (data.listedServiceIds ?? []).map((serviceId) => serviceDisplayName(serviceId, data.serviceNames));
  const summary = (headingId: string) => service && offerSelection
    ? <OfferSummary
      service={service}
      selection={offerSelection}
      headingId={headingId}
      interactiveExtras={interactiveExtras}
      sizeGuide={chosen ? data.sizeGuides?.[chosen.offer.id] ?? null : null}
    />
    : <BusinessSummary
      providerName={provider.name}
      services={services}
      headingId={headingId}
      offersUnavailable={offersUnavailable}
      listedServices={listedServices}
      onRetry={onRetryOffers}
    />;
  const summaryLabel = chosen?.offer.kind === "quote" ? "Quote summary" : "Selected package";
  const action = (className: string) => <Button
    type="button"
    variant="commitment"
    size="lg"
    className={className}
    onClick={next}
    loading={step.kind === "pending"}
    focusableWhenDisabled
    data-next-step={step.kind}
  >
    {step.label}{step.kind === "retry" ? <RefreshCw aria-hidden="true" /> : <ArrowRight aria-hidden="true" />}
  </Button>;

  const reviewed = !!data.reviews && data.reviews.summary.count > 0;
  const compactReviews = !data.reviews || data.reviews.reviews.length === 0;
  const business = data.business;
  const hasFacts = !!business && (
    statedYearsExperience(business.yearsExperience) !== null || (business.completedJobs ?? 0) > 0
    || !!business.verifiedSpecialty || !!business.ourPromise || !!business.videoUrl
  );
  const hasAbout = !!provider.bio || badges.length > 0 || hasFacts;
  const areaLink = (className: string) => <a href="#profile-area" data-area-link className={cn("inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-foreground underline-offset-4 hover:underline", className)}>
    <MapPin aria-hidden="true" className="size-5 shrink-0 text-sage-dark" />Check your service area<ArrowRight aria-hidden="true" className="size-4 shrink-0 text-coral-dark" />
  </a>;

  const gallery = <ProfileMediaGallery
    key={`${provider.id}:${viewKey}`}
    providerName={provider.name}
    items={media.items}
    general={media.general}
    serviceName={service?.name ?? null}
    unavailable={data.mediaStatus === "unavailable"}
  />;

  const about = hasAbout && <section id="profile-about" aria-labelledby={`${id}-about`} className="scroll-mt-24 border-t border-border pt-8">
    <h2 id={`${id}-about`} className={cn("text-2xl font-semibold text-foreground", anywhere)}>About {provider.name}</h2>
    {provider.bio && <p className="mt-3 max-w-3xl whitespace-pre-line text-base leading-6 text-foreground">{provider.bio}</p>}
    {badges.length > 0 && <ul aria-label="Credentials" className="mt-4 flex flex-wrap gap-2">
      {badges.map((badge) => <li key={badge} className="flex min-h-9 items-center gap-2 rounded-lg bg-sage-light px-3 text-sm font-medium text-sage-dark">
        <BadgeCheck aria-hidden="true" className="size-4" />{badge}
      </li>)}
    </ul>}
    {business && <ProfileBusinessFacts business={business} providerName={provider.name} />}
  </section>;

  const reviews = <section id="profile-reviews" aria-labelledby={`${id}-reviews`} className="min-w-0 scroll-mt-24">
    <h2 id={`${id}-reviews`} className="flex items-center gap-2 text-2xl font-semibold text-foreground"><MessageSquare aria-hidden="true" className="size-6 shrink-0 text-coral-dark" />Reviews</h2>
    {!data.reviews && <div data-reviews="unavailable" className="mt-3 rounded-xl border border-border-strong p-4">
      <p className="text-base font-semibold text-foreground">Reviews could not be loaded</p>
      <p className="mt-1 text-sm text-slate">No rating or review count is shown until they can be read.</p>
      {onRetryReviews && <Button type="button" variant="outline" className="mt-3" onClick={onRetryReviews}><RefreshCw aria-hidden="true" />Try again</Button>}
    </div>}
    {data.reviews && <>
      <p className="mt-2 text-base text-foreground">{summaryLine(data.reviews.summary)}</p>
      {/* Public reviews carry no service label, so the same list appears in every service view. */}
      {data.reviews.summary.count > 0 && services.length > 1 && <p data-reviews-scope className="mt-1 text-sm text-muted-foreground">Reviews shown are for the business overall.</p>}
      {data.reviews.reviews.length === 0
        ? <p data-reviews="empty" className="mt-1 text-sm text-muted-foreground">Published feedback appears here as reviews become available.</p>
        : <ul data-reviews="list" className="mt-4 divide-y divide-border">
          {data.reviews.reviews.map((review) => <li key={review.id} className="py-4 first:pt-0">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-3">
                <PublicReviewAuthor />
                <p className="flex items-center gap-0.5" role="img" aria-label={`${review.rating} out of 5 stars`}>
                  {Array.from({ length: 5 }, (_, star) => <Star key={star} aria-hidden="true" className={cn("size-4", star < review.rating ? "fill-sage-dark text-sage-dark" : "text-border-strong")} />)}
                </p>
              </div>
              <p className="text-sm text-muted-foreground"><time dateTime={review.created_at}>{formatDate(review.created_at)}</time>{review.edited && " · Edited"}</p>
            </div>
            {review.comment && <p className={cn("mt-2 text-base leading-6 text-foreground", anywhere)}>{review.comment}</p>}
          </li>)}
        </ul>}
    </>}
  </section>;

  return <div data-profile={provider.id} data-profile-view={service?.id ?? "all"} className="mx-auto w-full max-w-6xl px-4 pb-36 pt-4 sm:px-8 lg:pb-16">
    <Link href={directoryHref} className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-foreground underline-offset-4 hover:underline">
      <ArrowLeft aria-hidden="true" className="size-4 text-coral-dark" />Find a Pro
    </Link>

    <header className="mt-1 flex flex-col gap-x-8 gap-y-3 lg:flex-row lg:items-center lg:justify-between">
      <div className="flex min-w-0 flex-col gap-4 sm:flex-row sm:items-center sm:gap-6">
        <ProviderLogo name={provider.name} logoUrl={provider.logo_url} size="header" />
        <div className="min-w-0 sm:border-l sm:border-border sm:pl-6">
          <h1 className={cn("text-[1.75rem] font-semibold leading-9 tracking-tight text-foreground sm:text-[2rem] sm:leading-10 lg:text-4xl", anywhere)}>{provider.name}</h1>
          {provider.location && <p className="mt-1.5 flex items-center gap-1.5 text-sm font-medium leading-5 text-foreground">
            <MapPin aria-hidden="true" className="size-4 shrink-0 text-coral-dark" />Based in {provider.location}
          </p>}
          {provider.tagline && <p className={cn("mt-1.5 text-base leading-6 text-foreground", anywhere)}>{provider.tagline}</p>}
          {/* A rating is stated only when there is one. No reviews, and reviews that could not be read, are said in the reviews section. */}
          {reviewed && data.reviews && <p data-review-summary className="mt-1.5 flex items-center gap-1.5 text-sm text-muted-foreground">
            <Star aria-hidden="true" className="size-4 fill-sage-dark text-sage-dark" />{summaryLine(data.reviews.summary)}
          </p>}
        </div>
      </div>
      {areaLink("shrink-0 lg:border-l lg:border-border lg:pl-8")}
    </header>

    {services.length > 0 && <div data-service-chooser className="mt-5 border-b border-border pb-4">
      {/* Phones and tablets: the dropdown of the approved mobile composition. */}
      <div className="lg:hidden">
        <label htmlFor={`${id}-service-select`} className="block text-base font-semibold text-foreground">What can we help with?</label>
        <Select
          ref={dropdown}
          id={`${id}-service-select`}
          value={service?.id ?? ""}
          onChange={(event) => onServiceChange(event.target.value || null)}
          className="mt-2 sm:max-w-md"
        >
          <option value="">All services</option>
          {services.map((option) => <option key={option.id} value={option.id}>{option.name}</option>)}
        </Select>
      </div>

      {/* Desktop: every choice visible. */}
      <fieldset ref={chips} className="hidden lg:block">
        <legend className="sr-only">What can we help with?</legend>
        <div className="flex flex-wrap gap-2">
          {[{ id: null as string | null, name: "All services" }, ...services].map((option) => {
            const checked = (service?.id ?? null) === option.id;
            return <label
              key={option.id ?? "all"}
              className={cn(
                "relative inline-flex min-h-11 max-w-full cursor-pointer items-center gap-2 rounded-full border border-border-strong bg-card px-4 py-2 text-sm font-medium text-foreground hover:border-foreground has-checked:border-coral-dark has-checked:bg-coral-soft has-checked:font-semibold has-focus-visible:ring-3 has-focus-visible:ring-ring",
                anywhere,
              )}
            >
              <input
                type="radio"
                name={`${id}-service`}
                value={option.id ?? ""}
                checked={checked}
                onChange={() => onServiceChange(option.id)}
                className="sr-only"
              />
              {checked && <Check aria-hidden="true" className="size-4 shrink-0 text-coral-dark" />}
              <span>{option.name}</span>
            </label>;
          })}
        </div>
      </fieldset>
    </div>}

    <p role="status" aria-live="polite" data-profile-announcement className="sr-only">{announcement}</p>

    {uncheckedId && <div data-unchecked-service role="note" className="mt-4 rounded-xl border border-border-strong bg-card p-4">
      <p className={cn("text-base font-semibold text-foreground", anywhere)}>
        {uncheckedName ?? "The linked service"} can&apos;t be shown right now.
      </p>
      <p className="mt-1 text-sm text-foreground">
        We couldn&apos;t read {provider.name}&apos;s published prices, so we can&apos;t confirm what they offer. Nothing has been assumed.
      </p>
    </div>}

    {selection.kind === "unavailable" && <div data-unavailable-service role="note" className="mt-4 rounded-xl border border-border-strong bg-card p-4">
      <p className={cn("text-base font-semibold text-foreground", anywhere)}>
        {unavailableName ?? "The linked service"} is not currently offered by {provider.name}.
      </p>
      <p className="mt-1 text-sm text-foreground">
        {services.length > 0
          ? "It may have been withdrawn or changed. All services are shown instead; choose one above to see its current offer."
          : "It may have been withdrawn or changed. This provider has no published services right now."}
      </p>
    </div>}

    {service && offerSelection
      /* Selected service: the decision first. Offer and summary sit together, ahead of any large photo. */
      ? <div id="profile-services" className="mt-6 scroll-mt-24 space-y-8">
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem] lg:gap-8">
          <div className="min-w-0 space-y-5">
            <h2 data-service-title className={cn("text-[1.75rem] font-semibold leading-9 tracking-tight text-foreground sm:text-[2rem] sm:leading-10", anywhere)}>{service.name}</h2>
            <PackageSelector key={service.id} service={service} selection={offerSelection} onChange={changeOffer} idPrefix={`${id}-${service.id}`} interactiveExtras={interactiveExtras} />
            {/* Phones and tablets: the summary stacks under the choice it describes. */}
            <div className="overflow-hidden rounded-xl ring-1 ring-border-strong lg:hidden">
              <p className="bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground">{summaryLabel}</p>
              <div className="p-4">{summary(`${id}-summary-inline`)}</div>
            </div>
          </div>

          <aside className="hidden lg:block">
            <div className="sticky top-24 overflow-hidden rounded-xl bg-card ring-1 ring-border-strong">
              <p className="bg-primary px-6 py-2.5 text-sm font-semibold text-primary-foreground">{summaryLabel}</p>
              <div className="p-6">
                {summary(`${id}-summary-aside`)}
                {action("mt-5 w-full text-base")}
                <p className="mt-2 text-center text-sm text-muted-foreground">{step.note}</p>
                {areaLink("mt-2")}
              </div>
            </div>
          </aside>
        </div>

        {chosen?.offer.kind === "quote" && <QuoteSteps offer={chosen.offer} headingId={`${id}-quote-steps`} />}

        {gallery}

        {/* The provider's own media always comes first. This photo is labelled and kept apart from it. */}
        {illustration && <ProfileServiceIllustration
          key={`illustration:${illustration.serviceId}`}
          image={illustration}
          providerName={provider.name}
        />}

        {questions.length > 0 && <section aria-labelledby={`${id}-questions`} className="border-t border-border pt-8">
          <h2 id={`${id}-questions`} className={cn("text-2xl font-semibold text-foreground", anywhere)}>Questions about {service.name.toLowerCase()}</h2>
          <div className="mt-3 divide-y divide-border rounded-xl border border-border-strong px-4">
            {questions.map((question, index) => <details key={question.id} open={index === 0} className="group">
              <summary className={cn("flex min-h-11 cursor-pointer items-center py-2 text-base font-semibold text-foreground", anywhere)}>{question.question}</summary>
              <div className="pb-4">
                <p className="text-base leading-6 text-foreground">{question.answer}</p>
                <p className="mt-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">{question.source === "provider" ? "From the provider" : "Marketplace policy"}</p>
              </div>
            </details>)}
          </div>
        </section>}

        {about}

        <div className="border-t border-border pt-8">
          <ServiceList
            heading="Other services"
            headingId={`${id}-other`}
            services={services.filter((candidate) => candidate.id !== service.id)}
            onSelect={selectFromList}
            allServices
          />
        </div>
      </div>
      /* All services: the business first. Services to choose from, then its own photos and details. */
      : <div id="profile-services" className="mt-6 scroll-mt-24 space-y-8">
        {services.length > 0
          ? <ServiceCards
            heading={`Explore ${provider.name}\u2019s services`}
            headingId={`${id}-explore`}
            intro={`${services.length} published service${services.length === 1 ? "" : "s"}: ${servicesSummaryLine(services)}`}
            services={services}
            media={data.media}
            onSelect={selectFromList}
          />
          : <div className="rounded-xl border border-border-strong bg-card p-5">{summary(`${id}-summary-inline`)}</div>}
        {gallery}
        {about}
      </div>}

    {/* Not keyed by view: the ZIP a visitor entered stays through service changes. */}
    <div className={cn("mt-8 grid gap-8 border-t border-border pt-8", compactReviews && "lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] lg:gap-10")}>
      <ProfileServiceArea
        providerName={provider.name}
        serviceName={service?.name ?? null}
        serviceArea={data.serviceArea}
        marketplaceZips={data.marketplaceZips}
        directoryHref={directoryHref}
        onRetry={onRetryCoverage}
      />
      <div className={cn("min-w-0", compactReviews ? "border-t border-border pt-8 lg:border-l lg:border-t-0 lg:pl-10 lg:pt-0" : "border-t border-border pt-8")}>{reviews}</div>
    </div>

    {/* The closing action (DVPE-D10). The photo is decorative and labelled; the action is the one this viewer already has. */}
    <section data-profile-closing aria-labelledby={`${id}-closing`} className="mt-10 overflow-hidden rounded-2xl border border-border bg-card lg:grid lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <figure className="relative">
        <picture>
          <source media="(min-width: 640px)" type="image/webp" srcSet={closingPhoto.wide.srcSet} sizes="(min-width: 1024px) 32rem, calc(100vw - 4rem)" width={closingPhoto.wide.width} height={closingPhoto.wide.height} />
          <img src={closingPhoto.banner.src} srcSet={closingPhoto.banner.srcSet} sizes="calc(100vw - 2rem)" width={closingPhoto.banner.width} height={closingPhoto.banner.height} alt="" loading="lazy" decoding="async"
            className="aspect-[5/2] w-full bg-secondary object-cover sm:aspect-[7/2] lg:absolute lg:inset-0 lg:aspect-auto lg:h-full" />
        </picture>
        <figcaption className="absolute bottom-2 left-2 rounded-md bg-card px-2 py-0.5 text-xs text-muted-foreground">Representative image</figcaption>
      </figure>
      <div className="p-5 sm:p-8 lg:py-10">
        <h2 id={`${id}-closing`} className={cn("text-balance text-2xl font-semibold leading-tight tracking-tight text-foreground sm:text-3xl", anywhere)}>
          {step.kind === "early_access" ? "Booking is opening by invitation." : `Your next step with ${provider.name}`}
        </h2>
        {/* One visible action and note at every width: phones carry both in the fixed bar, a selected service beside its summary. */}
        {service && offerSelection
          ? <a href="#profile-services" className="mt-3 hidden min-h-11 items-center gap-2 text-sm font-semibold text-foreground underline-offset-4 hover:underline lg:inline-flex">
            Review your {chosen?.offer.kind === "quote" ? "quote summary" : "selected package"}<ArrowRight aria-hidden="true" className="size-4 -rotate-90 text-coral-dark" />
          </a>
          : <>
            <p className="mt-2 hidden text-base text-muted-foreground lg:block">{step.note}</p>
            {action("mt-5 hidden px-8 text-base lg:inline-flex")}
          </>}
      </div>
    </section>

    {/* Phones and tablets: one visible action, clear of the device safe area. */}
    <div ref={actionBar} data-profile-action-bar className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-card px-4 pb-[calc(0.5rem+env(safe-area-inset-bottom))] pt-3 lg:hidden">
      {action("w-full text-base")}
      <p className="mt-1 text-center text-xs text-muted-foreground">{step.note}</p>
    </div>
  </div>;
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "America/New_York" }).format(new Date(value));
}
