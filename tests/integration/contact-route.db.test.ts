// TRACE-219: the real contact route against the real database of the isolated local stack.
// Real: the route, validation, the intake guard and its database limits, the insert, the
// AFTER INSERT ledger trigger, the owner-email claim and record functions, and the Owner
// Emails readback (public.owner_email_overview) called as an admin and as a non-admin.
// Stand-ins: the email provider (every request to it is answered here; nothing is sent) and,
// in two tests, one deliberately injected fault. Fictional data only. Leaves fixtures; run
// only on a disposable database (scripts/contact-route-integration.mjs).
import { spawn } from "node:child_process";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

const world = vi.hoisted(() => ({
  after: "schedules" as "schedules" | "throws",
  scheduled: [] as Array<() => Promise<void>>,
}));
vi.mock("next/server", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/server")>()),
  after: (callback: () => Promise<void>) => {
    if (world.after === "throws") throw new Error("synthetic: nothing can be scheduled after this response");
    world.scheduled.push(callback);
  },
}));

import { POST } from "../../src/app/api/contact-submissions/route";
import { contactOutcome } from "../../src/lib/helpCenter/contact";

const container = process.env.CONTACT_ROUTE_DB_CONTAINER ?? "";
const apiUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const operator = "7c900000-0000-4000-8000-000000000001";
const member = "7c900000-0000-4000-8000-000000000002";

function sql(source: string) {
  return new Promise<string>((resolve, reject) => {
    const child = spawn("docker", ["exec", "-i", container, "psql", "-X", "-q", "-At", "-v", "ON_ERROR_STOP=1", "-U", "postgres", "-d", "postgres"], { stdio: ["pipe", "pipe", "pipe"] });
    let output = "", errors = "";
    child.stdout.on("data", (chunk) => { output += chunk; });
    child.stderr.on("data", (chunk) => { errors += chunk; });
    child.on("error", reject);
    child.on("close", (code) => (code === 0 ? resolve(output.trim()) : reject(new Error(errors))));
    child.stdin.end(source);
  });
}
const asUser = (sub: string, statement: string) => sql(`begin; set local role authenticated;
set local request.jwt.claims = '${JSON.stringify({ role: "authenticated", sub })}';
${statement}; commit;`);

type OverviewRow = { kind: string; source_id: string; label: string; reference: string; state: string; attempts: number; last_error_code: string | null; needs_attention: boolean };
/** What the Owner Emails page reads, for one saved submission. */
async function ownerEmailsRow(id: string, includeSettled = true) {
  const overview = JSON.parse(await asUser(operator, `select public.owner_email_overview('contact_submission',${includeSettled},null,null,50)`)) as { items: OverviewRow[] };
  return overview.items.find((row) => row.source_id === id) ?? null;
}
const saved = async (email: string) => (await sql(`select coalesce(string_agg(id::text, ',' order by created_at, id), '') from public.contact_submissions where email='${email}'`)).split(",").filter(Boolean);
const ledger = (id: string) => sql(`select state||':'||attempts from private.owner_email_notifications where contact_submission_id='${id}'`);

// The email provider stand-in, and one optional fault on the way back from the database.
const realFetch = globalThis.fetch;
const provider = { answer: () => new Response(JSON.stringify({ id: "synthetic-message" }), { status: 200 }), calls: [] as Array<{ key: string | null; to: unknown }> };
let loseInsertAnswer = false;
globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
  const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
  const host = new URL(url).hostname;
  if (host === "api.resend.com") {
    const headers = new Headers(init?.headers);
    provider.calls.push({ key: headers.get("Idempotency-Key"), to: JSON.parse(String(init?.body ?? "{}")).to });
    return provider.answer();
  }
  if (host !== "127.0.0.1") throw new Error(`unexpected outbound request to ${host}`);
  const response = await realFetch(input, init);
  if (loseInsertAnswer && (init?.method ?? "GET") === "POST" && new URL(url).pathname === "/rest/v1/contact_submissions") {
    loseInsertAnswer = false;
    await response.arrayBuffer();
    throw new TypeError("synthetic: the database answer was lost");
  }
  return response;
}) as typeof fetch;

