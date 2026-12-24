// TRACE-179 (DEC-2026-090 item 2): synthetic browser evidence for the Homeowner Emails admin page.
// The operator read (admin_homeowner_emails) and the run route are served from memory; the
// database contract is SQL 150 and the sender is tests/unit/homeowner-emails.test.ts.
import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

import { syntheticSession } from "../fixtures/browser-session";

const tags = ["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"];
const cors = { "access-control-allow-origin": "http://127.0.0.1:3103", "access-control-allow-headers": "*", "access-control-allow-methods": "POST, OPTIONS" };
const ATTENTION = { id: "aaaaaaaa-0000-4000-8000-000000000001", kind: "plan_ready", state: "unknown", attempts: 3, created_at: "2026-12-17T15:00:00+00:00", last_error: "timeout homeowner@example.invalid" };

type Overview = { enabled: boolean; instant?: boolean; test_recipients?: number; waiting: number; counts: Record<string, number>; needs_attention: unknown[]; delivery?: Record<string, number>; checkable?: number; undelivered?: unknown[] };

async function open(page: Page, state: { overview: Overview; runs: number; reply: { status: number; body: unknown } }, options: { theme?: string; width?: number } = {}) {
  await page.route("**/*", (route) => {
    const origin = new URL(route.request().url()).origin;
    return ["http://127.0.0.1:3103", "http://127.0.0.1:55831"].includes(origin) ? route.fallback() : route.abort();
  });
  await page.route("http://127.0.0.1:55831/rest/v1/rpc/admin_homeowner_emails", (route) =>
    route.request().method() === "OPTIONS" ? route.fulfill({ status: 204, headers: cors }) : route.fulfill({ status: 200, headers: cors, json: state.overview }));
  await page.route("http://127.0.0.1:3103/api/admin/homeowner-emails", (route) => {
    state.runs += 1;
    if (state.reply.status === 200) state.overview = { ...state.overview, waiting: 0, counts: { ...state.overview.counts, pending: 0, sent: (state.overview.counts.sent ?? 0) + 2 } };
    return route.fulfill({ status: state.reply.status, json: state.reply.body });
  });
  await syntheticSession(page.context(), "admin");
  await page.addInitScript((value) => localStorage.setItem("theme", value), options.theme ?? "light");
  await page.setViewportSize({ width: options.width ?? 1440, height: 900 });
  await page.goto("/admin/homeowner-emails");
}

