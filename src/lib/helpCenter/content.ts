// TRACE-218 (provisional): the Help Center's maintained content. The ten questions, answers,
// links and link labels are the approved FAQ copy, unchanged and in their original order; the
// parity test in tests/unit/help-center-content.test.ts holds them to that. Topics, tags and
// audiences only organise and find the answers. They add no policy.

export type HelpTopicId =
  | "getting-started"
  | "services-availability"
  | "pricing-quotes"
  | "requests-appointments"
  | "quality-support"
  | "vendor-resources";

export type HelpAudience = "homeowner" | "vendor";

export type HelpTopic = {
  id: HelpTopicId;
  title: string;
  description: string;
};

export type HelpAnswer = {
  /** Stable, non-sensitive fragment id, used for disclosure and same-site deep links. */
  id: string;
  question: string;
  answer: string;
  href?: string;
  linkLabel?: string;
  topic: HelpTopicId;
  audiences: readonly HelpAudience[];
  tags: readonly string[];
};

export const HELP_TOPICS: readonly HelpTopic[] = [
  { id: "getting-started", title: "Getting started", description: "Mercurius, early access and coverage" },
  { id: "services-availability", title: "Services & availability", description: "What you can request and where" },
  { id: "pricing-quotes", title: "Pricing & quotes", description: "Live prices and quote requests" },
  { id: "requests-appointments", title: "Requests & appointments", description: "How requests work and changes" },
  { id: "quality-support", title: "Quality & support", description: "Provider review and service concerns" },
  { id: "vendor-resources", title: "Vendor resources", description: "Joining the Mercurius network" },
];

const BOTH: readonly HelpAudience[] = ["homeowner", "vendor"];
const HOMEOWNER: readonly HelpAudience[] = ["homeowner"];
const VENDOR: readonly HelpAudience[] = ["vendor"];

