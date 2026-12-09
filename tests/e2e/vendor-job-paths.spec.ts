// TRACE-168 vendor job paths: direct links from Notifications and Messages to one job, the
// responsive job detail panel, and Active jobs grouped by who acts next. Every row is a mocked
// readback; nothing here is a real provider, homeowner, offer or notice. The reads and actions are
// the existing vendor-scoped ones (service_requests under RLS, vendor_accept_job); a link grants
// nothing, which the "unavailable job" tests show from the page's side.
import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

import { syntheticSession } from "../fixtures/browser-session";

const tags = ["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"];
const contractor = "00000000-0000-4000-8000-000000000002";
const vendorUser = "00000000-0000-4000-8000-000000000004";
const hours = (n: number) => new Date(Date.now() + n * 3_600_000).toISOString();
const jobId = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

type Row = Record<string, unknown> & { id: string; status: string };
const job = (n: number, service: string, status: string, extra: Record<string, unknown> = {}): Row => ({
  id: jobId(n), customer_id: "00000000-0000-4000-8000-000000000001", contractor_id: contractor,
  service_type: service, description: "Synthetic scope.", status, address: "123 Synthetic Test Lane", city: "Cape Coral", state: "FL", zip_code: "33904",
  preferred_date: null, preferred_time: null, created_at: hours(-30), updated_at: hours(-2), assigned_at: hours(-30), match_expires_at: hours(4),
  pricing_mode: "fixed", quote_only: false, payment_status: null, total_amount: 180, quote_revision: 0, quote_status: null, quote_expires_at: null,
  quote_amount: null, pricing_inputs: null, matching_status: "matched", package_question_answers: {}, scheduled_start_at: null,
  service_catalog_id: null, frequency: null, recurrence_parent_id: null, ...extra,
});

const OFFER = 21, STARTED = 22, AWAITING = 23, NO_TIME = 24, CLOSED = 25, NOT_MINE = 99;
const world = (): Row[] => [
  job(OFFER, "Synthetic Offer Service", "matched", { matching_status: "offered" }),
  job(STARTED, "Synthetic Started Service", "in_progress", { scheduled_start_at: hours(-1) }),
  job(AWAITING, "Synthetic Awaiting Service", "vendor_completed", { scheduled_start_at: hours(-20) }),
  job(NO_TIME, "Synthetic Untimed Service", "scheduled"),
  job(CLOSED, "Synthetic Closed Service", "completed"),
];

const notice = (n: number, title: string, related: number, extra: Record<string, unknown> = {}) => ({
  id: `00000000-0000-4000-9000-${String(n).padStart(12, "0")}`, user_id: vendorUser, type: "job_status", severity: "info", title,
  body: "Synthetic notice body.", link: "/vendor/jobs", related_request_id: jobId(related), read_at: hours(-1), created_at: hours(-n), ...extra,
});

/** The vendor's own rows, like RLS: a job that isn't in `rows` is simply not returned. */
async function vendor(page: Page, rows: Row[], notices: ReturnType<typeof notice>[] = []) {
  const calls: string[] = [];
  await page.route("**/*", route => {
    const origin = new URL(route.request().url()).origin;
    return ["http://127.0.0.1:3103", "http://127.0.0.1:55831"].includes(origin) ? route.continue() : route.abort();
  });
  await page.route("**/rest/v1/service_requests?*", route => {
    const id = new URL(route.request().url()).searchParams.get("id");
    if (!id?.startsWith("eq.")) return route.fulfill({ json: rows });
    // Like RLS: a row that left this vendor is simply not returned.
    return route.fulfill({ json: rows.filter(item => item.id === id.slice(3)) });
  });
  await page.route("**/rest/v1/job_offer_terms?*", route => route.fulfill({ json: [] }));
  await page.route("**/rest/v1/rpc/vendor_accept_job", route => {
    calls.push("accept");
    const row = rows.find(item => item.id === route.request().postDataJSON()._job_id);
    if (row) Object.assign(row, { status: "scheduled", matching_status: "matched" });
    return route.fulfill({ json: null });
  });
  await page.route("**/rest/v1/rpc/vendor_decline_job", route => {
    calls.push("decline");
    const index = rows.findIndex(item => item.id === route.request().postDataJSON()._job_id);
    if (index >= 0) rows.splice(index, 1);
    return route.fulfill({ json: null });
  });
  await page.route("**/rest/v1/notifications**", route => {
    const method = route.request().method();
    const headers = { "access-control-allow-origin": "http://127.0.0.1:3103", "access-control-expose-headers": "content-range", "access-control-allow-headers": "*", "access-control-allow-methods": "GET, HEAD, PATCH, OPTIONS" };
    if (method === "OPTIONS") return route.fulfill({ status: 204, headers });
    if (method === "HEAD") return route.fulfill({ status: 200, headers: { ...headers, "content-range": `*/${notices.filter(item => !item.read_at).length}` } });
    const params = new URL(route.request().url()).searchParams;
    const id = params.get("id");
    const ids = id?.startsWith("in.(") ? id.slice(4, -1).split(",").map(value => value.replace(/^"|"$/g, "")) : id?.startsWith("eq.") ? [id.slice(3)] : null;
    let selected = notices.filter(item => !ids || ids.includes(item.id));
    if (params.get("read_at") === "is.null") selected = selected.filter(item => !item.read_at);
    if (method === "PATCH") {
      for (const item of selected) item.read_at = (route.request().postDataJSON() as { read_at: string }).read_at;
      return route.fulfill({ status: 200, headers, json: selected.map(item => ({ id: item.id, read_at: item.read_at })) });
    }
    return route.fulfill({ status: 200, headers, json: selected });
  });
  await syntheticSession(page.context(), "vendor");
  await page.addInitScript(() => localStorage.setItem("theme", "light"));
  return calls;
}
test.afterEach(async ({ page }) => page.unrouteAll({ behavior: "ignoreErrors" }));

