// TRACE-203: the fixed wording of /pricing. Each line restates the page it replaces, the
// early-access wording (TRACE-103) or CFG-002; sources are listed in
// governance/PRICING-PAGE-CONCEPT-C.md §2. No rate, count or service appears here.

export const PRICING_HEADLINE = { lead: "Know what your home services", accent: "cost." } as const;
export const PRICING_INTRO = "Find real starting prices from local providers, or understand when a custom quote is needed before work begins.";
/** The previous page's three assurances, unchanged. */
export const PRICING_ASSURANCES = ["No hidden fees", "Quotes approved before work starts", "Scope agreed upfront"] as const;

export const EXPLORER_TITLE = "Explore service pricing";
export const EXPLORER_INTRO = "Search the catalog and compare one-time and recurring rates.";
export const EXPLORER_AREA = "Lee County, Florida · Coverage varies by address";
export const EXPLORER_DISCLOSURE = "Only prices from active provider packages are shown. Starting rates are not final quotes, and coverage is not confirmed for your specific address.";

export const LOOKUP_ERROR = {
  title: "We couldn’t load current pricing and availability.",
  body: "Nothing is shown until it loads, so no price or availability here is out of date. You can still join early access.",
  retry: "Try again",
} as const;
export const EMPTY_CATALOG = { title: "No services are listed right now.", body: "The catalog loaded and has no active services. Join early access and we’ll let you know when services are ready in your area." } as const;
export const NO_RESULTS = { title: "No services match your search and filters.", body: "Check the spelling, or clear the filters to see the whole catalog." } as const;
export const LOADING_LABEL = "Checking current pricing and availability…";

export const DETAIL_COPY = {
  fixed: "These are published starting rates from active provider packages, not a final quote. Your price depends on the actual scope and is confirmed before work begins.",
  quote: "A provider confirms your scope and price before work begins. No amount is shown until then.",
  sourcing: "No listed provider offers this service through Mercurius yet. Join early access to show interest. A provider, a price or a date is not promised.",
  invitation: "Booking opens by invitation, and coverage is not confirmed for your specific address. Joining early access with this service selected does not create a request or a booking.",
} as const;

export const PRICE_FACTORS = [
  { key: "size", title: "Size and condition", body: "Square footage, bedrooms or yard size, access and the condition of the work area can affect pricing." },
  { key: "frequency", title: "How often you need service", body: "Recurring plans may use different per-visit rates than one-time work. Your actual rate is shown before you confirm." },
  { key: "scope", title: "Scope and add-ons", body: "Extras like inside windows, deep cleans or specialty equipment may add cost." },
] as const;

export const PRICING_QUESTIONS = [
  { question: "Are starting prices final prices?", answer: "No. Published rates are starting points from active provider packages. Your final price depends on the actual scope, and we always confirm the total before any work begins." },
  { question: "Why do some services show a custom quote?", answer: "Some work needs more detail before a provider can price it. Those services are labeled “Quote available” before you ask, and we never present a catalog estimate as a live rate." },
  { question: "Can I book services today?", answer: "Booking is opening by invitation. Join early access to show interest in a service, and we’ll invite Lee County homeowners in stages as services are ready in their area." },
  { question: "What does “Not available yet in your area” mean?", answer: "No listed provider offers that service through Mercurius yet. You can still join early access to show interest. A provider, a price or a date is not promised." },
] as const;

export const CLOSING = { title: "Ready to find the right service?", body: "Booking opens by invitation. Join early access and we’ll let you know when services are ready in your area." } as const;
