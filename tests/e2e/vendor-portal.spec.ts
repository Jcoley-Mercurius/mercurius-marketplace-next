// TRACE-166 vendor portal Overview and Profile prototype: synthetic browser evidence for the
// review corrections. Every row is a mocked readback; nothing here is a real provider, offer,
// document or payout. The server rules themselves (offer expiry, RLS on a withdrawn or
// reassigned offer, evidence state, listing eligibility) are unchanged and proven elsewhere.
import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

import { syntheticSession } from "../fixtures/browser-session";

const tags = ["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"];
const contractor = "00000000-0000-4000-8000-000000000002";
const hours = (n: number) => new Date(Date.now() + n * 3_600_000).toISOString();

const job = (n: number, service: string, status: string, extra: Record<string, unknown> = {}) => ({
  id: `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`, customer_id: "00000000-0000-4000-8000-000000000001", contractor_id: contractor,
  service_type: service, description: "Synthetic scope.", status, address: "123 Synthetic Test Lane", city: "Cape Coral", state: "FL", zip_code: "33904",
  preferred_date: null, preferred_time: null, created_at: hours(-30), updated_at: hours(-2), assigned_at: hours(-30), match_expires_at: hours(4),
  pricing_mode: "fixed", quote_only: false, payment_status: null, total_amount: 180, quote_revision: 0, quote_status: null, quote_expires_at: null,
  quote_amount: null, pricing_inputs: null, matching_status: "matched", package_question_answers: {}, scheduled_start_at: null,
  service_catalog_id: null, frequency: null, recurrence_parent_id: null, ...extra,
});
const openOffer = (n: number, service: string, extra: Record<string, unknown> = {}) => job(n, service, "matched", { matching_status: "offered", ...extra });
const preparing = (n: number, service: string) => job(n, service, "pending", { matching_status: null, match_expires_at: null });

const evidence = (kind: string, state = "current", extra: Record<string, unknown> = {}) => ({
  kind, state, exception: false, follow_up_due: null, expires_at: null, recorded_at: hours(-480), awaiting_review: 0, last_submitted_at: null, declined: null, ...extra,
});
const checklist = (overrides: Record<string, ReturnType<typeof evidence>> = {}) => ({
  evaluated_at: hours(0), today: hours(0).slice(0, 10), notice_days: 30, provider_found: true, onboarding_status: "active",
  checklist_current: Object.keys(overrides).length === 0, matching_allowed: true, payout_onboarding_current: true, accepting_uploads: true, open_limit: 5,
  items: ["identity", "agreement", "coverage", "license", "insurance", "bank_authorization", "profile_pricing", "availability", "test_notification"]
    .map(kind => overrides[kind] ?? evidence(kind)),
});

type World = {
  jobs?: () => unknown[];
  listed?: boolean;
  /** "fail" makes the listing readback fail. */
  listing?: "fail";
  packages?: unknown[];
  /** undefined: the renewal read answers "nothing due". "fail": it fails. */
  renewal?: unknown[] | "fail";
  compliance?: ReturnType<typeof checklist> | "fail";
  expire?: () => number;
};

const quotePackages = ["Roof repair", "Roof inspection"].map((name, index) => ({
  id: `pk-${index}`, service_id: `synthetic-roof-${index}`, is_active: true, pricing_mode: "custom_quote", needs_review: false, deposit_amount: null,
  name, description: "Synthetic quote option.",
}));
const catalog = [{ id: "synthetic-roof-0", name: "Roof repair" }, { id: "synthetic-roof-1", name: "Roof inspection" }];