export const HELP_ANSWERS: readonly HelpAnswer[] = [
  {
    id: "what-is-mercurius",
    question: "What is Mercurius?",
    answer:
      "Mercurius is a managed home services platform for homeowners in Lee County, Florida. You tell us what your home needs, and we help confirm the scope, pricing, availability, and fit with a local service provider. We stay involved in the service experience instead of simply giving you a list of contractors to contact on your own.",
    topic: "getting-started",
    audiences: BOTH,
    tags: ["how it works", "homeowner", "platform"],
  },
  {
    id: "where-is-mercurius-available",
    question: "Where is Mercurius available?",
    answer:
      "Mercurius serves Lee County, Florida, including Cape Coral, Fort Myers, Lehigh Acres and the Lee County part of Bonita Springs. Availability depends on the service, property location, and current provider capacity. Joining early access tells us where you are and which services you want; it does not promise a provider, a price or a date.",
    topic: "getting-started",
    audiences: BOTH,
    tags: ["lee county", "coverage", "zip", "fort myers", "cape coral", "area"],
  },
  {
    id: "how-does-requesting-a-service-work",
    question: "How does requesting a service work?",
    answer:
      "Booking is opening by invitation. Lee County homeowners can join early access now, and we invite homeowners in stages as approved providers become available. Once invited, you tell us what you need, where the service will take place, and your preferred timing. If the service has current provider-backed pricing, you can move toward booking more directly by confirming details such as the property, date, and time. If the service needs a quote, Mercurius coordinates the scope, availability, provider fit, and price with you before the booking is confirmed. We are building toward more automated, AI-assisted matching and booking over time, while keeping launch availability and confirmation steps clear.",
    href: "/early-access",
    linkLabel: "Join early access",
    topic: "requests-appointments",
    audiences: HOMEOWNER,
    tags: ["booking", "invitation", "early access", "request", "schedule"],
  },
  {
    id: "what-services-can-i-request",
    question: "What services can I request?",
    answer:
      "Our service catalog includes recurring home care and one-time maintenance needs, but not every category has active coverage at launch. The Services and Pricing pages show what is currently available, what needs a quote, and what is not available yet in your area. You can still join early access to show interest in a service that is not available yet. A provider, a price or a date is not promised.",
    href: "/services",
    linkLabel: "Explore services",
    topic: "services-availability",
    audiences: BOTH,
    tags: ["services", "catalog", "available", "home care"],
  },
  {
    id: "how-does-pricing-work",
    question: "How does pricing work?",
    answer:
      "When a provider publishes a current rate for a service, we show that live pricing so you can proceed with fewer manual steps, typically confirming the service details and preferred schedule. Services with variable scope are marked “Quote available,” and services no listed provider offers yet are marked “Not available yet in your area”. We encourage providers to publish pricing so more services can support a direct booking path, but we do not display estimated rates as if they were confirmed. Final scope and price are confirmed before work is scheduled, and any change should be approved before additional work proceeds.",
    href: "/pricing",
    linkLabel: "View pricing and availability",
    topic: "pricing-quotes",
    audiences: BOTH,
    tags: ["rate", "quote", "price", "cost", "estimate"],
  },
  {
    id: "what-if-a-service-is-not-available-yet",
    question: "What if a service is not available yet?",
    answer:
      "It is shown as “Not available yet in your area,” which means no listed provider offers it in your area through Mercurius yet. You can still join early access to show interest. A provider, a price or a date is not promised, and nothing moves forward until availability, scope and pricing have been confirmed with you.",
    topic: "services-availability",
    audiences: HOMEOWNER,
    tags: ["unavailable", "waitlist", "not available", "coverage"],
  },
  {
    id: "can-i-reschedule-or-cancel-a-confirmed-service",
    question: "Can I reschedule or cancel a confirmed service?",
    answer:
      "Usually, but timing matters and fees or refund terms may apply. Review your booking confirmation and contact us as soon as possible if your plans change. Our Reschedule & Cancellation Policy explains the standard notice periods; any service-specific terms will be communicated before booking.",
    href: "/reschedule-policy",
    linkLabel: "Read the rescheduling policy",
    topic: "requests-appointments",
    audiences: HOMEOWNER,
    tags: ["reschedule", "cancel", "refund", "appointment", "change date", "cancellation"],
  },
  {
    id: "how-does-mercurius-evaluate-service-providers",
    question: "How does Mercurius evaluate service providers?",
    answer:
      "Providers apply to join the network and are reviewed for service fit, coverage area, experience, and business documentation. Licensing and insurance are checked where applicable to the work being offered. Because our launch network is intentionally limited, we focus on appropriate matches and managed oversight rather than presenting a large, uncurated directory.",
    topic: "quality-support",
    audiences: BOTH,
    tags: ["quality", "insurance", "license", "provider", "vetting", "trust"],
  },
  {
    id: "how-do-i-get-help-with-a-request-or-service",
    question: "How do I get help with a request or service?",
    answer:
      "Contact Mercurius with your request details and the best way to reach you. We can help clarify availability, booking details, scheduling changes, or concerns about an active service. For emergencies or conditions that could threaten health or property, contact the appropriate emergency service first.",
    href: "/contact",
    linkLabel: "Contact support",
    topic: "quality-support",
    audiences: BOTH,
    tags: ["contact", "support", "problem", "appointment", "issue", "urgent", "help", "service"],
  },
  {
    id: "how-can-my-company-join-the-mercurius-network",
    question: "How can my company join the Mercurius network?",
    answer:
      "Complete the vendor application with your company details, service categories, coverage area, experience, and required business documents. Our team reviews each application against current network needs. Applying does not guarantee approval, exclusivity, or a specific volume of jobs.",
    href: "/vendors/apply",
    linkLabel: "Apply to join the network",
    topic: "vendor-resources",
    audiences: VENDOR,
    tags: ["vendor", "provider", "apply", "application", "join", "business"],
  },
];

/** Shortcut label and the query it submits. */
export const POPULAR_SEARCHES: readonly { label: string; query: string }[] = [
  { label: "Pricing", query: "Pricing" },
  { label: "Availability", query: "Availability" },
  { label: "Reschedule", query: "Reschedule" },
  { label: "Vendors", query: "Vendor application" },
];

export function helpTopic(id: HelpTopicId): HelpTopic {
  const topic = HELP_TOPICS.find((entry) => entry.id === id);
  if (!topic) throw new Error(`Unknown help topic: ${id}`);
  return topic;
}

export function isHelpAnswerId(value: string): boolean {
  return HELP_ANSWERS.some((answer) => answer.id === value);
}
