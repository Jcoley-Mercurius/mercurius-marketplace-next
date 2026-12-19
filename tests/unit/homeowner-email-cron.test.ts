// TRACE-180 (DEC-2026-091): the scheduled homeowner email run.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";

const deliver = vi.fn(async () => ({ offered: 1, sent: 1, failed: 0, unknown: 0, unrecorded: 0, notSent: 0 }));
const createServiceClient = vi.fn(() => ({ marker: "service" }));
const check = vi.fn(async () => ({ offered: 1, updated: 1, unavailable: 0 }));
vi.mock("../../src/lib/homeownerEmails", () => ({ deliverHomeownerEmails: deliver }));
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
afterEach(() => { vi.unstubAllEnvs(); vi.clearAllMocks(); });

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
    });
    expect(check).toHaveBeenCalledTimes(1);

    expect(deliver).toHaveBeenCalledTimes(1);
    expect(deliver.mock.calls[0]?.[2]).toMatchObject({ route: "homeowner_email_dispatch" });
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