/** A synthetic vendor account on top of the shared fixture. Later routes win over the fixture's defaults. */
async function vendor(page: Page, world: World = {}) {
  const listed = world.listed ?? true;
  await page.route("**/rest/v1/contractors?*", route => route.fulfill({ json: {
    id: contractor, name: "Synthetic Vendor", logo_url: null, bio: "Synthetic description for a review.", location: "Cape Coral, FL",
    services: ["Roof repair", "Roof inspection"], years_experience: 6, our_promise: null, verified_specialty: null, is_active: true, marketing_enabled: true } }));
  await page.route("**/rpc/r0_my_provider_listing", route => world.listing === "fail"
    ? route.fulfill({ status: 500, json: { message: "Synthetic failure" } })
    : route.fulfill({ json: { linked: true, contractor_id: contractor, listed, active: true, accepting_work: true, approved: listed, held: false,
      has_name: true, has_description: true, has_catalog_service: true, service_zips: ["33904"] } }));
  await page.route("**/rest/v1/service_requests?*", route => route.fulfill({ json: world.jobs?.() ?? [] }));
  await page.route("**/rest/v1/vendor_packages?*", route => route.fulfill({ json: world.packages ?? quotePackages }));
  await page.route("**/rest/v1/services_catalog?*", route => route.fulfill({ json: catalog }));
  for (const table of ["package_tiers", "contractor_gallery", "job_offer_terms"]) await page.route(`**/rest/v1/${table}?*`, route => route.fulfill({ json: [] }));
  await page.route("**/rest/v1/contractor_service_zips?*", route => route.fulfill({ json: [{ zip_code: "33904" }] }));
  await page.route("**/rest/v1/coverage_areas?*", route => route.fulfill({ json: [{ zip_code: "33904", city: "Cape Coral" }] }));
  await page.route("**/rpc/get_vendor_operational_metrics", route => route.fulfill({ json: { accepted_opportunities: 0, decided_opportunities: 0, win_rate: null, median_response_minutes: null, response_sample_size: 0 } }));
  await page.route("**/rpc/contractor_photo_service_options", route => route.fulfill({ json: [] }));
  await page.route("**/rpc/expire_stale_matches", route => {
    const status = world.expire?.() ?? 200;
    return status === 200 ? route.fulfill({ json: null }) : route.fulfill({ status, json: { message: "Synthetic expiry outage" } });
  });
  await page.route("**/rpc/vendor_own_evidence_renewal", route => world.renewal === "fail"
    ? route.fulfill({ status: 503, json: { message: "Synthetic outage" } })
    : route.fulfill({ json: { evaluated_at: hours(0), notice_days: 30, items: world.renewal ?? [] } }));
  await page.route("**/rpc/vendor_own_compliance_status", route => world.compliance === "fail"
    ? route.fulfill({ status: 503, json: { message: "Synthetic outage" } })
    : route.fulfill({ json: world.compliance ?? checklist() }));
}

test.beforeEach(async ({ page }) => {
  await page.route("**/*", route => {
    const origin = new URL(route.request().url()).origin;
    return ["http://127.0.0.1:3103", "http://127.0.0.1:55831"].includes(origin) ? route.continue() : route.abort();
  });
});
test.afterEach(async ({ page }) => page.unrouteAll({ behavior: "ignoreErrors" }));

async function open(page: Page, path: string, theme = "light", width = 1440) {
  await syntheticSession(page.context(), "vendor");
  await page.addInitScript(value => localStorage.setItem("theme", value), theme);
  await page.setViewportSize({ width, height: 900 });
  await page.goto(path);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
}

const attention = (page: Page) => page.getByRole("region", { name: "Needs attention" });
const tile = (page: Page, queue: string) => page.getByRole("link", { name: new RegExp(`^${queue}: `) });
const notice = (page: Page) => page.getByRole("region", { name: /^Compliance documents (need renewal|have lapsed)$/ });
/** The page keeps one visually dominant action: exactly one commitment-styled control in the attention area. */
const dominant = (page: Page) => attention(page).locator("a[class*='bg-commitment'], button[class*='bg-commitment']");

async function accessible(page: Page) {
  expect((await new AxeBuilder({ page }).withTags(tags).analyze()).violations).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
}

// ------------------------------------------------------------------ 1. offers

test("an open offer is the one dominant action, and its tile and queue count the same records", async ({ page }) => {
  await vendor(page, { jobs: () => [openOffer(10, "Synthetic Window Service"), openOffer(11, "Synthetic Wash Service"), job(12, "Synthetic Active Service", "scheduled"), job(13, "Synthetic Cancelled Service", "cancelled")] });
  await open(page, "/vendor");
  await expect(attention(page).getByText("2 offers to review")).toBeVisible();
  await expect(dominant(page)).toHaveCount(1);
  await expect(dominant(page)).toHaveText("Review offers");
  await expect(dominant(page)).toHaveAttribute("href", "/vendor/jobs?queue=offers");
  await expect(tile(page, "Offers")).toHaveAccessibleName("Offers: 2. 2 awaiting your response. Open queue.");
  await expect(tile(page, "Active jobs")).toHaveAccessibleName(/^Active jobs: 1\./);
  // Cancelled work is why the queue is "Closed work", not "Completed".
  await expect(tile(page, "Closed work")).toHaveAccessibleName(/^Closed work: 1\./);

  await dominant(page).click();
  await expect(page).toHaveURL(/\/vendor\/jobs\?queue=offers$/);
  await expect(page.getByRole("tab", { name: /^Offers 2$/ })).toHaveAttribute("aria-selected", "true");
  await expect(page.getByRole("tab", { name: /^Active Jobs 1$/ })).toBeVisible();
  await expect(page.getByRole("tab", { name: /^Closed work 1$/ })).toBeVisible();
  await expect(page.getByRole("tab", { name: /Completed/ })).toHaveCount(0);
});