async function accessible(page: Page) {
  expect((await new AxeBuilder({ page }).withTags(tags).analyze()).violations).toEqual([]);
  expect(await page.locator("main").evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
}

const count = (page: Page, term: string) => page.locator("dl > div").filter({ has: page.locator("dt", { hasText: term }) }).locator("dd");
const sendButton = (page: Page) => page.getByRole("button", { name: "Send waiting emails" });

for (const [theme, width] of [["light", 1440], ["dark", 320]] as const) {
  test(`switched off (${theme}, ${width}px): says so and cannot start a run`, async ({ page }) => {
    const state = { overview: { enabled: false, waiting: 0, counts: {}, needs_attention: [] }, runs: 0, reply: { status: 409, body: {} } };
    await open(page, state, { theme, width });
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Homeowner emails");
    await expect(page.getByText("Switched off")).toBeVisible();
    await expect(page.getByText("No email is queued or sent while this is off.")).toBeVisible();
    await expect(sendButton(page)).toBeDisabled();
    await expect(page.getByText("Nothing needs attention.")).toBeVisible();
    await accessible(page);
    expect(state.runs).toBe(0);
  });
}

test("switched on: an admin starts a run, sees its result, and the counts refresh", async ({ page }) => {
  const state = {
    overview: { enabled: true, waiting: 2, counts: { pending: 2, sent: 5, unknown: 1 }, needs_attention: [ATTENTION] },
    runs: 0,
    reply: { status: 200, body: { state: "completed", run: { offered: 2, sent: 2, failed: 0, unknown: 0, unrecorded: 0, notSent: 0 } } },
  };
  await open(page, state);
  await expect(page.getByText("Switched on")).toBeVisible();
  // Sending on the event is not set up in this overview, and the page says so.
  await expect(page.getByText("sent automatically once a day")).toBeVisible();
  await expect(page.getByText("is not set up")).toBeVisible();
  await expect(count(page, "Waiting to send")).toHaveText("2");
  await expect(count(page, "Accepted by Resend")).toHaveText("5");
  // Outcomes only: the stored error text, with its address, is never shown.
  await expect(page.getByText("Plan ready · Result unknown")).toBeVisible();
  await expect(page.getByText("3 attempts")).toBeVisible();
  await expect(page.locator("main")).not.toContainText("example.invalid");
  await accessible(page);

  await sendButton(page).click();
  await expect(page.getByText("2 accepted by Resend.")).toBeVisible();
  await expect(count(page, "Accepted by Resend")).toHaveText("7");
  await expect(count(page, "Waiting to send")).toHaveText("0");
  await expect(sendButton(page)).toBeDisabled();
  expect(state.runs).toBe(1);
});

test("a refused run shows the server's message and sends nothing more", async ({ page }) => {
  const state = {
    overview: { enabled: true, instant: true, waiting: 1, counts: { pending: 1 }, needs_attention: [] },
    runs: 0,
    reply: { status: 409, body: { state: "disabled", message: "Homeowner emails are switched off. Nothing was sent." } },
  };
  await open(page, state);
  // TRACE-181: with sending on the event set up, the page says emails go out at once.
  await expect(page.getByText("Emails are sent as soon as their event is recorded.")).toBeVisible();
  await sendButton(page).click();
  await expect(page.getByText("Homeowner emails are switched off. Nothing was sent.")).toBeVisible();
  await expect(count(page, "Waiting to send")).toHaveText("1");
  expect(state.runs).toBe(1);
});

// TRACE-190 (DEC-2026-099): test-recipient mode is visible to the operator, without the addresses.
test("test mode is shown only while test addresses are listed", async ({ page }) => {
  const state = {
    overview: { enabled: true, instant: true, test_recipients: 2, waiting: 0, counts: { skipped: 3 }, needs_attention: [] },
    runs: 0, reply: { status: 200, body: {} },
  };
  await open(page, state);
  await expect(page.getByText("Test mode", { exact: true })).toBeVisible();
  await expect(page.getByText("Test mode: emails go only to the 2 listed test addresses.", { exact: false })).toBeVisible();
  state.overview = { ...state.overview, test_recipients: 0 };
  await page.getByRole("button", { name: "Refresh" }).click();
  await expect(page.getByText("Test mode", { exact: true })).toHaveCount(0);
});

// TRACE-193 (DEC-2026-102): the provider switch is shown separately from the email switch.
test("the provider email switch is shown, and a provider job-offer email is named", async ({ page }) => {
  const state = {
    overview: {
      enabled: true, instant: true, provider_enabled: false, waiting: 0, counts: { unknown: 1 },
      needs_attention: [{ ...ATTENTION, id: "dddddddd-0000-4000-8000-000000000001", kind: "provider_offer", state: "unknown" }],
    },
    runs: 0, reply: { status: 200, body: {} },
  };
  await open(page, state);
  await expect(page.getByText("Provider emails are off: providers are not emailed.", { exact: false })).toBeVisible();
  await expect(page.getByText("Provider emails on", { exact: true })).toHaveCount(0);
  await expect(page.getByText("Job offer (provider) · Result unknown")).toBeVisible();
  state.overview = { ...state.overview, provider_enabled: true };
  await page.getByRole("button", { name: "Refresh" }).click();
  await expect(page.getByText("Provider emails on", { exact: true })).toBeVisible();
  await expect(page.getByText("Provider emails are on: a provider is emailed about a new job offer, an appointment, the homeowner's answer to a proposed time or a replacement, a completion the homeowner confirmed, a cancelled job and a reply to their support request.")).toBeVisible();
  await accessible(page);
});

// TRACE-183 (DEC-2026-094): Resend's last report for sent emails.
for (const [theme, width] of [["light", 1440], ["dark", 320]] as const) {
  test(`delivery status (${theme}, ${width}px): counts, the undelivered list, and a check started by the admin`, async ({ page }) => {
    const state = {
      overview: {
        enabled: true, waiting: 0, counts: { sent: 4 }, needs_attention: [],
        delivery: { delivered: 2, bounced: 1, not_checked: 1 }, checkable: 1,
        undelivered: [{ id: "c0000000-0000-4000-8000-000000000001", kind: "completion_confirm", delivery_state: "bounced", sent_at: "2026-12-01T15:00:00Z", checked_at: "2026-12-01T15:20:00Z" }],
      },
      runs: 0,
      reply: { status: 200, body: { state: "completed", run: { offered: 0, sent: 0, failed: 0, unknown: 0, unrecorded: 0, notSent: 0 }, delivery: { offered: 1, updated: 1, unavailable: 0 } } },
    };
    await open(page, state, { theme, width });
    await expect(page.getByText("Delivery, as last reported by Resend")).toBeVisible();
    await expect(page.getByText("is not proof it reached the inbox or was read")).toBeVisible();
    await expect(count(page, "Delivered to the mail server")).toHaveText("2");
    await expect(count(page, "Bounced")).toHaveText("1");
    await expect(count(page, "Not checked yet")).toHaveText("1");
    await expect(page.getByText("Confirm completion · Bounced")).toBeVisible();
    // Nothing is waiting to send, so only the delivery check can be started.
    await expect(sendButton(page)).toBeDisabled();
    await accessible(page);
    await page.getByRole("button", { name: "Check delivery status" }).click();
    await expect(page.getByText("No emails were waiting. Delivery status: 1 updated.")).toBeVisible();
    expect(state.runs).toBe(1);
  });
}

test("delivery status: nothing to check disables the button, and a failed check is said plainly", async ({ page }) => {
  const state = {
    overview: { enabled: true, waiting: 1, counts: { pending: 1 }, needs_attention: [], delivery: {}, checkable: 0, undelivered: [] },
    runs: 0,
    reply: { status: 200, body: { state: "completed", run: { offered: 1, sent: 1, failed: 0, unknown: 0, unrecorded: 0, notSent: 0 }, delivery: null } },
  };
  await open(page, state);
  await expect(page.getByRole("button", { name: "Check delivery status" })).toBeDisabled();
  await expect(page.getByText("Reported as not delivered")).toHaveCount(0);
  await sendButton(page).click();
  await expect(page.getByText("1 accepted by Resend. Delivery status could not be checked.")).toBeVisible();
});

// TRACE-186 (DEC-2026-096): the three event emails are named on the operator page.
test("the provider-confirmed, quote-ready and cancellation emails are named when they need attention", async ({ page }) => {
  const row = (n: number, kind: string, state: string) => ({ ...ATTENTION, id: `bbbbbbbb-0000-4000-8000-00000000000${n}`, kind, state });
  const state = {
    overview: {
      enabled: true, waiting: 0, counts: { failed: 5, unknown: 4 },
      needs_attention: [row(1, "provider_confirmed", "failed"), row(2, "quote_ready", "unknown"), row(3, "service_cancelled", "failed"), row(4, "provider_withdrew", "unknown"), row(5, "no_provider", "failed"), row(6, "provider_choice", "unknown"), row(7, "appointment_set", "failed"), row(8, "provider_work_confirmed", "unknown"), row(9, "provider_job_cancelled", "failed")],
    },
    runs: 0,
    reply: { status: 200, body: {} },
  };
  await open(page, state);
  await expect(page.getByText("Provider confirmed · Refused")).toBeVisible();
  await expect(page.getByText("Quote ready · Result unknown")).toBeVisible();
  await expect(page.getByText("Service cancelled · Refused")).toBeVisible();
  // TRACE-188 (DEC-2026-097).
  await expect(page.getByText("Provider withdrew · Result unknown")).toBeVisible();
  // TRACE-191 (DEC-2026-100).
  await expect(page.getByText("Not available yet · Refused")).toBeVisible();
  // TRACE-192 (DEC-2026-101).
  await expect(page.getByText("Provider choice needed · Result unknown")).toBeVisible();
  // TRACE-194 (DEC-2026-103).
  await expect(page.getByText("Appointment set · Refused")).toBeVisible();
  await expect(page.getByText("Work confirmed (provider) · Result unknown")).toBeVisible();
  await expect(page.getByText("Job cancelled (provider) · Refused")).toBeVisible();
  await expect(page.getByText("homeowner@example.invalid")).toHaveCount(0);
  await accessible(page);
});

// TRACE-195 (DEC-2026-104): the replacement, support-reply and dispute emails are named.
test("the replacement, support-reply and dispute emails are named when they need attention", async ({ page }) => {
  const row = (n: number, kind: string, state: string) => ({ ...ATTENTION, id: `eeeeeeee-0000-4000-8000-00000000000${n}`, kind, state });
  const state = {
    overview: {
      enabled: true, waiting: 0, counts: { failed: 2, unknown: 2 },
      needs_attention: [row(1, "replacement_proposed", "unknown"), row(2, "support_reply", "failed"), row(3, "provider_support_reply", "unknown"), row(4, "dispute_update", "failed")],
    },
    runs: 0,
    reply: { status: 200, body: {} },
  };
  await open(page, state);
  await expect(page.getByText("Replacement proposed · Result unknown")).toBeVisible();
  await expect(page.getByText("Support reply · Refused")).toBeVisible();
  await expect(page.getByText("Support reply (provider) · Result unknown")).toBeVisible();
  await expect(page.getByText("Dispute update · Refused")).toBeVisible();
  await accessible(page);
});

// TRACE-202 (DEC-2026-107): the six remaining event emails are named.
test("the six remaining event emails are named when they need attention", async ({ page }) => {
  const row = (n: number, kind: string, state: string) => ({ ...ATTENTION, id: `ffffffff-0000-4000-8000-00000000000${n}`, kind, state });
  const state = {
    overview: {
      enabled: true, provider_enabled: true, waiting: 0, counts: { failed: 3, unknown: 3 },
      needs_attention: [row(1, "time_proposed", "unknown"), row(2, "service_problem", "failed"), row(3, "dispute_received", "unknown"),
        row(4, "provider_appointment_set", "failed"), row(5, "provider_time_answered", "unknown"), row(6, "provider_replacement_answered", "failed")],
    },
    runs: 0,
    reply: { status: 200, body: {} },
  };
  await open(page, state);
  await expect(page.getByText("New time proposed · Result unknown")).toBeVisible();
  await expect(page.getByText("Service problem · Refused")).toBeVisible();
  await expect(page.getByText("Dispute received · Result unknown")).toBeVisible();
  await expect(page.getByText("Appointment set (provider) · Refused")).toBeVisible();
  await expect(page.getByText("Proposed time answered (provider) · Result unknown")).toBeVisible();
  await expect(page.getByText("Replacement answered (provider) · Refused")).toBeVisible();
  await expect(page.getByText("the homeowner's answer to a proposed time or a replacement", { exact: false })).toBeVisible();
  await accessible(page);
});
