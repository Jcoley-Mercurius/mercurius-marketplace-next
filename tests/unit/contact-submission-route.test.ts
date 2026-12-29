// TRACE-219: what the contact route answers, and how the page reads that answer, when the
// outcome of a submission is uncertain. The database, the response scheduler and the email
// delivery are stand-ins; the route, its validation, the intake guard and the page's outcome
// reading are real. The real database is covered by scripts/contact-route-integration.mjs.
// Fictional data only.
import { beforeEach, describe, expect, it, vi } from "vitest";

const world = vi.hoisted(() => ({
  rows: [] as Array<Record<string, unknown>>,
  limit: "accepted" as string,
  insert: "saved" as "saved" | "refused" | "saved_then_lost",
  after: "schedules" as "schedules" | "throws",
  scheduled: [] as Array<() => Promise<void>>,
  deliver: (async () => ({ state: "sent", attempt: 1 })) as (...args: unknown[]) => Promise<unknown>,
  deliveries: [] as unknown[][],
}));

vi.mock("next/server", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/server")>()),
  after: (callback: () => Promise<void>) => {
    if (world.after === "throws") throw new Error("synthetic: nothing can be scheduled after this response");
    world.scheduled.push(callback);
  },
}));
vi.mock("@/lib/env/server", () => ({
  getServiceSupabaseEnvironment: () => ({ supabaseUrl: "http://127.0.0.1:1", serviceRoleKey: "synthetic-service-key" }),
}));
vi.mock("@/lib/ownerEmailNotifications", () => ({
  deliverOwnerEmail: (...args: unknown[]) => { world.deliveries.push(args); return world.deliver(...args); },
}));
vi.mock("@supabase/supabase-js", () => ({
  createClient: () => ({
    rpc: async (name: string) => name === "intake_record_submission"
      ? { data: world.limit, error: null }
      : { data: null, error: { message: `unexpected rpc ${name}` } },
    from: (table: string) => ({
      insert: (row: Record<string, unknown>) => ({ select: () => ({ single: async () => {
        if (table !== "contact_submissions" || world.insert === "refused") return { data: null, error: { message: "synthetic: insert refused" } };
        const id = `00000000-0000-4000-8000-${String(world.rows.length + 1).padStart(12, "0")}`;
        world.rows.push({ ...row, id });
        // The row is committed; the answer to the route is lost on the way back.
        if (world.insert === "saved_then_lost") return { data: null, error: { message: "synthetic: fetch failed" } };
        return { data: { id }, error: null };
      } }) }),
    }),
  }),
}));

import { POST } from "../../src/app/api/contact-submissions/route";
import { contactOutcome } from "../../src/lib/helpCenter/contact";

const valid = {
  first_name: "Robin", last_name: "Example", email: "robin@example.test", phone: "",
  subject: "A fictional question", message: "A fictional message.", request_id: null,
  intake: { trap: "", elapsedMs: 9_000 },
};
async function submit(body: unknown = valid) {
  const response = await POST(new Request("http://localhost/api/contact-submissions", {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
  }));
  const answer: unknown = await response.json();
  return { status: response.status, answer, outcome: contactOutcome(response.status, answer) };
}

