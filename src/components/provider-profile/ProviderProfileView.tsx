"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, BadgeCheck, Check, RefreshCw, Star } from "lucide-react";
import { useKeepActionClearOfConsent } from "@/components/analytics/consentLayout";
import { ProfileBusinessFacts } from "@/components/provider-profile/ProfileBusinessFacts";
import { ProfileMediaGallery } from "@/components/provider-profile/ProfileMediaGallery";
import { BusinessSummary, OfferSummary, PackageSelector, QuoteSteps, ServiceList } from "@/components/provider-profile/ProfileOfferPanels";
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
  validSlug,
  type NextStepKind,
  type OfferSelection,
  type ProfileData,
  type ProfileViewer,
} from "@/lib/providerProfile/model";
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
const sectionLink = "inline-flex min-h-11 items-center border-b-2 border-transparent px-1 text-sm font-medium text-foreground hover:border-border-strong";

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
  const quoteSteps = (headingId: string) => chosen?.offer.kind === "quote"
    ? <QuoteSteps offer={chosen.offer} headingId={headingId} />
    : null;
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

  return <div data-profile={provider.id} data-profile-view={service?.id ?? "all"} className="mx-auto w-full max-w-6xl px-4 pb-36 pt-4 sm:px-8 lg:pb-16">
    <Link href={directoryHref} className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-sage-dark">
      <ArrowLeft aria-hidden="true" className="size-4" />Providers
    </Link>

    <header className="mt-2 flex flex-col gap-4 sm:flex-row sm:items-center sm:gap-6">
      <ProviderLogo name={provider.name} logoUrl={provider.logo_url} size="header" />
      <div className="min-w-0 sm:border-l sm:border-border sm:pl-6">
        <h1 className={cn("text-[1.75rem] font-semibold leading-9 tracking-tight text-foreground sm:text-4xl lg:text-[2.5rem] lg:leading-[3rem]", anywhere)}>{provider.name}</h1>
        {provider.location && <p className="mt-1 text-sm leading-5 text-muted-foreground">Based in {provider.location}</p>}
        {provider.tagline && <p className={cn("mt-2 text-base leading-6 text-foreground", anywhere)}>{provider.tagline}</p>}
        <p data-review-summary className="mt-2 flex items-center gap-1.5 text-sm text-muted-foreground">
          <Star aria-hidden="true" className="size-4" />{data.reviews ? summaryLine(data.reviews.summary) : "Reviews unavailable"}
        </p>
      </div>
    </header>

    {services.length > 0 && <div data-service-chooser className="mt-6">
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
        <legend className="text-base font-semibold text-foreground">What can we help with?</legend>
        <div className="mt-2 flex flex-wrap gap-2">
          {[{ id: null as string | null, name: "All services" }, ...services].map((option) => {
            const checked = (service?.id ?? null) === option.id;
            return <label
              key={option.id ?? "all"}
              className={cn(
                "relative inline-flex min-h-11 max-w-full cursor-pointer items-center gap-2 rounded-full border border-border-strong bg-card px-4 py-2 text-sm font-medium text-foreground has-checked:border-commitment has-checked:bg-accent-soft has-checked:font-semibold has-focus-visible:ring-3 has-focus-visible:ring-ring",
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
              {checked && <Check aria-hidden="true" className="size-4 shrink-0 text-sage-dark" />}
              <span>{option.name}</span>
            </label>;
          })}
        </div>
      </fieldset>
    </div>}

    <p role="status" aria-live="polite" data-profile-announcement className="sr-only">{announcement}</p>

    {uncheckedId && <div data-unchecked-service role="note" className="mt-4 rounded-xl border border-border-strong bg-secondary p-4">
      <p className={cn("text-base font-semibold text-foreground", anywhere)}>
        {uncheckedName ?? "The linked service"} can&apos;t be shown right now.
      </p>
      <p className="mt-1 text-sm text-foreground">
        We couldn&apos;t read {provider.name}&apos;s published prices, so we can&apos;t confirm what they offer. Nothing has been assumed.
      </p>
    </div>}

    {selection.kind === "unavailable" && <div data-unavailable-service role="note" className="mt-4 rounded-xl border border-border-strong bg-secondary p-4">
      <p className={cn("text-base font-semibold text-foreground", anywhere)}>
        {unavailableName ?? "The linked service"} is not currently offered by {provider.name}.
      </p>
      <p className="mt-1 text-sm text-foreground">
        {services.length > 0
          ? "It may have been withdrawn or changed. All services are shown instead; choose one above to see its current offer."
          : "It may have been withdrawn or changed. This provider has no published services right now."}
      </p>
    </div>}

    <nav aria-label="Profile sections" className="mt-4 flex flex-wrap gap-x-4 border-b border-border">
      <a href="#profile-services" className={sectionLink}>Work &amp; services</a>
      <a href="#profile-about" className={sectionLink}>About</a>
      <a href="#profile-reviews" className={sectionLink}>Reviews</a>
      <a href="#profile-area" className={sectionLink}>Service area</a>
    </nav>

    <div id="profile-services" className="mt-6 grid scroll-mt-24 gap-6 lg:grid-cols-[minmax(0,1fr)_22rem] lg:gap-8">
      <div className="min-w-0 space-y-6">
        {/* Phones and tablets: the decision details come before the large media. */}
        <div className="lg:hidden">{summary(`${id}-summary-inline`)}{quoteSteps(`${id}-quote-steps-inline`)}</div>

        <ProfileMediaGallery
          key={`${provider.id}:${viewKey}`}
          providerName={provider.name}
          logoUrl={provider.logo_url}
          items={media.items}
          general={media.general}
          serviceName={service?.name ?? null}
          unavailable={data.mediaStatus === "unavailable"}
        />

        {/* The provider's own media always comes first. This photo is labelled and kept apart from it. */}
        {illustration && <ProfileServiceIllustration
          key={`illustration:${illustration.serviceId}`}
          image={illustration}
          providerName={provider.name}
        />}

        {service && offerSelection
          ? <PackageSelector key={service.id} service={service} selection={offerSelection} onChange={changeOffer} idPrefix={`${id}-${service.id}`} interactiveExtras={interactiveExtras} />
          : services.length > 0 && <ServiceList heading="Explore services" headingId={`${id}-explore`} services={services} onSelect={selectFromList} />}
      </div>

      <aside className="hidden lg:block">
        <div className="sticky top-24 rounded-xl bg-card p-6 ring-1 ring-border-strong">
          {summary(`${id}-summary-aside`)}
          {action("mt-5 w-full text-base")}
          <p className="mt-2 text-center text-sm text-muted-foreground">{step.note}</p>
          {quoteSteps(`${id}-quote-steps-aside`)}
          <a href="#profile-area" className="mt-3 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-sage-dark">See service area<ArrowRight aria-hidden="true" className="size-4" /></a>
        </div>
      </aside>
    </div>

    <div className="mt-10 space-y-8">
      <section id="profile-about" aria-labelledby={`${id}-about`} className="scroll-mt-24 border-t border-border pt-8">
        <h2 id={`${id}-about`} className={cn("text-2xl font-semibold text-foreground", anywhere)}>About {provider.name}</h2>
        {provider.bio
          ? <p className="mt-3 max-w-3xl whitespace-pre-line text-base leading-6 text-foreground">{provider.bio}</p>
          : <p className="mt-3 text-base text-muted-foreground">This provider has not added a business description yet.</p>}
        {badges.length > 0 && <ul aria-label="Credentials" className="mt-4 flex flex-wrap gap-2">
          {badges.map((badge) => <li key={badge} className="flex min-h-9 items-center gap-2 rounded-lg bg-sage-light px-3 text-sm font-medium text-sage-dark">
            <BadgeCheck aria-hidden="true" className="size-4" />{badge}
          </li>)}
        </ul>}
        {data.business && <ProfileBusinessFacts business={data.business} providerName={provider.name} />}
      </section>

      <section id="profile-reviews" aria-labelledby={`${id}-reviews`} className="scroll-mt-24 border-t border-border pt-8">
        <h2 id={`${id}-reviews`} className="text-2xl font-semibold text-foreground">Customer reviews</h2>
        {!data.reviews && <div data-reviews="unavailable" className="mt-3 rounded-xl bg-secondary p-4">
          <p className="text-base font-semibold text-foreground">Reviews could not be loaded</p>
          <p className="mt-1 text-sm text-slate">No rating or review count is shown until they can be read.</p>
          {onRetryReviews && <Button type="button" variant="outline" className="mt-3" onClick={onRetryReviews}><RefreshCw aria-hidden="true" />Try again</Button>}
        </div>}
        {data.reviews && <>
          <p className="mt-1 text-base text-muted-foreground">{summaryLine(data.reviews.summary)}</p>
          {/* Public reviews carry no service label, so the same list appears in every service view. */}
          {data.reviews.summary.count > 0 && services.length > 1 && <p data-reviews-scope className="mt-1 text-sm text-muted-foreground">Reviews shown are for the business overall.</p>}
          {data.reviews.reviews.length === 0
            ? <p data-reviews="empty" className="mt-3 text-sm text-muted-foreground">Published feedback appears here as reviews become available.</p>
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
      </section>

      {service && questions.length > 0 && <section aria-labelledby={`${id}-questions`} className="border-t border-border pt-8">
        <h2 id={`${id}-questions`} className={cn("text-2xl font-semibold text-foreground", anywhere)}>Questions about {service.name.toLowerCase()}</h2>
        <div className="mt-3 divide-y divide-border border-y border-border">
          {questions.map((question, index) => <details key={question.id} open={index === 0} className="group">
            <summary className={cn("flex min-h-11 cursor-pointer items-center py-2 text-base font-semibold text-foreground", anywhere)}>{question.question}</summary>
            <div className="pb-4">
              <p className="text-base leading-6 text-foreground">{question.answer}</p>
              <p className="mt-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">{question.source === "provider" ? "From the provider" : "Marketplace policy"}</p>
            </div>
          </details>)}
        </div>
      </section>}

      {/* Not keyed by view: the ZIP a visitor entered stays through service changes. */}
      <ProfileServiceArea
        providerName={provider.name}
        serviceName={service?.name ?? null}
        serviceArea={data.serviceArea}
        marketplaceZips={data.marketplaceZips}
        directoryHref={directoryHref}
        onRetry={onRetryCoverage}
      />

      {service && <div className="border-t border-border pt-8">
        <ServiceList
          heading="Other services"
          headingId={`${id}-other`}
          services={services.filter((candidate) => candidate.id !== service.id)}
          onSelect={selectFromList}
          allServices
        />
      </div>}
    </div>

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
