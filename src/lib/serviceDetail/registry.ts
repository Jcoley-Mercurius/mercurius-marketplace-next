// TRACE-205: the reviewed editorial content of the public service pages (/services/<id>).
//
// A service has a page only when it has an entry here. Each entry is written and reviewed for that
// service; nothing is generated from the catalog. No price, rate, provider, count or availability
// state appears in this file: those come from the governed catalog and provider reads at request
// time (model.ts, ServiceLive.tsx, ServiceProviders.tsx). Sources for each claim are listed in
// governance/SERVICE-DETAIL-PAGES.md §2.

export const SERVICE_DETAIL_IDS = ["lawn-mowing", "house-cleaning", "pool-service", "handyman"] as const;
export type ServiceDetailId = (typeof SERVICE_DETAIL_IDS)[number];

export type DetailPhoto = {
  src: string;
  srcSet: string;
  width: number;
  height: number;
  /** Empty when the text beside the photo already says what it shows. */
  alt: string;
};

export type FactorIcon = "size" | "frequency" | "condition" | "scope" | "equipment" | "access";

export type ServiceDetailEntry = {
  id: ServiceDetailId;
  /** The service in running text, lower case: "lawn care". */
  noun: string;
  headline: { lead: string; accent: string };
  intro: string;
  overview: { title: string; body: string; points: readonly string[] };
  /** Catalog ids, most relevant first. A tile is shown only for an active service with a reviewed photo. */
  related: readonly string[];
  factors: readonly { icon: FactorIcon; title: string; body: string }[];
  providers: { title: string; intro: string };
  faqs: readonly { question: string; answer: string }[];
  closing: { title: string };
  meta: { title: string; description: string };
  photos: { hero: DetailPhoto; closing: DetailPhoto };
};

/** An existing reviewed file set: `/images/<folder>/<key>-<crop>-<width>.webp`. */
function photo(folder: string, key: string, crop: string, widths: readonly number[], ratio: number, alt = ""): DetailPhoto {
  const file = (width: number) => `/images/${folder}/${key}-${crop}-${width}.webp`;
  const largest = widths[widths.length - 1];
  return {
    src: file(widths[Math.min(1, widths.length - 1)]),
    srcSet: widths.map((width) => `${file(width)} ${width}w`).join(", "),
    width: largest,
    height: Math.round(largest / ratio),
    alt,
  };
}

const DETAIL = "service-detail";

/**
 * Photos made for the related-service tiles of these pages, by catalog id. A service without one
 * here falls back to its reviewed illustrative photo (serviceImagery.ts); with neither, no tile.
 */
export const RELATED_TILE_PHOTOS: Readonly<Record<string, DetailPhoto>> = Object.fromEntries(
  ["lawn-fertilization", "shrub-hedge-trimming", "mulching-bed-care", "deep-cleaning", "window-cleaning", "move-in-cleaning"]
    .map((id) => [id, photo(DETAIL, id, "tile", [480, 720, 960], 3 / 2)]),
);

const INVITATION_ANSWER = "Booking is opening by invitation. Join early access with this service selected to show interest, and we’ll invite Lee County homeowners in stages as services are ready in their area. Joining does not create a request or a booking.";