beforeEach(() => {
  Object.assign(world, { limit: "accepted", insert: "saved", after: "schedules", deliver: async () => ({ state: "sent", attempt: 1 }) });
  world.rows.length = 0; world.scheduled.length = 0; world.deliveries.length = 0;
  vi.spyOn(console, "info").mockImplementation(() => {});
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("contact submission: uncertain outcomes", () => {
  it("a saved message whose database answer is lost is reported as unconfirmed, never as refused", async () => {
    world.insert = "saved_then_lost";
    const result = await submit();
    expect(world.rows).toHaveLength(1);
    expect(result.status).toBe(500);
    expect(result.answer).toEqual({ error: "We could not confirm whether your message was saved." });
    expect(result.outcome).toEqual({ kind: "unknown" });
    expect(world.scheduled).toHaveLength(0);
  });

  it("an insert that fails without saving gets the same neutral answer, because the route cannot tell the two apart", async () => {
    world.insert = "refused";
    const result = await submit();
    expect(world.rows).toHaveLength(0);
    expect(result.status).toBe(500);
    expect(result.answer).toEqual({ error: "We could not confirm whether your message was saved." });
    expect(result.outcome).toEqual({ kind: "unknown" });
  });

  it("a saved message stays accepted when the owner email cannot be scheduled", async () => {
    world.after = "throws";
    const result = await submit();
    expect(world.rows).toHaveLength(1);
    expect(result.status).toBe(201);
    expect(result.answer).toEqual({ submitted: true });
    expect(result.outcome).toEqual({ kind: "accepted" });
    expect(world.deliveries).toHaveLength(0);
  });

  it("a saved message stays accepted when the email provider refuses the owner email", async () => {
    world.deliver = async () => ({ state: "failed", attempt: 1 });
    const result = await submit();
    expect(result.status).toBe(201);
    expect(result.outcome).toEqual({ kind: "accepted" });
    await Promise.all(world.scheduled.map((run) => run()));
    expect(world.deliveries).toHaveLength(1);
    expect(world.deliveries[0].slice(1, 4)).toEqual(["contact_submission", world.rows[0].id, "initial"]);
    expect(world.rows).toHaveLength(1);
  });

  it("a saved message stays saved when the owner email delivery throws after the response", async () => {
    world.deliver = async () => { throw new Error("synthetic: delivery crashed"); };
    const result = await submit();
    expect(result.status).toBe(201);
    await expect(Promise.all(world.scheduled.map((run) => run()))).resolves.toBeDefined();
    expect(world.rows).toHaveLength(1);
  });
});

describe("contact submission: definite answers are unchanged", () => {
  it("saves once and schedules one owner email", async () => {
    const result = await submit({ ...valid, email: " Robin@Example.TEST ", phone: " 239-555-0100 " });
    expect(result).toEqual({ status: 201, answer: { submitted: true }, outcome: { kind: "accepted" } });
    expect(world.rows).toEqual([{
      id: "00000000-0000-4000-8000-000000000001", first_name: "Robin", last_name: "Example", email: "robin@example.test",
      phone: "239-555-0100", subject: "A fictional question", message: "A fictional message.",
    }]);
    expect(world.scheduled).toHaveLength(1);
  });

  it.each([
    [{ first_name: " " }, "First name is required."],
    [{ last_name: "" }, "Last name is required."],
    [{ email: "" }, "Email is required."],
    [{ email: "robin-at-example" }, "Enter a valid email address."],
    [{ subject: "" }, "Subject is required."],
    [{ message: "" }, "Message is required."],
    [{ first_name: "f".repeat(101) }, "First name is too long."],
    [{ email: `${"e".repeat(250)}@example.test` }, "Email is too long."],
    [{ phone: "1".repeat(51) }, "Phone is too long."],
    [{ subject: "s".repeat(201) }, "Subject is too long."],
    [{ message: "m".repeat(5001) }, "Message is too long."],
  ])("refuses %j with 400 and saves nothing", async (change, message) => {
    const result = await submit({ ...valid, ...change });
    expect(result).toEqual({ status: 400, answer: { error: message }, outcome: { kind: "refused", reason: "validation", message } });
    expect(world.rows).toHaveLength(0);
    expect(world.scheduled).toHaveLength(0);
  });

  it.each([
    ["a filled trap field", { intake: { trap: "x", elapsedMs: 9_000 } }, "accepted"],
    ["a form sent too fast", { intake: { trap: "", elapsedMs: 2_999 } }, "accepted"],
    ["no intake record", { intake: undefined }, "accepted"],
    ["the per-email limit", {}, "email_limit"],
    ["the per-network limit", {}, "ip_limit"],
  ])("refuses %s with the one 429 answer and saves nothing", async (_name, change, limit) => {
    world.limit = limit;
    const result = await submit({ ...valid, ...change });
    expect(result).toEqual({ status: 429, answer: { error: "Please try again later." }, outcome: { kind: "refused", reason: "blocked" } });
    expect(world.rows).toHaveLength(0);
    expect(world.scheduled).toHaveLength(0);
  });
});
