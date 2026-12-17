import { describe, expect, it } from "vitest";
import { GENERIC_HOMEOWNER_NOTICE, presentHomeownerNotification } from "@/lib/homeownerNotificationPresentation";
import { notificationDestination } from "@/lib/notificationDestination";

// Phase 7 C2b / TRACE-162 (DEC-2026-076 row 6): homeowners see controlled wording, never the stored
// title or body, and nothing interpolated from them, matching DEC-2026-065 for vendors.

// Every (type, title) a live producer writes to a homeowner recipient: pg_get_functiondef on the local
// replay of main 453e98d (246 migrations), plus the dormant legacy quote text and the C2b resolution
// title (migration 20261211001000), the two M2 matching titles (migration 20261214001000), and the
// plan-ready title (migration 20261222001000).
const producerTitles: Array<[type: string, title: string, key: string]> = [
  ["job_status", "Your quote is ready", "quote_ready"],
  ["job_status", "Itemized quote ready to review", "itemized_quote"],
  ["job_status", "Price quote expired", "quote_expired"],
  ["job_status", "Review this provider's terms", "provider_terms"],
  ["job_status", "Provider accepted your service", "provider_accepted"],
  ["job_status", "Replacement provider found", "replacement_found"],
  ["job_status", "Accept your replacement provider", "replacement_proposed"],
  ["job_status", "Appointment recorded", "appointment_recorded"],
  ["job_status", "Appointment changed", "appointment_changed"],
  ["job_status", "Appointment unchanged", "appointment_unchanged"],
  ["job_status", "Service update", "service_update"],
  ["job_status", "Your pro has started work", "work_started"],
  ["job_status", "Your job is scheduled", "job_scheduled"],
  ["job_status", "Your job is finished — please confirm", "marked_complete"],
  ["job_status", "Job complete", "job_complete"],
  ["job_status", "Job cancelled", "job_cancelled"],
  ["job_status", "Exception accepted", "exception_accepted"],
  ["job_status", "Recurring visit added", "recurring_visit_added"],
  ["job_status", "Stop request received", "stop_received"],
  ["job_status", "Stop request closed", "stop_closed"],
  ["job_status", "Review moderation updated", "review_moderation"],
  ["job_status", "Provider choice needed", "provider_choice_needed"],
  ["job_status", "Not available yet in your area", "not_available_in_area"],
  ["job_status", "Your plan is ready", "plan_ready"],
  ["job_confirmation", "Please confirm your completed service", "confirm_reminder"],
  ["job_confirmation", "Your completed service is under review", "completion_review"],
  ["dispute", "Dispute received", "dispute_received"],
  ["dispute", "Dispute updated", "dispute_updated"],
  ["dispute", "Dispute resolved", "dispute_resolved"],
  ["support", "Support request received", "support_received"],
  ["support", "Mercurius replied on MS-000123", "support_reply"],
];

const sensitive = [
  "Provider said: gate code 4471, call 239-555-0100",
  "<img src=x onerror=alert(1)>",
  "Operator note: refund $412.50 to card ending 4242",
  "jane.doe@example.invalid",
  "Reason: the provider was rude",
  "Lawn Mowing",
];

const text = (p: { title: string; description: string }) => `${p.title}\n${p.description}`;

