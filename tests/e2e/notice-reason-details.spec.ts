// Phase 7 C2b / TRACE-162 (DEC-2026-076, "Show on detail pages"): homeowner notices no longer carry
// free-text reasons, so the detail panels show them: the cancellation reason and the cancellation
// exception's reason (Refund status), the rescheduling waiver's reason (Appointment), a fulfillment
// operation's reason (Work and completion) and why Mercurius added a recurring visit (Recurring visits).
// Each is shown to its intended viewers only, and markup-like reason text renders as text.
// Synthetic fixture only; reads are stubbed. The readers' own restrictions are proven by SQL 140, and
// the display helpers by tests/unit/notice-reason-details.test.ts.
import { test, expect, type Locator, type Page } from "@playwright/test";
import { syntheticSession } from "../fixtures/browser-session";

type Row = Record<string, unknown>;
type Role = "admin" | "homeowner" | "vendor";
const lawn = "00000000-0000-4000-8000-000000000010";
const appointment = "2030-11-12T19:30:00.000Z";
const markup = `<img src="x" onerror="window.__c2bInjected=1"><b>Storm</b> & "gate" code`;

async function setup(page: Page, role: Role, lawnRow: Row) {
  await page.route("**/*", route => ["http://127.0.0.1:3103", "http://127.0.0.1:55831"].includes(new URL(route.request().url()).origin) ? route.continue() : route.abort());
  await page.setViewportSize({ width: 1440, height: 1000 });
  await syntheticSession(page.context(), role);
  await page.route("**/rest/v1/service_requests?**", async route => {
    const response = await route.fetch();
    const rows = await response.json();
    const shift = (row: Row) => row.id === lawn ? { ...row, ...lawnRow } : row;
    await route.fulfill({ response, json: Array.isArray(rows) ? rows.map(shift) : shift(rows) });
  });
}

/** Opens the Synthetic Lawn Service details for the role. */
async function lawnDialog(page: Page, role: Role, vendorButton = "View details"): Promise<Locator> {
  if (role === "admin") {
    await page.goto("/admin/requests");
    await page.getByRole("button", { name: /Review Synthetic Lawn/ }).first().click();
  } else if (role === "homeowner") {
    await page.goto("/dashboard?tab=upcoming");
    await page.getByRole("button", { name: "Open Synthetic Lawn Service details" }).click();
  } else {
    await page.goto("/vendor/jobs");
    await page.getByRole("tab", { name: /Active Jobs/ }).click();
    await page.locator("[data-slot=card]").filter({ hasText: "Synthetic Lawn Service" }).getByRole("button", { name: vendorButton, exact: true }).click();
  }
  return page.getByRole("dialog", { name: "Synthetic Lawn Service" });
}

/** The reason renders as literal text: no element is created from it and no handler runs. */
async function rendersAsText(page: Page, scope: Locator, prefix: string) {
  await expect(scope.getByText(`${prefix}${markup}`, { exact: true })).toBeVisible();
  await expect(page.locator('img[src="x"]')).toHaveCount(0);
  await expect(scope.locator("b", { hasText: "Storm" })).toHaveCount(0);
  expect(await page.evaluate(() => (window as unknown as { __c2bInjected?: number }).__c2bInjected)).toBeUndefined();
}

// --- Rescheduling waiver reason --------------------------------------------------------------------

const scheduleWithWaiver = { timezone: "America/New_York", status: "scheduled", matching_status: "matched", has_provider: true, recurring: false,
  appointment, open_request: null, replacement: null, history: [
    { id: "00000000-0000-4000-8000-0000000000a1", kind: "appointment", outcome: "recorded", actor: "operations", at: "2030-10-30T15:00:00Z",
      reason: "Booked by phone", previous_start: null, new_start: "2030-11-10T19:30:00.000Z" },
    { id: "00000000-0000-4000-8000-0000000000a2", kind: "reschedule_request", outcome: "requested", actor: "homeowner", at: "2030-11-01T15:00:00Z",
      reason: "Travelling", previous_start: "2030-11-10T19:30:00.000Z", new_start: null, requested_start: appointment, initiator: "homeowner",
      fee: 25, fee_waived_later: true, waiver_reason: markup },
  ] };

