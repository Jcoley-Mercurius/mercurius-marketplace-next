// TRACE-180 (DEC-2026-091): the scheduled homeowner email run.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";

const deliver = vi.fn(async () => ({ offered: 1, sent: 1, failed: 0, unknown: 0, unrecorded: 0, notSent: 0 }));
const createServiceClient = vi.fn(() => ({ marker: "service" }));
const check = vi.fn(async () => ({ offered: 1, updated: 1, unavailable: 0 }));
const retryOnce = vi.fn(async () => null);
const afterCallbacks: Array<() => unknown> = [];
vi.mock("../../src/lib/homeownerEmails", () => ({
  deliverHomeownerEmails: deliver,
  retryHomeownerEmailsOnce: retryOnce,
  homeownerEmailRunNeedsRetry: (run: { failed: number; unknown: number }) => run.failed + run.unknown > 0,
  HOMEOWNER_EMAIL_RETRY_LATEST_START_MS: 10_000,
}));
vi.mock("next/server", async (original) => ({
  ...(await original<typeof import("next/server")>()),
  after: (callback: () => unknown) => { afterCallbacks.push(callback); },
}));
vi.mock("../../src/lib/homeownerEmailDelivery", () => ({ checkHomeownerEmailDelivery: check }));
vi.mock("@supabase/supabase-js", () => ({ createClient: createServiceClient }));

const SECRET = "synthetic-cron-secret-0001";
const call = async (authorization?: string) => {
  const { GET } = await import("../../src/app/api/cron/homeowner-emails/route");
  return GET(new Request("http://localhost/api/cron/homeowner-emails", { headers: authorization ? { authorization } : {} }));
};

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "http://127.0.0.1:55831");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "synthetic-anon-key-0000000000");
  vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "synthetic-service-role-key-0000000000");
  vi.stubEnv("CRON_SECRET", SECRET);
  vi.stubEnv("HOMEOWNER_EMAILS_ENABLED", "true");
});
afterEach(() => { vi.unstubAllEnvs(); vi.clearAllMocks(); afterCallbacks.length = 0; vi.useRealTimers(); });

describe("scheduled homeowner email run", () => {
  it("refuses a call without the secret, with a wrong one, or in another scheme", async () => {
    for (const header of [undefined, "Bearer wrong-secret-000000000", SECRET, `Basic ${SECRET}`, `bearer ${SECRET}`, `Bearer ${SECRET}x`]) {
      const response = await call(header);
      expect(response.status).toBe(401);
    }
    expect(createServiceClient).not.toHaveBeenCalled();
    expect(deliver).not.toHaveBeenCalled();
  });

  // TRACE-183: a delivery check that fails does not fail the run or hide what was sent.
  it("still reports what was sent when the delivery check fails", async () => {
    check.mockRejectedValueOnce(new Error("synthetic lookup failure"));
    const response = await call(`Bearer ${SECRET}`);
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ state: "completed", run: { sent: 1 }, delivery: null });
  });

  it("refuses every call when no secret, or a short one, is configured", async () => {
    for (const configured of ["", "short"]) {
      vi.stubEnv("CRON_SECRET", configured);
      expect((await call(`Bearer ${configured}`)).status).toBe(401);
    }
    expect(deliver).not.toHaveBeenCalled();
  });

  it("does nothing while the server switch is off", async () => {
    for (const value of ["", "false", "TRUE", "1"]) {
      vi.stubEnv("HOMEOWNER_EMAILS_ENABLED", value);
      const response = await call(`Bearer ${SECRET}`);
      expect(response.status).toBe(200);
      expect(await response.json()).toEqual({ state: "disabled" });
    }
    expect(createServiceClient).not.toHaveBeenCalled();
    expect(deliver).not.toHaveBeenCalled();
  });

  it("runs the outbox once with the service client and returns counts only", async () => {
    const response = await call(`Bearer ${SECRET}`);
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(await response.json()).toEqual({
      state: "completed",
      run: { offered: 1, sent: 1, failed: 0, unknown: 0, unrecorded: 0, notSent: 0 },
      delivery: { offered: 1, updated: 1, unavailable: 0 },
      retry: false,
    });
    expect(afterCallbacks).toHaveLength(0);
    expect(check).toHaveBeenCalledTimes(1);

    expect(deliver).toHaveBeenCalledTimes(1);
    expect(deliver.mock.calls[0]?.[2]).toMatchObject({ route: "homeowner_email_dispatch" });
  });

  // TRACE-184 (DEC-2026-095).
  it("arranges one further try, after the response, when an email was refused or is unknown", async () => {
    for (const left of [{ failed: 1, unknown: 0 }, { failed: 0, unknown: 1 }]) {
      afterCallbacks.length = 0;
      deliver.mockResolvedValueOnce({ offered: 1, sent: 0, unrecorded: 0, notSent: 0, ...left });
      const response = await call(`Bearer ${SECRET}`);
      expect(await response.json()).toMatchObject({ state: "completed", retry: true });
      expect(retryOnce).not.toHaveBeenCalled();
      expect(afterCallbacks).toHaveLength(1);
      await afterCallbacks[0]?.();
      expect(retryOnce).toHaveBeenCalledTimes(1);
      expect(retryOnce.mock.calls[0]).toEqual([{ marker: "service" }, expect.objectContaining({ route: "homeowner_email_dispatch" })]);
      retryOnce.mockClear();
    }
  });

  it("arranges no further try for results that will not be offered again soon", async () => {
    deliver.mockResolvedValueOnce({ offered: 3, sent: 1, failed: 0, unknown: 0, unrecorded: 1, notSent: 1 });
    expect(await (await call(`Bearer ${SECRET}`)).json()).toMatchObject({ retry: false });
    expect(afterCallbacks).toHaveLength(0);
  });

  it("arranges no further try when the run already took too long to leave room", async () => {
    vi.useFakeTimers();
    deliver.mockImplementationOnce(async () => {
      vi.advanceTimersByTime(10_001);
      return { offered: 1, sent: 0, failed: 1, unknown: 0, unrecorded: 0, notSent: 0 };
    });
    expect(await (await call(`Bearer ${SECRET}`)).json()).toMatchObject({ retry: false });
    expect(afterCallbacks).toHaveLength(0);
  });

  it("allows the route the time the further try needs", async () => {
    const route = await import("../../src/app/api/cron/homeowner-emails/route");
    expect(route.maxDuration).toBe(60);
  });

  it("answers 500 without detail when the run throws", async () => {
    deliver.mockRejectedValueOnce(new Error("boom homeowner@example.invalid"));
    for (const method of ["log", "info", "warn", "error"] as const) vi.spyOn(console, method).mockImplementation(() => {});
    const response = await call(`Bearer ${SECRET}`);
    expect(response.status).toBe(500);
    expect(JSON.stringify(await response.json())).not.toContain("example.invalid");
  });
});

describe("schedule", () => {
  // Vercel Hobby refuses a deployment whose cron runs more than once a day.
  it("is one cron, on this route, once a day", () => {
    const config = JSON.parse(readFileSync("vercel.json", "utf8")) as { crons?: unknown; git?: unknown };
    expect(config.crons).toEqual([{ path: "/api/cron/homeowner-emails", schedule: "0 14 * * *" }]);
    // Branch deploys stay off (DEC-2026-037), so the cron exists on production only.
    expect(config.git).toEqual({ deploymentEnabled: { main: true, "**": false } });
  });
});
