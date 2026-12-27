import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  HELP_ANSWERS,
  HELP_TOPICS,
  POPULAR_SEARCHES,
  helpTopic,
  isHelpAnswerId,
} from "../../src/lib/helpCenter/content";
import { findAnswers, searchTerms, tokenize } from "../../src/lib/helpCenter/search";

// TRACE-218 (provisional), SE-A01. The fixture is the FAQ copy as it stood on main before the
// Help Center was built, extracted by script from that page's source.
const approved = JSON.parse(
  readFileSync(new URL("../fixtures/faq-approved-content.json", import.meta.url), "utf8"),
) as { answers: { question: string; answer: string; href: string | null; linkLabel: string | null }[] };

const questions = (answers: readonly { question: string }[]) => answers.map((answer) => answer.question);
const PRICING = "How does pricing work?";
const JOIN = "How can my company join the Mercurius network?";

describe("Help Center content", () => {
  it("keeps the ten approved questions, answers, links and labels, in order", () => {
    expect(
      HELP_ANSWERS.map(({ question, answer, href, linkLabel }) => ({
        question,
        answer,
        href: href ?? null,
        linkLabel: linkLabel ?? null,
      })),
    ).toEqual(approved.answers);
    expect(HELP_ANSWERS).toHaveLength(10);
  });

  it("places every answer in exactly one of the six approved topics", () => {
    expect(HELP_TOPICS.map((topic) => topic.title)).toEqual([
      "Getting started",
      "Services & availability",
      "Pricing & quotes",
      "Requests & appointments",
      "Quality & support",
      "Vendor resources",
    ]);
    const byTopic = Object.fromEntries(
      HELP_TOPICS.map((topic) => [topic.title, questions(findAnswers({ topic: topic.id }))]),
    );
    expect(byTopic).toEqual({
      "Getting started": ["What is Mercurius?", "Where is Mercurius available?"],
      "Services & availability": ["What services can I request?", "What if a service is not available yet?"],
      "Pricing & quotes": [PRICING],
      "Requests & appointments": ["How does requesting a service work?", "Can I reschedule or cancel a confirmed service?"],
      "Quality & support": ["How does Mercurius evaluate service providers?", "How do I get help with a request or service?"],
      "Vendor resources": [JOIN],
    });
    expect(() => helpTopic("nope" as never)).toThrow();
  });

  it("gives each answer a unique fragment-safe id and at least one audience", () => {
    const ids = HELP_ANSWERS.map((answer) => answer.id);
    expect(new Set(ids).size).toBe(10);
    for (const answer of HELP_ANSWERS) {
      expect(answer.id).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
      expect(answer.audiences.length).toBeGreaterThan(0);
      expect(answer.tags.length).toBeGreaterThan(0);
      expect(isHelpAnswerId(answer.id)).toBe(true);
    }
    expect(isHelpAnswerId("")).toBe(false);
    expect(isHelpAnswerId("javascript:alert(1)")).toBe(false);
  });

  it("links only to existing public routes", () => {
    const hrefs = HELP_ANSWERS.flatMap((answer) => (answer.href ? [answer.href] : []));
    expect(hrefs).toEqual(["/early-access", "/services", "/pricing", "/reschedule-policy", "/contact", "/vendors/apply"]);
  });
});