const sizes = [
  { name: "desktop", width: 1440, height: 900 },
  { name: "phone", width: 390, height: 844 },
] as const;

const panel = (page: Page) => page.getByTestId("job-panel");
const nextStep = (page: Page) => page.getByTestId("job-next-step");
const noticeRow = (page: Page, index: number) => page.getByRole("list", { name: "Notices" }).getByRole("button").nth(index);
const tab = (page: Page, name: RegExp) => page.getByRole("tab", { name });

async function accessible(page: Page) {
  expect((await new AxeBuilder({ page }).withTags(tags).analyze()).violations).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
}

/** Review evidence, kept out of the repository (test-results is ignored). */
const shot = (page: Page, size: (typeof sizes)[number], name: string) => page.screenshot({ path: `test-results/trace168-${name}-${size.width}.png` });

/** A side panel beside the queue on desktop; the whole screen on a phone. */
async function panelLayout(page: Page, size: (typeof sizes)[number]) {
  const box = (await panel(page).boundingBox())!;
  expect(Math.round(box.x + box.width)).toBe(size.width);
  expect(Math.round(box.height)).toBe(size.height);
  // Nothing inside the panel scrolls sideways.
  expect(await panel(page).evaluate(el => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
  if (size.name === "phone") expect(Math.round(box.width)).toBe(size.width);
  else { expect(box.width).toBeLessThanOrEqual(672); expect(box.x).toBeGreaterThan(size.width / 2); }
}

for (const size of sizes) {
  test.describe(size.name, () => {
    test.beforeEach(async ({ page }) => page.setViewportSize({ width: size.width, height: size.height }));

    test("path 1: a new offer is answered from its panel and moves to Active jobs", async ({ page }) => {
      const calls = await vendor(page, world());
      await page.goto("/vendor/jobs");
      await expect(tab(page, /^Offers/)).toHaveAttribute("aria-selected", "true");
      await page.getByRole("button", { name: "View full details" }).click();
      await expect(page).toHaveURL(new RegExp(`/vendor/jobs\\?queue=offers&job=${jobId(OFFER)}$`));
      await expect(panel(page)).toBeVisible();
      await panelLayout(page, size);
      await expect(nextStep(page)).toContainText("You act next");
      await expect(nextStep(page)).toContainText("Accept or decline this offer");
      await expect(nextStep(page)).toContainText("Respond by");
      await accessible(page);
      await shot(page, size, "offer-panel");

      await nextStep(page).getByRole("button", { name: "Accept offer" }).click();
      await page.getByRole("alertdialog").getByRole("button", { name: "Accept offer" }).click();
      await expect.poll(() => calls).toEqual(["accept"]);
      // The same panel now shows the accepted job: no appointment is recorded, so Mercurius acts next.
      await expect(nextStep(page)).toContainText("Mercurius acts next");
      await expect(nextStep(page)).toContainText("Mercurius records the appointment");
      await expect(nextStep(page).getByRole("button", { name: "Accept offer" })).toHaveCount(0);

      // Back closes the panel and leaves the vendor in the queue they opened it from.
      await page.goBack();
      await expect(panel(page)).toHaveCount(0);
      await expect(page).toHaveURL(/\/vendor\/jobs$/);
      await expect(page.getByText("Offer accepted")).toBeVisible();
      await expect(tab(page, /^Offers/)).toContainText("0");
      await expect(tab(page, /^Active Jobs/)).toContainText("4");
    });

    test("path 1b: declining from the panel closes it without calling the job unavailable", async ({ page }) => {
      const calls = await vendor(page, world());
      await page.goto(`/vendor/jobs?job=${jobId(OFFER)}`);
      await nextStep(page).getByRole("button", { name: "Decline" }).click();
      await page.getByRole("alertdialog").getByRole("button", { name: "Decline offer" }).click();
      await expect.poll(() => calls).toEqual(["decline"]);
      await expect(panel(page)).toHaveCount(0);
      await expect(page.getByText("Offer declined")).toBeVisible();
      await expect(page.getByTestId("job-unavailable")).toHaveCount(0);
      await expect(page).toHaveURL(/\/vendor\/jobs\?queue=offers$/);
    });

    test("path 2: active jobs are grouped by who acts next, and a job waiting on the homeowner opens and returns", async ({ page }) => {
      await vendor(page, world());
      await page.goto("/vendor/jobs?queue=active");
      const yours = page.getByTestId("active-yours");
      const waiting = page.getByTestId("active-waiting");
      await expect(yours.getByRole("heading", { level: 3 })).toHaveText(/^Your next step\s*1$/);
      await expect(waiting.getByRole("heading", { level: 3 })).toHaveText(/^Waiting on someone else\s*2$/);
      await expect(yours.getByRole("heading", { level: 4 })).toHaveText(["Synthetic Started Service"]);
      await expect(waiting.getByRole("heading", { level: 4 })).toHaveText(["Synthetic Awaiting Service", "Synthetic Untimed Service"]);
      await expect(yours).toContainText("You act next");
      await expect(yours).toContainText("Next: Mark the job done");
      await expect(waiting).toContainText("Homeowner acts next");
      await expect(waiting).toContainText("Next: Homeowner confirms completion");
      await expect(waiting).toContainText("Mercurius acts next");
      // The group counts are the tab's count.
      await expect(tab(page, /^Active Jobs/)).toContainText("3");
      await accessible(page);
      await shot(page, size, "active-grouped");

      await waiting.getByRole("button", { name: "View job" }).first().click();
      await expect(page).toHaveURL(new RegExp(`queue=active&job=${jobId(AWAITING)}$`));
      await panelLayout(page, size);
      await expect(panel(page).getByRole("heading", { name: "Synthetic Awaiting Service" })).toBeVisible();
      await expect(nextStep(page)).toContainText("Homeowner acts next");
      await expect(nextStep(page)).toContainText("Homeowner confirms completion");
      // Nothing for the vendor to press while the homeowner's answer is pending.
      await expect(nextStep(page).getByRole("button")).toHaveCount(0);
      await expect(panel(page).getByRole("link", { name: "Open Messages" })).toHaveAttribute("href", `/vendor/messages?request=${jobId(AWAITING)}`);
      await expect(panel(page).getByRole("link", { name: "Contact support" })).toHaveAttribute("href", "/vendor/support");
      await accessible(page);
      await shot(page, size, "waiting-on-homeowner");

      // Return path: Close, then Back/Forward.
      await panel(page).getByRole("button", { name: "Close" }).click();
      await expect(panel(page)).toHaveCount(0);
      await expect(page).toHaveURL(/\/vendor\/jobs\?queue=active$/);
      await expect(tab(page, /^Active Jobs/)).toHaveAttribute("aria-selected", "true");
      await page.goForward();
      await expect(panel(page).getByRole("heading", { name: "Synthetic Awaiting Service" })).toBeVisible();
      await page.goBack();
      await expect(panel(page)).toHaveCount(0);
      await expect(waiting).toBeVisible();

      // The vendor's own step keeps its existing action in the panel.
      await yours.getByRole("button", { name: "View details" }).click();
      await expect(nextStep(page).getByRole("button", { name: "Mark done" })).toBeVisible();
      await nextStep(page).getByRole("button", { name: "Mark done" }).click();
      const complete = page.getByRole("dialog", { name: "Complete Synthetic Started Service" });
      await expect(complete).toBeVisible();
      await complete.getByRole("button", { name: "Cancel" }).click();
      await expect(complete).toHaveCount(0);
      await expect(panel(page)).toBeVisible();
    });

    test("path 3: a notice opens its exact job and returns to Notifications", async ({ page }) => {
      await vendor(page, world(), [notice(1, "Synthetic completion notice", AWAITING, { read_at: null }), notice(2, "Synthetic stale notice", NOT_MINE)]);
      await page.goto("/vendor/notifications");
      // Stored titles are never shown (controlled wording), so the newest notice is picked by position.
      await noticeRow(page, 0).click();
      await expect(page).toHaveURL(new RegExp(`/vendor/jobs\\?job=${jobId(AWAITING)}&from=notifications$`));
      await expect(panel(page).getByRole("heading", { name: "Synthetic Awaiting Service" })).toBeVisible();
      await panelLayout(page, size);
      await expect(page.getByTestId("job-origin")).toContainText("Opened from a notification");
      await expect(nextStep(page)).toContainText("Homeowner acts next");
      // The queue behind the panel is the job's own queue, not the default Offers tab.
      await expect(page.locator("[role=tab][aria-selected=true]")).toContainText("Active Jobs");
      await accessible(page);
      await shot(page, size, "from-notification");

      await page.getByTestId("job-origin").getByRole("link", { name: "Back to notifications" }).click();
      await expect(page).toHaveURL(/\/vendor\/notifications$/);
      await expect(page.getByRole("heading", { level: 1, name: "Notifications" })).toBeVisible();

      // Closing instead of going back leaves the vendor in the job's queue.
      await page.goBack();
      await expect(panel(page)).toBeVisible();
      await panel(page).getByRole("button", { name: "Close" }).click();
      await expect(page).toHaveURL(/\/vendor\/jobs\?queue=active$/);
      await expect(tab(page, /^Active Jobs/)).toHaveAttribute("aria-selected", "true");
    });

    test("path 3b: a notice for a job the vendor can't read says so and offers the way back", async ({ page }) => {
      await vendor(page, world(), [notice(2, "Synthetic stale notice", NOT_MINE)]);
      await page.goto("/vendor/notifications");
      await noticeRow(page, 0).click();
      await expect(page).toHaveURL(new RegExp(`job=${jobId(NOT_MINE)}&from=notifications$`));
      const banner = page.getByTestId("job-unavailable");
      await expect(banner).toContainText("This job isn’t available");
      await expect(banner).toContainText("Your current work is listed below.");
      await expect(panel(page)).toHaveCount(0);
      // The vendor's own work is still shown, and nothing about the other job is.
      await expect(page.getByText("Synthetic Offer Service")).toBeVisible();
      await expect(page.getByText(jobId(NOT_MINE))).toHaveCount(0);
      await accessible(page);
      await shot(page, size, "unavailable");
      await banner.getByRole("link", { name: "Back to notifications" }).click();
      await expect(page).toHaveURL(/\/vendor\/notifications$/);

      // A malformed link gets the same answer; Dismiss clears it from the address.
      await page.goto("/vendor/jobs?job=not-a-job&from=https://evil.example");
      await expect(banner).toBeVisible();
      await expect(banner.getByRole("link")).toHaveCount(0);
      await banner.getByRole("button", { name: "Dismiss" }).click();
      await expect(banner).toHaveCount(0);
      await expect(page).toHaveURL(/\/vendor\/jobs$/);
    });

    test("a conversation opens its exact job and returns to the same conversation", async ({ page }) => {
      await vendor(page, world());
      await page.goto(`/vendor/messages?request=${jobId(STARTED)}`);
      await page.getByRole("tab", { name: "Project" }).click();
      const link = page.getByRole("link", { name: "Open job in Jobs & Requests" });
      await expect(link).toHaveAttribute("href", `/vendor/jobs?job=${jobId(STARTED)}&from=messages`);
      await link.click();
      await expect(panel(page).getByRole("heading", { name: "Synthetic Started Service" })).toBeVisible();
      await expect(page.getByTestId("job-origin")).toContainText("Opened from Messages");
      await expect(nextStep(page).getByRole("button", { name: "Mark done" })).toBeVisible();
      await page.getByTestId("job-origin").getByRole("link", { name: "Back to the conversation" }).click();
      await expect(page).toHaveURL(new RegExp(`/vendor/messages\\?request=${jobId(STARTED)}$`));
      await expect(page.getByRole("tab", { name: "Project" })).toBeVisible();
      await expect(page.locator("header").getByText("Synthetic Started Service")).toBeVisible();
    });
  });
}

test("dark theme: the panel and the grouped queue pass the accessibility checks", async ({ page }) => {
  await vendor(page, world());
  await page.addInitScript(() => localStorage.setItem("theme", "dark"));
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/vendor/jobs?queue=active");
  await expect(page.getByTestId("active-yours")).toBeVisible();
  await accessible(page);
  await page.goto(`/vendor/jobs?job=${jobId(STARTED)}`);
  await expect(nextStep(page)).toBeVisible();
  await accessible(page);
});