test.describe("rescheduling waiver reason", () => {
  for (const role of ["homeowner", "admin"] as const) {
    test(`${role}: the exception reason shows under the request, as text`, async ({ page }) => {
      await setup(page, role, { status: "scheduled", matching_status: "matched", scheduled_start_at: appointment });
      await page.route("**/rest/v1/rpc/job_schedule", route => route.fulfill({ json: scheduleWithWaiver }));
      const panel = (await lawnDialog(page, role)).getByRole("region", { name: "Appointment" });
      await expect(panel.getByText("Fee waived later by an accepted exception.")).toBeVisible();
      await expect(panel.getByTestId("waiver-reason")).toHaveCount(1);
      await rendersAsText(page, panel, "Exception reason: ");
    });
  }

  test("provider: no exception reason, even if a reader returned one", async ({ page }) => {
    await setup(page, "vendor", { status: "scheduled", matching_status: "matched", scheduled_start_at: appointment });
    await page.route("**/rest/v1/rpc/job_schedule", route => route.fulfill({ json: scheduleWithWaiver }));
    const panel = (await lawnDialog(page, "vendor")).getByRole("region", { name: "Appointment" });
    await expect(panel.getByText("Fee waived later by an accepted exception.")).toBeVisible();
    await expect(panel.getByTestId("waiver-reason")).toHaveCount(0);
    await expect(panel).not.toContainText("Exception reason");
    await expect(panel).not.toContainText("Storm");
  });
});

// --- Cancellation reason and cancellation exception reason ----------------------------------------

const outcome = { job_id: lawn, status: "cancelled", cancelled: true,
  entitlement: { state: "refund_due", refund_percent: 100, basis: "exception_accepted_later", amount: 11700, captured: 11700 },
  authorization: { state: "authorized", amount: 11700 }, movement: { state: "settled", settled: 11700 },
  adjustment: { id: "a", kind: "waiver", at: "2030-11-03T15:00:00Z", reason: markup, original_percent: 50, original_basis: "notice_24_to_72_hours",
    operation_id: "o", original_amount: 5850 },
  remaining: { state: "none", amount: 0 }, cancel_operation_id: "o", cancel_reason: markup, follow_up: [] };

test.describe("cancellation reason and exception reason", () => {
  for (const role of ["homeowner", "admin"] as const) {
    test(`${role}: Refund status shows both reasons, as text`, async ({ page }) => {
      // A withdrawn service reads as pending, and both panels show Refund status for it (as exception-resolutions.spec.ts).
      await setup(page, role, { status: "pending" });
      await page.route("**/rest/v1/rpc/job_cancellation_outcome", route => route.fulfill({ json: { ...outcome, status: "pending" } }));
      const dialog = await lawnDialog(page, role);
      const status = dialog.getByRole("region", { name: "Refund status" });
      const terms = status.locator("dt");
      await expect(terms).toContainText(["Cancellation reason", "Under the policy", "Exception", "Exception reason", "Approval", "Money returned"]);
      for (const term of ["Cancellation reason", "Exception reason"]) {
        const row = status.locator("div").filter({ has: page.locator("dt", { hasText: new RegExp(`^${term}$`) }) });
        await expect(row.locator("dd")).toHaveText(markup);
      }
      await expect(page.locator('img[src="x"]')).toHaveCount(0);
      await expect(status.locator("b")).toHaveCount(0);
      expect(await page.evaluate(() => (window as unknown as { __c2bInjected?: number }).__c2bInjected)).toBeUndefined();
    });
  }

  test("provider: the job details never read or show the refund outcome", async ({ page }) => {
    await setup(page, "vendor", { status: "scheduled", matching_status: "matched", scheduled_start_at: appointment });
    let reads = 0;
    await page.route("**/rest/v1/rpc/job_cancellation_outcome", route => { reads += 1; return route.fulfill({ json: outcome }); });
    await page.route("**/rest/v1/rpc/job_schedule", route => route.fulfill({ json: scheduleWithWaiver }));
    const dialog = await lawnDialog(page, "vendor");
    // Absence is asserted only after the dialog's panels have read and rendered: the schedule shows, and
    // the network is idle, so a Refund status read started alongside it would have completed.
    await expect(dialog.getByRole("region", { name: "Appointment" }).getByText("Fee waived later by an accepted exception.")).toBeVisible();
    await page.waitForLoadState("networkidle");
    await expect(dialog.getByRole("region", { name: "Refund status" })).toHaveCount(0);
    await expect(dialog).not.toContainText("Cancellation reason");
    await expect(dialog).not.toContainText("Storm");
    expect(reads).toBe(0);
  });
});

// --- Fulfillment operation reason ------------------------------------------------------------------

