// TRACE-169 vendor Overview "Last 30 days": synthetic browser evidence at desktop and phone
// widths. Every row is a mocked readback; nothing here is a real provider, offer, job or payout.
// The vendor-scoped reads themselves (RLS on job_match_attempts and service_requests,
// vendor_own_earnings) are unchanged and proven elsewhere.
import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

import { syntheticSession } from "../fixtures/browser-session";

const tags = ["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"];
const contractor = "00000000-0000-4000-8000-000000000002";
const hours = (n: number) => new Date(Date.now() + n * 3_600_000).toISOString();
const days = (n: number) => hours(-24 * n);
const easternDate = (n: number) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York" }).format(Date.now() - n * 86_400_000);
const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

const job = (n: number, service: string, status: string, extra: Record<string, unknown> = {}) => ({
  id: uuid(n), customer_id: uuid(1), contractor_id: contractor,
  service_type: service, description: "Synthetic scope.", status, address: "123 Synthetic Test Lane", city: "Cape Coral", state: "FL", zip_code: "33904",
  preferred_date: null, preferred_time: null, created_at: days(20), updated_at: days(1), assigned_at: days(20), match_expires_at: hours(4),
  pricing_mode: "fixed", quote_only: false, payment_status: null, total_amount: 180, quote_revision: 0, quote_status: null, quote_expires_at: null,
  quote_amount: null, pricing_inputs: null, matching_status: "matched", package_question_answers: {}, scheduled_start_at: null,
  service_catalog_id: null, frequency: null, recurrence_parent_id: null, vendor_completed_at: null, ...extra,
});

const jobs = [
  job(10, "Synthetic Open Offer Service", "matched", { matching_status: "offered" }),
  job(11, "Synthetic Awaiting Service", "vendor_completed", { vendor_completed_at: days(2) }),
  job(12, "Synthetic Confirmed Service", "homeowner_confirmed", { vendor_completed_at: days(12) }),
  job(13, "Synthetic Older Service", "closed", { vendor_completed_at: days(45) }),
  job(14, "Synthetic Cancelled Service", "cancelled", { vendor_completed_at: days(3) }),
  job(15, "Synthetic Scheduled Service", "scheduled"),
];
const attempt = (n: number, request: number, offeredDaysAgo: number, outcome: string, answeredAfterMinutes: number | null = null) => ({
  id: uuid(100 + n), service_request_id: uuid(request), offered_at: days(offeredDaysAgo), outcome,
  responded_at: answeredAfterMinutes === null ? null : new Date(Date.parse(days(offeredDaysAgo)) + answeredAfterMinutes * 60_000).toISOString(),
});
// Five offers in the period: one open, two accepted, one declined (the request has since left this
// vendor, so its job row is not readable), one whose window closed. One older offer is outside it.
const attempts = [
  attempt(1, 10, 0.2, "pending"), attempt(2, 11, 6, "accepted", 20), attempt(3, 12, 15, "accepted", 40),
  attempt(4, 90, 8, "declined", 60), attempt(5, 91, 9, "expired"), attempt(6, 13, 50, "accepted", 5),
];
const item = (n: number, payout: number) => ({ job_id: uuid(n), invoice_number: `SYN-00${n}`, service: "Synthetic service", service_amount: payout + 1000, platform_fee: 1000, platform_subsidy: 0, tips: 0, payout, status: "settled" });
const statements = [
  { week_start: easternDate(9), week_end: easternDate(3), payout_total: 16_200, paid_total: 16_200, items: [item(12, 16_200)] },
  { week_start: easternDate(16), week_end: easternDate(10), payout_total: 9_000, paid_total: 0, items: [{ ...item(11, 9_000), status: "submitted" }] },
  { week_start: easternDate(51), week_end: easternDate(45), payout_total: 50_000, paid_total: 50_000, items: [item(13, 50_000)] },
];
const earnings = { evaluated_at: hours(0), provider_found: true, payout_onboarding_current: true, jobs: [], totals: { paid: { count: 2, amount: 66_200 } }, statements };