const body = (email: string, change: Record<string, unknown> = {}) => ({
  first_name: "Robin", last_name: "Example", email, phone: "", subject: "A fictional question",
  message: "A fictional message.", request_id: null, intake: { trap: "", elapsedMs: 9_000 }, ...change,
});
async function submit(payload: unknown) {
  const response = await POST(new Request("http://localhost/api/contact-submissions", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) }));
  const answer: unknown = await response.json();
  return { status: response.status, answer, outcome: contactOutcome(response.status, answer) };
}
const runScheduled = async () => { const runs = world.scheduled.splice(0); await Promise.all(runs.map((run) => run())); };

beforeAll(async () => {
  expect(apiUrl, "run through scripts/contact-route-integration.mjs").toBe("http://127.0.0.1:55421");
  expect(container).not.toBe("");
  for (let attempt = 0; ; attempt++) {
    try { expect(await sql("select 1")).toBe("1"); break; } catch (error) { if (attempt === 29) throw error; await new Promise((resolve) => setTimeout(resolve, 1000)); }
  }
  expect(await sql("select count(*) from public.contact_submissions where email like 'trace219-%@example.test'"), "reset the isolated database before rerunning").toBe("0");
  await sql(`insert into auth.users(id,email,email_confirmed_at,raw_user_meta_data) values
 ('${operator}','trace219-operator@example.test',now(),'{}'),('${member}','trace219-member@example.test',now(),'{}');
insert into public.user_roles(user_id,role) values ('${operator}','admin') on conflict do nothing;`);
  for (const spy of ["info", "warn", "error"] as const) vi.spyOn(console, spy).mockImplementation(() => {});
});
afterEach(() => { world.after = "schedules"; world.scheduled.length = 0; loseInsertAnswer = false; provider.calls.length = 0; provider.answer = () => new Response(JSON.stringify({ id: "synthetic-message" }), { status: 200 }); });

