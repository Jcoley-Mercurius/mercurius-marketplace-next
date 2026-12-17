// TRACE-172 / DEC-2026-088, DEC-2026-089: one payment for a multi-service plan, after every
// provider has confirmed. Synthetic fixture only; the database's answers are stubbed here, and the
// real commands are proven by SQL 147 and scripts/plan-checkout-concurrency.mjs.
import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { syntheticSession } from "../fixtures/browser-session";

const homeowner = "00000000-0000-4000-8000-000000000001";
const contractor = "00000000-0000-4000-8000-000000000002";
const first = "00000000-0000-4000-8000-000000000041";
const second = "00000000-0000-4000-8000-000000000042";
const planId = "00000000-0000-4000-8000-000000000040";
const hours = (n: number) => new Date(Date.now() + n * 3_600_000).toISOString();
const axe = async (page: Page) => (await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze()).violations;

type Row = Record<string, unknown>;
const job = (id: string, name: string, overrides: Row = {}): Row => ({
  id, customer_id: homeowner, contractor_id: contractor, service_type: name,
  description: "Synthetic scope for plan payment verification.", status: "scheduled", matching_status: "matched",
  pricing_mode: "custom_quote", quote_only: false, payment_status: "pending", preferred_date: null, preferred_time: null,
  address: "123 Synthetic Test Lane", city: "Cape Coral", state: "FL", zip_code: "33904",
  quote_amount: null, quote_status: null, quote_expires_at: null, quote_revision: 0, current_quote_id: null,
  pricing_inputs: null, total_amount: 100, created_at: hours(-3), updated_at: hours(-3), assigned_at: hours(-3), match_expires_at: null,
  package_question_answers: {}, scheduled_start_at: null, service_catalog_id: null, preferred_contractor_id: null,
  photo_proof_urls: null, quote_declined_at: null, quote_approved_at: null, vendor_completed_at: null, homeowner_confirmed_at: null,
  notes: null, needs_admin_review: false, match_attempt_count: 1, declined_contractor_ids: [], frequency: "one-time",
  ...overrides,
});
const line = (id: string, name: string, state: string, amount: number | null = null) => ({ request_id: id, service_type: name, state, amount });
const plan = (services: Row[], extra: Row = {}): Row => ({ plan_id: planId, services, activated: true, total: 0, payable: false, checkout_status: null, ...extra });

type State = { plan: Row | null | "fail"; toPay?: Row[]; checkout?: { status: number; body: Row }; calls: Row[] };
async function dashboard(page: Page, state: State, path = "/dashboard?tab=upcoming") {
  await page.route("**/*", (route) => {
    const origin = new URL(route.request().url()).origin;
    return ["http://127.0.0.1:3103", "http://127.0.0.1:55831"].includes(origin) ? route.continue() : route.abort();
  });
  await syntheticSession(page.context(), "homeowner");
  await page.setViewportSize({ width: 320, height: 900 });
  await page.route("**/rest/v1/service_requests?**", (route) => route.fulfill({ json: [job(first, "Synthetic Plan Service One"), job(second, "Synthetic Plan Service Two")] }));
  await page.route("**/rest/v1/rpc/homeowner_plan_payment", (route) => state.plan === "fail"
    ? route.fulfill({ status: 500, json: { message: "synthetic failure" } }) : route.fulfill({ json: state.plan }));
  await page.route("**/rest/v1/rpc/homeowner_plans_to_pay", (route) => route.fulfill({ json: state.toPay ?? [] }));
  await page.route("**/functions/v1/checkout-request", (route) => {
    state.calls.push(route.request().postDataJSON() as Row);
    const answer = state.checkout ?? { status: 200, body: { url: "https://checkout.stripe.com/c/pay/cs_test_synthetic" } };
    return route.fulfill({ status: answer.status, json: answer.body });
  });
  await page.goto(path);
}
async function openFirst(page: Page) {
  await page.getByRole("button", { name: "Open Synthetic Plan Service One details" }).click();
  return page.getByRole("dialog", { name: "Synthetic Plan Service One" });
}
const ready = () => plan([line(first, "Synthetic Plan Service One", "ready", 10000), line(second, "Synthetic Plan Service Two", "ready", 5050)], { payable: true, total: 15050 });

test("plan payment: nothing is offered until plan checkout is activated", async ({ page }) => {
  const state: State = { plan: { ...ready(), activated: false, payable: false }, calls: [] };
  await dashboard(page, state);
  await expect(page.getByText("Your plan is ready to pay")).toHaveCount(0);
  const dialog = await openFirst(page);
  await expect(dialog.getByText("Service address")).toBeVisible();
  await expect(dialog.getByRole("heading", { name: "Plan payment" })).toHaveCount(0);
});

