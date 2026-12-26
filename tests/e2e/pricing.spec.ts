import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page, type Route } from "@playwright/test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

// TRACE-203 synthetic browser evidence for the /pricing explorer. The browser catalog read is
// answered from tests/fixtures/pricing-explorer-catalog.json: made-up prices, packages and
// providers. No production data, and nothing leaves the two local origins.
const app = "http://127.0.0.1:3103";
const supabase = "http://127.0.0.1:55831";
const tags = ["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"];
const widths = [320, 390, 768, 1024, 1440];
const fixture = JSON.parse(readFileSync(join(process.cwd(), "tests/fixtures/pricing-explorer-catalog.json"), "utf8")) as {
  categories: { id: string; name: string }[];
  services: { id: string; name: string; category_id: string }[];
  packages: { service_id: string }[]; tiers: unknown[]; listedProviders: { id: string }[];
};
/** What the fixture must read as, by the catalog rules the hook already applies. */
const expected = {
  fixed: ["house-cleaning", "deep-cleaning", "window-cleaning", "pool-service", "pest-control", "trash-can-cleaning"],
  quote: ["lawn-mowing", "ac-maintenance", "plumbing-repair", "handyman", "gutter-cleaning"],
  total: 30,
};
const catalogReads = ["/rest/v1/service_categories", "/rest/v1/services_catalog", "/rest/v1/vendor_packages", "/rest/v1/package_tiers", "/rest/v1/package_qualifying_questions", "/rest/v1/rpc/pricing_server_now", "/rest/v1/rpc/r0_public_providers"];

type Setup = { width?: number; height?: number; fail?: (path: string, attempt: number) => boolean; hold?: Promise<void>; services?: unknown[]; omit?: string[] };
type Opened = { backend: string[] };

async function open(page: Page, setup: Setup = {}): Promise<Opened> {
  const backend: string[] = [];
  const attempts = new Map<string, number>();
  await page.setViewportSize({ width: setup.width ?? 1440, height: setup.height ?? 900 });
  await page.route("**/*", async (route: Route) => {
    const url = new URL(route.request().url());
    if (url.origin === app) return url.pathname.startsWith("/api/") ? route.abort() : route.continue();
    if (url.origin !== supabase) return route.abort();
    const path = url.pathname;
    backend.push(path);
    const attempt = (attempts.get(path) ?? 0) + 1;
    attempts.set(path, attempt);
    if (path === "/rest/v1/vendor_packages") await setup.hold;
    if (setup.fail?.(path, attempt)) return route.fulfill({ status: 500, json: { message: "Synthetic outage" } });
    const services = (setup.services ?? fixture.services) as { id: string }[];
    if (path === "/rest/v1/service_categories") return route.fulfill({ json: fixture.categories });
    if (path === "/rest/v1/services_catalog") return route.fulfill({ json: services.filter((service) => !setup.omit?.includes(service.id)) });
    if (path === "/rest/v1/vendor_packages") return route.fulfill({ json: fixture.packages });
    if (path === "/rest/v1/package_tiers") return route.fulfill({ json: fixture.tiers });
    if (path === "/rest/v1/package_qualifying_questions") return route.fulfill({ json: [] });
    if (path === "/rest/v1/rpc/pricing_server_now") return route.fulfill({ json: "2026-12-25T12:00:00Z" });
    if (path === "/rest/v1/rpc/r0_public_providers") return route.fulfill({ json: fixture.listedProviders });
    return route.fulfill({ status: 404, json: { message: "Not part of the pricing page" } });
  });
  await page.goto("/pricing");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Know what your home services cost.");
  return { backend };
}

const main = (page: Page) => page.getByRole("main");
const explorer = (page: Page) => main(page).getByRole("region", { name: "Explore service pricing" });
const search = (page: Page) => explorer(page).getByRole("searchbox", { name: "Search services" });
const availability = (page: Page) => explorer(page).getByLabel("Pricing availability", { exact: true });
const rows = (page: Page) => explorer(page).locator("[data-pricing-row]");
const row = (page: Page, id: string) => explorer(page).locator(`[data-pricing-row="${id}"]`);
const rowIds = (page: Page) => rows(page).evaluateAll((items) => items.map((item) => item.getAttribute("data-pricing-row")));
const count = (page: Page) => explorer(page).locator("[data-result-count]");
const summary = (page: Page, state: "fixed" | "quote" | "sourcing") => explorer(page).locator(`[data-summary="${state}"]`);
const ready = (page: Page) => expect(count(page)).toHaveText("30 services");
const nameOf = (id: string) => fixture.services.find((service) => service.id === id)!.name;
const showAll = async (page: Page) => { while (await explorer(page).locator("[data-show-more]").count()) await explorer(page).locator("[data-show-more]").click(); };
const details = (page: Page, id: string) => row(page, id).getByRole("button", { name: `Details: ${nameOf(id)}` });
const dialog = (page: Page) => page.getByRole("dialog");