test("a request Mercurius is still preparing sits in the Offers queue without Review offers or deadline wording", async ({ page }) => {
  await vendor(page, { jobs: () => [preparing(20, "Synthetic Pending Service")] });
  await open(page, "/vendor");
  // Queue membership: counted. Not answerable: no action is asked of the vendor.
  await expect(tile(page, "Offers")).toHaveAccessibleName("Offers: 1. 1 being prepared by Mercurius. Open queue.");
  await expect(attention(page).getByText("Nothing for you right now")).toBeVisible();
  await expect(attention(page).getByText("1 request is being prepared")).toBeVisible();
  await expect(attention(page).getByText("Mercurius acts next")).toBeVisible();
  await expect(attention(page).getByText("Mercurius is still preparing it. You can respond once it’s offered to you.")).toBeVisible();
  await expect(page.getByRole("link", { name: "Review offers" })).toHaveCount(0);
  await expect(attention(page).getByText(/to review|deadline|before it closes/i)).toHaveCount(0);
  await expect(dominant(page)).toHaveCount(0);

  await attention(page).getByRole("link", { name: "View in Offers" }).click();
  await expect(page.getByRole("tab", { name: /^Offers 1$/ })).toHaveAttribute("aria-selected", "true");
  await expect(page.getByText("Mercurius is still preparing this request. You can respond once it’s offered to you.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Accept offer" })).toBeDisabled();
});

test("a mixed queue asks for a response only for the offers that can be answered", async ({ page }) => {
  await vendor(page, { jobs: () => [openOffer(10, "Synthetic Window Service"), preparing(20, "Synthetic Pending Service"), preparing(21, "Synthetic Second Pending Service")] });
  await open(page, "/vendor", "light", 390);
  await expect(attention(page).getByText("1 offer to review")).toBeVisible();
  await expect(attention(page).getByText("2 requests are being prepared")).toBeVisible();
  await expect(tile(page, "Offers")).toHaveAccessibleName("Offers: 3. 1 awaiting your response · 2 being prepared by Mercurius. Open queue.");
  // On a phone the tile shows only the number, so the make-up of the count is written out.
  await expect(page.getByText("Offers: 1 awaiting your response · 2 being prepared by Mercurius.")).toBeVisible();
  await expect(dominant(page)).toHaveCount(1);
});

test("Overview expires stale offers before it reads, as Jobs & Requests does, so an expired offer is gone from both", async ({ page }) => {
  let expired = false;
  const calls: string[] = [];
  page.on("request", request => {
    const url = request.url();
    if (url.includes("/rpc/expire_stale_matches")) calls.push("expire");
    else if (url.includes("/rest/v1/service_requests")) calls.push("read");
  });
  await vendor(page, {
    expire: () => { expired = true; return 200; },
    // Once the server has expired the offer the row no longer belongs to this vendor.
    jobs: () => expired ? [] : [openOffer(22, "Synthetic Expired Service", { match_expires_at: hours(-2) })],
  });
  await open(page, "/vendor");
  await expect(tile(page, "Offers")).toHaveAccessibleName("Offers: 0. None right now. Open queue.");
  await expect(page.getByRole("link", { name: "Review offers" })).toHaveCount(0);
  await expect(attention(page).getByText("You’re caught up.", { exact: false })).toBeVisible();
  expect(calls.slice(0, 2)).toEqual(["expire", "read"]);

  await tile(page, "Offers").click();
  await expect(page.getByRole("tab", { name: /^Offers 0$/ })).toHaveAttribute("aria-selected", "true");
});

test("an offer past its deadline that the server has not moved on is counted but never offered for review", async ({ page }) => {
  await vendor(page, { expire: () => 503, jobs: () => [openOffer(22, "Synthetic Expired Service", { match_expires_at: hours(-2) })] });
  await open(page, "/vendor");
  await expect(tile(page, "Offers")).toHaveAccessibleName("Offers: 1. 1 past the response window. Open queue.");
  await expect(page.getByRole("link", { name: "Review offers" })).toHaveCount(0);
  await expect(attention(page).getByText("1 offer’s response window has closed")).toBeVisible();
  await expect(attention(page).getByText("Mercurius will move it on. Nothing is needed from you.")).toBeVisible();
  await expect(attention(page).getByText("Nothing for you right now")).toBeVisible();

  await tile(page, "Offers").click();
  await expect(page.getByRole("tab", { name: /^Offers 1$/ })).toHaveAttribute("aria-selected", "true");
  await expect(page.getByText("The response window has closed.", { exact: false })).toBeVisible();
  await expect(page.getByRole("button", { name: "Accept offer" })).toBeDisabled();
});

for (const reason of ["withdrawn", "reassigned"]) {
  // RLS hides a request once the offer leaves this vendor, so both read back as a missing row.
  test(`an offer ${reason} after the page loaded is gone from the count and the action on the next read`, async ({ page }) => {
    let gone = false;
    await vendor(page, { jobs: () => gone ? [openOffer(11, "Synthetic Wash Service")] : [openOffer(10, "Synthetic Window Service"), openOffer(11, "Synthetic Wash Service")] });
    await open(page, "/vendor");
    await expect(attention(page).getByText("2 offers to review")).toBeVisible();
    gone = true;
    await dominant(page).click();
    await expect(page.getByRole("tab", { name: /^Offers 1$/ })).toHaveAttribute("aria-selected", "true");
    await expect(page.getByText("Synthetic Window Service")).toHaveCount(0);
    await page.goBack();
    await expect(page).toHaveURL(/\/vendor$/);
    await page.reload();
    await expect(attention(page).getByText("1 offer to review")).toBeVisible();
    await expect(tile(page, "Offers")).toHaveAccessibleName("Offers: 1. 1 awaiting your response. Open queue.");
  });
}

