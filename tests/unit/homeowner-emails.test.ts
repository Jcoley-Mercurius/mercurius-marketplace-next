// TRACE-179 (DEC-2026-090 item 2): the homeowner email sender.
import { afterEach, describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  HOMEOWNER_EMAIL_NOT_SENT,
  HOMEOWNER_EMAIL_RETRY_WAIT_MS,
  deliverHomeownerEmails,
  homeownerEmailRunNeedsRetry,
  retryHomeownerEmailsOnce,
  homeownerEmailKey,
  homeownerEmailMessage,
} from "../../src/lib/homeownerEmails";
import { getHomeownerEmailEnvironment } from "../../src/lib/env/server";
import { SERVICE_EMAIL_GROUPS } from "@/lib/serviceEmailSettings";

const first = "33333333-3333-4333-8333-333333333333";
const second = "44444444-4444-4444-8444-444444444444";
const trace = { route: "homeowner_email_dispatch", correlationId: "11111111-1111-4111-8111-111111111111" } as const;

type Reply = { data?: unknown; error?: { code?: string; message: string } | null };

function fakeClient(pending: unknown, claims: Record<string, Reply>, record: Reply = {}) {
  const calls: Array<{ name: string; args: Record<string, unknown> }> = [];
  const client = {
    rpc: vi.fn(async (name: string, args: Record<string, unknown>) => {
      calls.push({ name, args });
      const reply: Reply =
        name === "homeowner_email_pending" ? { data: pending }
        : name === "homeowner_email_claim" ? claims[args.p_notice as string] ?? {}
        : record;
      return { data: reply.data ?? null, error: reply.error ?? null };
    }),
  };
  return { client: client as unknown as SupabaseClient, calls };
}

const claimed = (id: string, extra: Record<string, unknown> = {}) => ({
  data: { claimed: true, claim_id: `claim-${id.slice(0, 4)}`, attempt: 1, notice_id: id, kind: "plan_ready", recipient: "homeowner@example.invalid", ...extra },
});
const recorded = (calls: Array<{ name: string; args: Record<string, unknown> }>) => calls.filter((c) => c.name === "homeowner_email_record").map((c) => c.args);

afterEach(() => vi.restoreAllMocks());

describe("plan ready email", () => {
  const message = homeownerEmailMessage("plan_ready", "https://example.test/")!;

  it("says the plan is ready, links the dashboard and Support, and names nothing else", () => {
    expect(message.subject).toBe("Your Mercurius plan is ready to review");
    expect(message.text).toContain("Every provider in your Mercurius plan has confirmed");
    expect(message.text).toContain("https://example.test/dashboard");
    expect(message.text).toContain("https://example.test/support");
    expect(message.text).toContain("Your dashboard always shows the current status.");
    expect(message.text).not.toMatch(/\$\d|\d{1,2}:\d{2}|\b(am|pm)\b/i);
    expect(message).not.toHaveProperty("replyTo");
  });

  it("makes no payment or scheduling claim and offers nothing", () => {
    expect(`${message.subject}\n${message.text}`).not.toMatch(
      /\b(paid|pay|charged?|refund(ed)?|owed?|fee|payout|is scheduled|discount|offer|save|deal|book now)\b/i,
    );
  });

  it("has no message for an unknown kind", () => {
    expect(homeownerEmailMessage("newsletter", "https://example.test")).toBeNull();
  });
});

describe("the completion email", () => {
  const message = homeownerEmailMessage("completion_confirm", "https://example.test/")!;

  it("asks for a confirmation or an issue report, and says silence does not confirm", () => {
    expect(message.subject).toBe("Please confirm your completed Mercurius service");
    expect(message.text).toContain("Your provider marked one of your services complete. Please confirm it, or report an issue, from your dashboard.");
    expect(message.text).toContain("If you do not respond within 72 hours, Mercurius will review the job. Silence does not confirm completion.");
    expect(message.text).toContain("https://example.test/dashboard");
    expect(message.text).toContain("https://example.test/support");
    expect(message.text).toContain("Your dashboard always shows the current status.");
  });

  it("names no amount, time, payout or offer", () => {
    expect(message.text).not.toMatch(/\$\d|\d{1,2}:\d{2}|\b(am|pm)\b/i);
    expect(`${message.subject}\n${message.text}`).not.toMatch(/pay|payout|refund|discount|offer|upgrade|remind/i);
    expect(message).not.toHaveProperty("replyTo");
  });

  it("ends with the same footer as the plan-ready email", () => {
    const tail = (text: string) => text.split("\n").slice(-3).join("\n");
    expect(tail(message.text)).toBe(tail(homeownerEmailMessage("plan_ready", "https://example.test/")!.text));
  });
});

