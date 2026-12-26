// TRACE-205, extended by TRACE-207 (Wave 2): the reviewed editorial content of the public service pages (/services/<id>).
//
// A service has a page only when it has an entry here. Each entry is written and reviewed for that
// service; nothing is generated from the catalog. No price, rate, provider, count or availability
// state appears in this file: those come from the governed catalog and provider reads at request
// time (model.ts, ServiceLive.tsx, ServiceProviders.tsx). Sources for each claim are listed in
// governance/SERVICE-DETAIL-PAGES.md §2.

export const SERVICE_DETAIL_IDS = ["lawn-mowing", "house-cleaning", "pool-service", "handyman", "deep-cleaning", "window-cleaning", "move-in-cleaning", "gutter-cleaning"] as const;
export type ServiceDetailId = (typeof SERVICE_DETAIL_IDS)[number];

export type DetailPhoto = {
  src: string;
  srcSet: string;
  width: number;
  height: number;
  /** Empty when the text beside the photo already says what it shows. */
  alt: string;
};

export type FactorIcon = "size" | "frequency" | "condition" | "scope" | "equipment" | "access" | "windows" | "height";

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
export const RELATED_TILE_PHOTOS: Readonly<Record<string, DetailPhoto>> = {
  ...Object.fromEntries(
    ["lawn-fertilization", "shrub-hedge-trimming", "mulching-bed-care", "deep-cleaning", "window-cleaning", "move-in-cleaning"]
      .map((id) => [id, photo(DETAIL, id, "tile", [480, 720, 960], 3 / 2)]),
  ),
  // The same photo as that service's own page, so a tile and its destination match.
  ...Object.fromEntries(["house-cleaning", "pool-service", "gutter-cleaning"].map((id) => [id, photo(DETAIL, id, "hero", [640, 960, 1280], 3 / 2)])),
  handyman: photo("homeowners", "mosaic-handyman", "tile", [480, 720, 960], 3 / 2),
};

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
  "deep-cleaning": {
    id: "deep-cleaning",
    noun: "deep cleaning",
    headline: { lead: "A deeper clean. A", accent: "fresher home." },
    intro: "Explore deep cleaning from local providers in Lee County.",
    overview: {
      title: "A more thorough clean for your home",
      body: "Deep cleaning goes beyond routine upkeep, with more time on the areas and build-up a regular visit does not reach. What it covers varies by provider and is agreed with you before work begins.",
      points: ["Closer attention to the areas you choose", "One-time or recurring visits, where a provider offers them", "Scope and price confirmed before work begins"],
    },
    related: ["house-cleaning", "move-in-cleaning", "window-cleaning"],
    factors: [
      { icon: "size", title: "Home size", body: "Square footage and the number of bedrooms and bathrooms." },
      { icon: "condition", title: "Condition", body: "Heavier build-up and areas that need detailed work take more time." },
      { icon: "scope", title: "Scope and add-ons", body: "The rooms and surfaces you choose, and any extra tasks you ask for." },
    ],
    providers: { title: "Explore local deep cleaning providers", intro: "Providers listed on Mercurius for deep cleaning. Open a profile to see what each one publishes." },
    faqs: [
      { question: "How is deep cleaning different from routine cleaning?", answer: "House cleaning is routine upkeep. Deep cleaning is a separate service for a more thorough clean, usually with more time on build-up and detailed areas. The provider confirms what a visit includes before work begins." },
      { question: "What affects the starting rate?", answer: "The size of your home, its condition and the scope you choose. A published rate is a starting rate from an active provider package, and your price is confirmed before work begins." },
      { question: "Can I ask for appliances or other extra tasks?", answer: "You can ask. Whether a task is included or priced separately depends on the provider, who confirms it with you before work begins." },
      { question: "When can I book?", answer: INVITATION_ANSWER },
    ],
    closing: { title: "Ready for a deeper clean?" },
    meta: {
      title: "Deep cleaning in Lee County, Florida | Mercurius Marketplace",
      description: "Deep cleaning from local providers in Lee County, Florida: what it covers, what affects the price, and listed providers. Booking opens by invitation.",
    },
    photos: {
      hero: photo(DETAIL, "deep-cleaning", "hero", [640, 960, 1280], 3 / 2, "A cleaner in a grey polo, apron and gloves wiping a white kitchen counter with a blue cloth, a spray bottle beside her and palm trees beyond the window."),
      closing: photo(DETAIL, "deep-cleaning", "closing", [960, 1440, 1920], 21 / 9),
    },
  },
  "window-cleaning": {
    id: "window-cleaning",
    noun: "window cleaning",
    headline: { lead: "Clearer windows.", accent: "Brighter spaces." },
    intro: "Explore window cleaning from local providers in Lee County.",
    overview: {
      title: "Window cleaning for your home",
      body: "Window cleaning covers the glass of your home, inside, outside or both, where a provider offers it. Access and scope vary from home to home, and screens or tracks are cleaned only when that is offered and agreed.",
      points: ["Interior and exterior glass, where offered", "Screens and tracks only when agreed", "Scope and price confirmed before work begins"],
    },
    related: ["house-cleaning", "deep-cleaning", "gutter-cleaning"],
    factors: [
      { icon: "windows", title: "Window count and type", body: "How many windows and doors, and their size and style." },
      { icon: "height", title: "Access and height", body: "Upper floors, landscaping and anything else that changes how the glass is reached." },
      { icon: "condition", title: "Condition and extras", body: "Heavy soiling, and screens, tracks or other extras you agree with the provider." },
    ],
    providers: { title: "Explore local window cleaning providers", intro: "Providers listed on Mercurius for window cleaning. Open a profile to see what each one publishes." },
    faqs: [
      { question: "Can I ask for interior and exterior cleaning?", answer: "It depends on the provider. Some offer interior glass, exterior glass or both. The provider confirms what a visit covers before work begins." },
      { question: "Are screens and tracks included?", answer: "Not always. Screens and tracks are cleaned only when a provider offers it and agrees it with you. Ask before work begins." },
      { question: "How is access reflected in a quote?", answer: "Windows that are high or hard to reach take more time and equipment. A provider takes that into account when confirming your scope and price." },
      { question: "When can I book?", answer: INVITATION_ANSWER },
    ],
    closing: { title: "Ready for brighter spaces?" },
    meta: {
      title: "Window cleaning in Lee County, Florida | Mercurius Marketplace",
      description: "Window cleaning from local providers in Lee County, Florida: what affects a quote, starting rates where published, and listed providers. Booking opens by invitation.",
    },
    photos: {
      hero: photo(DETAIL, "window-cleaning", "hero", [640, 960, 1280], 3 / 2, "A window cleaner in a dark polo drawing a squeegee across a floor-to-ceiling window from inside a bright living room, with palm trees and blue sky beyond the glass."),
      closing: photo(DETAIL, "window-cleaning", "closing", [960, 1440, 1920], 21 / 9),
    },
  },
  "move-in-cleaning": {
    id: "move-in-cleaning",
    noun: "move-in cleaning",
    headline: { lead: "A fresh start for your", accent: "new home." },
    intro: "Explore move-in cleaning from local providers in Lee County.",
    overview: {
      title: "Get your home ready for the next chapter",
      body: "Move-in cleaning prepares a home before you settle in. Tell the provider whether the home is empty or furnished and which areas matter most; the scope and timing are agreed with you before work begins.",
      points: ["Cleaning before you settle in", "Priority areas agreed with the provider", "Scope and price confirmed before work begins"],
    },
    related: ["house-cleaning", "deep-cleaning", "window-cleaning"],
    factors: [
      { icon: "size", title: "Home size and layout", body: "Square footage, the number of rooms and how the home is laid out." },
      { icon: "condition", title: "Condition and occupancy", body: "The state the home was left in, and whether it is empty or furnished." },
      { icon: "scope", title: "Scope and access", body: "The areas and tasks you ask for, and when the provider can get into the home." },
    ],
    providers: { title: "Explore local move-in cleaning providers", intro: "Providers listed on Mercurius for move-in cleaning. Open a profile to see what each one publishes." },
    faqs: [
      { question: "Does the home have to be empty?", answer: "No. An empty home is usually easier to clean, but a provider can tell you what is possible with furniture or boxes in place before confirming the scope." },
      { question: "How does move-in cleaning differ from deep cleaning?", answer: "Both are more thorough than routine cleaning. Move-in cleaning is arranged around a move, often in an empty home. Deep cleaning is a separate service in the catalog for a home you already live in." },
      { question: "Can I discuss timing around moving day?", answer: "Yes, with the provider. A date depends on their availability and on access to the home, and nothing is scheduled until it is confirmed with you." },
      { question: "When can I book?", answer: INVITATION_ANSWER },
    ],
    closing: { title: "Ready to make yourself at home?" },
    meta: {
      title: "Move-in cleaning in Lee County, Florida | Mercurius Marketplace",
      description: "Move-in cleaning from local providers in Lee County, Florida: preparing a home, what affects the price, and listed providers. Booking opens by invitation.",
    },
    photos: {
      hero: photo(DETAIL, "move-in-cleaning", "hero", [640, 960, 1280], 3 / 2, "A cleaner in a grey polo wiping a kitchen counter in an unfurnished home, with stacked moving boxes and a sunlit empty room behind her."),
      closing: photo(DETAIL, "move-in-cleaning", "closing", [960, 1440, 1920], 21 / 9),
    },
  },
  "gutter-cleaning": {
    id: "gutter-cleaning",
    noun: "gutter cleaning",
    headline: { lead: "Clear gutters. Better", accent: "peace of mind." },
    intro: "Explore gutter cleaning from local providers in Lee County.",
    overview: {
      title: "Care for your home’s exterior",
      body: "Gutter cleaning removes leaves and debris from gutters as part of routine exterior upkeep, where a provider offers it. Access and condition vary from home to home. Repairs, roof work and other extras are separate and confirmed with you first.",
      points: ["Routine debris removal", "Extras confirmed separately", "Scope and price confirmed before work begins"],
    },
    related: ["handyman", "pool-service", "window-cleaning"],
    factors: [
      { icon: "size", title: "Gutter length and layout", body: "How much gutter there is and how it runs around the home." },
      { icon: "height", title: "Height and access", body: "The height of the home and how the gutters can be reached." },
      { icon: "condition", title: "Debris and condition", body: "How much debris has built up, and the state of the gutters." },
    ],
    providers: { title: "Explore local gutter cleaning providers", intro: "Providers listed on Mercurius for gutter cleaning. Open a profile to see what each one publishes." },
    faqs: [
      { question: "How do providers quote gutter cleaning?", answer: "A provider looks at the length and layout of the gutters, the height of the home, access and the amount of debris, then confirms your scope and price before work begins." },
      { question: "Are repairs or downspouts included?", answer: "It varies by provider. Clearing downspouts, repairs and anything else beyond routine debris removal are confirmed with you, and may be priced separately, before work begins." },
      { question: "What if my gutters are difficult to access?", answer: "Tell the provider about the height of the home and anything in the way. They decide how the work can be done and confirm whether they can take it on." },
      { question: "When can I book?", answer: INVITATION_ANSWER },
    ],
    closing: { title: "Ready to care for your gutters?" },
    meta: {
      title: "Gutter cleaning in Lee County, Florida | Mercurius Marketplace",
      description: "Gutter cleaning from local providers in Lee County, Florida: what affects a quote, starting rates where published, and listed providers. Booking opens by invitation.",
    },
    photos: {
      hero: photo(DETAIL, "gutter-cleaning", "hero", [640, 960, 1280], 3 / 2, "A worker in a grey polo, cap and gloves standing on the ground and reaching a long pole brush up to the white gutter of a stucco home with a tile roof, palm trees behind."),
      closing: photo(DETAIL, "gutter-cleaning", "closing", [960, 1440, 1920], 21 / 9),
    },
  },
};