test("the last offer leaving this vendor removes Review offers entirely", async ({ page }) => {
  await vendor(page, { jobs: () => [] });
  await open(page, "/vendor");
  await expect(page.getByRole("link", { name: "Review offers" })).toHaveCount(0);
  await expect(attention(page).getByText("Nothing for you right now")).toBeVisible();
});

test("queue links open their tab directly, the address follows the tab, and Back and Forward keep it", async ({ page }) => {
  await vendor(page, { jobs: () => [openOffer(10, "Synthetic Window Service"), job(12, "Synthetic Active Service", "scheduled"), job(13, "Synthetic Cancelled Service", "cancelled")] });
  const selected = (name: RegExp) => expect(page.getByRole("tab", { name })).toHaveAttribute("aria-selected", "true");

  await open(page, "/vendor/jobs?queue=closed");
  await selected(/^Closed work/);
  await expect(page.getByText("Synthetic Cancelled Service").first()).toBeVisible();
  await page.goto("/vendor/jobs?queue=active");
  await selected(/^Active Jobs/);
  // An unknown or missing queue is the Offers tab.
  await page.goto("/vendor/jobs?queue=completed");
  await selected(/^Offers/);
  await page.goto("/vendor/jobs");
  await selected(/^Offers/);

  await page.goto("/vendor");
  await tile(page, "Closed work").click();
  await expect(page).toHaveURL(/\/vendor\/jobs\?queue=closed$/);
  await selected(/^Closed work/);
  // Choosing a tab updates the address in place: it is not a new history entry.
  await page.getByRole("tab", { name: /^Active Jobs/ }).click();
  await expect(page).toHaveURL(/\/vendor\/jobs\?queue=active$/);
  await selected(/^Active Jobs/);
  await page.reload();
  await selected(/^Active Jobs/);

  await page.goBack();
  await expect(page).toHaveURL(/\/vendor$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Synthetic Vendor");
  await page.goForward();
  await expect(page).toHaveURL(/\/vendor\/jobs\?queue=active$/);
  await selected(/^Active Jobs/);

  // The sidebar link names no queue, so it shows Offers even from another tab.
  await page.getByRole("navigation", { name: "vendor navigation" }).getByRole("link", { name: "Jobs & Requests" }).click();
  await expect(page).toHaveURL(/\/vendor\/jobs$/);
  await selected(/^Offers/);
  await page.goBack();
  await expect(page).toHaveURL(/\/vendor\/jobs\?queue=active$/);
  await selected(/^Active Jobs/);
});

// ------------------------------------------------------------------ 2. compliance warnings

const expiringInsurance = [{ kind: "insurance", expires_at: hours(24 * 18), state: "expiring" }];
const lapsedBoth = [{ kind: "insurance", expires_at: hours(-24 * 3), state: "lapsed" }, { kind: "bank_authorization", expires_at: hours(-24 * 7), state: "lapsed" }];

test("a renewal coming due is shown once on Overview with the notice's wording and both actions, and as the notice elsewhere", async ({ page }) => {
  await vendor(page, { renewal: expiringInsurance, compliance: checklist({ insurance: evidence("insurance", "expiring", { expires_at: hours(24 * 18).slice(0, 10) }) }) });
  await open(page, "/vendor");
  await expect(attention(page).getByText("Compliance documents need renewal")).toBeVisible();
  await expect(attention(page).getByText(/Insurance · Expires in 1[78] days \(/)).toBeVisible();
  await expect(attention(page).getByText("Upload your renewed documents before they expire to keep receiving new job requests.")).toBeVisible();
  await expect(attention(page).getByRole("link", { name: "Upload renewed documents" })).toHaveAttribute("href", "/vendor/compliance");
  await expect(attention(page).getByRole("link", { name: "Contact Mercurius" })).toHaveAttribute("href", "/contact");
  // Shown once: the page-level notice stands down, and the checklist does not add a second insurance step.
  await expect(notice(page)).toHaveCount(0);
  await expect(page.getByText("Compliance documents need renewal")).toHaveCount(1);
  await expect(attention(page).getByText("Renew your insurance")).toHaveCount(0);
  await expect(dominant(page)).toHaveCount(1);
  // A renewal that is coming due is not an unfinished setup step.
  await expect(page.getByText("4 of 4 complete")).toBeVisible();

  await page.getByRole("navigation", { name: "vendor navigation" }).getByRole("link", { name: "Earnings & Payouts" }).click();
  await expect(notice(page)).toBeVisible();
  await expect(notice(page).getByRole("link", { name: "Upload renewed documents" })).toHaveAttribute("href", "/vendor/compliance");
  await expect(notice(page).getByRole("link", { name: "Contact Mercurius" })).toBeVisible();
});

test("lapsed evidence and a payout hold lead Needs attention, ahead of open offers, with one dominant action", async ({ page }) => {
  await vendor(page, {
    renewal: lapsedBoth, jobs: () => [openOffer(10, "Synthetic Window Service")],
    compliance: checklist({ insurance: evidence("insurance", "expired", { expires_at: hours(-72).slice(0, 10) }), bank_authorization: evidence("bank_authorization", "expired", { expires_at: hours(-168).slice(0, 10) }) }),
  });
  await open(page, "/vendor", "light", 390);
  await expect(attention(page).getByText("Compliance documents have lapsed")).toBeVisible();
  await expect(attention(page).getByText(/Insurance · Lapsed [23] days ago \(/)).toBeVisible();
  await expect(attention(page).getByText(/Payout onboarding · Lapsed [67] days ago \(/)).toBeVisible();
  await expect(attention(page).getByText("While required evidence has lapsed, Mercurius cannot send you new job requests. Payouts are held until your payout onboarding is renewed. Upload your renewed documents for review.")).toBeVisible();
  await expect(notice(page)).toHaveCount(0);
  await expect(dominant(page)).toHaveCount(1);
  await expect(dominant(page)).toHaveText("Upload renewed documents");
  await expect(attention(page).getByRole("link", { name: "Contact Mercurius" })).toBeVisible();
  // The open offer is still listed and reachable, as a quieter second step.
  await expect(attention(page).getByText("1 offer to review")).toBeVisible();
  await expect(attention(page).getByRole("link", { name: "Review offers" })).toHaveAttribute("href", "/vendor/jobs?queue=offers");
  // The lapsed warning comes first in reading order.
  const order = await attention(page).evaluate(element => [element.textContent!.indexOf("have lapsed"), element.textContent!.indexOf("1 offer to review")]);
  expect(order[0]).toBeGreaterThan(-1);
  expect(order[0]).toBeLessThan(order[1]);
  await accessible(page);
});

test("lapsed payout onboarding alone keeps Contact Mercurius as its action", async ({ page }) => {
  await vendor(page, { renewal: [lapsedBoth[1]] });
  await open(page, "/vendor");
  await expect(attention(page).getByText("While required evidence has lapsed, Mercurius cannot send you new job requests. Payouts are held until your payout onboarding is renewed. Send your renewed documents to Mercurius.")).toBeVisible();
  await expect(dominant(page)).toHaveText("Contact Mercurius");
  await expect(attention(page).getByRole("link", { name: /Upload/ })).toHaveCount(0);
});

test("when the renewal read fails, the checklist's own state still asks for the renewal", async ({ page }) => {
  await vendor(page, { renewal: "fail", compliance: checklist({ insurance: evidence("insurance", "expiring", { expires_at: hours(24 * 18).slice(0, 10) }) }) });
  await open(page, "/vendor");
  await expect(attention(page).getByText("Renew your insurance")).toBeVisible();
  await expect(dominant(page)).toHaveText("Upload renewal");
  await expect(dominant(page)).toHaveAttribute("href", "/vendor/compliance#renewal-upload-title");
});

test("a failed compliance read is said plainly and never reads as nothing needed", async ({ page }) => {
  await vendor(page, { renewal: "fail", compliance: "fail" });
  await open(page, "/vendor");
  await expect(attention(page).getByText("Document status couldn’t be checked")).toBeVisible();
  await expect(attention(page).getByText("Nothing for you right now")).toHaveCount(0);
  await expect(attention(page).getByText("You’re caught up", { exact: false })).toHaveCount(0);
  await expect(dominant(page)).toHaveText("Open documents");
  await expect(dominant(page)).toHaveAttribute("href", "/vendor/compliance");
  await expect(page.getByRole("link", { name: "Documents (status could not be checked)" })).toBeVisible();
  await expect(page.getByText("3 of 4 complete")).toBeVisible();
  await expect(page.getByText("Status unavailable").first()).toBeVisible();
});

test("if Overview itself cannot load, the page-level compliance notice is shown instead of being lost", async ({ page }) => {
  await vendor(page, { renewal: lapsedBoth });
  await page.route("**/rest/v1/service_requests?*", route => route.fulfill({ status: 500, json: { message: "Synthetic failure" } }));
  await syntheticSession(page.context(), "vendor");
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/vendor");
  await expect(page.getByRole("button", { name: /Try again|Retry/ })).toBeVisible();
  await expect(attention(page)).toHaveCount(0);
  await expect(notice(page)).toBeVisible();
  await expect(notice(page).getByText("Payouts are held until your payout onboarding is renewed.", { exact: false })).toBeVisible();
});

// ------------------------------------------------------------------ 3. listing and sharing

test("an unlisted vendor's saved quote options are ready for review, not live, and nothing offers a public link", async ({ page }) => {
  await vendor(page, { listed: false });
  await open(page, "/vendor");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Synthetic Vendor");
  await expect(page.getByText("Not listed yet", { exact: true }).first()).toBeVisible();
  await expect(page.getByText("Your quote options are ready for review.")).toBeVisible();
  await expect(page.getByText("2 quote options are saved and ready for Mercurius to review with your listing.", { exact: false })).toBeVisible();
  await expect(page.getByText(/\bare live\b|offered by quote/)).toHaveCount(0);
  await expect(page.getByRole("link", { name: /View (storefront|public profile)/ })).toHaveCount(0);

  await page.goto("/vendor/profile");
  await expect(page.getByText("Your quote options are ready for review.")).toBeVisible();
  await expect(page.getByText(/\bare live\b/)).toHaveCount(0);
  await expect(page.getByText("Saved. Once your listing is public: no price is shown.", { exact: false }).first()).toBeVisible();
  await expect(page.getByText("Sharing becomes available when Mercurius confirms the listing is public.", { exact: false })).toBeVisible();
  await expect(page.getByRole("button", { name: /Copy .*link/ })).toHaveCount(0);
  await expect(page.getByRole("link", { name: /View public (profile|storefront)/ })).toHaveCount(0);
  await expect(page.getByText("Private draft · only you see this").first()).toBeVisible();
  await expect(page.getByRole("button", { name: "Last saved", exact: true })).toHaveCount(0);

  await page.goto("/vendor/marketing");
  await expect(page.getByText("Sharing becomes available when Mercurius confirms the listing is public.", { exact: false })).toBeVisible();
  await expect(page.getByText("Not listed yet · Mercurius is reviewing your listing")).toBeVisible();
  await expect(page.getByRole("button", { name: "Copy listing link" })).toHaveCount(0);
  await expect(page.locator("main a[href^='/providers/']")).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Publish a fixed price or a quote option" })).toBeVisible();
});

test("a confirmed public listing turns on sharing in Profile and Marketing Tools, and the saved-fields preview is labelled", async ({ page }) => {
  await vendor(page, { listed: true });
  await open(page, "/vendor/profile");
  await expect(page.getByText("Listed publicly", { exact: true }).first()).toBeVisible();
  await expect(page.getByText("Your services are offered by quote.")).toBeVisible();
  await expect(page.getByText("2 quote options are live.", { exact: false })).toBeVisible();
  await expect(page.getByRole("button", { name: "Copy profile link" })).toBeVisible();
  // The preview renders saved fields; it is not the homeowner page and does not say "Published".
  const preview = page.getByRole("complementary").filter({ hasText: "Homeowner preview" });
  await expect(preview.getByText("Private draft · only you see this")).toBeVisible();
  await preview.getByRole("button", { name: "Last saved", exact: true }).click();
  await expect(preview.getByText("Last saved preview")).toBeVisible();
  await expect(preview.getByText(/Published/)).toHaveCount(0);
  await expect(preview.getByText("Preview only.", { exact: false })).toBeVisible();

  await page.goto("/vendor/marketing");
  await expect(page.getByText("Your listing is public.", { exact: false })).toBeVisible();
  await expect(page.getByRole("button", { name: "Copy listing link" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Review your public listing" })).toHaveAttribute("href", `/providers/${contractor}`);
});

// TRACE-196 / DEC-2026-105: the provider's own job email settings on the profile page.
test("a provider can turn job update emails off; job offers and support replies are listed as always sent", async ({ page }) => {
  const saves: Record<string, unknown>[] = [];
  await vendor(page, { listed: true });
  await page.route("**/rest/v1/rpc/set_my_email_preferences", route => {
    const body = route.request().postDataJSON() as { p_job_updates: boolean };
    saves.push(body);
    return route.fulfill({ json: { booking_updates: true, job_updates: body.p_job_updates } });
  });
  await open(page, "/vendor/profile");
  const card = page.locator("#service-emails");
  await expect(card.getByText("Job emails", { exact: true })).toBeVisible();
  const updates = card.getByRole("switch", { name: "Job updates" });
  await expect(updates).toBeChecked();
  await expect(card.getByRole("switch")).toHaveCount(1);
  await expect(card.getByText("New job offers.")).toBeVisible();
  await expect(card.getByText("Support.", { exact: true })).toBeVisible();
  await expect(card.getByText("Booking updates")).toHaveCount(0);
  await updates.focus();
  await page.keyboard.press("Space");
  await expect(card.getByText("Saved. You won’t get job update emails. Your notifications still show them.")).toBeVisible();
  await expect(updates).not.toBeChecked();
  expect(saves).toEqual([{ p_job_updates: false }]);
  expect((await new AxeBuilder({ page }).withTags(tags).include("#service-emails").analyze()).violations).toEqual([]);
});

test("a failed listing readback withholds sharing everywhere instead of guessing", async ({ page }) => {
  await vendor(page, { listing: "fail" });
  await open(page, "/vendor/marketing");
  await expect(page.getByText("Your listing status couldn’t be checked, so sharing is off until public visibility is confirmed.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Copy listing link" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Check again" })).toBeVisible();
  await page.goto("/vendor/profile");
  await expect(page.getByText("Sharing is off because public visibility could not be confirmed.", { exact: false })).toBeVisible();
  await expect(page.getByRole("button", { name: /Copy .*link/ })).toHaveCount(0);
  await page.goto("/vendor");
  await expect(page.getByText("Status unavailable", { exact: true }).first()).toBeVisible();
  await expect(page.getByText(/\bare live\b/)).toHaveCount(0);
  await expect(page.getByRole("link", { name: /View public profile/ })).toHaveCount(0);
});

// ------------------------------------------------------------------ 4. layout and accessibility

// TRACE-167 (prototype): Upcoming work beside the queues.
async function schedules(page: Page, open: Record<string, unknown> = {}, fail: string[] = []) {
  const calls: string[] = [];
  await page.route("**/rpc/job_schedule", route => {
    const id = route.request().postDataJSON()._job_id as string;
    calls.push(id);
    if (fail.includes(id)) return route.fulfill({ status: 500, json: { message: "Synthetic failure" } });
    return route.fulfill({ json: { timezone: "America/New_York", status: "scheduled", matching_status: "accepted", has_provider: true, recurring: false,
      appointment: null, open_request: open[id] ?? null, history: [], replacement: null } });
  });
  return calls;
}

test("upcoming work shows confirmed visits, proposed times and unscheduled work as distinct states", async ({ page }) => {
  const jobs = [
    openOffer(41, "Window cleaning"),
    job(42, "Exterior wash", "scheduled", { matching_status: "accepted", scheduled_start_at: hours(26) }),
    job(43, "Lawn care", "scheduled", { matching_status: "accepted", scheduled_start_at: hours(74), frequency: "weekly", recurrence_parent_id: job(49, "", "").id }),
    job(44, "Pressure washing", "scheduled", { matching_status: "accepted" }),
    job(45, "Gutter cleaning", "scheduled", { matching_status: "accepted" }),
    job(49, "Lawn care", "scheduled", { matching_status: "accepted", frequency: "weekly" }),
    job(46, "Driveway wash", "in_progress", { matching_status: "accepted", scheduled_start_at: hours(-1) }),
  ];
  await vendor(page, { jobs: () => jobs });
  const calls = await schedules(page, { [job(44, "", "").id]: { id: "r", actor: "provider", initiator: "provider", at: hours(-2), reason: "Synthetic", requested_start: hours(120), requires_homeowner_acceptance: true } });
  await syntheticSession(page.context(), "vendor");
  await page.goto("/vendor");
  const panel = page.getByRole("region", { name: "Upcoming work" });
  const items = panel.getByRole("list", { name: "Accepted work that has not started" }).getByRole("listitem");
  await expect(items).toHaveCount(4);
  await expect(panel.getByText("2 confirmed · 1 proposed time · 1 not scheduled")).toBeVisible();
  await expect(items.nth(0)).toContainText("Confirmed");
  await expect(items.nth(0)).toContainText("Exterior wash");
  await expect(items.nth(1)).toContainText("Lawn care · recurring visit");
  await expect(items.nth(2)).toContainText("Proposed time");
  await expect(items.nth(2)).toContainText("You proposed this time. It is not an appointment until Mercurius records it.");
  await expect(items.nth(3)).toContainText("Not scheduled");
  await expect(items.nth(3)).toContainText("No appointment time is recorded yet.");
  // No homeowner name or address; the offer, the plan and started work are not "upcoming".
  await expect(panel).not.toContainText("Synthetic Test Lane");
  await expect(panel).not.toContainText("Window cleaning");
  await expect(panel).not.toContainText("Driveway wash");
  expect([...new Set(calls)].sort()).toEqual([42, 43, 44, 45].map(n => job(n, "", "").id));
  await panel.getByRole("link", { name: "Open active jobs" }).click();
  await expect(page).toHaveURL(/\/vendor\/jobs\?queue=active$/);
});

test("upcoming work is honest when a schedule read fails and when there is nothing booked", async ({ page }) => {
  const jobs = [job(44, "Pressure washing", "scheduled", { matching_status: "accepted" })];
  await vendor(page, { jobs: () => jobs });
  await schedules(page, {}, [jobs[0].id]);
  await syntheticSession(page.context(), "vendor");
  await page.goto("/vendor");
  const panel = page.getByRole("region", { name: "Upcoming work" });
  await expect(panel.getByText("No appointment is recorded. Proposed times couldn’t be checked.")).toBeVisible();
  await expect(panel.getByText("Proposed times couldn’t be checked for 1 job.")).toBeVisible();
  jobs.length = 0;
  await page.reload();
  await expect(panel.getByText("No accepted work is waiting to start.", { exact: false })).toBeVisible();
  await expect(panel.getByRole("link")).toHaveCount(0);
});

for (const width of [390, 1440]) {
  test(`upcoming work has no accessibility violations or overflow at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    const jobs = [
      job(42, "Exterior wash", "scheduled", { matching_status: "accepted", scheduled_start_at: hours(26) }),
      job(44, "Pressure washing", "scheduled", { matching_status: "accepted" }),
    ];
    await vendor(page, { jobs: () => jobs });
    await schedules(page);
    await syntheticSession(page.context(), "vendor");
    await page.goto("/vendor");
    await expect(page.getByRole("region", { name: "Upcoming work" }).getByRole("listitem")).toHaveCount(2);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
    expect((await new AxeBuilder({ page }).withTags(tags).analyze()).violations).toEqual([]);
  });
}

test("the booking disclosure is a compact labelled landmark", async ({ page }) => {
  await vendor(page);
  await open(page, "/vendor");
  const booking = page.getByRole("complementary", { name: "Homeowner booking has not opened to the public yet" });
  await expect(booking).toBeVisible();
  await expect(booking.getByText("By invitation")).toBeVisible();
  await expect(booking.getByText("Only homeowners Mercurius invites can book, so offers are rare and may not arrive at all.")).toBeVisible();
});

test("on a phone the dominant action is on the first screen and secondary rows are text links", async ({ page }) => {
  await vendor(page, { renewal: expiringInsurance, jobs: () => [openOffer(10, "Synthetic Window Service"), job(12, "Synthetic Done Service", "vendor_completed")] });
  await open(page, "/vendor", "light", 390);
  await page.setViewportSize({ width: 390, height: 844 });
  const box = await dominant(page).boundingBox();
  expect(box).not.toBeNull();
  expect(box!.y + box!.height).toBeLessThan(844);
  expect(box!.height).toBeGreaterThanOrEqual(44);
  // Every other attention action is a text link with a 44 px target, not a second button.
  const links = attention(page).getByRole("link").filter({ hasNotText: "Review offers" });
  expect(await links.count()).toBeGreaterThanOrEqual(3);
  for (const link of await links.all()) {
    expect(await link.evaluate(element => getComputedStyle(element).backgroundColor)).toBe("rgba(0, 0, 0, 0)");
    expect((await link.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  }
});

test("the desktop Documents card has no stretched empty area", async ({ page }) => {
  await vendor(page, { renewal: expiringInsurance, compliance: checklist({ insurance: evidence("insurance", "expiring", { expires_at: hours(24 * 18).slice(0, 10) }) }) });
  await page.route("**/rpc/vendor_own_earnings", route => route.fulfill({ json: { evaluated_at: hours(0), provider_found: true, payout_onboarding_current: true,
    jobs: [{ job_id: "00000000-0000-4000-8000-000000000013", invoice_number: "SYN-0013", service: "Synthetic service", completed_at: hours(-200), confirmed_at: hours(-200), state: "paid", holds: [], eligible_at: hours(-150), amounts: null, received: 9500, transfer: null }],
    totals: { paid: { count: 1, amount: 9500 }, eligible: { count: 1, amount: 9500 } }, statements: [] } }));
  await open(page, "/vendor");
  const card = page.getByRole("region", { name: "Documents" });
  const gap = await card.evaluate(element => {
    const list = element.querySelector("ul")!.getBoundingClientRect();
    const footer = element.querySelector(":scope > a")!.getBoundingClientRect();
    return footer.top - list.bottom;
  });
  expect(gap).toBeLessThan(48);
});

for (const theme of ["light", "dark"]) {
  for (const width of [320, 1440]) {
    test(`vendor portal ${theme} ${width}px: Overview, Profile, Jobs and Marketing are accessible without horizontal overflow`, async ({ page }) => {
      test.setTimeout(90_000);
      await vendor(page, {
        listed: theme === "light", renewal: expiringInsurance,
        jobs: () => [openOffer(10, "Synthetic Window Service"), preparing(20, "Synthetic Pending Service"), job(12, "Synthetic Done Service", "vendor_completed"), job(13, "Synthetic Cancelled Service", "cancelled")],
      });
      await open(page, "/vendor", theme, width);
      await expect(attention(page).getByText("1 offer to review")).toBeVisible();
      await accessible(page);
      await page.goto("/vendor/profile");
      await expect(page.getByRole("heading", { name: "Services & offers" })).toBeVisible();
      await accessible(page);
      await page.goto("/vendor/jobs?queue=closed");
      await expect(page.getByRole("tab", { name: /^Closed work/ })).toHaveAttribute("aria-selected", "true");
      await accessible(page);
      await page.goto("/vendor/marketing");
      await expect(page.getByRole("heading", { level: 1 })).toHaveText("Marketing");
      await accessible(page);
    });
  }
}