describe("the event emails (TRACE-186)", () => {
  const site = "https://example.test/";
  const confirmed = homeownerEmailMessage("provider_confirmed", site)!;
  const quote = homeownerEmailMessage("quote_ready", site)!;
  const cancelled = homeownerEmailMessage("service_cancelled", site)!;
  const all = [confirmed, quote, cancelled];

  it("provider confirmed: says a provider confirmed, and claims no appointment", () => {
    expect(confirmed.subject).toBe("A provider confirmed your Mercurius service");
    expect(confirmed.text).toContain("A provider has confirmed one of your Mercurius service requests.");
    expect(`${confirmed.subject}\n${confirmed.text}`).not.toMatch(/scheduled|appointment|booked/i);
  });

  it("quote ready: says review, not approve, and that a quote is not a payment", () => {
    expect(quote.subject).toBe("A quote is ready for you to review");
    expect(quote.text).toContain("A quote for one of your Mercurius service requests is ready for you to review.");
    expect(quote.text).toContain("A quote is not a payment.");
    expect(`${quote.subject}\n${quote.text}`).not.toMatch(/approve|accept|24 hours|tax/i);
  });

  it("service cancelled: says it was cancelled, points to support, and states no refund or fee", () => {
    expect(cancelled.subject).toBe("Your Mercurius service was cancelled");
    expect(cancelled.text).toContain("One of your Mercurius service requests was cancelled.");
    expect(cancelled.text).toContain("If you did not expect this, contact support: https://example.test/support");
    expect(`${cancelled.subject}\n${cancelled.text}`).not.toMatch(/refund|fee|charge|credit|rebook/i);
  });

  it("each links the dashboard, names no amount or time, offers nothing, and shares the footer", () => {
    const tail = (text: string) => text.split("\n").slice(-3).join("\n");
    const footer = tail(homeownerEmailMessage("plan_ready", site)!.text);
    for (const message of all) {
      expect(message.text).toContain("https://example.test/dashboard");
      expect(message.text).toContain("Your dashboard always shows the current status.");
      expect(message.text).not.toMatch(/\$\d|\d{1,2}:\d{2}|\b(am|pm)\b/i);
      expect(`${message.subject}\n${message.text}`).not.toMatch(/payout|discount|offer|upgrade|remind/i);
      expect(tail(message.text)).toBe(footer);
    }
  });

  it("an unknown kind still has no wording", () => {
    expect(homeownerEmailMessage("newsletter", site)).toBeNull();
  });
});

describe("the provider-withdrew email (TRACE-188)", () => {
  const message = homeownerEmailMessage("provider_withdrew", "https://example.test/")!;

  it("says the provider is no longer assigned and that Mercurius is arranging the next step", () => {
    expect(message.subject).toBe("An update on your Mercurius service provider");
    expect(message.text).toContain("The provider for one of your Mercurius services is no longer assigned to it.");
    expect(message.text).toContain("Mercurius is arranging what happens next. Open your dashboard to see the current status: https://example.test/dashboard");
    expect(message.text).toContain("If you have questions, contact support: https://example.test/support");
    expect(message.text).toContain("Your dashboard always shows the current status.");
  });

  it("promises no replacement, refund or time, gives no reason, and offers nothing", () => {
    const all = `${message.subject}\n${message.text}`;
    expect(all).not.toMatch(/replace|refund|credit|fee|cancel|no.show|reschedul|within|hours|soon/i);
    expect(message.text).not.toMatch(/\$\d|\d{1,2}:\d{2}|\b(am|pm)\b/i);
    expect(all).not.toMatch(/payout|discount|offer|upgrade|remind/i);
  });

  it("ends with the same footer as the other emails", () => {
    const tail = (text: string) => text.split("\n").slice(-3).join("\n");
    expect(tail(message.text)).toBe(tail(homeownerEmailMessage("plan_ready", "https://example.test/")!.text));
  });
});

