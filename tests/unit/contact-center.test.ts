import { describe, expect, it } from "vitest";
import {
  CONTACT_LIMITS,
  CONTACT_TOPICS,
  EMPTY_CONTACT_DRAFT,
  contactDraftHasText,
  contactOutcome,
  contactSubmissionBody,
  contactTopic,
  subjectAfterTopic,
  validateContactDraft,
  type ContactDraft,
  type SubjectState,
} from "@/lib/helpCenter/contact";
import { HELP_ANSWERS } from "@/lib/helpCenter/content";

// TRACE-218 (provisional), Slice 2: the Contact guide and form rules (SE-A02, SE-A03).
const filled: ContactDraft = { firstName: "Sample", lastName: "Person", email: "sample@example.invalid", phone: "", subject: "A question", message: "Synthetic message." };
const topic = (id: string) => contactTopic(id)!;

describe("contact guide", () => {
  it("offers the seven approved topics, each pointing only at existing routes", () => {
    expect(CONTACT_TOPICS.map((entry) => [entry.name, entry.subject, entry.links.map((link) => link.href)])).toEqual([
      ["Getting started", "Question about getting started", ["/early-access"]],
      ["Pricing or availability", "Pricing or availability question", ["/pricing"]],
      ["Existing service", "Help with an existing service", ["/support"]],
      ["Schedule or cancellation", "Scheduling or cancellation question", ["/reschedule-policy", "/support"]],
      ["Vendor application", "Vendor application question", ["/vendors/apply"]],
      ["Active vendor support", "Active vendor support", ["/vendor/support"]],
      ["Something else", "", []],
    ]);
  });

  it("keeps a prospective vendor and an active vendor apart, and marks only the account routes", () => {
    expect(topic("vendor-application").links).toEqual([{ label: "Vendor application", href: "/vendors/apply" }]);
    expect(topic("active-vendor-support").links).toEqual([{ label: "Vendor account support", href: "/vendor/support", account: true }]);
    for (const link of CONTACT_TOPICS.flatMap((entry) => entry.links)) {
      expect(Boolean(link.account), link.href).toBe(["/support", "/vendor/support"].includes(link.href));
      expect(link.href).not.toMatch(/[?#]/);
    }
  });

  it("links a related answer only to one of the ten Help Center answers", () => {
    const ids = HELP_ANSWERS.map((answer) => `/faq#${answer.id}`);
    for (const entry of CONTACT_TOPICS) if (entry.relatedAnswerHref) expect(ids).toContain(entry.relatedAnswerHref);
    expect(topic("schedule-cancellation").relatedAnswerHref).toBe("/faq#can-i-reschedule-or-cancel-a-confirmed-service");
    expect(topic("something-else").relatedAnswerHref).toBeNull();
  });

  it("says that a message does not reschedule or cancel a service", () => {
    expect(topic("schedule-cancellation").description).toContain("does not reschedule or cancel a service");
  });
});

describe("subject provenance", () => {
  const untouched: SubjectState = { subject: "", source: "untouched" };

  it("fills an untouched subject and replaces a generated one", () => {
    const first = subjectAfterTopic(untouched, topic("pricing-availability"));
    expect(first).toEqual({ subject: "Pricing or availability question", source: "generated" });
    expect(subjectAfterTopic(first, topic("vendor-application"))).toEqual({ subject: "Vendor application question", source: "generated" });
  });

  it("clears only a generated subject", () => {
    const generated = subjectAfterTopic(untouched, topic("existing-service"));
    expect(subjectAfterTopic(generated, null)).toEqual(untouched);
    expect(subjectAfterTopic(generated, topic("something-else"))).toEqual(untouched);
  });

  it("never replaces a subject the visitor typed, including one they emptied on purpose", () => {
    for (const manual of [{ subject: "My own subject", source: "manual" }, { subject: "", source: "manual" }] as SubjectState[]) {
      expect(subjectAfterTopic(manual, topic("pricing-availability"))).toBe(manual);
      expect(subjectAfterTopic(manual, null)).toBe(manual);
    }
  });
});

describe("contact form rules", () => {
  it("requires everything except the phone number", () => {
    expect(validateContactDraft(EMPTY_CONTACT_DRAFT)).toEqual({
      firstName: "Enter first name.",
      lastName: "Enter last name.",
      email: "Enter email address.",
      subject: "Enter subject.",
      message: "Enter a message.",
    });
    expect(validateContactDraft(filled)).toEqual({});
    expect(validateContactDraft({ ...filled, firstName: "   " })).toEqual({ firstName: "Enter first name." });
  });

  it("uses the route's caps on trimmed values", () => {
    expect(CONTACT_LIMITS).toEqual({ firstName: 100, lastName: 100, email: 254, phone: 50, subject: 200, message: 5000 });
    expect(validateContactDraft({ ...filled, message: "m".repeat(5000) })).toEqual({});
    expect(validateContactDraft({ ...filled, message: ` ${"m".repeat(5000)} ` })).toEqual({});
    expect(validateContactDraft({ ...filled, message: "m".repeat(5001), phone: "1".repeat(51) })).toEqual({
      phone: "Use 50 characters or fewer.",
      message: "Use 5,000 characters or fewer.",
    });
  });

  it("checks the email shape with the route's pattern", () => {
    for (const email of ["not-an-email", "a@b", "a b@example.invalid", "@example.invalid"]) expect(validateContactDraft({ ...filled, email }), email).toEqual({ email: "Enter a valid email address." });
    expect(validateContactDraft({ ...filled, email: "  Sample@Example.Invalid " })).toEqual({});
  });

  it("builds the existing request body and nothing else", () => {
    expect(contactSubmissionBody({ ...filled, firstName: " Sample ", phone: "  " }, null)).toEqual({
      first_name: "Sample",
      last_name: "Person",
      email: "sample@example.invalid",
      phone: null,
      subject: "A question",
      message: "Synthetic message.",
      request_id: null,
    });
    const id = "00000000-0000-4000-8000-000000000001";
    expect(contactSubmissionBody({ ...filled, phone: " 555-0100 " }, id)).toMatchObject({ phone: "555-0100", request_id: id });
  });

  it("knows whether anything has been typed", () => {
    expect(contactDraftHasText(EMPTY_CONTACT_DRAFT)).toBe(false);
    expect(contactDraftHasText({ ...EMPTY_CONTACT_DRAFT, phone: "   " })).toBe(false);
    expect(contactDraftHasText({ ...EMPTY_CONTACT_DRAFT, message: "x" })).toBe(true);
  });
});

describe("contact outcome", () => {
  it("accepts only 201 with submitted true", () => {
    expect(contactOutcome(201, { submitted: true })).toEqual({ kind: "accepted" });
    for (const [status, body] of [[201, {}], [201, null], [200, { submitted: true }], [204, null], [201, { submitted: "true" }]] as const) expect(contactOutcome(status, body), `${status}`).toEqual({ kind: "unknown" });
  });

  it("separates a refusal from an answer that says nothing about saving", () => {
    expect(contactOutcome(400, { error: "Enter a valid email address." })).toEqual({ kind: "refused", reason: "validation", message: "Enter a valid email address." });
    expect(contactOutcome(400, null)).toEqual({ kind: "refused", reason: "validation", message: undefined });
    expect(contactOutcome(429, { error: "Please try again later." })).toEqual({ kind: "refused", reason: "blocked" });
    expect(contactOutcome(413, null)).toEqual({ kind: "refused", reason: "failed" });
    // TRACE-219: the route's own 500 can follow a committed insert, so it is not a refusal.
    for (const status of [500, 502, 503, 504, 302]) expect(contactOutcome(status, null), `${status}`).toEqual({ kind: "unknown" });
  });
});