describe("contact route against the real database", () => {
  it("saves one submission with its ledger row, sends one owner email, and Owner Emails reads it back as sent", async () => {
    const email = "trace219-saved@example.test";
    expect(await submit(body(email))).toEqual({ status: 201, answer: { submitted: true }, outcome: { kind: "accepted" } });
    const [id, ...others] = await saved(email);
    expect(others).toEqual([]);
    expect(await ledger(id)).toBe("pending:0");
    await runScheduled();
    expect(provider.calls).toEqual([{ key: `contact-submission-notification:${id}:1`, to: ["owner@example.test"] }]);
    expect(await ledger(id)).toBe("sent:1");
    expect(await ownerEmailsRow(id)).toMatchObject({ kind: "contact_submission", label: "Contact submission", reference: id.slice(0, 8), state: "sent", attempts: 1, needs_attention: false });
    expect(await ownerEmailsRow(id, false), "a sent email is not in the needs-attention list").toBeNull();
  });

  it("commit, then lost response: the row is saved, the answer is unconfirmed, and a second send stores a second row", async () => {
    const email = "trace219-lost@example.test";
    loseInsertAnswer = true;
    const first = await submit(body(email));
    expect(first).toEqual({ status: 500, answer: { error: "We could not confirm whether your message was saved." }, outcome: { kind: "unknown" } });
    const afterFirst = await saved(email);
    expect(afterFirst, "the insert committed although the route never saw its answer").toHaveLength(1);
    expect(world.scheduled, "the route could not schedule an email for a row it never saw").toHaveLength(0);
    expect(provider.calls).toHaveLength(0);
    expect(await ledger(afterFirst[0])).toBe("pending:0");
    expect(await ownerEmailsRow(afterFirst[0])).toMatchObject({ state: "pending", attempts: 0 });

    // Known and not fixed here: the route is not idempotent, so sending again stores again.
    // The page warns about exactly this instead of calling the first attempt a refusal.
    expect((await submit(body(email))).outcome).toEqual({ kind: "accepted" });
    const afterSecond = await saved(email);
    expect(afterSecond).toHaveLength(2);
    await runScheduled();
    expect(provider.calls.map((call) => call.key)).toEqual([`contact-submission-notification:${afterSecond.find((id) => id !== afterFirst[0])}:1`]);
    expect(await ledger(afterFirst[0])).toBe("pending:0");
  });

  it("scheduling failure after the insert: the submission is accepted and its email stays visible as not yet sent", async () => {
    const email = "trace219-unscheduled@example.test";
    world.after = "throws";
    expect(await submit(body(email))).toEqual({ status: 201, answer: { submitted: true }, outcome: { kind: "accepted" } });
    const ids = await saved(email);
    expect(ids).toHaveLength(1);
    expect(provider.calls).toHaveLength(0);
    expect(await ledger(ids[0])).toBe("pending:0");
    expect(await ownerEmailsRow(ids[0])).toMatchObject({ state: "pending", attempts: 0 });
    // Past the claim window the same row is read back as missed and needs attention.
    await sql(`update private.owner_email_notifications set created_at = now() - interval '11 minutes' where contact_submission_id='${ids[0]}'`);
    expect(await ownerEmailsRow(ids[0], false)).toMatchObject({ state: "missed", attempts: 0, needs_attention: true });
  });

  it("delivery refused by the provider: the submission stays saved and Owner Emails shows the failed email", async () => {
    const email = "trace219-refused@example.test";
    provider.answer = () => new Response(JSON.stringify({ name: "validation_error", message: "synthetic refusal" }), { status: 422 });
    expect(await submit(body(email))).toEqual({ status: 201, answer: { submitted: true }, outcome: { kind: "accepted" } });
    const ids = await saved(email);
    expect(ids).toHaveLength(1);
    await runScheduled();
    expect(provider.calls).toHaveLength(1);
    expect(await ledger(ids[0])).toBe("failed:1");
    expect(await ownerEmailsRow(ids[0], false)).toMatchObject({ kind: "contact_submission", state: "failed", attempts: 1, needs_attention: true });
    expect(await saved(email)).toEqual(ids);
  });

  it("validation, the intake guard and the per-email limit are unchanged and store nothing extra", async () => {
    const invalid = "trace219-invalid@example.test";
    expect(await submit(body(invalid, { subject: "" }))).toEqual({ status: 400, answer: { error: "Subject is required." }, outcome: { kind: "refused", reason: "validation", message: "Subject is required." } });
    expect(await submit(body(invalid, { message: "m".repeat(5001) }))).toMatchObject({ status: 400, answer: { error: "Message is too long." } });
    const blocked = { status: 429, answer: { error: "Please try again later." }, outcome: { kind: "refused", reason: "blocked" } };
    expect(await submit(body(invalid, { intake: { trap: "x", elapsedMs: 9_000 } }))).toEqual(blocked);
    expect(await submit(body(invalid, { intake: { trap: "", elapsedMs: 100 } }))).toEqual(blocked);
    expect(await saved(invalid)).toEqual([]);

    const limited = "trace219-limited@example.test";
    for (let n = 0; n < 3; n++) expect((await submit(body(limited))).status, `submission ${n + 1}`).toBe(201);
    expect(await submit(body(limited))).toEqual(blocked);
    expect(await saved(limited)).toHaveLength(3);
    expect(world.scheduled).toHaveLength(3);
  });

  it("Owner Emails stays closed to a signed-in non-admin and to anonymous callers", async () => {
    await expect(asUser(member, "select public.owner_email_overview(null,true,null,null,50)")).rejects.toThrow();
    await expect(sql("begin; set local role anon; select public.owner_email_overview(null,true,null,null,50); commit;")).rejects.toThrow();
  });
});