test("plan payment: a confirmed plan is paid once, from the dashboard shortcut, through Stripe", async ({ page }) => {
  const state: State = { plan: ready(), toPay: [{ plan_id: planId, request_id: first, total: 15050, services: 2 }], calls: [] };
  await dashboard(page, state);
  await expect(page.getByText("One payment of $150.50 covers all 2 services.")).toBeVisible();
  await page.getByRole("button", { name: "Review and pay" }).click();
  const dialog = page.getByRole("dialog", { name: "Synthetic Plan Service One" });
  const panel = dialog.getByRole("region", { name: "Plan payment" });
  await expect(panel.getByText("Every provider has confirmed. You pay once, for the whole plan.")).toBeVisible();
  await expect(panel.getByRole("listitem")).toHaveText([/Synthetic Plan Service One.*Confirmed.*\$100/, /Synthetic Plan Service Two.*Confirmed.*\$50\.50/]);
  expect(await axe(page)).toEqual([]);
  await panel.getByRole("button", { name: "Pay $150.50 for the plan" }).click();
  const confirm = page.getByRole("alertdialog");
  await expect(confirm).toContainText("Returning to this page does not itself confirm a successful payment.");
  const stripe = page.waitForRequest("https://checkout.stripe.com/**");
  await confirm.getByRole("button", { name: "Continue to Stripe" }).click();
  expect((await stripe).url()).toBe("https://checkout.stripe.com/c/pay/cs_test_synthetic");
  expect(state.calls).toEqual([{ plan_request_id: first }]);
});

test("plan payment: an unconfirmed service holds the plan and nothing can be paid", async ({ page }) => {
  const state: State = { plan: plan([line(first, "Synthetic Plan Service One", "ready", 10000), line(second, "Synthetic Plan Service Two", "waiting_provider")], { total: 10000 }), calls: [] };
  await dashboard(page, state);
  const panel = (await openFirst(page)).getByRole("region", { name: "Plan payment" });
  await expect(panel.getByText("Nothing is charged before then.", { exact: false })).toBeVisible();
  await expect(panel.getByText("Waiting for a provider to confirm")).toBeVisible();
  await expect(panel.getByText("you can cancel that service from its own page and pay for the rest", { exact: false })).toBeVisible();
  await expect(panel.getByRole("button")).toHaveCount(0);
  expect(await axe(page)).toEqual([]);
});

test("plan payment: a refusal or an unexpected link charges nothing and says so", async ({ page }) => {
  const state: State = { plan: ready(), checkout: { status: 409, body: { error: "PLAN_NOT_READY" } }, calls: [] };
  await dashboard(page, state);
  const panel = (await openFirst(page)).getByRole("region", { name: "Plan payment" });
  await panel.getByRole("button", { name: "Pay $150.50 for the plan" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Continue to Stripe" }).click();
  await expect(page.getByText("This plan can’t be paid yet. Check each service below, then try again.").first()).toBeVisible();

  state.checkout = { status: 200, body: { url: "https://checkout.stripe.com.example.test/pay" } };
  let left = false;
  page.on("request", (request) => { if (request.url().includes("example.test")) left = true; });
  await page.getByRole("alertdialog").getByRole("button", { name: "Continue to Stripe" }).click();
  await expect(page.getByText("A secure checkout link was not returned. Nothing has been charged.").first()).toBeVisible();
  expect(left).toBe(false);
});

test("plan payment: a payment being checked cannot be paid again, and a paid plan says so", async ({ page }) => {
  const state: State = { plan: { ...ready(), checkout_status: "reconcile" }, calls: [] };
  await dashboard(page, state);
  let panel = (await openFirst(page)).getByRole("region", { name: "Plan payment" });
  await expect(panel.getByText("Please don’t pay again", { exact: false })).toBeVisible();
  await expect(panel.getByRole("button")).toHaveCount(0);

  state.plan = plan([line(first, "Synthetic Plan Service One", "paid", 10000), line(second, "Synthetic Plan Service Two", "paid", 5050)], { checkout_status: "captured" });
  await page.reload();
  panel = (await openFirst(page)).getByRole("region", { name: "Plan payment" });
  await expect(panel.getByText("This plan is paid.")).toBeVisible();
  await expect(panel.getByRole("button")).toHaveCount(0);
});

test("plan payment: with the other service removed, the one left goes to its own payment review", async ({ page }) => {
  const state: State = { plan: plan([line(first, "Synthetic Plan Service One", "ready", 10000), line(second, "Synthetic Plan Service Two", "removed")], { total: 10000 }),
    checkout: { status: 200, body: { review_url: "http://127.0.0.1:3103/checkout/00000000-0000-4000-8000-000000000049?mode=full" } }, calls: [] };
  await dashboard(page, state);
  const panel = (await openFirst(page)).getByRole("region", { name: "Plan payment" });
  await expect(panel.getByText("Removed from this plan")).toBeVisible();
  await panel.getByRole("button", { name: "Review and pay for Synthetic Plan Service One" }).click();
  await page.waitForURL("**/checkout/00000000-0000-4000-8000-000000000049?mode=full");
  expect(state.calls).toEqual([{ request_id: first }]);
});

test("plan payment: a failed load is said, with a retry, and returning from Stripe is not a confirmation", async ({ page }) => {
  const state: State = { plan: "fail", calls: [] };
  await dashboard(page, state, "/dashboard?tab=upcoming&plan_payment=submitted");
  await expect(page.getByText("Waiting for payment confirmation")).toBeVisible();
  await expect(page.getByText("Returning from Stripe doesn’t confirm a payment.", { exact: false })).toBeVisible();
  await expect(page).toHaveURL(/\/dashboard\?tab=upcoming$/);
  const panel = (await openFirst(page)).getByRole("region", { name: "Plan payment" });
  await expect(panel.getByText("We couldn’t load this plan’s payment. Nothing has been charged.")).toBeVisible();
  state.plan = ready();
  await panel.getByRole("button", { name: "Try again" }).click();
  await expect(panel.getByRole("button", { name: "Pay $150.50 for the plan" })).toBeVisible();
});