describe("the not-available email (TRACE-191)", () => {
  const message = homeownerEmailMessage("no_provider", "https://example.test/")!;

  it("gives the approved unavailable outcome and points to the dashboard", () => {
    expect(message.subject).toBe("Your Mercurius request is not available yet in your area");
    expect(message.text).toContain("No eligible provider accepted one of your Mercurius service requests, so it is not available yet in your area. Nothing is scheduled for it.");
    expect(message.text).toContain("Open your dashboard to see its current status or to cancel the request: https://example.test/dashboard");
    expect(message.text).toContain("If you have questions, contact support: https://example.test/support");
  });

  it("claims no continuing search, promises nothing about payment or time, and offers nothing", () => {
    const all = `${message.subject}\n${message.text}`;
    expect(all).not.toMatch(/search|looking|sourcing|working on|we will|soon|within|hours|waitlist/i);
    expect(all).not.toMatch(/refund|charge|credit|fee|paid|payment/i);
    expect(message.text).not.toMatch(/\$\d|\d{1,2}:\d{2}|\b(am|pm)\b/i);
    expect(all).not.toMatch(/payout|discount|offer|upgrade|remind/i);
  });

  it("ends with the same footer as the other emails", () => {
    const tail = (text: string) => text.split("\n").slice(-3).join("\n");
    expect(tail(message.text)).toBe(tail(homeownerEmailMessage("plan_ready", "https://example.test/")!.text));
  });
});

describe("the provider-choice email (TRACE-192)", () => {
  const message = homeownerEmailMessage("provider_choice", "https://example.test/")!;

  it("says the choice is needed and points to the dashboard", () => {
    expect(message.subject).toBe("Your choice is needed on a Mercurius request");
    expect(message.text).toContain("Your preferred provider can't take one of your Mercurius service requests. It will not be offered to another provider without your consent, and nothing is scheduled for it.");
    expect(message.text).toContain("Open your dashboard to allow other eligible providers or to cancel the request: https://example.test/dashboard");
    expect(message.text).toContain("If you have questions, contact support: https://example.test/support");
  });

  it("promises no provider, time, price or payment outcome, and does not push", () => {
    const all = `${message.subject}\n${message.text}`;
    expect(all).not.toMatch(/search|looking|sourcing|we will|soon|within|hours|waitlist|guarantee/i);
    expect(all).not.toMatch(/refund|charge|credit|fee|paid|payment/i);
    expect(message.text).not.toMatch(/\$\d|\d{1,2}:\d{2}|\b(am|pm)\b/i);
    expect(all).not.toMatch(/payout|discount|upgrade|remind|urgent|expire|deadline/i);
  });

  it("ends with the same footer as the other emails", () => {
    const tail = (text: string) => text.split("\n").slice(-3).join("\n");
    expect(tail(message.text)).toBe(tail(homeownerEmailMessage("plan_ready", "https://example.test/")!.text));
  });
});

describe("the provider job-offer email (TRACE-193)", () => {
  const message = homeownerEmailMessage("provider_offer", "https://example.test/")!;

  it("says an offer was made and points to the provider's jobs page", () => {
    expect(message.subject).toBe("You have a new job offer on Mercurius");
    expect(message.text).toContain("Mercurius offered you a job. The offer is yours alone until its response deadline, which is up to four hours after it was made.");
    expect(message.text).toContain("Open your jobs to review it and accept or decline: https://example.test/vendor/jobs");
    expect(message.text).toContain("Your jobs page always shows whether this one is still open.");
  });

  it("names no homeowner, address, amount or clock time, and promises no earnings", () => {
    const all = `${message.subject}\n${message.text}`;
    expect(all).not.toMatch(/homeowner|customer|address|street|zip/i);
    expect(message.text).not.toMatch(/\$\d|\d{1,2}:\d{2}|\b(am|pm)\b/i);
    expect(all).not.toMatch(/payout|earn|paid|payment|fee|guarantee|remind/i);
  });

  it("uses the provider footer, not the homeowner one", () => {
    expect(message.text).toContain("You are receiving this because you are a provider on Mercurius.");
    expect(message.text).toContain("for help, open https://example.test/vendor/support");
    expect(message.text).not.toContain("you have a service request with Mercurius");
    expect(message.text.split("\n").at(-1)).toBe("Mercurius Marketplace");
  });
});

