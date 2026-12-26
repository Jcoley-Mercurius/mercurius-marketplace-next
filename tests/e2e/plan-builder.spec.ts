import { test, expect, type Page, type Route } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { syntheticSession } from "../fixtures/browser-session";

// Synthetic browser evidence for the Plan Builder (/plan-builder): TRACE-165 contract, in the
// Plan Builder 2.0 Concept C+ layout (TRACE-214, provisional; governance/PLAN-BUILDER-C-PLUS.md).
// The catalog, packages and eligible-provider answers are mocked here. No production data.
const app = "http://127.0.0.1:3103";
const supabase = "http://127.0.0.1:55831";
const tags = ["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"];
const provider = "00000000-0000-4000-8000-0000000000a1";
const contractor = { id: provider, name: "Synthetic Home Pros", logo_url: null, marketing_enabled: false, is_active: true };
const categories = [
  { id: "outdoor", name: "Outdoor", icon: "Home", description: "" },
  { id: "indoor", name: "Indoor", icon: "Sparkles", description: "" },
  { id: "unused", name: "Unused", icon: "Star", description: "" },
];
const service = (id: string, name: string, popular: boolean, frequency: string) => ({
  id, name, category_id: id === "house-cleaning" ? "indoor" : "outdoor", tags: [], icon: "Star", descriptor: `${name} for a synthetic home`, is_popular: popular,
  weekly_price: null, monthly_price: 0, one_time_price: 0, default_frequency: frequency, available_frequencies: [frequency],
});
const services = [
  service("pool-service", "Pool Service", true, "weekly"),
  service("pressure-washing", "Driveway Wash", false, "one-time"),
  service("house-cleaning", "House Cleaning", true, "one-time"),
  service("lawn-mowing", "Lawn Mowing", false, "weekly"),
];
const pack = (suffix: string, serviceId: string, frequency: string, mode: string) => ({
  id: `00000000-0000-4000-8000-0000000000b${suffix}`, contractor_id: provider, service_id: serviceId, name: `${serviceId} package`, description: null,
  default_frequency: frequency, pricing_mode: mode, deposit_amount: null, is_active: true, needs_review: false, contractors: contractor,
});
const packages = [
  pack("1", "pool-service", "weekly", "fixed"),
  pack("2", "pressure-washing", "one-time", "fixed"),
  pack("3", "house-cleaning", "one-time", "custom_quote"),
];
const tier = (suffix: string, packageId: string, price: number, frequency: string) => ({
  id: `00000000-0000-4000-8000-0000000000c${suffix}`, package_id: packageId, name: "Standard", price, frequency, includes: [],
});
const tiers = [tier("1", packages[0].id, 35, "weekly"), tier("2", packages[0].id, 130, "monthly"), tier("3", packages[1].id, 125, "one-time")];

// Answers of find_public_eligible_providers for ZIP 33904, by service and cadence.
const eligible: Record<string, { path: string; effective_price: number | null }[]> = {
  "pool-service:weekly": [{ path: "fixed", effective_price: 38 }, { path: "fixed", effective_price: 35 }],
  "pool-service:monthly": [],
  "pressure-washing:one-time": [{ path: "fixed", effective_price: 125 }],
  "house-cleaning:one-time": [{ path: "quote", effective_price: null }],
};

type Setup = {
  width: number; height?: number; lawnFails?: (attempt: number) => boolean; trialAccess?: unknown;
  catalogFails?: boolean; trialFails?: boolean; hold?: (body: Lookup) => Promise<void> | void;
};
type Lookup = { _service_id: string; _frequency: string; _zip_code: string };