for (const width of widths) {
  test(`${width}px: axe, reflow, 44px targets, and search before the photo`, async ({ page }) => {
    await open(page, { width });
    await ready(page);
    expect((await new AxeBuilder({ page }).include("main").withTags(tags).analyze()).violations).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
    for (const control of await explorer(page).locator("button:visible, select:visible, input:visible, a:visible").all()) {
      expect((await control.boundingBox())!.height, await control.evaluate((element) => element.outerHTML.slice(0, 120))).toBeGreaterThanOrEqual(44);
    }
    for (const summaryRow of await main(page).locator("summary").all()) expect((await summaryRow.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    // No row or cell is clipped: every visible row fits its table.
    const table = (await explorer(page).getByRole("table").boundingBox())!;
    for (const item of await rows(page).all()) {
      const box = (await item.boundingBox())!;
      expect(box.x).toBeGreaterThanOrEqual(table.x - 1);
      expect(box.x + box.width).toBeLessThanOrEqual(table.x + table.width + 1);
    }
    const photo = page.locator("[data-pricing-hero-photo]");
    const fetched = await page.evaluate(() => performance.getEntriesByType("resource").some((entry) => entry.name.includes("/images/homeowners/landscape-lawn")));
    if (width >= 1024) {
      await expect(photo).toBeVisible();
      await expect(photo).toContainText("Representative image");
      await expect(photo.getByRole("img")).toHaveAttribute("alt", "A wide green lawn and paver driveway in front of a white single-story home with palm trees.");
      // The photo never pushes the explorer off the first screen.
      expect((await search(page).boundingBox())!.y).toBeLessThan(900);
    } else {
      await expect(photo).toBeHidden();
      expect(fetched).toBe(false);
    }
  });
}

test("the route keeps its title, one h1, the heading order and one closing action", async ({ page }) => {
  await open(page);
  await ready(page);
  await expect(page).toHaveTitle(/Mercurius/);
  const defaultTitle = await (await page.request.get("/faq")).text();
  expect(defaultTitle).toContain(`<title>${await page.title()}</title>`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
  await expect(main(page).getByRole("heading", { level: 2 })).toHaveText(["Explore service pricing", "What goes into your price?", "Pricing questions", "Ready to find the right service?"]);
  await expect(main(page).getByRole("list", { name: "How pricing works" }).getByRole("listitem")).toHaveText(["No hidden fees", "Quotes approved before work starts", "Scope agreed upfront"]);
  await expect(main(page).getByRole("region", { name: "What goes into your price?" }).getByRole("heading", { level: 3 })).toHaveText(["Size and condition", "How often you need service", "Scope and add-ons"]);
  await expect(explorer(page)).toContainText("Starting rates are not final quotes, and coverage is not confirmed for your specific address.");
  await expect(explorer(page)).toContainText("Lee County, Florida · Coverage varies by address");
  // The page no longer repeats the shared rates section or a second closing band.
  await expect(main(page).getByText("Real Vendor Rates")).toHaveCount(0);
  const closing = main(page).getByRole("region", { name: "Ready to find the right service?" });
  await expect(closing.getByRole("link")).toHaveText(["Join early access"]);
  await expect(closing.getByRole("link")).toHaveAttribute("href", "/early-access");
  await expect(page.getByRole("banner").getByRole("link", { name: "Join early access" })).toHaveAttribute("href", "/early-access");
  await expect(explorer(page).getByRole("link", { name: "Join early access" })).toHaveAttribute("href", "/early-access");
  // No booking or request entry point, and every link on the page resolves.
  await expect(page.locator('a[href^="/request"]')).toHaveCount(0);
  await expect(page.getByRole("link", { name: /book|request service/i })).toHaveCount(0);
  const hrefs = await page.locator("a[href^='/']").evaluateAll((links) => [...new Set(links.map((link) => link.getAttribute("href")!.split("#")[0]))]);
  // The server reads the same catalog as this page's browser read, so a service page it links to exists.
  await page.request.get("http://127.0.0.1:55831/__fixture/public-catalog?source=pricing");
  try {
    for (const href of hrefs) expect((await page.request.get(href)).status(), href).toBe(200);
  } finally {
    await page.request.get("http://127.0.0.1:55831/__fixture/public-catalog?source=default");
  }
});

test("totals reconcile with the catalog and each service reads as the catalog rules say", async ({ page }) => {
  const { backend } = await open(page);
  await ready(page);
  await expect(summary(page, "fixed")).toContainText("Live pricePublished starting rates6");
  await expect(summary(page, "quote")).toContainText("Quote availableScope and price confirmed first5");
  await expect(summary(page, "sourcing")).toContainText("Not available yetNo listed provider yet19");
  expect(expected.fixed.length + expected.quote.length + 19).toBe(expected.total);
  // Live prices first, then quotes, then not available, each in catalog order; twelve at a time.
  await expect(rows(page)).toHaveCount(12);
  expect(await rowIds(page)).toEqual([...expected.fixed, ...expected.quote, "lawn-fertilization"]);
  await expect(explorer(page).locator("[data-show-more]")).toHaveText("Show more services (18 remaining)");
  await showAll(page);
  await expect(rows(page)).toHaveCount(30);
  expect([...(await rowIds(page))].sort()).toEqual(fixture.services.map((service) => service.id).sort());
  for (const id of expected.fixed) await expect(row(page, id).locator("[data-availability]")).toHaveText("Live price");
  for (const id of expected.quote) await expect(row(page, id).locator("[data-availability]")).toHaveText("Quote available");
  await expect(explorer(page).locator('[data-pricing-row] [data-availability="sourcing"]')).toHaveCount(19);
  // The categories come from the catalog, with catalog totals.
  const categories = explorer(page).getByRole("navigation", { name: "Service categories" });
  await expect(categories.getByRole("button")).toHaveText(["All services30 services", "Lawn & Landscape5 services", "Cleaning6 services", "HVAC & Mechanical4 services", "Repairs & Trades5 services", "Outdoor & Exterior5 services", "Specialty5 services"]);
  // One catalog read, by the existing hook, and nothing else from the backend.
  expect([...new Set(backend)].sort()).toEqual([...catalogReads].sort());
  for (const path of catalogReads) expect(backend.filter((item) => item === path), path).toHaveLength(1);
});

test("every published cadence keeps its exact label, and nothing else gets a number", async ({ page }) => {
  await open(page);
  await ready(page);
  await showAll(page);
  const cells = (id: string) => row(page, id).getByRole("cell");
  const fixed: Record<string, [string, string]> = {
    "house-cleaning": ["From $150", "From $120/visit (weekly)"],
    "trash-can-cleaning": ["From $49.95", "From $19.95/month"],
    "pool-service": ["Not offered", "From $85/visit (every 2 weeks)"],
    "window-cleaning": ["From $140", "From $90/visit (every 2 months)"],
    "pest-control": ["Not offered", "From $110/visit (quarterly)"],
    "deep-cleaning": ["From $1,280", "Not offered"],
  };
  for (const [id, [oneTime, recurring]] of Object.entries(fixed)) {
    await expect(cells(id).nth(0), id).toContainText(oneTime);
    await expect(cells(id).nth(1), id).toContainText(recurring);
  }
  await expect(row(page, "handyman")).toContainText("Custom quoteScope and price confirmed before work begins");
  await expect(row(page, "locksmith")).toContainText("Not available yet in your areaJoin early access to show interest");
  // A package from a provider the public listing does not return is not a live price.
  await expect(row(page, "roof-inspection")).toContainText("Not available yet in your area");
  // Only the six fixed services show an amount; the catalog's reference numbers (999) never appear.
  const priced = await rows(page).evaluateAll((items) => items.filter((item) => /\$\s?\d/.test(item.textContent ?? "")).map((item) => item.getAttribute("data-pricing-row")));
  expect(priced.sort()).toEqual([...expected.fixed].sort());
  await expect(main(page)).not.toContainText("999");
  // "Streak-free" in a service description is fine; a price of nothing is not.
  await expect(main(page)).not.toContainText(/\$0\b|(^|[^-\w])free\b/i);
});

test("on a phone each rate carries its own label", async ({ page }) => {
  await open(page, { width: 390 });
  await ready(page);
  await expect(explorer(page).getByRole("columnheader").first()).not.toBeInViewport();
  const cells = row(page, "house-cleaning").getByRole("cell");
  await expect(cells.nth(0)).toHaveText("One-timeFrom $150");
  await expect(cells.nth(1)).toHaveText("RecurringFrom $120/visit (weekly)");
  await expect(row(page, "pool-service").getByRole("cell").nth(0)).toHaveText("One-timeNot offered");
  // The rows keep their table semantics when they stack.
  await expect(explorer(page).getByRole("table", { name: "30 services" })).toBeVisible();
  await expect(row(page, "house-cleaning").getByRole("rowheader")).toContainText("House Cleaning");
});

test("search finds services by part of a name, in any case, by category and by description", async ({ page }) => {
  await open(page);
  await ready(page);
  await search(page).fill("hOuSe cLe");
  await expect(count(page)).toHaveText("1 service matching “hOuSe cLe”");
  expect(await rowIds(page)).toEqual(["house-cleaning"]);
  await search(page).fill("repairs & trades");
  await expect(count(page)).toHaveText("5 services matching “repairs & trades”");
  await search(page).fill("streak-free");
  expect(await rowIds(page)).toEqual(["window-cleaning"]);
  await search(page).fill("zzz no such service");
  await expect(count(page)).toHaveText("0 services matching “zzz no such service”");
  await expect(rows(page)).toHaveCount(0);
  const none = explorer(page).locator('[data-pricing-state="no-results"]');
  await expect(none).toContainText("No services match your search and filters.");
  // The totals still describe the whole catalog.
  await expect(summary(page, "fixed")).toContainText("6");
  await none.getByRole("button", { name: "Clear filters" }).click();
  await ready(page);
  await expect(search(page)).toHaveValue("");
  await expect(search(page)).toBeFocused();
  // The result count is announced.
  await expect(count(page)).toHaveAttribute("role", "status");
});

test("each quick search finds its service, clearing filters that would hide it", async ({ page }) => {
  await open(page);
  await ready(page);
  const quick = explorer(page).getByRole("group", { name: "Quick searches" });
  await expect(quick.getByRole("button")).toHaveText(["House Cleaning", "Lawn Care", "Pool Service", "Handyman"]);
  for (const [name, id] of [["House Cleaning", "house-cleaning"], ["Lawn Care", "lawn-mowing"], ["Pool Service", "pool-service"], ["Handyman", "handyman"]]) {
    await availability(page).selectOption("sourcing");
    await explorer(page).locator('[data-category="specialty"]').click();
    await quick.getByRole("button", { name }).click();
    await expect(search(page)).toHaveValue(name);
    await expect(availability(page)).toHaveValue("all");
    await expect(explorer(page).locator('[data-category="all"]')).toHaveAttribute("aria-pressed", "true");
    // Every word must match, across name, category and description, so a shortcut can find a
    // neighbour too ("Lawn Care" also finds bed care in Lawn & Landscape). Its own service is there.
    expect(await rowIds(page), name).toContain(id);
  }
});

test("a featured service that leaves the catalog loses its shortcut", async ({ page }) => {
  await open(page, { omit: ["pool-service", "handyman"] });
  await expect(count(page)).toHaveText("28 services");
  await expect(explorer(page).getByRole("group", { name: "Quick searches" }).getByRole("button")).toHaveText(["House Cleaning", "Lawn Care"]);
});

test("the availability filter and the summary groups stay in step, and filters combine", async ({ page }) => {
  await open(page);
  await ready(page);
  await summary(page, "quote").click();
  await expect(summary(page, "quote")).toHaveAttribute("aria-pressed", "true");
  await expect(availability(page)).toHaveValue("quote");
  await expect(count(page)).toHaveText("5 services · quote available");
  expect(await rowIds(page)).toEqual(expected.quote);
  await availability(page).selectOption("fixed");
  await expect(summary(page, "fixed")).toHaveAttribute("aria-pressed", "true");
  await expect(summary(page, "quote")).toHaveAttribute("aria-pressed", "false");
  expect(await rowIds(page)).toEqual(expected.fixed);
  // With a category: Cleaning has three live prices.
  await explorer(page).locator('[data-category="cleaning"]').click();
  await expect(count(page)).toHaveText("3 services in Cleaning · live price");
  expect(await rowIds(page)).toEqual(["house-cleaning", "deep-cleaning", "window-cleaning"]);
  // And a search within both.
  await search(page).fill("deep");
  expect(await rowIds(page)).toEqual(["deep-cleaning"]);
  await search(page).fill("");
  // A combination with nothing in it says so, and the totals do not change.
  await availability(page).selectOption("sourcing");
  await explorer(page).locator('[data-category="hvac-mechanical"]').click();
  await expect(count(page)).toHaveText("2 services in HVAC & Mechanical · not available yet");
  await summary(page, "sourcing").click();
  await expect(availability(page)).toHaveValue("all");
  await expect(count(page)).toHaveText("4 services in HVAC & Mechanical");
  await expect(summary(page, "sourcing")).toContainText("19");
  await explorer(page).getByRole("button", { name: "Clear filters" }).click();
  await ready(page);
  await expect(explorer(page).getByRole("button", { name: "Clear filters" })).toHaveCount(0);
  // The four options, with the approved unavailable wording.
  await expect(availability(page).locator("option")).toHaveText(["All pricing options", "Live prices only", "Quote available", "Not available yet"]);
});

test("on a phone the category control is a labelled select over the same catalog", async ({ page }) => {
  await open(page, { width: 390 });
  await ready(page);
  await expect(explorer(page).getByRole("navigation", { name: "Service categories" })).toBeHidden();
  const category = explorer(page).getByLabel("Category", { exact: true });
  await expect(category.locator("option")).toHaveText(["All services (30)", "Lawn & Landscape (5)", "Cleaning (6)", "HVAC & Mechanical (4)", "Repairs & Trades (5)", "Outdoor & Exterior (5)", "Specialty (5)"]);
  await category.selectOption("outdoor-exterior");
  await expect(count(page)).toHaveText("5 services in Outdoor & Exterior");
  expect(await rowIds(page)).toEqual(["pool-service", "gutter-cleaning", "roof-inspection", "fence-repair", "exterior-painting"]);
});

test("sorting by name is alphabetical and Show more keeps the place by keyboard", async ({ page }) => {
  await open(page);
  await ready(page);
  await explorer(page).getByLabel("Sort services").selectOption("name");
  const names = await rows(page).getByRole("rowheader").locator("> span:first-child").allTextContents();
  expect(names).toEqual([...names].sort((left, right) => left.localeCompare(right, "en", { sensitivity: "base" })));
  expect(names[0]).toBe("AC Maintenance");
  const more = explorer(page).locator("[data-show-more]");
  await more.focus();
  await page.keyboard.press("Enter");
  await expect(rows(page)).toHaveCount(24);
  // Focus lands on the first service that was added.
  await expect(page.locator(":focus")).toHaveAttribute("aria-label", `Details: ${await rows(page).nth(12).getByRole("rowheader").locator("> span:first-child").evaluate((element) => (element.querySelector("a")?.firstChild ?? element).textContent)}`);
  await more.click();
  await expect(rows(page)).toHaveCount(30);
  await expect(more).toHaveCount(0);
  // Changing a filter starts again from the first page.
  await explorer(page).getByLabel("Sort services").selectOption("availability");
  await availability(page).selectOption("sourcing");
  await expect(rows(page)).toHaveCount(12);
  await expect(more).toHaveText("Show more services (7 remaining)");
});

for (const [state, id, body, href] of [
  ["fixed", "house-cleaning", "These are published starting rates from active provider packages, not a final quote.", "/early-access?service=house-cleaning"],
  ["quote", "handyman", "A provider confirms your scope and price before work begins. No amount is shown until then.", "/early-access?service=handyman"],
  ["sourcing", "locksmith", "No listed provider offers this service through Mercurius yet.", "/early-access?service=locksmith"],
] as const) {
  test(`details for a ${state} service: keyboard, focus, no request, and the early-access link`, async ({ page }) => {
    const { backend } = await open(page);
    await ready(page);
    await showAll(page);
    const requests: string[] = [];
    // Next.js may prefetch the route behind the dialog's one link; that is the app's own page
    // code, not data. Anything else counts.
    page.on("request", (request) => { if (!new URL(request.url()).searchParams.has("_rsc")) requests.push(`${request.method()} ${request.url()}`); });
    const readsBefore = backend.length;
    await details(page, id).focus();
    await page.keyboard.press("Enter");
    await expect(dialog(page)).toBeVisible();
    await expect(dialog(page)).toHaveAccessibleName(nameOf(id));
    await expect(dialog(page)).toContainText(body);
    await expect(dialog(page)).toContainText("Joining early access with this service selected does not create a request or a booking.");
    // Opening it navigates nowhere and asks the backend for nothing.
    await expect(page).toHaveURL(/\/pricing$/);
    expect(requests).toEqual([]);
    expect(backend.length).toBe(readsBefore);
    if (state === "fixed") {
      await expect(dialog(page).locator("dl")).toContainText("One-time rateFrom $150");
      await expect(dialog(page).locator("dl")).toContainText("Recurring rateFrom $120/visit (weekly)");
    } else {
      await expect(dialog(page)).toContainText(state === "quote" ? "Custom quote" : "Not available yet in your area");
      await expect(dialog(page)).not.toContainText("$");
    }
    // TRACE-205: a service with a reviewed page also links to it; nothing else is a link.
    const pageLink = dialog(page).getByRole("link", { name: `View service: ${nameOf(id)}`, exact: true });
    if (state === "sourcing") await expect(pageLink).toHaveCount(0);
    else await expect(pageLink).toHaveAttribute("href", `/services/${id}`);
    await expect(dialog(page).getByRole("link")).toHaveCount(state === "sourcing" ? 1 : 2);
    const link = dialog(page).getByRole("link", { name: /^Join early access/ });
    await expect(link).toHaveText("Join early access");
    await expect(link).toHaveAccessibleName(`Join early access: ${nameOf(id)}`);
    await expect(link).toHaveAttribute("href", href);
    await expect(dialog(page).getByRole("button", { name: /book|request/i })).toHaveCount(0);
    expect((await new AxeBuilder({ page }).include("[role=dialog]").withTags(tags).analyze()).violations).toEqual([]);
    // Focus stays inside, Escape closes, and focus returns to the row's button.
    for (let step = 0; step < 6; step += 1) {
      await page.keyboard.press("Tab");
      // The dialog sends focus back to its first control on the next frame when Tab passes the last.
      await expect.poll(() => page.evaluate(() => Boolean(document.activeElement?.closest("[role=dialog]")))).toBe(true);
    }
    await page.keyboard.press("Escape");
    await expect(dialog(page)).toHaveCount(0);
    await expect(details(page, id)).toBeFocused();
    // "Keep exploring" closes it too, and the link really preselects the service.
    await details(page, id).click();
    await dialog(page).getByRole("button", { name: "Keep exploring" }).click();
    await expect(dialog(page)).toHaveCount(0);
    await details(page, id).click();
    await dialog(page).getByRole("link", { name: /^Join early access/ }).click();
    await expect(page).toHaveURL(new RegExp(`/early-access\\?service=${id}$`));
  });
}

for (const width of [320, 1440]) {
  test(`${width}px: the details dialog fits the screen`, async ({ page }) => {
    await open(page, { width, height: 700 });
    await ready(page);
    await details(page, "house-cleaning").click();
    const box = (await dialog(page).boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(width);
    expect(box.y).toBeGreaterThanOrEqual(0);
    expect(box.y + box.height).toBeLessThanOrEqual(700);
    for (const control of await dialog(page).locator("a, button").all()) expect((await control.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  });
}

test("while the catalog loads there are no counts, rates or availability", async ({ page }) => {
  let release = () => {};
  const hold = new Promise<void>((resolve) => { release = resolve; });
  await open(page, { hold });
  const loading = explorer(page).locator('[data-pricing-state="loading"]');
  await expect(loading).toHaveText("Checking current pricing and availability…");
  await expect(loading).toHaveAttribute("role", "status");
  await expect(rows(page)).toHaveCount(0);
  await expect(explorer(page).locator("[data-summary]")).toHaveCount(0);
  await expect(explorer(page)).not.toContainText(/Not available yet|Live price|\$\d|\b0\b/);
  release();
  await ready(page);
});

for (const failing of ["/rest/v1/vendor_packages", "/rest/v1/package_tiers", "/rest/v1/services_catalog", "/rest/v1/rpc/r0_public_providers", "/rest/v1/rpc/pricing_server_now"]) {
  test(`a failed read of ${failing.split("/").pop()} is an error with a retry, never "not available"`, async ({ page }) => {
    await open(page, { fail: (path, attempt) => path === failing && attempt === 1 });
    const error = explorer(page).getByRole("alert");
    await expect(error).toContainText("We couldn’t load current pricing and availability.");
    await expect(error).toContainText("Nothing is shown until it loads");
    // Nothing partial: no row, total, rate or availability claim.
    await expect(rows(page)).toHaveCount(0);
    await expect(explorer(page).locator("[data-summary]")).toHaveCount(0);
    await expect(search(page)).toHaveCount(0);
    await expect(explorer(page)).not.toContainText(/Not available yet|Live price|Quote available|\$\d|\b\d+ services?\b/);
    await expect(error.getByRole("link", { name: "Join early access" })).toHaveAttribute("href", "/early-access");
    expect((await new AxeBuilder({ page }).include("main").withTags(tags).analyze()).violations).toEqual([]);
    // Retry by keyboard brings the current catalog.
    await error.getByRole("button", { name: "Try again" }).focus();
    await page.keyboard.press("Enter");
    await ready(page);
    await expect(explorer(page).getByRole("alert")).toHaveCount(0);
    await expect(summary(page, "fixed")).toContainText("6");
  });
}

test("a retry that fails again stays an error", async ({ page }) => {
  await open(page, { width: 390, fail: (path, attempt) => path === "/rest/v1/vendor_packages" && attempt <= 2 });
  const retry = explorer(page).getByRole("alert").getByRole("button", { name: "Try again" });
  expect((await retry.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await retry.click();
  await expect(explorer(page).getByRole("alert")).toContainText("We couldn’t load current pricing and availability.");
  await expect(rows(page)).toHaveCount(0);
  await explorer(page).getByRole("alert").getByRole("button", { name: "Try again" }).click();
  await ready(page);
});

test("a catalog that loads with no services says so, and is not the built-in list", async ({ page }) => {
  await open(page, { services: [] });
  const empty = explorer(page).locator('[data-pricing-state="empty"]');
  await expect(empty).toContainText("No services are listed right now.");
  await expect(empty.getByRole("link", { name: "Join early access" })).toHaveAttribute("href", "/early-access");
  await expect(explorer(page).getByRole("alert")).toHaveCount(0);
  await expect(rows(page)).toHaveCount(0);
  await expect(explorer(page).locator("[data-summary]")).toHaveCount(0);
  await expect(explorer(page)).not.toContainText(/Not available yet|\$\d/);
});

test("keyboard order runs search, filters, shortcuts, totals, categories, then the rows", async ({ page }) => {
  await open(page);
  await ready(page);
  await search(page).focus();
  const order: string[] = [];
  for (let step = 0; step < 21; step += 1) {
    await page.keyboard.press("Tab");
    order.push(await page.evaluate(() => {
      const element = document.activeElement as HTMLElement;
      return element.getAttribute("aria-label") ?? element.getAttribute("data-summary") ?? element.getAttribute("data-category") ?? element.getAttribute("data-quick-search") ?? (element.tagName === "SELECT" ? "SELECT" : element.textContent!.trim());
    }));
  }
  expect(order).toEqual([
    "SELECT", "house-cleaning", "lawn-mowing", "pool-service", "handyman", "fixed", "quote", "sourcing",
    "all", "lawn-landscape", "cleaning", "hvac-mechanical", "repairs-trades", "outdoor-exterior", "specialty", "Join early access", "SELECT",
    // TRACE-205: a service with a reviewed page links to it from its name and each rate, before Details.
    "House Cleaning: view service", "View service: House Cleaning, one-time From $150", "View service: House Cleaning, recurring From $120/visit (weekly)", "Details: House Cleaning",
  ]);
  // Every stop shows focus.
  await expect(page.locator(":focus")).toHaveCSS("box-shadow", /rgb/);
});

for (const width of [390, 1440]) {
  test(`${width}px: the catalog loads without shifting what is above it`, async ({ page }) => {
    await open(page, { width });
    await ready(page);
    const hero = (await main(page).getByRole("region", { name: "Know what your home services cost." }).boundingBox())!;
    const title = (await explorer(page).getByRole("heading", { level: 2 }).boundingBox())!;
    expect(hero.y + hero.height).toBeLessThanOrEqual(title.y);
    // Search is on the first screen on desktop, and within one short scroll on a phone.
    expect((await search(page).boundingBox())!.y).toBeLessThan(width === 390 ? 760 : page.viewportSize()!.height);
  });
}