describe("the appointment and provider emails (TRACE-194)", () => {
  const base = "https://example.test/";
  const appointment = homeownerEmailMessage("appointment_set", base)!;
  const confirmed = homeownerEmailMessage("provider_work_confirmed", base)!;
  const cancelled = homeownerEmailMessage("provider_job_cancelled", base)!;

  it("appointment: says one was set or changed, gives no date or time, and points to the dashboard", () => {
    expect(appointment.subject).toBe("Your Mercurius appointment is set");
    expect(appointment.text).toContain("An appointment has been set or changed for one of your Mercurius services.");
    expect(appointment.text).toContain("Open your dashboard to see the date and time: https://example.test/dashboard");
    expect(appointment.text).toContain("Your dashboard always shows the current appointment.");
    expect(appointment.text).not.toMatch(/\d{1,2}:\d{2}|\b(am|pm|EDT|EST)\b|\$\d|remind/i);
    expect(appointment.text).toContain("you have a service request with Mercurius");
  });

  it("work confirmed: tells the provider, points to earnings, and promises no payout", () => {
    expect(confirmed.subject).toBe("A homeowner confirmed your completed job");
    expect(confirmed.text).toContain("The homeowner confirmed that one of your Mercurius jobs is complete.");
    expect(confirmed.text).toContain("Open your earnings to see where it stands: https://example.test/vendor/earnings");
    expect(confirmed.text).toContain("Payout is handled separately.");
    expect(confirmed.text).not.toMatch(/\$\d|\d+ ?(hours|days)|weekly|ACH|will be paid|guarantee|remind/i);
  });

  it("job cancelled: tells the provider and names no homeowner, reason or amount", () => {
    expect(cancelled.subject).toBe("A Mercurius job you accepted was cancelled");
    expect(cancelled.text).toContain("A job you accepted on Mercurius has been cancelled.");
    expect(cancelled.text).toContain("Open your jobs to see which one: https://example.test/vendor/jobs");
    expect(`${cancelled.subject}\n${cancelled.text}`).not.toMatch(/homeowner|customer|address|refund|fee|\$\d|reason|remind/i);
  });

  it("the two provider emails use the provider footer, the same as the job-offer email", () => {
    const tail = (text: string) => text.split("\n").slice(-3).join("\n");
    const offer = homeownerEmailMessage("provider_offer", base)!;
    for (const message of [confirmed, cancelled]) {
      expect(tail(message.text)).toBe(tail(offer.text));
      expect(message.text).not.toContain("you have a service request with Mercurius");
    }
  });
});

describe("the replacement, support-reply and dispute emails (TRACE-195)", () => {
  const base = "https://example.test/";
  const replacement = homeownerEmailMessage("replacement_proposed", base)!;
  const support = homeownerEmailMessage("support_reply", base)!;
  const providerSupport = homeownerEmailMessage("provider_support_reply", base)!;
  const dispute = homeownerEmailMessage("dispute_update", base)!;

  it("replacement: asks for an answer, says nothing is scheduled, names no provider or time", () => {
    expect(replacement.subject).toBe("Please review your replacement provider");
    expect(replacement.text).toContain("Mercurius has proposed a replacement provider and an appointment time for one of your services. Nothing is scheduled until you accept.");
    expect(replacement.text).toContain("Open your dashboard to accept or decline: https://example.test/dashboard");
    expect(replacement.text).not.toMatch(/\d{1,2}:\d{2}|\b(am|pm|EDT|EST)\b|\$\d|refund|remind/i);
    expect(replacement.text).toContain("you have a service request with Mercurius");
  });

  it("support reply: says a reply is waiting and quotes nothing", () => {
    expect(support.subject).toBe("Mercurius replied to your support request");
    expect(support.text).toContain("Mercurius has replied to one of your support requests.");
    expect(support.text).toContain("Open Support to read the reply and answer: https://example.test/support");
    expect(support.text).toContain("You are receiving this because you contacted Mercurius support.");
    expect(support.text).not.toMatch(/vendor|ticket|SUP-|remind/i);
    expect(support.text.split("\n").at(-1)).toBe("Mercurius Marketplace");
  });

  it("support reply to a provider: same words, the provider's support page", () => {
    expect(providerSupport.subject).toBe(support.subject);
    expect(providerSupport.text).toContain("Open Support to read the reply and answer: https://example.test/vendor/support");
    expect(providerSupport.text).not.toContain("https://example.test/support");
    expect(providerSupport.text.split("\n").slice(0, 4)).toEqual(support.text.split("\n").slice(0, 4));
  });

  it("dispute: says there is an update or a decision and carries no outcome, notes or amount", () => {
    expect(dispute.subject).toBe("There is an update on your Mercurius dispute");
    expect(dispute.text).toContain("Mercurius has recorded an update or a decision on a dispute you raised.");
    expect(dispute.text).toContain("Open your dashboard to read it with the service: https://example.test/dashboard");
    expect(`${dispute.subject}\n${dispute.text}`).not.toMatch(/resolved|refund|\$\d|appeal|in your favou?r|provider|remind/i);
  });
});