const fulfillment = (role: Role): Row => ({ role, status: "scheduled", plan: false, visit: false, started: null, completion: null,
  confirmation: null, dispute: null, dispute_window_ends_at: null, review_at: null, payout: null,
  operations: [{ kind: "provider_cancel", at: "2030-11-03T15:00:00Z", reason: markup, by: "provider" }] });

test.describe("fulfillment operation reason", () => {
  for (const role of ["homeowner", "admin"] as const) {
    test(`${role}: the work history shows the operation's reason, as text`, async ({ page }) => {
      await setup(page, role, { status: "scheduled", matching_status: "matched", scheduled_start_at: appointment });
      await page.route("**/rest/v1/rpc/job_fulfillment", route => route.fulfill({ json: fulfillment(role) }));
      const work = (await lawnDialog(page, role)).getByRole("region", { name: "Work and completion" });
      const step = work.getByRole("list", { name: "Work history" }).getByRole("listitem");
      await expect(step).toHaveCount(1);
      await expect(step.locator("p").nth(1)).toHaveText(new RegExp(` · Reason: ${markup.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`));
      await expect(page.locator('img[src="x"]')).toHaveCount(0);
      await expect(work.locator("b")).toHaveCount(0);
      expect(await page.evaluate(() => (window as unknown as { __c2bInjected?: number }).__c2bInjected)).toBeUndefined();
    });
  }

  test("provider: the step shows no reason, even if the reader returned one", async ({ page }) => {
    await setup(page, "vendor", { status: "scheduled", matching_status: "matched", scheduled_start_at: appointment });
    await page.route("**/rest/v1/rpc/job_fulfillment", route => route.fulfill({ json: fulfillment("vendor") }));
    const work = (await lawnDialog(page, "vendor")).getByRole("region", { name: "Work and completion" });
    await expect(work.getByRole("list", { name: "Work history" }).getByRole("listitem")).toHaveCount(1);
    await expect(work).not.toContainText("Reason");
    await expect(work).not.toContainText("Storm");
  });
});

// --- Recurring visit creation reason ---------------------------------------------------------------

const visitId = "00000000-0000-4000-8000-0000000000b1";
const series = { series_id: lawn, timezone: "America/New_York", frequency: "weekly", status: "scheduled", has_provider: true, terms: null,
  plan_state: "active", anchor: null,
  visits: [{ id: visitId, visit_key: "00000000-0000-4000-8000-0000000000b2", starts_at: "2030-11-05T14:00:00Z", local_start: "2030-11-05T09:00:00",
    status: "scheduled", matching_status: "matched", offer: "accepted", plan_provider: true, provider_completed_at: null, homeowner_confirmed_at: null,
    payment: null, payment_state: null }],
  history: [
    { id: "00000000-0000-4000-8000-0000000000b3", at: "2030-10-20T15:00:00Z", outcome: "blocked", code: "outside_service_area", starts_at: "2030-11-04T14:00:00Z",
      local_start: "2030-11-04T09:00:00", occurrence_id: null, actor: "operations", reason: "Unrelated blocked try", operation_key: null },
    { id: "00000000-0000-4000-8000-0000000000b4", at: "2030-10-20T15:05:00Z", outcome: "created", code: null, starts_at: "2030-11-05T14:00:00Z",
      local_start: "2030-11-05T09:00:00", occurrence_id: visitId, actor: "operations", reason: markup, operation_key: null },
  ] };

async function recurring(page: Page, role: Role) {
  await setup(page, role, { status: "scheduled", matching_status: "matched", frequency: "weekly", recurrence_parent_id: null, scheduled_start_at: null });
  await page.route("**/rest/v1/rpc/job_schedule", route => route.fulfill({ json: { timezone: "America/New_York", status: "scheduled", matching_status: "matched",
    has_provider: true, recurring: true, appointment: null, open_request: null, history: [] } }));
  await page.route("**/rest/v1/rpc/recurring_series", route => route.fulfill({ json: series }));
  await page.route("**/rest/v1/rpc/admin_recurring_payment_queue", route => route.fulfill({ json: { checked_at: "2030-11-04T15:00:00Z", items: [] } }));
  return (await lawnDialog(page, role, "View job")).getByRole("region", { name: "Recurring visits" });
}