const evidence = (kind: string) => ({ kind, state: "current", exception: false, follow_up_due: null, expires_at: null, recorded_at: days(20), awaiting_review: 0, last_submitted_at: null, declined: null });

type World = { attempts?: "fail" | unknown[]; jobs?: unknown[] };

async function vendor(page: Page, world: World = {}) {
  await page.route("**/rest/v1/contractors?*", route => route.fulfill({ json: {
    id: contractor, name: "Synthetic Vendor", logo_url: null, bio: "Synthetic description for a review.", location: "Cape Coral, FL",
    services: ["Roof repair"], years_experience: 6, our_promise: null, verified_specialty: null, is_active: true, marketing_enabled: true } }));
  await page.route("**/rpc/r0_my_provider_listing", route => route.fulfill({ json: { linked: true, contractor_id: contractor, listed: true, active: true, accepting_work: true, approved: true, held: false,
    has_name: true, has_description: true, has_catalog_service: true, service_zips: ["33904"] } }));
  await page.route("**/rest/v1/service_requests?*", route => route.fulfill({ json: world.jobs ?? jobs }));
  await page.route("**/rest/v1/job_match_attempts?*", route => {
    if (world.attempts === "fail") return route.fulfill({ status: 500, json: { message: "Synthetic failure" } });
    const url = new URL(route.request().url());
    // The Jobs page also asks for the ids of current attempts (bound terms); the period read filters by date.
    const since = url.searchParams.get("offered_at")?.replace(/^gte\./, "");
    const rows = (world.attempts ?? attempts) as typeof attempts;
    return route.fulfill({ json: since ? rows.filter(row => row.offered_at >= since) : rows.filter(row => ["pending", "accepted"].includes(row.outcome)).map(row => ({ id: row.id })) });
  });
  await page.route("**/rest/v1/vendor_packages?*", route => route.fulfill({ json: [{ id: "pk-0", service_id: "synthetic-roof-0", is_active: true, pricing_mode: "custom_quote", needs_review: false, deposit_amount: null }] }));
  await page.route("**/rest/v1/services_catalog?*", route => route.fulfill({ json: [{ id: "synthetic-roof-0", name: "Roof repair" }] }));
  for (const table of ["package_tiers", "contractor_gallery", "job_offer_terms", "profiles"]) await page.route(`**/rest/v1/${table}?*`, route => route.fulfill({ json: [] }));
  await page.route("**/rpc/get_vendor_operational_metrics", route => route.fulfill({ json: { accepted_opportunities: 3, decided_opportunities: 4, win_rate: 75, median_response_minutes: 12, response_sample_size: 3 } }));
  await page.route("**/rpc/expire_stale_matches", route => route.fulfill({ json: null }));
  await page.route("**/rpc/job_schedule", route => route.fulfill({ status: 500, json: { message: "Synthetic" } }));
  await page.route("**/rpc/vendor_own_evidence_renewal", route => route.fulfill({ json: { evaluated_at: hours(0), notice_days: 30, items: [] } }));
  await page.route("**/rpc/vendor_own_compliance_status", route => route.fulfill({ json: {
    evaluated_at: hours(0), today: hours(0).slice(0, 10), notice_days: 30, provider_found: true, onboarding_status: "active",
    checklist_current: true, matching_allowed: true, payout_onboarding_current: true, accepting_uploads: true, open_limit: 5,
    items: ["identity", "agreement", "coverage", "license", "insurance", "bank_authorization", "profile_pricing", "availability", "test_notification"].map(evidence) } }));
  await page.route("**/rpc/vendor_own_earnings", route => route.fulfill({ json: earnings }));
}

test.beforeEach(async ({ page }) => {
  await page.route("**/*", route => {
    const origin = new URL(route.request().url()).origin;
    return ["http://127.0.0.1:3103", "http://127.0.0.1:55831"].includes(origin) ? route.continue() : route.abort();
  });
});
test.afterEach(async ({ page }) => page.unrouteAll({ behavior: "ignoreErrors" }));