describe("the six remaining event emails (TRACE-202)", () => {
  const base = "https://example.test/";
  const m = (kind: string) => homeownerEmailMessage(kind, base)!;
  const whole = (kind: string) => `${m(kind).subject}\n${m(kind).text}`;
  const homeowner = ["time_proposed", "service_problem", "dispute_received"];
  const provider = ["provider_appointment_set", "provider_time_answered", "provider_replacement_answered"];

  it("proposed time: asks for an answer, says nothing changes unless accepted, gives no time", () => {
    expect(m("time_proposed").subject).toBe("Your provider proposed a new appointment time");
    expect(m("time_proposed").text).toContain("Your provider has proposed a different appointment time for one of your Mercurius services. Your appointment does not change unless you accept.");
    expect(m("time_proposed").text).toContain("Open your dashboard to accept or decline: https://example.test/dashboard");
    expect(whole("time_proposed")).not.toMatch(/fee|refund|\$\d/i);
  });

  it("service problem: says one was recorded and is being reviewed, blames nobody, states no fee or refund", () => {
    expect(m("service_problem").subject).toBe("A problem was recorded on your Mercurius service");
    expect(m("service_problem").text).toContain("A problem was recorded on one of your Mercurius services, for example a missed appointment or work that could not be finished. Mercurius is reviewing it.");
    expect(m("service_problem").text).toContain("Open your dashboard to see the service: https://example.test/dashboard");
    expect(m("service_problem").text).toContain("If you have questions, contact support: https://example.test/support");
    expect(whole("service_problem")).not.toMatch(/no.show|unavailable|you were|your provider|fee|refund|charge|\$\d/i);
  });

  it("dispute received: acknowledges it and promises no outcome, date or amount", () => {
    expect(m("dispute_received").subject).toBe("We received your Mercurius dispute");
    expect(m("dispute_received").text).toContain("Mercurius has received the dispute you raised on one of your services and will review the evidence.");
    expect(m("dispute_received").text).toContain("Open your dashboard to see it with the service: https://example.test/dashboard");
    expect(whole("dispute_received")).not.toMatch(/resolved|refund|\$\d|within|hours|days|payout|in your favou?r/i);
  });

  it("provider appointment: says one was set or changed and points to the jobs page", () => {
    expect(m("provider_appointment_set").subject).toBe("An appointment is set for your Mercurius job");
    expect(m("provider_appointment_set").text).toContain("An appointment has been set or changed for one of your Mercurius jobs.");
    expect(m("provider_appointment_set").text).toContain("Open your jobs to see the date and time: https://example.test/vendor/jobs");
  });

  it("time answered: does not say which answer, and says the appointment changes only when recorded", () => {
    expect(m("provider_time_answered").subject).toBe("The homeowner answered your proposed time");
    expect(m("provider_time_answered").text).toContain("The homeowner has answered the new time you proposed for one of your Mercurius jobs.");
    expect(m("provider_time_answered").text).toContain("Open your notifications to see their answer: https://example.test/vendor/notifications");
    expect(m("provider_time_answered").text).toContain("The appointment changes only when Mercurius records it.");
    expect(whole("provider_time_answered")).not.toMatch(/accepted|declined/i);
  });

  it("replacement answered: does not say which answer and promises no job", () => {
    expect(m("provider_replacement_answered").subject).toBe("The homeowner answered your replacement job");
    expect(m("provider_replacement_answered").text).toContain("The homeowner has answered a replacement job you accepted on Mercurius.");
    expect(m("provider_replacement_answered").text).toContain("Open your notifications to see their answer: https://example.test/vendor/notifications");
    expect(whole("provider_replacement_answered")).not.toMatch(/they accepted|declined|is scheduled|is yours/i);
  });

  it("none gives a clock time or an amount, reminds or offers anything", () => {
    for (const kind of [...homeowner, ...provider]) {
      expect(whole(kind)).not.toMatch(/\d{1,2}:\d{2}|\b(am|pm|EDT|EST)\b|\$\d|remind|discount|upgrade|add-on/i);
    }
  });

  it("the homeowner's use the homeowner footer and the provider's the provider footer", () => {
    const tail = (text: string) => text.split("\n").slice(-3).join("\n");
    for (const kind of homeowner) expect(tail(m(kind).text)).toBe(tail(m("plan_ready").text));
    for (const kind of provider) {
      expect(tail(m(kind).text)).toBe(tail(m("provider_job_cancelled").text));
      expect(m(kind).text).not.toContain("https://example.test/dashboard");
    }
  });
});