test.describe("recurring visit creation reason", () => {
  test("homeowner: each visit shows why it was added, as text, and only its own reason", async ({ page }) => {
    const panel = await recurring(page, "homeowner");
    await expect(panel.getByTestId("visit-reason")).toHaveCount(1);
    await rendersAsText(page, panel, "Reason: ");
    await expect(panel).not.toContainText("Unrelated blocked try");
  });

  test("operations: the visit list has no per-visit reason (the visit history keeps it)", async ({ page }) => {
    const panel = await recurring(page, "admin");
    await expect(panel.getByRole("heading", { name: "Visit history" })).toBeVisible();
    await expect(panel.getByTestId("visit-reason")).toHaveCount(0);
  });

  test("provider: no visit reason, even if the reader returned one", async ({ page }) => {
    const panel = await recurring(page, "vendor");
    await expect(panel.getByRole("listitem").first()).toBeVisible();
    await expect(panel.getByTestId("visit-reason")).toHaveCount(0);
    await expect(panel).not.toContainText("Reason");
    await expect(panel).not.toContainText("Storm");
  });
});

// --- Withdrawal or no-show reason while the request waits for a provider (C2b §10.4) ----------------
// A provider withdrawal or an operator-recorded no-show unassigns the provider and returns the request to
// pending, which hides "Work and completion". The homeowner's dialog shows the same reader's recorded
// operations under "Recorded updates": read-only, nothing when nothing is recorded, no work claims.
// That the withdrawn provider can no longer read the service is proven by SQL 140 C and F.

const withdrawn: Row = { status: "pending", matching_status: "awaiting_match", contractor_id: null, scheduled_start_at: null };
const pendingFulfillment = (operations: Row[], extra: Row = {}): Row => ({ role: "homeowner", status: "pending", plan: false, visit: false,
  started: null, completion: null, confirmation: null, dispute: null, dispute_window_ends_at: null, review_at: null, payout: null,
  operations, ...extra });
const withdrawal = (reason: string): Row => ({ kind: "provider_cancel", at: "2030-11-03T15:00:00Z", reason, by: "provider" });
const pattern = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** The homeowner's dialog with job_fulfillment served by `serve`; returns the dialog and a read counter. */
async function pendingDialog(page: Page, lawnRow: Row, serve: () => Row | null) {
  await setup(page, "homeowner", lawnRow);
  const reads = { count: 0 };
  await page.route("**/rest/v1/rpc/job_fulfillment", route => {
    reads.count += 1;
    const json = serve();
    return json ? route.fulfill({ json }) : route.fulfill({ status: 500, json: { message: "Synthetic outage", code: "XX000" } });
  });
  return { dialog: await lawnDialog(page, "homeowner"), reads };
}

/** "Recorded updates" is read-only: one step list, a Refresh button, and no work, completion or payment claims. */
async function readOnly(dialog: Locator) {
  const updates = dialog.getByRole("region", { name: "Recorded updates" });
  await expect(updates.getByRole("button")).toHaveText(["Refresh"]);
  for (const text of ["Work started", "Work hasn’t started yet", "Completion submitted", "Homeowner confirmed", "Payout", "Waiting for"]) {
    await expect(updates).not.toContainText(text);
  }
  await expect(dialog.getByRole("region", { name: "Work and completion" })).toHaveCount(0);
}