async function open(page: Page, setup: Setup) {
  let lawnReads = 0;
  const lookups: Lookup[] = [];
  await page.setViewportSize({ width: setup.width, height: setup.height ?? 900 });
  await page.route("**/*", async (route: Route) => {
    const url = new URL(route.request().url());
    if (url.origin === app) return url.pathname.startsWith("/api/") ? route.abort() : route.continue();
    if (url.origin !== supabase) return route.abort();
    if (url.pathname === "/rest/v1/service_categories") return route.fulfill({ json: categories });
    if (url.pathname === "/rest/v1/services_catalog") return setup.catalogFails ? route.fulfill({ status: 500, json: { message: "Synthetic outage" } }) : route.fulfill({ json: services });
    if (url.pathname === "/rest/v1/vendor_packages") return route.fulfill({ json: packages });
    if (url.pathname === "/rest/v1/package_tiers") return route.fulfill({ json: tiers });
    if (url.pathname === "/rest/v1/package_qualifying_questions") return route.fulfill({ json: [] });
    if (url.pathname === "/rest/v1/rpc/pricing_server_now") return route.fulfill({ json: "2026-12-07T12:00:00Z" });
    if (url.pathname === "/rest/v1/rpc/r0_public_providers") return route.fulfill({ json: [{ id: provider }] });
    if (url.pathname === "/rest/v1/rpc/r0_my_trial_access" && setup.trialFails) return route.fulfill({ status: 500, json: { message: "Synthetic outage" } });
    if (url.pathname === "/rest/v1/rpc/r0_my_trial_access" && setup.trialAccess) return route.fulfill({ json: setup.trialAccess });
    if (url.pathname === "/rest/v1/rpc/find_public_eligible_providers") {
      const body = route.request().postDataJSON() as Lookup;
      lookups.push(body);
      await setup.hold?.(body);
      if (body._service_id === "lawn-mowing") {
        lawnReads += 1;
        if (setup.lawnFails?.(lawnReads)) return route.fulfill({ status: 500, json: { message: "Synthetic outage" } });
        return route.fulfill({ json: [] });
      }
      return route.fulfill({ json: body._zip_code === "33904" ? eligible[`${body._service_id}:${body._frequency}`] ?? [] : [] });
    }
    return route.continue();
  });
  await page.goto("/plan-builder");
  await expect(page.getByRole("heading", { level: 1, name: "Your home. Your needs. Your plan." })).toBeVisible();
  return lookups;
}

const main = (page: Page) => page.getByRole("main");
const plan = (page: Page) => page.getByRole("region", { name: "My home plan" });
const catalog = (page: Page) => page.getByRole("region", { name: "Explore your options" });
const cards = (page: Page) => catalog(page).getByRole("list", { name: "Services" }).getByRole("listitem");
const card = (page: Page, name: string) => cards(page).filter({ hasText: name });
const line = (page: Page, id: string) => plan(page).locator(`[data-plan-line="${id}"]`);
const section = (page: Page, id: string) => plan(page).locator(`[data-plan-section="${id}"]`);
const zip = (page: Page) => main(page).getByLabel(/^Service ZIP/);
const views = (page: Page) => page.getByRole("group", { name: "Studio views" });
const glance = (page: Page) => page.getByRole("complementary", { name: "Your plan at a glance" });

async function expectAccessible(page: Page) {
  expect((await new AxeBuilder({ page }).withTags(tags).analyze()).violations).toEqual([]);
}

async function expectNoHorizontalOverflow(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
}

async function expectTargets(page: Page) {
  for (const control of await main(page).locator("button, select, input, a[href]").all()) {
    if (!(await control.isVisible())) continue;
    const box = (await control.boundingBox())!;
    expect(box.height, (await control.getAttribute("aria-label")) ?? (await control.innerText().catch(() => "")) ?? "").toBeGreaterThanOrEqual(44);
  }
}