describe("idempotency key", () => {
  it("is one key per notice, whatever the attempt", () => {
    expect(homeownerEmailKey(first)).toBe(`homeowner-email:v1:${first}`);
  });
  it("is refused for anything that is not a canonical UUID", () => {
    for (const bad of [null, undefined, 7, "", "not-a-uuid", "ABCDEF12-3333-4333-8333-333333333333", `${first} `]) expect(homeownerEmailKey(bad)).toBeNull();
  });
});

describe("server switch", () => {
  it("is on only for exactly \"true\"", () => {
    for (const [value, enabled] of [[undefined, false], ["", false], ["false", false], ["TRUE", false], [" true", false], ["1", false], ["true", true]] as const) {
      if (value === undefined) vi.stubEnv("HOMEOWNER_EMAILS_ENABLED", "");
      else vi.stubEnv("HOMEOWNER_EMAILS_ENABLED", value);
      expect(getHomeownerEmailEnvironment().enabled).toBe(enabled);
    }
    vi.unstubAllEnvs();
  });
});

describe("a run", () => {
  it("sends nothing when nothing is offered", async () => {
    const { client, calls } = fakeClient([], {});
    const send = vi.fn();
    expect(await deliverHomeownerEmails(client, send, trace)).toEqual({ offered: 0, sent: 0, failed: 0, unknown: 0, unrecorded: 0, notSent: 0 });
    expect(send).not.toHaveBeenCalled();
    expect(calls.map((c) => c.name)).toEqual(["homeowner_email_pending"]);
  });

  it("sends each offered notice once, to the claimed address, with the notice's key, and records it", async () => {
    const { client, calls } = fakeClient([first, second], { [first]: claimed(first), [second]: claimed(second, { attempt: 2 }) });
    const send = vi.fn(async () => ({ ok: true as const, id: "msg_1" }));
    const run = await deliverHomeownerEmails(client, send, trace);
    expect(run).toMatchObject({ offered: 2, sent: 2, failed: 0, unknown: 0 });
    expect(send).toHaveBeenCalledTimes(2);
    expect(send.mock.calls.map(([message, to]) => [(message as { idempotencyKey?: string }).idempotencyKey, to])).toEqual([
      [`homeowner-email:v1:${first}`, "homeowner@example.invalid"],
      [`homeowner-email:v1:${second}`, "homeowner@example.invalid"],
    ]);
    expect(recorded(calls)).toEqual([
      { p_notice: first, p_claim: "claim-3333", p_outcome: "sent", p_provider_id: "msg_1", p_error: null },
      { p_notice: second, p_claim: "claim-4444", p_outcome: "sent", p_provider_id: "msg_1", p_error: null },
    ]);
  });

  it("does not send a notice the database will not release", async () => {
    const { client, calls } = fakeClient([first], { [first]: { data: { claimed: false, state: "skipped" } } });
    const send = vi.fn();
    expect(await deliverHomeownerEmails(client, send, trace)).toMatchObject({ offered: 1, sent: 0, notSent: 1 });
    expect(send).not.toHaveBeenCalled();
    expect(recorded(calls)).toEqual([]);
  });

  it("records a refusal as failed and a timeout as unknown", async () => {
    const { client, calls } = fakeClient([first, second], { [first]: claimed(first), [second]: claimed(second) });
    const send = vi
      .fn()
      .mockResolvedValueOnce({ ok: false, definite: true, error: "Resend returned 422" })
      .mockResolvedValueOnce({ ok: false, definite: false, error: "The operation timed out" });
    vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.spyOn(console, "info").mockImplementation(() => {});
    vi.spyOn(console, "log").mockImplementation(() => {});
    expect(await deliverHomeownerEmails(client, send, trace)).toMatchObject({ sent: 0, failed: 1, unknown: 1 });
    expect(recorded(calls).map((r) => [r.p_outcome, r.p_provider_id])).toEqual([["failed", null], ["unknown", null]]);
  });

  it("sends nothing when the claim names another notice or an unknown kind, and records why", async () => {
    const { client, calls } = fakeClient([first, second], {
      [first]: claimed(first, { notice_id: second }),
      [second]: claimed(second, { kind: "newsletter" }),
    });
    const send = vi.fn();
    expect(await deliverHomeownerEmails(client, send, trace)).toMatchObject({ sent: 0, failed: 2 });
    expect(send).not.toHaveBeenCalled();
    expect(recorded(calls).map((r) => [r.p_outcome, r.p_error])).toEqual([["failed", HOMEOWNER_EMAIL_NOT_SENT], ["failed", HOMEOWNER_EMAIL_NOT_SENT]]);
  });

  it("reports an attempt whose result could not be saved, and goes on", async () => {
    const { client } = fakeClient([first, second], { [first]: claimed(first), [second]: claimed(second) }, { error: { code: "40001", message: "Notification claim is not current" } });
    const send = vi.fn(async () => ({ ok: true as const, id: "msg_1" }));
    const lines: string[] = [];
    for (const method of ["log", "info", "warn", "error"] as const) vi.spyOn(console, method).mockImplementation((line: unknown) => void lines.push(String(line)));
    expect(await deliverHomeownerEmails(client, send, trace)).toMatchObject({ offered: 2, sent: 0, unrecorded: 2 });
    expect(send).toHaveBeenCalledTimes(2);
    expect(lines.join("\n")).toContain("homeowner_email.record_failed");
    expect(lines.join("\n")).not.toContain("example.invalid");
  });

  it("keeps going when one claim throws, without logging the address", async () => {
    const { client } = fakeClient([first, second], { [first]: { error: { code: "XX000", message: "boom homeowner@example.invalid" } }, [second]: claimed(second) });
    const send = vi.fn(async () => ({ ok: true as const, id: "msg_2" }));
    const lines: string[] = [];
    for (const method of ["log", "info", "warn", "error"] as const) vi.spyOn(console, method).mockImplementation((line: unknown) => void lines.push(String(line)));
    expect(await deliverHomeownerEmails(client, send, trace)).toMatchObject({ offered: 2, sent: 1, notSent: 1 });
    expect(lines.join("\n")).toContain("homeowner_email.failed");
    expect(lines.join("\n")).not.toContain("example.invalid");
  });

  it("ignores anything offered that is not a notice ID", async () => {
    const { client } = fakeClient([first, "x", 5, null], { [first]: claimed(first) });
    const send = vi.fn(async () => ({ ok: true as const, id: "msg_1" }));
    expect(await deliverHomeownerEmails(client, send, trace)).toMatchObject({ offered: 1, sent: 1 });
  });
});