async function open(page: Page, path: string, width: number) {
  await syntheticSession(page.context(), "vendor");
  await page.addInitScript(() => localStorage.setItem("theme", "light"));
  await page.setViewportSize({ width, height: 900 });
  await page.goto(path);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
}

async function accessible(page: Page) {
  expect((await new AxeBuilder({ page }).withTags(tags).analyze()).violations).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
}

const section = (page: Page) => page.getByRole("region", { name: "Last 30 days" });
const card = (page: Page, key: string) => page.getByTestId(`last30-${key}`);

for (const [label, width] of [["desktop", 1440], ["phone", 390]] as const) {
  test.describe(label, () => {
    test("the section sits below Work right now with its dates and three equal cards in order", async ({ page }) => {
      await vendor(page);
      await open(page, "/vendor", width);
      await expect(section(page)).toBeVisible();

      // Order on the page: Work right now (with Upcoming work inside it), Last 30 days, Listing and access.
      const tops = await page.evaluate(() => ["work-now", "upcoming-work", "last-30-days", "account-status"].map(id => document.getElementById(id)?.getBoundingClientRect().top ?? null));
      expect(tops.every(top => top !== null)).toBe(true);
      expect(tops[0]! < tops[2]! && tops[1]! < tops[2]! && tops[2]! < tops[3]!).toBe(true);

      // The date range, as two Eastern dates ending today.
      await expect(section(page).getByText(/^[A-Z][a-z]{2} \d{1,2}(, \d{4})? – [A-Z][a-z]{2} \d{1,2}, \d{4} \(Eastern Time\)/)).toBeVisible();

      const links = section(page).getByRole("list", { name: "Last 30 days" }).getByRole("link");
      await expect(links).toHaveCount(3);
      await expect(card(page, "offers")).toHaveAccessibleName(/^Offers received: 5, /);
      await expect(card(page, "completed")).toHaveAccessibleName(/^Jobs completed: 2, /);
      await expect(card(page, "payouts")).toHaveAccessibleName(/^Payouts received: \$162\.00, /);
      expect(await links.evaluateAll(nodes => nodes.map(node => node.getAttribute("data-testid")))).toEqual(["last30-offers", "last30-completed", "last30-payouts"]);
      await expect(card(page, "offers")).toHaveAttribute("href", "/vendor/jobs?queue=offers&period=30d");
      await expect(card(page, "completed")).toHaveAttribute("href", "/vendor/jobs?queue=closed&period=30d");
      await expect(card(page, "payouts")).toHaveAttribute("href", "/vendor/earnings?period=30d");

      // Equal cards: the same width and height, side by side on desktop and stacked on a phone.
      const boxes = await links.evaluateAll(nodes => nodes.map(node => { const box = node.getBoundingClientRect(); return { w: Math.round(box.width), h: Math.round(box.height), x: Math.round(box.x) }; }));
      expect(new Set(boxes.map(box => box.w)).size).toBe(1);
      if (width >= 640) { expect(new Set(boxes.map(box => box.h)).size).toBe(1); expect(boxes[0].x < boxes[1].x && boxes[1].x < boxes[2].x).toBe(true); }
      else expect(new Set(boxes.map(box => box.x)).size).toBe(1);

      // Acceptance rate and response time stay folded away until asked for, and say their timeframe.
      const details = page.getByTestId("last30-details");
      await expect(details.getByText("Acceptance rate", { exact: true })).toBeHidden();
      await details.locator("summary").click();
      await expect(details.locator("summary")).toContainText("Acceptance rate and response time · last 30 days");
      // 2 accepted of 4 decided (accepted, declined, window closed); the open offer is not decided.
      await expect(details.getByText("50%")).toBeVisible();
      await expect(details.getByText("2 accepted of 4 decided (accepted, declined or response window closed).")).toBeVisible();
      await expect(details.getByText("40m", { exact: true })).toBeVisible();
      await expect(details.getByText(/across 3 offers you accepted or declined/)).toBeVisible();
      await expect(details.getByText(/Both use the 5 offers made to you .* 1 still open or withdrawn by Mercurius is not counted as decided\. Track record below covers all time\./)).toBeVisible();
      // The all-time figures keep their own label.
      await expect(page.getByRole("region", { name: "Track record" }).getByText(/^All time,/)).toBeVisible();

      await accessible(page);
      await section(page).scrollIntoViewIfNeeded();
      await page.screenshot({ path: `test-results/trace169-last-30-days-${label}.png`, fullPage: true });
    });

    test("Offers received opens the same offers for the same period, and says which lack job details", async ({ page }) => {
      await vendor(page);
      await open(page, "/vendor", width);
      await card(page, "offers").click();
      await expect(page).toHaveURL(/\/vendor\/jobs\?queue=offers&period=30d$/);
      const report = page.getByTestId("period-report");
      await expect(report.getByRole("heading", { name: "Offers received · last 30 days" })).toBeVisible();
      await expect(report.getByTestId("period-offer")).toHaveCount(5);
      await expect(report.getByRole("list")).toHaveAccessibleName(/^Offers received, .+ – .+, \d{4}$/);
      // Newest first, each with its outcome.
      await expect(report.getByTestId("period-offer").first()).toContainText("Synthetic Open Offer Service");
      await expect(report.getByTestId("period-offer").first()).toContainText("Awaiting your response");
      await expect(report.getByText("Declined", { exact: true })).toBeVisible();
      await expect(report.getByText("Response window closed", { exact: true })).toBeVisible();
      // Two offers left this vendor: counted, listed with date and outcome, but without the job.
      await expect(report.getByText("Request no longer with you")).toHaveCount(2);
      await expect(report.getByTestId("period-offer-gap")).toContainText("2 offers are counted without job details");
      // The queues are not shown as if they were the period list.
      await expect(page.getByRole("tab")).toHaveCount(0);
      await accessible(page);
      await page.screenshot({ path: `test-results/trace169-offers-received-${label}.png`, fullPage: true });

      // A readable offer opens its job.
      await report.getByRole("button", { name: /Synthetic Awaiting Service/ }).click();
      await expect(page.getByRole("dialog")).toContainText("Synthetic Awaiting Service");
      await page.keyboard.press("Escape");
      await expect(page.getByRole("dialog")).toHaveCount(0);

      // Leaving the period list shows the ordinary queue; Back to Overview returns to the cards.
      await report.getByRole("link", { name: "Show current offers" }).click();
      await expect(page).toHaveURL(/\/vendor\/jobs\?queue=offers$/);
      await expect(page.getByRole("tab", { name: /^Offers 1$/ })).toHaveAttribute("aria-selected", "true");
      await page.goBack();
      await page.getByRole("link", { name: "Back to Overview" }).click();
      await expect(page).toHaveURL(/\/vendor$/);
      await expect(card(page, "offers")).toHaveAccessibleName(/^Offers received: 5, /);
    });

    test("Jobs completed opens the jobs whose completion was submitted in the period", async ({ page }) => {
      await vendor(page);
      await open(page, "/vendor", width);
      await card(page, "completed").click();
      await expect(page).toHaveURL(/\/vendor\/jobs\?queue=closed&period=30d$/);
      const report = page.getByTestId("period-report");
      await expect(report.getByRole("heading", { name: "Jobs completed · last 30 days" })).toBeVisible();
      const rows = report.getByTestId("period-completed");
      await expect(rows).toHaveCount(2);
      // Counted by submission date, so work still awaiting the homeowner is included; older and cancelled work is not.
      await expect(rows.nth(0)).toContainText("Synthetic Awaiting Service");
      await expect(rows.nth(0)).toContainText("Awaiting Homeowner");
      await expect(rows.nth(1)).toContainText("Synthetic Confirmed Service");
      await expect(report.getByText("Synthetic Older Service")).toHaveCount(0);
      await expect(report.getByText("Synthetic Cancelled Service")).toHaveCount(0);
      await accessible(page);
      await page.screenshot({ path: `test-results/trace169-jobs-completed-${label}.png`, fullPage: true });

      await rows.nth(1).getByRole("button").click();
      await expect(page.getByRole("dialog")).toContainText("Synthetic Confirmed Service");
      await page.keyboard.press("Escape");
      await report.getByRole("link", { name: "Show all closed work" }).click();
      await expect(page.getByRole("tab", { name: /^Closed work 3$/ })).toHaveAttribute("aria-selected", "true");
    });

    test("Payouts received opens the statements for the same period and says how a payout is dated", async ({ page }) => {
      await vendor(page);
      await open(page, "/vendor", width);
      await card(page, "payouts").click();
      await expect(page).toHaveURL(/\/vendor\/earnings\?period=30d$/);
      const view = page.getByTestId("earnings-period");
      await expect(view.getByRole("heading", { name: "Payouts received · last 30 days" })).toBeVisible();
      await expect(view.getByTestId("earnings-period-total")).toHaveText("$162.00");
      await expect(view.getByText(/does not show the bank deposit date here, so a payout is placed by its statement week/)).toBeVisible();
      // Both statements whose week ended in the period are listed; the unpaid one adds nothing to the total.
      await expect(view.getByRole("heading", { level: 3 })).toHaveCount(2);
      await expect(view.getByText("Transfer total $90.00 · paid $0.00")).toBeVisible();
      await expect(view.getByText("Transfer total $500.00 · paid $500.00")).toHaveCount(0);
      await accessible(page);
      await page.screenshot({ path: `test-results/trace169-payouts-received-${label}.png`, fullPage: true });

      await view.getByRole("link", { name: "Show all earnings" }).click();
      await expect(page).toHaveURL(/\/vendor\/earnings$/);
      await expect(page.getByRole("heading", { name: "Weekly statements" })).toBeVisible();
      await expect(page.getByText("Transfer total $500.00 · paid $500.00")).toBeVisible();
    });
  });
}

