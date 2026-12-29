import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { syntheticSession } from "../fixtures/browser-session";

// #376: one finance operator prepares a booking price, a different one approves it, the first publishes it.
const fixedId = "00000000-0000-4000-8000-000000000a01";
const quoteId = "00000000-0000-4000-8000-000000000a02";
const now = new Date().toISOString();
const row = (request_id: string, extra = {}) => ({
  request_id, service_type: "Synthetic House Cleaning", scheduled_start_at: "2027-01-08T15:00:00Z", payee_name: "Synthetic Provider",
  homeowner_name: "Synthetic Homeowner", kind: "offering", problem: null, price_state: "none", open_request_id: null, ...extra,
});
const queue = (extra = {}) => ({ active: true, items: [row(fixedId), row(quoteId, { service_type: "Synthetic Painting", kind: "quote" })], ...extra });
const fixed = { kind: "offering", source_version: "commercial-v2:synthetic", service: 12000, addons: 1500, discount: 0, subtotal: 13500, tax: null, tax_evidence: null,
  discount_terms: null, tip: 0, total: null, commission_rate_bps: 1000, commission: 1350, provider_amount: 12150 };
const quote = { ...fixed, kind: "quote", service: 50000, addons: 0, discount: 2500, subtotal: 47500, tax: 0, tax_evidence: "Synthetic confirmed treatment", total: 47500, commission: 4750, provider_amount: 42750 };
const review = {
  request_id: "00000000-0000-4000-8000-000000000a10", operation: "snapshot", subject: fixedId, obligation_id: null, invoice_number: null,
  reason: "Checked the source", evidence: "Synthetic rule reference", state: "awaiting_approval", blocker: null,
  requested_by_me: false, approved_by_me: false, recorded_by_me: false, created_at: now, expires_at: new Date(Date.now() + 86400000).toISOString(),
  details: { service_request_id: fixedId, service_type: "Synthetic House Cleaning", payee_name: "Synthetic Provider", homeowner_name: "Synthetic Homeowner", ...fixed,
    tax: 0, total: 13500, tax_evidence: "Synthetic rule reference", payable_until: "2027-01-08T15:00:00Z" },
};
const operations = (requests: unknown[] = []) => ({
  evaluated_at: new Date().toISOString(), requests, holds: [], readbacks: [], events: [], refunds: [], refund_releases: [], late_refunds: [], cancellations: [], chargebacks: [],
  ach: { next_period_start: null, ready: [], batches: [] }, recoveries: { owed_total: 0, owed: [], withdrawn: [], late_settlements: [] },
  repayment_returns: { returnable_total: 0, payouts: [] }, statements: { today: "2027-01-08", statements: [], unevidenced: [] },
});

const reconciliation = {
  evaluated_at: now, fee_percent: 10, standard_commission_bps: 1000, promotional_commission_bps: 500, obligation_count: 0, listed_limit: 200, global_event_holds: 0, accounts: [],
  totals: { captured: 0, refunded: 0, platform_fee: 0, tax: 0, provider_payable: 0, paid_out: 0, processor_costs: 0, chargeback_suspense: 0, provider_owed: 0, with_issues: 0 },
  exceptions: [], obligations: [],
};

test.beforeEach(async ({ page }) => {
  await page.route("**/*", route => {
    const origin = new URL(route.request().url()).origin;
    return ["http://127.0.0.1:3103", "http://127.0.0.1:55831"].includes(origin) ? route.continue() : route.abort();
  });
  // The page shows the finance commands only after the reconciliation has been read.
  await page.route("**/rpc/money_finance_reconciliation", route => route.fulfill({ json: reconciliation }));
});

