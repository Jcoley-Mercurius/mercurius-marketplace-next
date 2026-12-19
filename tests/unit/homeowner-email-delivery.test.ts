// TRACE-183 (DEC-2026-094): Resend's last report for sent homeowner emails.
import type { SupabaseClient } from "@supabase/supabase-js";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { checkHomeownerEmailDelivery, deliveryState, lookupResendLastEvent } from "../../src/lib/homeownerEmailDelivery";

const first = "33333333-3333-4333-8333-333333333333";
const second = "44444444-4444-4444-8444-444444444444";
const message = (n: number) => `aaaaaaaa-aaaa-4aaa-8aaa-00000000000${n}`;
const trace = { route: "homeowner_email_dispatch", correlationId: "11111111-1111-4111-8111-111111111111" } as const;

function fakeClient(due: unknown, recordError: { message: string } | null = null) {
  const calls: Array<{ name: string; args: Record<string, unknown> }> = [];
  const client = {
    rpc: vi.fn(async (name: string, args: Record<string, unknown>) => {
      calls.push({ name, args });
      return name === "homeowner_email_delivery_due" ? { data: due, error: null } : { data: true, error: recordError };
    }),
  };
  return { client: client as unknown as SupabaseClient, calls };
}
const recorded = (calls: Array<{ name: string; args: Record<string, unknown> }>) =>
  calls.filter((c) => c.name === "homeowner_email_delivery_record").map((c) => c.args);

afterEach(() => { vi.restoreAllMocks(); vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

describe("label for a Resend event", () => {
  it("maps each known event to one stored label", () => {
    expect(Object.fromEntries(["queued", "scheduled", "sent", "delivery_delayed", "delivered", "opened", "clicked", "bounced", "complained", "failed", "suppressed", "canceled"].map((e) => [e, deliveryState(e)]))).toEqual({
      queued: "in_transit", scheduled: "in_transit", sent: "in_transit", delivery_delayed: "delayed",
      delivered: "delivered", opened: "delivered", clicked: "delivered",
      bounced: "bounced", complained: "complained", failed: "failed", suppressed: "suppressed", canceled: "failed",
    });
  });
  it("stores an event it does not know as other, and nothing for no answer", () => {
    expect(deliveryState("something_new")).toBe("other");
    for (const none of [null, undefined, "", 7, {}]) expect(deliveryState(none)).toBeNull();
  });
});

describe("a delivery check", () => {
  it("asks about nothing when nothing is due", async () => {
    const { client, calls } = fakeClient([]);
    const lookup = vi.fn();
    expect(await checkHomeownerEmailDelivery(client, lookup, trace)).toEqual({ offered: 0, updated: 0, unavailable: 0 });
    expect(lookup).not.toHaveBeenCalled();
    expect(calls.map((c) => c.name)).toEqual(["homeowner_email_delivery_due"]);
  });

  it("looks up each due email by its Resend ID and stores the label", async () => {
    const { client, calls } = fakeClient([{ notice_id: first, provider_message_id: message(1) }, { notice_id: second, provider_message_id: message(2) }]);
    const lookup = vi.fn(async (id: string) => (id === message(1) ? "delivered" : "bounced"));
    expect(await checkHomeownerEmailDelivery(client, lookup, trace)).toEqual({ offered: 2, updated: 2, unavailable: 0 });
    expect(lookup.mock.calls.map(([id]) => id)).toEqual([message(1), message(2)]);
    expect(recorded(calls)).toEqual([{ p_notice: first, p_state: "delivered" }, { p_notice: second, p_state: "bounced" }]);
  });

  it("records that it asked when Resend gives no answer, and counts it", async () => {
    const { client, calls } = fakeClient([{ notice_id: first, provider_message_id: message(1) }]);
    expect(await checkHomeownerEmailDelivery(client, async () => null, trace)).toEqual({ offered: 1, updated: 0, unavailable: 1 });
    expect(recorded(calls)).toEqual([{ p_notice: first, p_state: null }]);
  });

  it("continues after a lookup or a save fails", async () => {
    const { client, calls } = fakeClient([{ notice_id: first, provider_message_id: message(1) }, { notice_id: second, provider_message_id: message(2) }]);
    const lookup = vi.fn(async (id: string) => { if (id === message(1)) throw new Error("synthetic"); return "delivered"; });
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.spyOn(console, "log").mockImplementation(() => {});
    expect(await checkHomeownerEmailDelivery(client, lookup, trace)).toEqual({ offered: 2, updated: 1, unavailable: 1 });
    expect(recorded(calls)).toEqual([{ p_notice: second, p_state: "delivered" }]);
  });

  it("ignores a row without a usable notice ID", async () => {
    const { client } = fakeClient([{ notice_id: "not-a-uuid", provider_message_id: message(1) }, { provider_message_id: message(2) }, null]);
    const lookup = vi.fn();
    expect(await checkHomeownerEmailDelivery(client, lookup, trace)).toEqual({ offered: 0, updated: 0, unavailable: 0 });
    expect(lookup).not.toHaveBeenCalled();
  });
});

describe("the Resend lookup", () => {
  const configure = () => { vi.stubEnv("RESEND_API_KEY", "synthetic-resend-key-000"); vi.stubEnv("RESEND_FROM_EMAIL", "notices@example.invalid"); };

  it("makes one GET for the ID and returns only last_event", async () => {
    configure();
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ id: message(1), to: ["homeowner@example.invalid"], subject: "Synthetic", text: "Synthetic body", last_event: "delivered" }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    expect(await lookupResendLastEvent(message(1))).toBe("delivered");
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe(`https://api.resend.com/emails/${message(1)}`);
    expect(init.method).toBe("GET");
    expect((init.headers as Record<string, string>).Authorization).toBe("Bearer synthetic-resend-key-000");
  });

  it("makes no request for an ID that is not a UUID", async () => {
    configure();
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    for (const bad of ["", "msg_1", `${message(1)}/../domains`, `${message(1)}?x=1`, message(1).toUpperCase()]) expect(await lookupResendLastEvent(bad)).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("returns nothing when Resend refuses, times out, or sends no event", async () => {
    configure();
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ name: "restricted_api_key" }), { status: 401 })));
    expect(await lookupResendLastEvent(message(1))).toBeNull();
    vi.stubGlobal("fetch", vi.fn(async () => { throw new Error("synthetic timeout"); }));
    expect(await lookupResendLastEvent(message(1))).toBeNull();
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ id: message(1) }), { status: 200 })));
    expect(await lookupResendLastEvent(message(1))).toBeNull();
  });

  it("makes no request when the API key is not configured", async () => {
    vi.stubEnv("RESEND_API_KEY", "");
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    expect(await lookupResendLastEvent(message(1))).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
