import { test, expect, type Page, type Route } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { syntheticSession } from "../fixtures/browser-session";

// TRACE-165 synthetic browser evidence for the dedicated Plan Builder (/plan-builder). The
// catalog, packages and eligible-provider answers are mocked here. No production data.
const app = "http://127.0.0.1:3103";
const supabase = "http://127.0.0.1:55831";
const tags = ["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"];
const provider = "00000000-0000-4000-8000-0000000000a1";
const contractor = { id: provider, name: "Synthetic Home Pros", logo_url: null, marketing_enabled: false, is_active: true };
const service = (id: string, name: string, popular: boolean, frequency: string) => ({
  id, name, category_id: "outdoor", tags: [], icon: "Star", descriptor: `${name} for a synthetic home`, is_popular: popular,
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

type Setup = { width: number; height?: number; lawnFails?: (attempt: number) => boolean; trialAccess?: unknown };

async function open(page: Page, setup: Setup) {
  let lawnReads = 0;
  await page.setViewportSize({ width: setup.width, height: setup.height ?? 900 });
  await page.route("**/*", async (route: Route) => {
    const url = new URL(route.request().url());
    if (url.origin === app) return url.pathname.startsWith("/api/") ? route.abort() : route.continue();
    if (url.origin !== supabase) return route.abort();
    if (url.pathname === "/rest/v1/service_categories") return route.fulfill({ json: [{ id: "outdoor", name: "Outdoor", icon: "Home", description: "" }] });
    if (url.pathname === "/rest/v1/services_catalog") return route.fulfill({ json: services });
    if (url.pathname === "/rest/v1/vendor_packages") return route.fulfill({ json: packages });
    if (url.pathname === "/rest/v1/package_tiers") return route.fulfill({ json: tiers });
    if (url.pathname === "/rest/v1/package_qualifying_questions") return route.fulfill({ json: [] });
    if (url.pathname === "/rest/v1/rpc/pricing_server_now") return route.fulfill({ json: "2026-12-07T12:00:00Z" });
    if (url.pathname === "/rest/v1/rpc/r0_public_providers") return route.fulfill({ json: [{ id: provider }] });
    if (url.pathname === "/rest/v1/rpc/r0_my_trial_access" && setup.trialAccess) return route.fulfill({ json: setup.trialAccess });
    if (url.pathname === "/rest/v1/rpc/find_public_eligible_providers") {
      const body = route.request().postDataJSON() as { _service_id: string; _frequency: string; _zip_code: string };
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
  await expect(page.getByRole("heading", { level: 1, name: "Build your home service plan" })).toBeVisible();
}

const plan = (page: Page) => page.getByRole("region", { name: /^Your plan/ });
const rail = (page: Page) => page.getByRole("region", { name: "Add services" });
const line = (page: Page, name: string) => plan(page).getByRole("listitem").filter({ hasText: name });
const zip = (page: Page) => page.getByLabel("Where is the home?");

async function expectAccessible(page: Page) {
  expect((await new AxeBuilder({ page }).withTags(tags).analyze()).violations).toEqual([]);
}

async function expectNoHorizontalOverflow(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
}

async function buildScenario(page: Page) {
  await page.getByRole("button", { name: /I know what I need/ }).click();
  for (const name of ["Pool Service", "Driveway Wash", "House Cleaning"]) await rail(page).getByRole("button", { name: `Add ${name}` }).click();
}

for (const width of [320, 390, 1280]) {
  test(`first screen offers the ZIP and three starting points at ${width}px`, async ({ page }) => {
    await open(page, { width });
    await expect(zip(page)).toBeVisible();
    const starts = page.getByRole("navigation", { name: "Ways to start your plan" }).getByRole("button");
    await expect(starts).toHaveCount(3);
    await expect(page.getByRole("region", { name: "Add services" })).toHaveCount(0);
    await expectNoHorizontalOverflow(page);
    await expectAccessible(page);
  });
}

test("a starting point opens the plan, moves focus to it and filters the rail", async ({ page }) => {
  await open(page, { width: 1280 });
  await page.getByRole("button", { name: /Keep up with routine care/ }).click();
  await expect(page.getByRole("heading", { level: 2, name: /^Your plan/ })).toBeFocused();
  await expect(rail(page).getByRole("button", { name: "Routine care" })).toHaveAttribute("aria-pressed", "true");
  // Driveway Wash is priced one-time only; quoted and unsourced services have no cadence yet.
  await expect(rail(page).getByRole("listitem")).toHaveText([/Pool Service/, /House Cleaning/, /Lawn Mowing/]);
  // Search looks across every service, whatever the starting point.
  await rail(page).getByRole("searchbox", { name: "Search all services" }).fill("driveway");
  await expect(rail(page).getByRole("listitem")).toHaveText([/Driveway Wash/]);
  await rail(page).getByRole("searchbox").fill("roof");
  await expect(rail(page).getByText("No service matches “roof”.")).toBeVisible();
});

test("the rail states price, quote or not available yet for each service", async ({ page }) => {
  await open(page, { width: 1280 });
  await page.getByRole("button", { name: /I know what I need/ }).click();
  const rows = rail(page).getByRole("listitem");
  await expect(rows.filter({ hasText: "Pool Service" })).toContainText("From $35.00 per week");
  await expect(rows.filter({ hasText: "Driveway Wash" })).toContainText("$125.00 one-time");
  await expect(rows.filter({ hasText: "House Cleaning" })).toContainText("Quote required");
  await expect(rows.filter({ hasText: "Lawn Mowing" })).toContainText("Not available yet");
  // A quote or unsourced service never shows a reference price.
  await expect(rows.filter({ hasText: "House Cleaning" })).not.toContainText("$");
  await expect(rows.filter({ hasText: "Lawn Mowing" })).not.toContainText("$");
});

test("the plan keeps prices and quotes apart, then checks each line against the ZIP", async ({ page }) => {
  await open(page, { width: 1280 });
  await buildScenario(page);
  await expect(plan(page).getByRole("heading", { name: /^Your plan\s*3 services$/ })).toBeVisible();
  await expect(line(page, "Pool Service")).toContainText("Available now");
  await expect(line(page, "Pool Service")).toContainText("from$35.00per week");
  await expect(line(page, "House Cleaning")).toContainText("Price confirmed before booking");
  await expect(line(page, "House Cleaning")).toContainText("Schedule agreed with your quote");
  await expect(plan(page).getByRole("heading", { level: 3 })).toHaveText(["Recurring care", "One-time jobs", "Quote or provider needed", /^Priced today/]);
  await expect(plan(page)).toContainText("Priced today, from published prices");
  await expect(plan(page)).toContainText("1 service needs a quote. No price is included for it.");

  await zip(page).fill("33904");
  await expect(line(page, "Pool Service")).toContainText("Available in 33904");
  await expect(line(page, "Driveway Wash")).toContainText("Available in 33904");
  await expect(line(page, "House Cleaning")).toContainText("Quote required");
  await expect(page.getByText("Checked for 33904.")).toBeVisible();
  const totals = plan(page).locator("dl");
  await expect(totals).toContainText("$125.00one-time");
  await expect(totals).toContainText("$35.00per week");

  // A cadence nobody offers at this ZIP is said plainly and leaves the priced totals.
  await line(page, "Pool Service").getByRole("button", { name: "Monthly" }).click();
  await expect(line(page, "Pool Service")).toContainText("Not available yet in your area");
  await expect(totals).not.toContainText("per month");
  await expect(plan(page)).toContainText("1 service isn’t available yet in your area.");

  await line(page, "Pool Service").getByRole("button", { name: "Remove Pool Service" }).click();
  await expect(page.getByRole("heading", { level: 2, name: /^Your plan/ })).toBeFocused();
  await expect(line(page, "Pool Service")).toHaveCount(0);
  await expect(rail(page).getByRole("button", { name: "Add Pool Service" })).toHaveAttribute("aria-pressed", "false");
  await expectAccessible(page);
});

test("a failed ZIP check is reported on its line and can be retried", async ({ page }) => {
  await open(page, { width: 1280, lawnFails: (attempt) => attempt === 1 });
  await page.getByRole("button", { name: /I know what I need/ }).click();
  await rail(page).getByRole("button", { name: "Add Lawn Mowing" }).click();
  await zip(page).fill("33904");
  await expect(line(page, "Lawn Mowing")).toContainText("We couldn’t check 33904 for this service.");
  await expect(plan(page)).toContainText("1 service is still being checked.");
  await line(page, "Lawn Mowing").getByRole("button", { name: "Check again" }).click();
  await expect(line(page, "Lawn Mowing")).toContainText("Not available yet in your area");
});

test("a signed-out visitor joins early access with the plan's services", async ({ page }) => {
  await open(page, { width: 1280 });
  await expect(page.getByRole("button", { name: "Join early access" })).toHaveCount(0);
  await buildScenario(page);
  await expect(plan(page)).toContainText("Booking opens by invitation. Your selected services come with you.");
  await plan(page).getByRole("button", { name: "Join early access" }).click();
  await expect(page).toHaveURL(/\/early-access\?service=pool-service&service=pressure-washing&service=house-cleaning$/);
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
  await expect(line(page, "Pool Service")).toContainText("Available in 33904");
  await expect(plan(page)).toContainText("Nothing is booked or charged yet.");
  await plan(page).getByRole("button", { name: "Continue to request" }).click();
  await expect(page).toHaveURL(/\/request$/);
  const draft = JSON.parse(await page.evaluate(() => window.localStorage.getItem("plan-builder-handoff") ?? "null"));
  expect(draft.selectedServiceIds).toEqual(["pool-service", "pressure-washing", "house-cleaning"]);
  expect(draft.frequencies).toEqual({ "pool-service": "weekly", "pressure-washing": "one-time", "house-cleaning": "one-time" });
  expect(draft.matchingZip).toBe("33904");
  expect(JSON.stringify(draft)).not.toContain("preferredContractorId");
});

test("the header and the homepage callout lead to the Plan Builder", async ({ page }) => {
  await open(page, { width: 1280 });
  const headerLink = page.getByRole("banner").getByRole("link", { name: "Plan Builder" });
  await expect(headerLink).toHaveAttribute("aria-current", "page");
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
  await expect(page.getByRole("heading", { level: 1, name: "Build your home service plan" })).toBeVisible();
});

test("the main menu on a small screen lists the Plan Builder", async ({ page }) => {
  await open(page, { width: 390 });
  await page.getByRole("button", { name: "Open main menu" }).click();
  await expect(page.getByRole("dialog").getByRole("link", { name: "Plan Builder" })).toHaveAttribute("href", "/plan-builder");
});

for (const width of [320, 390]) {
  test(`the plan reflows at ${width}px with the summary bar and 44px targets`, async ({ page }) => {
    await open(page, { width, height: 800 });
    await buildScenario(page);
    await zip(page).fill("33904");
    await expect(line(page, "House Cleaning")).toContainText("Quote required");
    const bar = page.getByRole("button", { name: "Join early access" });
    await expect(bar).toBeVisible();
    await expect(page.getByText("$125.00 one-time · $35.00 per week · 1 to quote")).toBeVisible();
    await expectNoHorizontalOverflow(page);
    for (const button of await page.getByRole("main").getByRole("button").all()) {
      if (!(await button.isVisible())) continue;
      const box = (await button.boundingBox())!;
      expect(box.height, await button.innerText()).toBeGreaterThanOrEqual(44);
    }
    // The sticky header covers whatever has scrolled under it; check the page from the top.
    await page.evaluate(() => window.scrollTo(0, 0));
    await expectAccessible(page);
  });
}