// TRACE-184 (DEC-2026-095).
describe("one further try", () => {
  const base = { offered: 1, sent: 0, failed: 0, unknown: 0, unrecorded: 0, notSent: 0 };

  it("is wanted only when an email was refused or its result is unknown", () => {
    expect(homeownerEmailRunNeedsRetry({ ...base, failed: 1 })).toBe(true);
    expect(homeownerEmailRunNeedsRetry({ ...base, unknown: 1 })).toBe(true);
    for (const run of [base, { ...base, sent: 1 }, { ...base, unrecorded: 1 }, { ...base, notSent: 1 }]) {
      expect(homeownerEmailRunNeedsRetry(run)).toBe(false);
    }
  });

  it("waits 40 seconds, then runs the outbox once on the same notice and key", async () => {
    const { client, calls } = fakeClient([first], { [first]: claimed(first, { attempt: 2 }) }, { data: { state: "sent" } });
    const order: string[] = [];
    const sleep = vi.fn(async (ms: number) => { order.push(`sleep:${ms}`); });
    const send = vi.fn(async () => { order.push("send"); return { ok: true as const, id: "msg_retry" }; });
    const run = await retryHomeownerEmailsOnce(client, trace, send, sleep);
    expect(HOMEOWNER_EMAIL_RETRY_WAIT_MS).toBe(40_000);
    expect(order).toEqual(["sleep:40000", "send"]);
    expect(run).toMatchObject({ offered: 1, sent: 1 });
    expect(send).toHaveBeenCalledTimes(1);
    expect(send.mock.calls[0]?.[0]).toMatchObject({ idempotencyKey: `homeowner-email:v1:${first}` });
    expect(calls.filter((c) => c.name === "homeowner_email_pending")).toHaveLength(1);
  });

  it("sends nothing when the database offers nothing", async () => {
    const { client } = fakeClient([], {});
    const send = vi.fn(async () => ({ ok: true as const, id: "x" }));
    expect(await retryHomeownerEmailsOnce(client, trace, send, async () => {})).toMatchObject({ offered: 0, sent: 0 });
    expect(send).not.toHaveBeenCalled();
  });

  it("never throws, and logs no address, when the run fails", async () => {
    const client = { rpc: vi.fn(async () => ({ data: null, error: { code: "XX000", message: "boom homeowner@example.invalid" } })) } as unknown as SupabaseClient;
    const lines: string[] = [];
    for (const method of ["log", "info", "warn", "error"] as const) vi.spyOn(console, method).mockImplementation((line: unknown) => void lines.push(String(line)));
    expect(await retryHomeownerEmailsOnce(client, trace, vi.fn(), async () => {})).toBeNull();
    expect(lines.join("\n")).toContain("homeowner_email.failed");
    expect(lines.join("\n")).not.toContain("example.invalid");
  });
});