async function openStudio(page: Page) {
  await main(page).getByRole("button", { name: "Build my plan" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Make it yours." })).toBeFocused();
}

async function add(page: Page, names: string[]) {
  for (const name of names) await catalog(page).getByRole("button", { name: `Add ${name}`, exact: true }).click();
}

async function buildScenario(page: Page) {
  await openStudio(page);
  await add(page, ["Pool Service", "Driveway Wash", "House Cleaning"]);
}

for (const width of [320, 390, 768, 1280]) {
  test(`welcome offers two ways to start and an optional ZIP at ${width}px`, async ({ page }) => {
    const lookups = await open(page, { width });
    const starts = page.getByRole("list", { name: "Ways to start your plan" });
    await expect(starts.getByRole("button")).toHaveText([/Get started/, /Build my plan/]);
    await expect(starts.getByRole("heading")).toHaveText(["Guide me", "Customize my plan"]);
    await expect(zip(page)).toBeVisible();
    await expect(main(page)).toContainText("No account is needed to explore and build your plan.");
    // Nothing is selected, priced or looked up before the homeowner acts.
    await expect(main(page)).not.toContainText("$");
    expect(lookups).toEqual([]);
    await expect(main(page).locator("[data-plan-builder-photo] img")).toHaveJSProperty("complete", true);
    expect(await main(page).locator("[data-plan-builder-photo] img").evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
    await expectNoHorizontalOverflow(page);
    await expectTargets(page);
    await expectAccessible(page);
  });
}

test("the guide suggests catalog services with a reason and never adds one", async ({ page }) => {
  await open(page, { width: 1280 });
  await main(page).getByRole("button", { name: "Get started" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Tell us about your home." })).toBeFocused();
  await expectAccessible(page);
  const pool = main(page).getByRole("button", { name: "Swimming pool" });
  await pool.click();
  await expect(pool).toHaveAttribute("aria-pressed", "true");
  await main(page).getByRole("button", { name: "Home projects" }).click();
  await main(page).getByRole("button", { name: "Clear answers" }).click();
  await expect(pool).toHaveAttribute("aria-pressed", "false");
  // Keyboard: a detail is a button, toggled with Space.
  await pool.focus();
  await page.keyboard.press("Space");
  await expect(pool).toHaveAttribute("aria-pressed", "true");
  await main(page).getByRole("button", { name: "Lawn & garden" }).click();
  // "Home projects" maps to Handyman, which this catalog does not list: it is never suggested.
  await main(page).getByRole("button", { name: "Home projects" }).click();
  await main(page).getByRole("button", { name: "See suggestions" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Suggestions for your home." })).toBeFocused();
  const suggested = page.getByRole("list", { name: "Suggested services" }).getByRole("listitem");
  await expect(suggested).toHaveText([/Lawn Mowing/, /Pool Service/]);
  await expect(suggested.filter({ hasText: "Pool Service" })).toContainText("You told us your home has a pool.");
  await expect(suggested.filter({ hasText: "Pool Service" })).toContainText("From $35.00 per visit");
  await expect(suggested.filter({ hasText: "Lawn Mowing" })).toContainText("Not available yet");
  await expect(suggested.filter({ hasText: "Lawn Mowing" })).not.toContainText("$");
  await expect(main(page)).toContainText("0 services selected.");
  await expectAccessible(page);

  await suggested.getByRole("button", { name: "Add Pool Service", exact: true }).click();
  await expect(main(page)).toContainText("1 service selected.");
  await suggested.getByRole("button", { name: "Added Pool Service. Remove from plan" }).click();
  await expect(main(page)).toContainText("0 services selected.");
  await suggested.getByRole("button", { name: "Add Pool Service", exact: true }).click();

  // Back keeps the answers; continuing keeps the one explicit choice.
  await main(page).getByRole("button", { name: "Edit home details" }).click();
  await expect(main(page).getByRole("button", { name: "Swimming pool" })).toHaveAttribute("aria-pressed", "true");
  await main(page).getByRole("button", { name: "See suggestions" }).click();
  await main(page).getByRole("button", { name: "Continue to my plan" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Make it yours." })).toBeFocused();
  await expect(plan(page).locator("[data-plan-line]")).toHaveCount(1);
  await expect(line(page, "pool-service")).toBeVisible();
  await expect(catalog(page).getByRole("button", { name: "Suggested", exact: true })).toBeVisible();
});

test("skipping the guide opens every service with nothing selected", async ({ page }) => {
  await open(page, { width: 1280 });
  await main(page).getByRole("button", { name: "Get started" }).click();
  await main(page).getByRole("button", { name: "See suggestions" }).click();
  // No answers: the catalog's own popular services stand in, labelled as such.
  await expect(page.getByRole("heading", { level: 1, name: "Common starting points." })).toBeVisible();
  await expect(page.getByRole("list", { name: "Common starting points" }).getByRole("listitem")).toHaveText([/Pool Service/, /House Cleaning/]);
  await main(page).getByRole("button", { name: "Browse all services" }).click();
  await expect(cards(page)).toHaveCount(4);
  await expect(plan(page).locator("[data-plan-line]")).toHaveCount(0);
  await expect(plan(page).getByRole("button", { name: /Review my plan/ })).toBeDisabled();
});

test("the studio filters by real category, routine or one-time, and searches every service", async ({ page }) => {
  await open(page, { width: 1280 });
  await openStudio(page);
  const chips = catalog(page).getByRole("group", { name: "Service categories" }).getByRole("button");
  // Categories come from the catalog; one with no service is not offered.
  await expect(chips).toHaveText(["All services", "Suggested", "Outdoor", "Indoor"]);
  // Without answers there is nothing to suggest, and nothing is invented.
  await chips.filter({ hasText: "Suggested" }).click();
  await expect(cards(page)).toHaveCount(0);
  await expect(catalog(page).getByRole("button", { name: "Add home details" })).toBeVisible();
  await chips.filter({ hasText: "Indoor" }).click();
  await expect(chips.filter({ hasText: "Indoor" })).toHaveAttribute("aria-pressed", "true");
  await expect(cards(page)).toHaveText([/House Cleaning/]);
  await chips.filter({ hasText: "All services" }).click();
  const show = catalog(page).getByRole("group", { name: "Show" });
  await show.getByRole("button", { name: "Routine care" }).click();
  // Driveway Wash is priced one-time only; quoted and unsourced services have no cadence yet.
  await expect(cards(page)).toHaveText([/Pool Service/, /House Cleaning/, /Lawn Mowing/]);
  // Search looks across every service, whatever the filters.
  await catalog(page).getByRole("searchbox", { name: "Search all services" }).fill("driveway");
  await expect(cards(page)).toHaveText([/Driveway Wash/]);
  await catalog(page).getByRole("searchbox").fill("roof");
  await expect(catalog(page).getByText("No service matches “roof”.")).toBeVisible();
  await expect(cards(page)).toHaveCount(0);
});

test("a catalog card states price, quote or not available yet, and details repeat it", async ({ page }) => {
  await open(page, { width: 1280 });
  await openStudio(page);
  await expect(card(page, "Pool Service")).toContainText("From $35.00 per visit");
  await expect(card(page, "Driveway Wash")).toContainText("$125.00 one-time");
  await expect(card(page, "House Cleaning")).toContainText("Quote required");
  await expect(card(page, "Lawn Mowing")).toContainText("Not available yet");
  // A quote or unsourced service never shows a reference price, and nothing claims a provider.
  await expect(card(page, "House Cleaning")).not.toContainText("$");
  await expect(card(page, "Lawn Mowing")).not.toContainText("$");
  await expect(main(page)).not.toContainText(/rating|reviews|Synthetic Home Pros/i);

  const details = card(page, "Pool Service").getByRole("button", { name: "Details for Pool Service" });
  await details.click();
  const dialog = page.getByRole("dialog", { name: "Pool Service" });
  await expect(dialog).toContainText("$35.00 per visit");
  await expect(dialog).toContainText("$130.00 per visit");
  await expectAccessible(page);
  await dialog.getByRole("button", { name: "Add Pool Service", exact: true }).click();
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(details).toBeFocused();
  await expect(line(page, "pool-service")).toBeVisible();
});

test("the plan keeps fixed prices apart from quotes and coverage, then checks each line against the ZIP", async ({ page }) => {
  const lookups = await open(page, { width: 1280 });
  await buildScenario(page);
  await add(page, ["Lawn Mowing"]);
  await expect(plan(page).locator("[data-plan-count]")).toHaveText("4 services · Draft");
  await expect(plan(page).getByRole("heading", { level: 3 })).toHaveText(["Recurring care", "One-time projects", "Quotes & coverage to resolve", "Known costs"]);
  await expect(section(page, "recurring").locator("[data-plan-line]")).toHaveText([/Pool Service/]);
  await expect(section(page, "one-time").locator("[data-plan-line]")).toHaveText([/Driveway Wash/]);
  await expect(section(page, "unresolved").locator("[data-plan-line]")).toHaveText([/House Cleaning/, /Lawn Mowing/]);
  await expect(line(page, "pool-service")).toContainText("from $35.00 per visit");
  await expect(line(page, "pool-service")).toContainText("Lowest published price. Your area isn’t checked yet.");
  await expect(line(page, "house-cleaning")).toContainText("Quote required");
  await expect(line(page, "house-cleaning")).toContainText("Schedule agreed with your quote");
  await expect(line(page, "lawn-mowing")).toContainText("Not available yet");
  await expect(line(page, "lawn-mowing")).not.toContainText("quote");
  const costs = plan(page).locator("[data-plan-costs]");
  await expect(costs).toContainText("Lowest published prices. Add a ZIP to check your area.");
  await expect(costs).toContainText("1 service needs a quote. No price is included for it.");
  await expect(costs).toContainText("1 service isn’t available yet. No price is included for it.");
  // No ZIP, no lookup; an incomplete ZIP is not looked up either.
  expect(lookups).toEqual([]);
  await zip(page).fill("3390");
  await expect(line(page, "pool-service")).toContainText("Lowest published price.");
  expect(lookups).toEqual([]);

  await zip(page).fill("33904");
  await expect(line(page, "pool-service")).toContainText("Available in 33904");
  await expect(line(page, "pressure-washing")).toContainText("Available in 33904");
  await expect(line(page, "house-cleaning")).toContainText("Quote required");
  await expect(line(page, "lawn-mowing")).toContainText("Not available yet in your area");
  await expect(costs).toContainText("Prices checked for 33904.");
  await expect(costs.locator("dl")).toContainText("$125.00 one-time");
  await expect(costs.locator("dl")).toContainText("$35.00 per visit");
  // One read per selected line, keyed by service, cadence and ZIP. Nothing for unselected services.
  expect(lookups.map((body) => `${body._service_id}:${body._frequency}:${body._zip_code}`).sort()).toEqual([
    "house-cleaning:one-time:33904", "lawn-mowing:one-time:33904", "pool-service:weekly:33904", "pressure-washing:one-time:33904",
  ]);

  // A cadence nobody offers at this ZIP is said plainly, leaves the priced totals and moves to the unresolved group.
  const cadence = plan(page).getByLabel("How often for Pool Service");
  await cadence.focus();
  await cadence.selectOption("monthly");
  await expect(line(page, "pool-service")).toContainText("Not available yet in your area");
  await expect(section(page, "unresolved").locator("[data-plan-line]")).toHaveText([/Pool Service/, /House Cleaning/, /Lawn Mowing/]);
  await expect(section(page, "recurring")).toHaveCount(0);
  await expect(costs.locator("dl")).not.toContainText("per visit");
  await expect(costs).toContainText("2 services aren’t available yet in your area.");
  // The control the homeowner was using keeps focus although its line changed group.
  await expect(cadence).toBeFocused();

  await line(page, "pool-service").getByRole("button", { name: "Remove Pool Service" }).click();
  await expect(line(page, "pool-service")).toHaveCount(0);
  await expect(page.getByRole("heading", { level: 2, name: "My home plan" })).toBeFocused();
  await expect(catalog(page).getByRole("button", { name: "Add Pool Service", exact: true })).toHaveAttribute("data-selected", "false");
  await expectAccessible(page);
});

test("a ZIP answer that arrives after the ZIP changed is never shown as current", async ({ page }) => {
  let release = () => {};
  const held = new Promise<void>((resolve) => { release = resolve; });
  const lookups = await open(page, { width: 1280, hold: (body) => (body._zip_code === "33904" ? held : undefined) });
  await openStudio(page);
  await add(page, ["Pool Service"]);
  await zip(page).fill("33904");
  await expect(line(page, "pool-service")).toContainText("Checking 33904…");
  await expect(section(page, "unresolved").locator("[data-plan-line]")).toHaveText([/Pool Service/]);
  await expect(plan(page).locator("[data-plan-costs]")).toContainText("1 service is still being checked.");
  await zip(page).fill("33901");
  await expect(line(page, "pool-service")).toContainText("Not available yet in your area");
  release();
  await expect.poll(() => lookups.length).toBe(2);
  await page.waitForTimeout(300);
  await expect(line(page, "pool-service")).not.toContainText("Available in");
  await expect(line(page, "pool-service")).toContainText("Not available yet in your area");
  await expect(plan(page)).not.toContainText("33904");
});

test("a failed ZIP check is reported on its line and can be retried", async ({ page }) => {
  await open(page, { width: 1280, lawnFails: (attempt) => attempt === 1 });
  await openStudio(page);
  await add(page, ["Lawn Mowing"]);
  await zip(page).fill("33904");
  await expect(line(page, "lawn-mowing")).toContainText("We couldn’t check 33904 for this service.");
  await expect(plan(page).locator("[data-plan-costs]")).toContainText("1 service is still being checked.");
  await line(page, "lawn-mowing").getByRole("button", { name: /Check again/ }).click();
  await expect(line(page, "lawn-mowing")).toContainText("Not available yet in your area");
});

test("a failed catalog read offers a retry and never a stand-in catalog", async ({ page }) => {
  await open(page, { width: 1280, catalogFails: true });
  await openStudio(page);
  await expect(catalog(page).getByRole("alert")).toContainText("Services and prices couldn’t be loaded.");
  await expect(cards(page)).toHaveCount(0);
  await expect(main(page)).not.toContainText("$");
  await expect(catalog(page).getByRole("button", { name: /Try again/ })).toBeVisible();
});

test("the review groups the plan, submits nothing and sends a signed-out visitor to early access", async ({ page }) => {
  const requests: string[] = [];
  page.on("request", (request) => { if (request.method() !== "GET" && !request.url().includes("find_public_eligible_providers") && !request.url().includes("/rest/v1/rpc/")) requests.push(`${request.method()} ${request.url()}`); });
  await open(page, { width: 1280 });
  await buildScenario(page);
  await add(page, ["Lawn Mowing"]);
  await zip(page).fill("33904");
  await expect(line(page, "pool-service")).toContainText("Available in 33904");
  await plan(page).getByRole("button", { name: /Review my plan/ }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Review your home plan." })).toBeFocused();
  await expect(main(page).getByRole("heading", { level: 2 })).toHaveText(["Recurring care", "One-time projects", "Quotes & coverage to resolve", "Your plan at a glance"]);
  await expect(main(page).locator('[data-review-section="unresolved"] [data-review-line]')).toHaveText([/House Cleaning/, /Lawn Mowing/]);
  await expect(main(page)).toContainText("Nothing has been requested or booked.");
  await expect(main(page).locator("[data-review-zip]")).toContainText("Service ZIP 33904.");
  await expect(glance(page)).toContainText("Booking opens by invitation. Your selected services come with you.");
  await expect(glance(page).getByRole("button", { name: "Continue to request" })).toHaveCount(0);
  await expectAccessible(page);

  // Edit returns to the line; the plan is unchanged.
  await main(page).getByRole("button", { name: "Edit House Cleaning" }).click();
  await expect(line(page, "house-cleaning")).toBeVisible();
  await expect(plan(page).locator("[data-plan-line]")).toHaveCount(4);
  await plan(page).getByRole("button", { name: /Review my plan/ }).click();

  await glance(page).getByRole("button", { name: "Join early access" }).click();
  // Supported service ids only: no ZIP, cadence, price or home detail in the URL.
  await expect(page).toHaveURL(/\/early-access\?service=pool-service&service=pressure-washing&service=house-cleaning&service=lawn-mowing$/);
  expect(requests).toEqual([]);
});

test("an invited homeowner continues to the request with services, cadences and ZIP", async ({ page, context }) => {
  await syntheticSession(context, "homeowner");
  const trialAccess = { homeowner: true, cells: [{ zip_code: "33904", service_id: "pool-service", service_name: "Pool Service", state: "active", changed_at: null }] };
  // Keep a copy of the handoff: the request page clears the session entry when it imports it.
  await page.addInitScript(() => {
    const setItem = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key: string, value: string) {
      if (this === window.sessionStorage && key === "homePlanSelection") window.localStorage.setItem("plan-builder-handoff", value);
      return setItem.call(this, key, value);
    };
  });
  await open(page, { width: 1280, trialAccess });
  await buildScenario(page);
  await zip(page).fill("33904");
  await expect(line(page, "pool-service")).toContainText("Available in 33904");
  // Building the plan stores nothing: the draft is written only by the review's one action.
  expect(await page.evaluate(() => [window.sessionStorage.getItem("homePlanSelection"), window.localStorage.length])).toEqual([null, 0]);
  await plan(page).getByRole("button", { name: /Review my plan/ }).click();
  await expect(glance(page)).toContainText("Nothing is booked or charged yet.");
  await glance(page).getByRole("button", { name: "Continue to request" }).click();
  await expect(page).toHaveURL(/\/request$/);
  const draft = JSON.parse(await page.evaluate(() => window.localStorage.getItem("plan-builder-handoff") ?? "null"));
  expect(draft.selectedServiceIds).toEqual(["pool-service", "pressure-washing", "house-cleaning"]);
  expect(draft.frequencies).toEqual({ "pool-service": "weekly", "pressure-washing": "one-time", "house-cleaning": "one-time" });
  expect(draft.matchingZip).toBe("33904");
  expect(JSON.stringify(draft)).not.toContain("preferredContractorId");
  expect(JSON.stringify(draft)).not.toContain("categoryId");
});

for (const [name, setup] of [
  ["fails", { trialFails: true }],
  ["is malformed", { trialAccess: { homeowner: "yes", cells: "none" } }],
  ["holds no active cell", { trialAccess: { homeowner: true, cells: [{ zip_code: "33904", service_id: "pool-service", service_name: "Pool Service", state: "revoked", changed_at: null }] } }],
] as const) {
  test(`a signed-in homeowner whose access read ${name} is never sent to the request`, async ({ page, context }) => {
    await syntheticSession(context, "homeowner");
    await open(page, { width: 1280, ...setup });
    await buildScenario(page);
    await plan(page).getByRole("button", { name: /Review my plan/ }).click();
    await expect(glance(page).getByRole("button", { name: "Join early access" })).toBeEnabled();
    await expect(glance(page).getByRole("button", { name: "Continue to request" })).toHaveCount(0);
    await glance(page).getByRole("button", { name: "Join early access" }).click();
    await expect(page).toHaveURL(/\/early-access\?service=pool-service&service=pressure-washing&service=house-cleaning$/);
    expect(await page.evaluate(() => window.sessionStorage.getItem("homePlanSelection"))).toBeNull();
  });
}

test("the header and the homepage callout lead to the Plan Builder", async ({ page }) => {
  await open(page, { width: 1280 });
  const headerLink = page.getByRole("banner").getByRole("link", { name: "Plan Builder" });
  await expect(headerLink).toHaveAttribute("aria-current", "page");
  await expect(page).toHaveTitle("Build your home service plan | Mercurius Marketplace");
  await expect(page.getByRole("main")).toHaveCount(1);
  await expect(page.getByRole("contentinfo")).toBeVisible();
  await page.goto("/");
  await expect(page.getByRole("banner").getByRole("link", { name: "Plan Builder" })).toHaveAttribute("href", "/plan-builder");
  await expect(page.getByRole("main").getByRole("link", { name: "Build my home plan" }).first()).toHaveAttribute("href", "/plan-builder");
  const callout = page.getByRole("region", { name: "Your home. Your plan." });
  await expect(callout).toHaveAttribute("id", "bundle-builder");
  // TRACE-215: the illustrative preview shows the plan's shape and never states an amount.
  await expect(callout.getByText("Illustrative preview")).toBeVisible();
  await expect(callout).not.toContainText("$");
  await callout.getByRole("link", { name: "Build my home plan" }).click();
  await expect(page).toHaveURL(/\/plan-builder$/);
  await expect(page.getByRole("heading", { level: 1, name: "Your home. Your needs. Your plan." })).toBeVisible();
});

test("the main menu on a small screen lists the Plan Builder", async ({ page }) => {
  await open(page, { width: 390 });
  await page.getByRole("button", { name: "Open main menu" }).click();
  await expect(page.getByRole("dialog").getByRole("link", { name: "Plan Builder" })).toHaveAttribute("href", "/plan-builder");
});

for (const width of [320, 390, 768]) {
  test(`the studio and review reflow at ${width}px with two views, a persistent bar and 44px targets`, async ({ page }) => {
    await open(page, { width, height: 800 });
    await openStudio(page);
    const bar = page.locator("[data-plan-bar]");
    await expect(views(page).getByRole("button", { name: "Explore services" })).toHaveAttribute("aria-pressed", "true");
    await expect(plan(page)).toBeHidden();
    await expect(bar).toContainText("0 services");
    await add(page, ["Pool Service", "Driveway Wash", "House Cleaning"]);
    await expect(bar).toContainText("3 services");
    await expect(views(page).getByRole("button", { name: "My plan (3)" })).toBeVisible();
    await expectNoHorizontalOverflow(page);
    await expectTargets(page);
    await page.evaluate(() => window.scrollTo(0, 0));
    await expectAccessible(page);

    await bar.getByRole("button", { name: /View my plan/ }).click();
    await expect(catalog(page)).toBeHidden();
    await expect(page.getByRole("heading", { level: 2, name: "My home plan" })).toBeFocused();
    await zip(page).fill("33904");
    await expect(line(page, "house-cleaning")).toContainText("Quote required");
    await expect(line(page, "pool-service")).toContainText("Available in 33904");
    await expectNoHorizontalOverflow(page);
    await expectTargets(page);
    await page.evaluate(() => window.scrollTo(0, 0));
    await expectAccessible(page);

    await bar.getByRole("button", { name: "Review plan" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Review your home plan." })).toBeFocused();
    await expect(page.locator("[data-plan-bar]").getByRole("button", { name: "Join early access" })).toBeVisible();
    await expectNoHorizontalOverflow(page);
    await expectTargets(page);
    await page.evaluate(() => window.scrollTo(0, 0));
    await expectAccessible(page);
  });
}
