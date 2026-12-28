import { HELP_ANSWERS } from "./content";

// TRACE-218 (provisional): the Contact page's optional guide and its form rules. A topic is
// advice only: it suggests an existing page and a subject line. It is never sent, stored or
// required, and it routes nothing.

export type ContactTopic = {
  id: string;
  name: string;
  /** Suggested subject, or "" when the topic suggests none. */
  subject: string;
  description: string;
  /** Existing public or guarded routes; the guards on the account routes decide access. */
  links: readonly { label: string; href: string; account?: boolean }[];
  /** Fragment link to one of the ten Help Center answers. */
  relatedAnswerHref: string | null;
};

const answerHref = (index: number) => `/faq#${HELP_ANSWERS[index].id}`;

export const CONTACT_TOPICS: readonly ContactTopic[] = [
  {
    id: "getting-started",
    name: "Getting started",
    subject: "Question about getting started",
    description: "Booking opens by invitation. Learn how early access works and how to express interest.",
    links: [{ label: "Explore early access", href: "/early-access" }],
    relatedAnswerHref: answerHref(2),
  },
  {
    id: "pricing-availability",
    name: "Pricing or availability",
    subject: "Pricing or availability question",
    description: "See provider-backed pricing, quote availability and services not available yet.",
    links: [{ label: "View pricing & availability", href: "/pricing" }],
    relatedAnswerHref: answerHref(4),
  },
  {
    id: "existing-service",
    name: "Existing service",
    subject: "Help with an existing service",
    description:
      "If you have an eligible homeowner account, sign in for the existing support experience. If you can’t access your account, send us a message.",
    links: [{ label: "Homeowner account support", href: "/support", account: true }],
    relatedAnswerHref: answerHref(8),
  },
  {
    id: "schedule-cancellation",
    name: "Schedule or cancellation",
    subject: "Scheduling or cancellation question",
    description:
      "Review your booking confirmation and the existing policy. Sending this message does not reschedule or cancel a service.",
    links: [
      { label: "Read the policy", href: "/reschedule-policy" },
      { label: "Homeowner account support", href: "/support", account: true },
    ],
    relatedAnswerHref: answerHref(6),
  },
  {
    id: "vendor-application",
    name: "Vendor application",
    subject: "Vendor application question",
    description: "Learn how to apply to join the network. Application does not guarantee approval, exclusivity or jobs.",
    links: [{ label: "Vendor application", href: "/vendors/apply" }],
    relatedAnswerHref: answerHref(9),
  },
  {
    id: "active-vendor-support",
    name: "Active vendor support",
    subject: "Active vendor support",
    description:
      "Use the existing vendor support experience if your account is eligible. If sign-in is unavailable, the public form is still here.",
    links: [{ label: "Vendor account support", href: "/vendor/support", account: true }],
    relatedAnswerHref: null,
  },
  {
    id: "something-else",
    name: "Something else",
    subject: "",
    description: "Send a message directly to Mercurius. No account or topic selection is required.",
    links: [],
    relatedAnswerHref: null,
  },
];

export function contactTopic(id: string | null): ContactTopic | null {
  return CONTACT_TOPICS.find((topic) => topic.id === id) ?? null;
}

/**
 * Who wrote the subject line. "untouched": nobody. "generated": a topic suggestion.
 * "manual": the visitor typed in it, including clearing it on purpose.
 */
export type SubjectSource = "untouched" | "generated" | "manual";
export type SubjectState = { subject: string; source: SubjectSource };

/** Choosing or clearing a topic never overwrites a subject the visitor typed. */
export function subjectAfterTopic(current: SubjectState, topic: ContactTopic | null): SubjectState {
  if (current.source === "manual") return current;
  const suggestion = topic?.subject ?? "";
  return { subject: suggestion, source: suggestion ? "generated" : "untouched" };
}

export const CONTACT_FIELDS = ["firstName", "lastName", "email", "phone", "subject", "message"] as const;
export type ContactField = (typeof CONTACT_FIELDS)[number];
export type ContactDraft = Record<ContactField, string>;
export const EMPTY_CONTACT_DRAFT: ContactDraft = { firstName: "", lastName: "", email: "", phone: "", subject: "", message: "" };

/** The caps the route enforces on trimmed values (`/api/contact-submissions`). */
export const CONTACT_LIMITS: Record<ContactField, number> = {
  firstName: 100,
  lastName: 100,
  email: 254,
  phone: 50,
  subject: 200,
  message: 5000,
};

const REQUIRED: Partial<Record<ContactField, string>> = {
  firstName: "Enter first name.",
  lastName: "Enter last name.",
  email: "Enter email address.",
  subject: "Enter subject.",
  message: "Enter a message.",
};

// The route's own pattern, so a value accepted here is not then refused there for its shape.
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Field errors in form order. The route validates again and remains the authority. */
export function validateContactDraft(draft: ContactDraft): Partial<Record<ContactField, string>> {
  const errors: Partial<Record<ContactField, string>> = {};
  for (const field of CONTACT_FIELDS) {
    const value = draft[field].trim();
    const limit = CONTACT_LIMITS[field];
    if (!value && REQUIRED[field]) errors[field] = REQUIRED[field];
    else if (value.length > limit) errors[field] = `Use ${limit.toLocaleString("en-US")} characters or fewer.`;
    else if (field === "email" && !EMAIL_PATTERN.test(value)) errors[field] = "Enter a valid email address.";
  }
  return errors;
}

export function contactDraftHasText(draft: ContactDraft): boolean {
  return CONTACT_FIELDS.some((field) => draft[field].trim() !== "");
}

/** The existing JSON body of POST /api/contact-submissions, minus `intake`, which the guard adds. */
export function contactSubmissionBody(draft: ContactDraft, requestId: string | null) {
  return {
    first_name: draft.firstName.trim(),
    last_name: draft.lastName.trim(),
    email: draft.email.trim(),
    phone: draft.phone.trim() || null,
    subject: draft.subject.trim(),
    message: draft.message.trim(),
    request_id: requestId,
  };
}

export type ContactOutcome =
  | { kind: "accepted" }
  /** The route answered and did not save. `message` is its own wording for a 400. */
  | { kind: "refused"; reason: "validation" | "blocked" | "failed"; message?: string }
  /** No usable answer: the message may or may not have been saved. */
  | { kind: "unknown" };

/** Only 201 with `submitted: true` counts as saved. */
export function contactOutcome(status: number, body: unknown): ContactOutcome {
  const record = typeof body === "object" && body !== null ? (body as Record<string, unknown>) : {};
  if (status === 201 && record.submitted === true) return { kind: "accepted" };
  if (status === 400) return { kind: "refused", reason: "validation", message: typeof record.error === "string" ? record.error : undefined };
  if (status === 429) return { kind: "refused", reason: "blocked" };
  // Any other 4xx was refused before the route could save anything.
  if (status > 400 && status < 500) return { kind: "refused", reason: "failed" };
  // TRACE-219: no 5xx says whether the message was saved. The route's own 500 can follow an
  // insert that committed (its answer lost on the way back), and any other 5xx comes from in
  // front of the route.
  return { kind: "unknown" };
}