export const SERVICE_DETAIL_REGISTRY: Readonly<Record<ServiceDetailId, ServiceDetailEntry>> = {
  "lawn-mowing": {
    id: "lawn-mowing",
    noun: "lawn care",
    headline: { lead: "A better-looking lawn. Less work for", accent: "you." },
    intro: "Explore lawn care from local providers in Lee County.",
    overview: {
      title: "Lawn care, tailored to your home",
      body: "Lawn care usually means mowing, edging and keeping the yard tidy through Southwest Florida’s long growing season. What a visit covers varies by provider and is confirmed with you before work begins.",
      points: ["Mowing, edging and yard upkeep", "One-time or recurring visits, where a provider offers them", "Scope and price confirmed before work begins"],
    },
    related: ["lawn-fertilization", "shrub-hedge-trimming", "mulching-bed-care"],
    factors: [
      { icon: "size", title: "Lawn size", body: "The area to be mowed and edged, including side and back yards." },
      { icon: "frequency", title: "Frequency", body: "How often you want service. A one-time visit and a recurring schedule can be priced differently." },
      { icon: "condition", title: "Property condition", body: "Overgrowth, slopes, obstacles and gate access can change the time a visit takes." },
    ],
    providers: { title: "Explore local lawn care providers", intro: "Providers listed on Mercurius for lawn care. Open a profile to see what each one publishes." },
    faqs: [
      { question: "How is my lawn care priced?", answer: "Where a provider publishes a package, this page shows its starting rate and the frequency it applies to. Otherwise a provider prices your lawn after seeing its size and condition. Either way, your scope and price are confirmed before work begins." },
      { question: "Can I get recurring lawn care?", answer: "Recurring visits depend on the provider. Any recurring rate shown on this page names its own frequency, and a rate for one frequency is never restated as another." },
      { question: "What does a lawn care visit include?", answer: "It varies by provider. Mowing and edging are typical; trimming shrubs, fertilizing and irrigation work are separate services in the catalog. The provider confirms what is included before work begins." },
      { question: "When can I book?", answer: INVITATION_ANSWER },
    ],
    closing: { title: "Ready to take care of your lawn?" },
    meta: {
      title: "Lawn care in Lee County, Florida | Mercurius Marketplace",
      description: "Lawn care from local providers in Lee County, Florida: what affects the price, starting rates where published, and listed providers. Booking opens by invitation.",
    },
    photos: {
      hero: photo(DETAIL, "lawn-mowing", "hero", [640, 960, 1280], 3 / 2, "A worker in a green polo and cap pushing a mower across the striped front lawn of a white stucco home with a tile roof and palm trees."),
      closing: photo(DETAIL, "lawn-mowing", "closing", [960, 1440, 1920], 21 / 9),
    },
  },
  "house-cleaning": {
    id: "house-cleaning",
    noun: "house cleaning",
    headline: { lead: "A cleaner home. More time for", accent: "you." },
    intro: "Explore house cleaning from local providers in Lee County.",
    overview: {
      title: "Cleaning that fits your home",
      body: "House cleaning keeps kitchens, bathrooms and living spaces fresh between deeper cleans. What a visit covers varies by provider, and the price depends on the size and condition of your home.",
      points: ["Routine interior cleaning", "One-time or recurring visits, where a provider offers them", "Scope and price confirmed before work begins"],
    },
    related: ["deep-cleaning", "window-cleaning", "move-in-cleaning"],
    factors: [
      { icon: "size", title: "Home size", body: "Square footage and the number of bedrooms and bathrooms." },
      { icon: "frequency", title: "Frequency", body: "How often you want service. A one-time visit and a recurring schedule can be priced differently." },
      { icon: "scope", title: "Scope and add-ons", body: "The rooms and tasks you choose, and extras such as inside appliances or windows." },
    ],
    providers: { title: "Explore local house cleaning providers", intro: "Providers listed on Mercurius for house cleaning. Open a profile to see what each one publishes." },
    faqs: [
      { question: "Are the prices on this page final?", answer: "No. A published rate is a starting rate from an active provider package. Your price depends on your home and the scope you choose, and it is confirmed before work begins." },
      { question: "Can I choose recurring cleaning?", answer: "Recurring visits depend on the provider. Any recurring rate shown on this page names its own frequency, and a rate for one frequency is never restated as another." },
      { question: "What is the difference between house cleaning and deep cleaning?", answer: "House cleaning is routine upkeep. Deep cleaning is a separate service in the catalog for a more thorough clean. The provider confirms what each visit includes before work begins." },
      { question: "When can I book?", answer: INVITATION_ANSWER },
    ],
    closing: { title: "Ready for a cleaner home?" },
    meta: {
      title: "House cleaning in Lee County, Florida | Mercurius Marketplace",
      description: "House cleaning from local providers in Lee County, Florida: what affects the price, starting rates where published, and listed providers. Booking opens by invitation.",
    },
    photos: {
      hero: photo(DETAIL, "house-cleaning", "hero", [640, 960, 1280], 3 / 2, "A cleaner in a grey polo and apron wiping a kitchen island with a cloth, with a bright living room and palm trees beyond the glass doors behind her."),
      closing: photo(DETAIL, "house-cleaning", "closing", [960, 1440, 1920], 21 / 9),
    },
  },
  "pool-service": {
    id: "pool-service",
    noun: "pool service",
    headline: { lead: "A well-cared-for pool. More time to", accent: "enjoy it." },
    intro: "Explore pool service from local providers in Lee County.",
    overview: {
      title: "Pool care that suits your pool",
      body: "Pool service keeps the water balanced and the pool clean through the year. What a visit covers varies by provider and by pool, and is confirmed with you before work begins.",
      points: ["Water balance and routine cleaning", "Recurring visits, where a provider offers them", "Scope and price confirmed before work begins"],
    },
    related: ["lawn-mowing", "pest-control", "gutter-cleaning"],
    factors: [
      { icon: "size", title: "Pool size and type", body: "The size of the pool, and whether it has a spa, a screen enclosure or a salt system." },
      { icon: "frequency", title: "Frequency", body: "How often you want service. Each recurring rate applies to its own schedule." },
      { icon: "condition", title: "Water and equipment condition", body: "A pool that needs to be brought back into balance, or equipment that needs attention, can add work." },
    ],
    providers: { title: "Explore local pool service providers", intro: "Providers listed on Mercurius for pool service. Open a profile to see what each one publishes." },
    faqs: [
      { question: "How is pool service priced?", answer: "Where a provider publishes a package, this page shows its starting rate and the frequency it applies to. Otherwise a provider prices your pool after learning its size, type and condition. Either way, your scope and price are confirmed before work begins." },
      { question: "How often is a pool serviced?", answer: "That depends on the provider and the pool. Any recurring rate shown on this page names its own frequency, and a rate for one frequency is never restated as another." },
      { question: "Are chemicals and repairs included?", answer: "It varies by provider. The provider confirms what a visit includes, and anything priced separately, before work begins." },
      { question: "When can I book?", answer: INVITATION_ANSWER },
    ],
    closing: { title: "Ready for an easier pool season?" },
    meta: {
      title: "Pool service in Lee County, Florida | Mercurius Marketplace",
      description: "Pool service from local providers in Lee County, Florida: what affects the price, starting rates where published, and listed providers. Booking opens by invitation.",
    },
    photos: {
      hero: photo(DETAIL, "pool-service", "hero", [640, 960, 1280], 3 / 2, "A technician in a navy polo skimming a clear blue pool with a long-handled net inside a screened enclosure, with palm trees beyond."),
      closing: photo("homeowners", "mosaic-pool-service", "tile", [640, 960, 1440], 5 / 2),
    },
  },
  handyman: {
    id: "handyman",
    noun: "handyman work",
    headline: { lead: "Get those home projects", accent: "taken care of." },
    intro: "Explore handyman work from local providers in Lee County.",
    overview: {
      title: "Help with the small jobs",
      body: "A handyman takes on the odd jobs, installs and minor repairs that pile up around a home. Because every job is different, a provider usually confirms the scope and price with you before work begins.",
      points: ["Odd jobs, installs and minor repairs", "One job or a list of several", "Scope and price confirmed before work begins"],
    },
    related: ["plumbing-repair", "painting-interior", "gutter-cleaning"],
    factors: [
      { icon: "scope", title: "The job list", body: "What needs doing and how many tasks. A short list and a full day of work are priced differently." },
      { icon: "equipment", title: "Materials and parts", body: "Whether you supply fixtures and parts or the provider does." },
      { icon: "access", title: "Access and condition", body: "Ladder work, tight spaces and repairs that uncover more work can change the time a job takes." },
    ],
    providers: { title: "Explore local handyman providers", intro: "Providers listed on Mercurius for handyman work. Open a profile to see what each one publishes." },
    faqs: [
      { question: "How is handyman work priced?", answer: "Where a provider publishes a package, this page shows its starting rate. Otherwise a provider prices the job after learning what needs doing. Either way, your scope and price are confirmed before work begins." },
      { question: "What kinds of jobs can a handyman do?", answer: "Odd jobs, installs and minor repairs. Plumbing, electrical work, painting and other trades are separate services in the catalog, and a provider tells you if a job needs one of them." },
      { question: "Can I ask for several small jobs at once?", answer: "You can describe everything you need. The provider confirms what they will take on, and the price, before work begins." },
      { question: "When can I book?", answer: INVITATION_ANSWER },
    ],
    closing: { title: "Ready to clear your to-do list?" },
    meta: {
      title: "Handyman services in Lee County, Florida | Mercurius Marketplace",
      description: "Handyman work from local providers in Lee County, Florida: what affects the price, starting rates where published, and listed providers. Booking opens by invitation.",
    },
    photos: {
      hero: photo("homeowners", "mosaic-handyman", "tile", [480, 720, 960], 3 / 2, "A worker in a cap using a cordless drill to fix an outdoor wall lantern beside a front door."),
      closing: photo("services-page", "closing-home", "wide", [960, 1440, 1920], 2),
    },
  },
};