async function open(page: Page, options: { requests?: () => unknown[]; list?: () => unknown; width?: number; theme?: string } = {}) {
  await page.route("**/rpc/money_finance_operations", route => route.fulfill({ json: operations(options.requests?.()) }));
  await page.route("**/rpc/money_price_queue", route => route.fulfill({ json: options.list?.() ?? queue() }));
  await page.route("**/rpc/money_price_preview", route => route.fulfill({ json: route.request().postDataJSON().p_request === quoteId ? quote : fixed }));
  await syntheticSession(page.context(), "admin");
  await page.addInitScript(value => localStorage.setItem("theme", value), options.theme ?? "light");
  await page.setViewportSize({ width: options.width ?? 1280, height: 900 });
  await page.goto("/admin/finance");
  await expect(page.getByRole("heading", { name: /Publish a booking price/ })).toBeVisible();
}
// The refund forms on this page have tax fields too, so every field is read from the price panel.
const panel = (page: Page) => page.getByRole("heading", { name: /Publish a booking price/ }).locator("xpath=..");
const amount = (page: Page, name: string) => panel(page).getByRole("term").filter({ hasText: name }).locator("xpath=following-sibling::dd");
const accessible = async (page: Page) => {
  expect((await new AxeBuilder({ page }).include("#main-content").withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze()).violations).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
};

for (const [theme, width] of [["light", 320], ["dark", 1280]] as const) {
  test(`a fixed price shows every amount and needs a stated tax, ${theme} ${width}px`, async ({ page }) => {
    let requested = false;
    await page.route("**/rpc/money_operator_request_price", route => { requested = true; return route.fulfill({ json: { request_id: review.request_id, replay: false } }); });
    await open(page, { theme, width, requests: () => requested ? [{ ...review, requested_by_me: true }] : [] });
    await panel(page).getByLabel("Booking").selectOption(fixedId);
    await expect(amount(page, "Service")).toHaveText("$120.00");
    await expect(amount(page, "Add-ons")).toHaveText("$15.00");
    await expect(amount(page, "Platform fee (10%)")).toHaveText("$13.50");
    await expect(amount(page, "Provider amount")).toHaveText("$121.50");
    await expect(amount(page, "Homeowner pays")).toHaveText("Enter the tax");
    const ask = page.getByRole("button", { name: "Request price approval" });
    await expect(ask).toBeDisabled();
    await panel(page).getByLabel("Tax (USD)").fill("0.00");
    await expect(amount(page, "Homeowner pays")).toHaveText("$135.00");
    await expect(ask).toBeDisabled();
    await panel(page).getByLabel("Tax evidence").fill("Synthetic rule reference");
    await expect(ask).toBeDisabled();
    await panel(page).getByLabel("Payable until").fill("2027-01-08T10:00");
    await accessible(page);
    await ask.click();
    const confirm = page.getByRole("alertdialog", { name: "Request approval of this price?" });
    await expect(confirm.getByText("$135.00", { exact: false }).first()).toBeVisible();
    await confirm.getByRole("textbox").fill("Checked the source");
    const sent = page.waitForRequest("**/rpc/money_operator_request_price");
    await confirm.getByRole("button", { name: "Request approval" }).click();
    const payload = (await sent).postDataJSON();
    expect(payload).toMatchObject({ p_request: fixedId, p_source_version: "commercial-v2:synthetic", p_tax: 0, p_tax_evidence: "Synthetic rule reference", p_reason: "Checked the source" });
    // Amounts and people come from the server: the browser sends neither.
    expect(Object.keys(payload).sort()).toEqual(["p_key", "p_payable_until", "p_reason", "p_request", "p_source_version", "p_tax", "p_tax_evidence"]);
    await expect(confirm).toBeHidden();
    await expect(page.getByText("Waiting for a different finance operator to approve it.").filter({ visible: true })).toBeVisible();
  });
}