test.describe("withdrawal and no-show reason while the request waits for a provider", () => {
  test("provider withdrawal, no provider assigned: the reason shows, as text, without claiming work started", async ({ page }) => {
    // The ended assignment had started work; that step is not repeated on the pending request.
    const { dialog } = await pendingDialog(page, withdrawn, () => pendingFulfillment([withdrawal(markup)],
      { started: { at: "2030-11-02T15:00:00Z", by: "provider", rework: false } }));
    const updates = dialog.getByRole("region", { name: "Recorded updates" });
    const step = updates.getByRole("list", { name: "Update history" }).getByRole("listitem");
    await expect(step).toHaveCount(1);
    await expect(step.locator("p").first()).toHaveText("Provider cancelled");
    await expect(step.locator("p").nth(1)).toHaveText(new RegExp(`^Provider · .+ · Reason: ${pattern(markup)}$`));
    await expect(page.locator('img[src="x"]')).toHaveCount(0);
    await expect(updates.locator("b")).toHaveCount(0);
    expect(await page.evaluate(() => (window as unknown as { __c2bInjected?: number }).__c2bInjected)).toBeUndefined();
    await readOnly(dialog);
  });

  test("operator-recorded no-show: the reason shows, attributed to Mercurius", async ({ page }) => {
    const { dialog } = await pendingDialog(page, withdrawn, () => pendingFulfillment([
      { kind: "no_show", at: "2030-11-03T15:00:00Z", reason: "Synthetic: the provider did not arrive", by: "operations" }]));
    const step = dialog.getByRole("region", { name: "Recorded updates" }).getByRole("listitem");
    await expect(step).toHaveCount(1);
    await expect(step.locator("p").first()).toHaveText("No-show reported");
    await expect(step.locator("p").nth(1)).toHaveText(/^Mercurius · .+ · Reason: Synthetic: the provider did not arrive$/);
    await readOnly(dialog);
  });

  test("a fresh pending request with no operations history shows no recorded updates", async ({ page }) => {
    const { dialog, reads } = await pendingDialog(page, withdrawn, () => pendingFulfillment([]));
    await expect.poll(() => reads.count).toBeGreaterThan(0);
    await page.waitForLoadState("networkidle");
    await expect(dialog.getByRole("region", { name: "Recorded updates" })).toHaveCount(0);
    await expect(dialog.getByRole("region", { name: "Work and completion" })).toHaveCount(0);
    await expect(dialog).not.toContainText("Reason:");
    await expect(dialog).not.toContainText("Work hasn’t started yet");
  });

  test("replacement assigned and scheduled: the normal work panel shows the earlier reason, once", async ({ page }) => {
    const { dialog, reads } = await pendingDialog(page, { status: "scheduled", matching_status: "matched", scheduled_start_at: appointment },
      () => pendingFulfillment([withdrawal("Synthetic: truck broke down")], { status: "scheduled" }));
    const work = dialog.getByRole("region", { name: "Work and completion" });
    const step = work.getByRole("list", { name: "Work history" }).getByRole("listitem");
    await expect(step).toHaveCount(1);
    await expect(step.locator("p").nth(1)).toHaveText(/ · Reason: Synthetic: truck broke down$/);
    await page.waitForLoadState("networkidle");
    await expect(dialog.getByRole("region", { name: "Recorded updates" })).toHaveCount(0);
    await expect(dialog.getByText(/Reason: Synthetic: truck broke down/)).toHaveCount(1);
    expect(reads.count).toBe(1);
  });

  test("a failed read says so, and Refresh recovers the reason", async ({ page }) => {
    let failing = true;
    const { dialog } = await pendingDialog(page, withdrawn, () => failing ? null : pendingFulfillment([withdrawal("Synthetic: truck broke down")]));
    const updates = dialog.getByRole("region", { name: "Recorded updates" });
    await expect(updates.getByRole("alert")).toHaveText("Recorded updates couldn’t be loaded: Synthetic outage");
    await expect(updates).not.toContainText("Reason:");
    failing = false;
    await updates.getByRole("button", { name: "Refresh" }).click();
    await expect(updates.getByRole("listitem").locator("p").nth(1)).toHaveText(/ · Reason: Synthetic: truck broke down$/);
    await expect(updates.getByRole("alert")).toHaveCount(0);
    await readOnly(dialog);
  });

  test("a recurring plan never shows recorded updates", async ({ page }) => {
    await page.route("**/rest/v1/rpc/recurring_series", route => route.fulfill({ json: { ...series, status: "pending", has_provider: false } }));
    const plan = await pendingDialog(page, { ...withdrawn, frequency: "weekly", recurrence_parent_id: null },
      () => pendingFulfillment([withdrawal("Synthetic: plan-level reason")]));
    await expect(plan.dialog.getByRole("region", { name: "Recurring visits" })).toBeVisible();
    await page.waitForLoadState("networkidle");
    await expect(plan.dialog.getByRole("region", { name: "Recorded updates" })).toHaveCount(0);
    await expect(plan.dialog).not.toContainText("Synthetic: plan-level reason");
    expect(plan.reads.count).toBe(0);
  });

  test("a withdrawn visit of a recurring plan shows its own reason", async ({ page }) => {
    const { dialog } = await pendingDialog(page, { ...withdrawn, frequency: "weekly", recurrence_parent_id: "00000000-0000-4000-8000-0000000000c1" },
      () => pendingFulfillment([withdrawal("Synthetic: visit reason")], { visit: true }));
    await expect(dialog.getByText("This is one visit of your recurring plan.", { exact: false })).toBeVisible();
    await expect(dialog.getByRole("region", { name: "Recorded updates" }).getByRole("listitem").locator("p").nth(1))
      .toHaveText(/ · Reason: Synthetic: visit reason$/);
    await readOnly(dialog);
  });
});