describe("Help Center search", () => {
  it("returns every answer in the original order for an empty or blank query", () => {
    const all = questions(HELP_ANSWERS);
    expect(questions(findAnswers())).toEqual(all);
    expect(questions(findAnswers({ query: "" }))).toEqual(all);
    expect(questions(findAnswers({ query: "   \n " }))).toEqual(all);
  });

  it("ranks a title match above tag and answer matches, ties in original order", () => {
    expect(questions(findAnswers({ query: "pricing" }))).toEqual([
      PRICING,
      "What is Mercurius?",
      "How does requesting a service work?",
      "What services can I request?",
      "What if a service is not available yet?",
    ]);
    // "refund" is a tag of the reschedule answer and appears in no title.
    expect(questions(findAnswers({ query: "refund" }))[0]).toBe("Can I reschedule or cancel a confirmed service?");
    // "provider" is in one title, a tag of another answer and the body of others.
    const provider = questions(findAnswers({ query: "providers" }));
    expect(provider[0]).toBe("How does Mercurius evaluate service providers?");
  });

  it("is case-insensitive and ignores punctuation and apostrophes", () => {
    const expected = questions(findAnswers({ query: "pricing" }));
    expect(questions(findAnswers({ query: "PRICING" }))).toEqual(expected);
    expect(questions(findAnswers({ query: "  pricing?! " }))).toEqual(expected);
    expect(tokenize("Can’t I re-schedule?")).toEqual(["cant", "i", "re", "schedule"]);
  });

  it("drops common stopwords from a sentence, unless they are all there is", () => {
    expect(searchTerms("How do I reschedule my appointment?")).toEqual(["reschedule", "appointment"]);
    expect(questions(findAnswers({ query: "How do I reschedule my appointment?" }))).toEqual([
      "Can I reschedule or cancel a confirmed service?",
    ]);
    expect(searchTerms("what is the")).toEqual(["what", "is", "the"]);
    expect(questions(findAnswers({ query: "what is" }))[0]).toBe("What is Mercurius?");
  });

  it("puts an exact question first when it is typed in full", () => {
    for (const answer of HELP_ANSWERS) {
      expect(findAnswers({ query: answer.question })[0]?.question).toBe(answer.question);
    }
  });

  it("matches the start of a word only for terms of four letters or more", () => {
    expect(questions(findAnswers({ query: "resched" }))).toContain("Can I reschedule or cancel a confirmed service?");
    expect(findAnswers({ query: "res" })).toEqual([]);
  });

  it("requires every term to match and returns nothing otherwise", () => {
    expect(findAnswers({ query: "pricing zebra" })).toEqual([]);
    expect(findAnswers({ query: "cryptocurrency" })).toEqual([]);
    expect(findAnswers({ query: "?!…" })).toEqual([]);
    expect(findAnswers({ query: "x".repeat(450) })).toEqual([]);
    expect(findAnswers({ query: `pricing ${"word ".repeat(90)}` })).toEqual([]);
  });

  it("is deterministic", () => {
    const first = questions(findAnswers({ query: "service availability" }));
    for (let run = 0; run < 5; run += 1) expect(questions(findAnswers({ query: "service availability" }))).toEqual(first);
  });

  it("finds an answer for each popular search", () => {
    expect(POPULAR_SEARCHES.map((entry) => entry.label)).toEqual(["Pricing", "Availability", "Reschedule", "Vendors"]);
    for (const entry of POPULAR_SEARCHES) expect(findAnswers({ query: entry.query }).length).toBeGreaterThan(0);
    expect(findAnswers({ query: "Vendor application" })[0].question).toBe(JOIN);
    expect(findAnswers({ query: "Reschedule" })[0].question).toBe("Can I reschedule or cancel a confirmed service?");
  });

  it("narrows by audience without hiding shared answers", () => {
    const homeowner = questions(findAnswers({ audience: "homeowner" }));
    const vendor = questions(findAnswers({ audience: "vendor" }));
    expect(homeowner).toHaveLength(9);
    expect(homeowner).not.toContain(JOIN);
    expect(vendor).toEqual([
      "What is Mercurius?",
      "Where is Mercurius available?",
      "What services can I request?",
      PRICING,
      "How does Mercurius evaluate service providers?",
      "How do I get help with a request or service?",
      JOIN,
    ]);
    // Every answer is reachable with no audience chosen.
    expect(findAnswers({ audience: "all" })).toHaveLength(10);
  });

  it("combines topic, audience and query", () => {
    expect(questions(findAnswers({ topic: "requests-appointments", audience: "vendor" }))).toEqual([]);
    expect(questions(findAnswers({ topic: "pricing-quotes", audience: "vendor" }))).toEqual([PRICING]);
    expect(questions(findAnswers({ query: "pricing", audience: "vendor" }))).toEqual([
      PRICING,
      "What is Mercurius?",
      "What services can I request?",
    ]);
  });
});