test("a failed offers read shows no number, and the other cards still count", async ({ page }) => {
  await vendor(page, { attempts: "fail" });
  await open(page, "/vendor", 1440);
  await expect(card(page, "offers")).toHaveAccessibleName(/^Offers received: unavailable, /);
  await expect(card(page, "offers")).toContainText("Could not be loaded. No number is estimated.");
  await expect(card(page, "completed")).toHaveAccessibleName(/^Jobs completed: 2, /);
  await page.getByTestId("last30-details").locator("summary").click();
  await expect(page.getByTestId("last30-details").getByRole("alert")).toContainText("no rate or time is shown");

  await card(page, "offers").click();
  await expect(page.getByTestId("period-report").getByRole("alert")).toContainText("could not be loaded");
});

test("a vendor with nothing in the period sees zeros and empty lists, not dashes", async ({ page }) => {
  await vendor(page, { attempts: [], jobs: [job(15, "Synthetic Scheduled Service", "scheduled")] });
  await page.route("**/rpc/vendor_own_earnings", route => route.fulfill({ json: { ...earnings, statements: [] } }));
  await open(page, "/vendor", 390);
  await expect(card(page, "offers")).toHaveAccessibleName(/^Offers received: 0, /);
  await expect(card(page, "completed")).toHaveAccessibleName(/^Jobs completed: 0, /);
  await expect(card(page, "payouts")).toHaveAccessibleName(/^Payouts received: \$0\.00, /);
  await page.getByTestId("last30-details").locator("summary").click();
  await expect(page.getByTestId("last30-details").getByText("No decided offers in this period.")).toBeVisible();
  await page.goto("/vendor/jobs?queue=closed&period=30d");
  await expect(page.getByTestId("period-report").getByText("You did not submit completion for any job in this period.")).toBeVisible();
  await page.goto("/vendor/earnings?period=30d");
  await expect(page.getByTestId("earnings-period").getByText("No statements in this period")).toBeVisible();
});