describe("recognized producer events", () => {
  for (const [type, title, key] of producerTitles) {
    it(`${type} / ${title}`, () => {
      const presentation = presentHomeownerNotification({ type, title });
      expect(presentation.recognized).toBe(true);
      expect(presentation.key).toBe(key);
    });
  }

  it("each recognized event has its own key", () => {
    const keys = producerTitles.map(([, , key]) => key);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it("tells a resolution apart from another dispute update (row 9)", () => {
    const resolved = presentHomeownerNotification({ type: "dispute", title: "Dispute resolved" });
    const updated = presentHomeownerNotification({ type: "dispute", title: "Dispute updated" });
    expect(resolved.title).toBe("Dispute resolved");
    expect(updated.title).toBe("Dispute update recorded");
  });

  it("never shows the support ticket number", () => {
    expect(text(presentHomeownerNotification({ type: "support", title: "Mercurius replied on MS-000123" }))).not.toContain("MS-000123");
  });
});

describe("stored text never reaches the homeowner", () => {
  it("does not render injected text appended to, or replacing, a stored title", () => {
    for (const [type, title] of producerTitles) {
      for (const secret of sensitive) {
        for (const stored of [`${title} ${secret}`, secret, `${secret} ${title}`]) {
          const presentation = presentHomeownerNotification({ type, title: stored });
          expect(text(presentation)).not.toContain(secret);
          if (!(type === "support" && stored.startsWith("Mercurius replied on "))) expect(presentation.recognized).toBe(false);
        }
      }
    }
  });

  it("produces the same copy whatever the stored body, link or severity", () => {
    for (const [type, title] of producerTitles) {
      const plain = presentHomeownerNotification({ type, title });
      for (const secret of sensitive) {
        const row = { type, title, body: secret, link: `https://evil.example/${secret}`, severity: "critical" };
        expect(presentHomeownerNotification(row)).toEqual(plain);
      }
    }
  });

  it("copy is fixed text: no markup, amount or address", () => {
    const all = producerTitles.map(([type, title]) => text(presentHomeownerNotification({ type, title }))).join("\n");
    for (const secret of sensitive) expect(all).not.toContain(secret);
    expect(all).not.toMatch(/[<>]|\$\d|@/);
  });
});

describe("historical-safe wording", () => {
  const copies = [
    ...producerTitles.map(([type, title]) => presentHomeownerNotification({ type, title })),
    ...["job_status", "job_confirmation", "dispute", "support", "match_update", "internal_review", "unknown_type"].map((type) =>
      presentHomeownerNotification({ type, title: "unrecognized" })),
  ];

  it("never says something is still open or currently scheduled, or that money moved or is owed", () => {
    for (const copy of copies) {
      const words = text(copy);
      expect(words, copy.key).not.toMatch(/respond within|before (its|the) deadline|(your|the) (service|job|appointment) is (scheduled|confirmed)|confirmed and scheduled|please confirm/i);
      expect(words, copy.key).not.toMatch(/\b(paid|charged|charge|refund(ed)?|owed|owe|fee|released|deposited|transferred|payout)\b/i);
      expect(words, copy.key).not.toMatch(/\byour appointment is\b/i);
    }
  });

  // C2b review (Codex, 6e13cea): a notice read after the homeowner answered, or after the offer lapsed,
  // must not say that terms still need an answer or that nothing is scheduled.
  it("never says terms still need an answer or that nothing is scheduled until the homeowner accepts", () => {
    for (const copy of copies) {
      expect(text(copy), copy.key).not.toMatch(/nothing is scheduled|until you accept|terms that need/i);
    }
  });

  it("acceptance and replacement notices describe what was recorded and imply no appointment", () => {
    for (const title of ["Review this provider's terms", "Provider accepted your service", "Replacement provider found", "Accept your replacement provider"]) {
      const copy = presentHomeownerNotification({ type: "job_status", title });
      expect(copy.description, copy.key).toMatch(/\brecorded\b/);
      expect(copy.description, copy.key).toMatch(/current details and any response needed\.$/);
      expect(text(copy), copy.key).not.toMatch(/\bappointment\b|\bscheduled\b|\baccepted (your|one|at)\b/i);
    }
  });

  it("each description points to where the current details are", () => {
    for (const copy of copies) {
      expect(copy.description, copy.key).toMatch(/\bopen (your dashboard|Support)\b/i);
    }
  });
});

// Phase 7 M2 (TRACE-162, DEC-2026-078): N-REQ-04, written by private.record_matching_run when a request
// enters "consent needed" or "exhausted". The stored rows below are exactly what the producer writes.
describe("matching notices (N-REQ-04)", () => {
  const request = "a1430000-0000-4000-8000-000000000001";
  const consent = {
    type: "job_status",
    severity: "warning",
    title: "Provider choice needed",
    body: "Your preferred provider can't take this request. Open it on your dashboard to allow another eligible provider or cancel it.",
    link: "/dashboard",
    related_request_id: request,
  };
  const exhausted = {
    type: "job_status",
    severity: "info",
    title: "Not available yet in your area",
    body: "No eligible provider accepted this request. Open it on your dashboard for its status.",
    link: "/dashboard",
    related_request_id: request,
  };

  it("shows the approved copy for each, not the stored text", () => {
    expect(presentHomeownerNotification(consent)).toEqual({
      key: "provider_choice_needed",
      title: "Provider choice requested",
      description: "Your preferred provider couldn't take one of your requests. Open your dashboard to see whether your choice is still needed.",
      recognized: true,
    });
    expect(presentHomeownerNotification(exhausted)).toEqual({
      key: "not_available_in_area",
      title: "Request not available yet",
      description:
        "No eligible provider accepted one of your requests, so it is not available yet in your area. Open your dashboard for its current status.",
      recognized: true,
    });
    for (const row of [consent, exhausted]) expect(text(presentHomeownerNotification(row))).not.toContain(row.body);
  });

  it("claims no current state and no active search (CFG-009)", () => {
    for (const row of [consent, exhausted]) {
      const words = text(presentHomeownerNotification(row));
      expect(words).not.toMatch(/\b(still (looking|searching)|searching|we('| a)re looking|is needed|must|will be matched|cancel)\b/i);
      expect(words).not.toMatch(/\d/);
    }
  });

  it("opens the request on the dashboard", () => {
    for (const row of [consent, exhausted]) {
      expect(notificationDestination(row, "homeowner")).toBe(`/dashboard?job=${request}`);
    }
  });

  it("a near-miss title is not recognized", () => {
    for (const title of ["Provider choice needed!", "provider choice needed", "Not available yet in your area.", "Not available in your area"]) {
      expect(presentHomeownerNotification({ type: "job_status", title })).toMatchObject({ key: "job_update", recognized: false });
    }
    expect(presentHomeownerNotification({ type: "match_update", title: "Provider choice needed" }).recognized).toBe(false);
  });
});

describe("unknown and legacy notices", () => {
  it("an unknown type gets the generic notice", () => {
    for (const type of ["legacy_note", "", "JOB_STATUS", "pricing", "job_offer", "__proto__", "constructor", "toString"]) {
      expect(presentHomeownerNotification({ type, title: "Anything at all" })).toEqual({ ...GENERIC_HOMEOWNER_NOTICE, recognized: false });
    }
  });

  it("a known type with an unknown title gets its type's generic copy", () => {
    expect(presentHomeownerNotification({ type: "job_status", title: "Homeowner confirmed the job" })).toMatchObject({ key: "job_update", recognized: false });
    expect(presentHomeownerNotification({ type: "dispute", title: "Service dispute needs review" })).toMatchObject({ key: "dispute_update", recognized: false });
    expect(presentHomeownerNotification({ type: "support", title: "Support request MS-1" })).toMatchObject({ key: "support_update", recognized: false });
    expect(presentHomeownerNotification({ type: "job_confirmation", title: "Old text" })).toMatchObject({ key: "job_confirmation", recognized: false });
  });

  it("tolerates missing fields and prototype keys", () => {
    expect(presentHomeownerNotification({ type: null, title: null }).key).toBe("generic");
    expect(presentHomeownerNotification({ type: "job_status", title: "__proto__" }).key).toBe("job_update");
    expect(presentHomeownerNotification({ type: "job_status", title: "constructor" }).key).toBe("job_update");
  });
});