describe("the service email settings grouping (TRACE-197)", () => {
  const all = ["plan_ready", "completion_confirm", "provider_confirmed", "quote_ready", "service_cancelled", "provider_withdrew", "no_provider",
    "provider_choice", "provider_offer", "appointment_set", "provider_work_confirmed", "provider_job_cancelled", "replacement_proposed",
    "support_reply", "provider_support_reply", "dispute_update", "time_proposed", "service_problem", "dispute_received",
    "provider_appointment_set", "provider_time_answered", "provider_replacement_answered"];
  const kinds = (audience: "homeowner" | "provider") => {
    const g = SERVICE_EMAIL_GROUPS[audience];
    return [...g.optional.kinds, ...g.fixed.flatMap(f => f.kinds)];
  };

  it("puts every email in exactly one group, and every grouped kind is a real email", () => {
    const grouped = [...kinds("homeowner"), ...kinds("provider")];
    expect([...grouped].sort()).toEqual([...all].sort());
    expect(new Set(grouped).size).toBe(grouped.length);
    for (const kind of grouped) expect(homeownerEmailMessage(kind, "https://example.invalid")).not.toBeNull();
  });

  it("keeps the optional groups: six booking updates, five job updates (TRACE-202 added one and three)", () => {
    expect([...SERVICE_EMAIL_GROUPS.homeowner.optional.kinds].sort()).toEqual(["appointment_set", "no_provider", "provider_confirmed", "provider_withdrew", "service_cancelled", "service_problem"]);
    expect([...SERVICE_EMAIL_GROUPS.provider.optional.kinds].sort()).toEqual(["provider_appointment_set", "provider_job_cancelled", "provider_replacement_answered", "provider_time_answered", "provider_work_confirmed"]);
    // An email that needs an answer, and the dispute acknowledgement, cannot be switched off.
    const fixed = SERVICE_EMAIL_GROUPS.homeowner.fixed.flatMap(f => f.kinds);
    expect(fixed).toContain("time_proposed");
    expect(fixed).toContain("dispute_received");
    expect(SERVICE_EMAIL_GROUPS.homeowner.optional.key).toBe("booking_updates");
    expect(SERVICE_EMAIL_GROUPS.provider.optional.key).toBe("job_updates");
  });

  it("keeps a provider's emails off the homeowner's page and the other way round", () => {
    expect(kinds("homeowner").filter(k => k.startsWith("provider_") && !["provider_confirmed", "provider_withdrew", "provider_choice"].includes(k))).toEqual([]);
    expect(kinds("provider").every(k => k.startsWith("provider_"))).toBe(true);
  });
});