test("an accepted quote supplies its own tax and total", async ({ page }) => {
  await page.route("**/rpc/money_operator_request_price", route => route.fulfill({ status: 400, json: { code: "40001", message: "Commercial source changed; review current terms" } }));
  await open(page);
  await panel(page).getByLabel("Booking").selectOption(quoteId);
  await expect(amount(page, "Discount")).toHaveText("−$25.00");
  await expect(amount(page, "Homeowner pays")).toHaveText("$475.00");
  await expect(page.getByText("Tax evidence from the accepted quote: Synthetic confirmed treatment")).toBeVisible();
  await expect(panel(page).getByLabel("Tax (USD)")).toHaveCount(0);
  await panel(page).getByLabel("Payable until").fill("2027-01-08T10:00");
  await page.getByRole("button", { name: "Request price approval" }).click();
  const confirm = page.getByRole("alertdialog", { name: "Request approval of this price?" });
  await confirm.getByRole("textbox").fill("Checked the quote");
  const sent = page.waitForRequest("**/rpc/money_operator_request_price");
  await confirm.getByRole("button", { name: "Request approval" }).click();
  expect((await sent).postDataJSON()).toMatchObject({ p_request: quoteId, p_tax: null, p_tax_evidence: null });
  await expect(page.getByText("The booking, provider, quote or price changed since you opened it.", { exact: false })).toBeVisible();
  await expect(confirm.getByRole("alert")).toBeFocused();
});

test("the approver sees the exact price before approving, and the preparer publishes it", async ({ page }) => {
  let approved = false;
  await page.route("**/rpc/money_operator_approve_review", route => { approved = true; return route.fulfill({ json: { request_id: review.request_id, approval_id: "synthetic" } }); });
  await open(page, { requests: () => [{ ...review, approved_by_me: approved, state: approved ? "approved" : "awaiting_approval" }] });
  await page.getByRole("button", { name: "Approve", exact: true }).click();
  const confirm = page.getByRole("alertdialog", { name: "Approve: publish booking price?" });
  await expect(confirm.getByText("Service $120.00 · Add-ons $15.00 · Discount $0.00 · Tax $0.00 · Tip $0.00 · Homeowner pays $135.00 · Platform fee (10%) $13.50 · Provider amount $121.50", { exact: false })).toBeVisible();
  await expect(confirm.getByText('with evidence "Synthetic rule reference"', { exact: false })).toBeVisible();
  await confirm.getByRole("textbox").fill("Matches the booking");
  await confirm.getByRole("button", { name: "Approve", exact: true }).click();
  await expect(confirm).toBeHidden();
  await expect(page.getByText("You approved it. The requester runs it.").filter({ visible: true })).toBeVisible();
});

test("a void approval cannot be published", async ({ page }) => {
  await open(page, { requests: () => [{ ...review, requested_by_me: true, state: "stale", blocker: "source_changed" }] });
  await expect(page.getByText("The booking, provider, quote or price changed after this was requested. Prepare the price again.").filter({ visible: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Run approved command" })).toHaveCount(0);
});

test("nothing can be prepared while publication is off, or while a review is open", async ({ page }) => {
  await open(page, { list: () => ({ active: false, items: [row(quoteId, { kind: "quote", open_request_id: review.request_id })] }) });
  await expect(page.getByText("Price publication is switched off", { exact: false })).toBeVisible();
  await panel(page).getByLabel("Booking").selectOption(quoteId);
  await expect(page.getByText("A review of this price is already open above.", { exact: false })).toBeVisible();
  await panel(page).getByLabel("Payable until").fill("2027-01-08T10:00");
  await expect(page.getByRole("button", { name: "Request price approval" })).toBeDisabled();
});

test("a list or price that cannot be read is an error, not an empty list", async ({ page }) => {
  await page.route("**/rpc/money_finance_operations", route => route.fulfill({ json: operations() }));
  await page.route("**/rpc/money_price_queue", route => route.fulfill({ status: 500, json: { message: "Synthetic outage" } }));
  await syntheticSession(page.context(), "admin");
  await page.goto("/admin/finance");
  await expect(page.getByText("Booking prices unavailable")).toBeVisible();
});
