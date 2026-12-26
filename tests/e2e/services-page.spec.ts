import { test, expect, type Page, type Route } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { syntheticSession } from "../fixtures/browser-session";

// TRACE-161, TRACE-198 synthetic browser evidence for the /services redesign and its category directory. The page's server read gets the
// synthetic catalog from tests/fixtures/portal-server.mjs; the browser catalog read (names,
// packages, tiers, listing) is mocked here. No production data.
const app = "http://127.0.0.1:3103";
const supabase = "http://127.0.0.1:55831";
const tags = ["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"];
const fixture = JSON.parse(readFileSync(join(process.cwd(), "tests/fixtures/services-public-catalog.json"), "utf8")) as {
  categories: { id: string; name: string }[];
  services: { id: string; name: string; category_id: string; icon: string; descriptor: string }[];
};
const provider = "00000000-0000-4000-8000-0000000000a1";
// The browser read sees the same catalog with reference fields, a fixed-price pool package and a
// quote-only handyman package from one listed provider.
const services = fixture.services.map((service) => ({
  ...service, tags: [], is_popular: false, weekly_price: null, monthly_price: 0, one_time_price: 0,
  default_frequency: service.id === "pool-service" ? "weekly" : "one-time", available_frequencies: ["one-time"],
}));
const contractor = { id: provider, name: "Synthetic Pools", logo_url: null, marketing_enabled: false, is_active: true };
const packages = [
  { id: "00000000-0000-4000-8000-0000000000b1", contractor_id: provider, service_id: "pool-service", name: "Weekly pool care", description: null,
    default_frequency: "weekly", pricing_mode: "fixed", deposit_amount: null, is_active: true, needs_review: false, contractors: contractor },
  { id: "00000000-0000-4000-8000-0000000000b2", contractor_id: provider, service_id: "handyman", name: "Handyman visit", description: null,
    default_frequency: "one-time", pricing_mode: "custom_quote", deposit_amount: null, is_active: true, needs_review: false, contractors: contractor },
];
const tiers = [{ id: "00000000-0000-4000-8000-0000000000c1", package_id: packages[0].id, name: "Standard", price: 140, frequency: "weekly", includes: ["Skim and brush"] }];

type Setup = { width: number; height?: number; path?: string; packagesFail?: (attempt: number) => boolean;
  /** Holds the pricing read until this settles. */
  holdPackages?: Promise<void>;
  /** TRACE-171: a signed-in homeowner whose invitation covers these services; "fail" is an outage of the admission read. */
  invitedFor?: string[] | "fail" };

async function open(page: Page, setup: Setup) {
  let packageReads = 0;
  await page.setViewportSize({ width: setup.width, height: setup.height ?? 900 });
  if (setup.invitedFor) await syntheticSession(page.context(), "homeowner");
  await page.route("**/*", async (route: Route) => {
    const url = new URL(route.request().url());
    if (url.origin === app) return url.pathname.startsWith("/api/") ? route.abort() : route.continue();
    if (url.origin !== supabase) return route.abort();
    if (url.pathname === "/rest/v1/rpc/r0_my_trial_access" && setup.invitedFor) {
      return setup.invitedFor === "fail"
        ? route.fulfill({ status: 500, json: { message: "Synthetic outage" } })
        : route.fulfill({ json: { homeowner: true, cells: setup.invitedFor.map((service_id) => ({ zip_code: "33904", service_id, service_name: service_id, state: "active", changed_at: null })) } });
    }
    if (url.pathname === "/rest/v1/service_categories") return route.fulfill({ json: fixture.categories });
    if (url.pathname === "/rest/v1/services_catalog") return route.fulfill({ json: services });
    if (url.pathname === "/rest/v1/vendor_packages") {
      packageReads += 1;
      await setup.holdPackages;
      if (setup.packagesFail?.(packageReads)) return route.fulfill({ status: 500, json: { message: "Synthetic outage" } });
      return route.fulfill({ json: packages });
    }
    if (url.pathname === "/rest/v1/package_tiers") return route.fulfill({ json: tiers });
    if (url.pathname === "/rest/v1/package_qualifying_questions") return route.fulfill({ json: [] });
    if (url.pathname === "/rest/v1/rpc/pricing_server_now") return route.fulfill({ json: "2026-11-24T12:00:00Z" });
    if (url.pathname === "/rest/v1/rpc/r0_public_providers") return route.fulfill({ json: [{ id: provider }] });
    return route.continue();
  });
  await page.goto(setup.path ?? "/services");
  await expect(page.getByRole("heading", { level: 1, name: "Explore home services in Lee County" })).toBeVisible();
  // The heading is in the server's HTML, so it shows before the page is interactive. A step taken in
  // that gap is not what a test here means to exercise, and one of them fails: an address fragment
  // set after the framework has read the address but before the catalog mounts is erased when the
  // framework restores the address it read, so the catalog opens the directory instead. The catalog
  // says when it is interactive.
  await expect(page.locator("[data-services-catalog]")).toHaveAttribute("data-services-catalog", "ready");
}

const catalog = (page: Page) => page.getByRole("region", { name: "All home services" });
const row = (page: Page, id: string) => page.locator(`[data-service-row="${id}"]`);
const featured = ["lawn-mowing", "house-cleaning", "pool-service", "handyman"] as const;
// TRACE-207: every reviewed service page this fixture catalog holds (the featured four, then Wave 2).
const reviewedIds = ["lawn-mowing", "house-cleaning", "pool-service", "handyman", "deep-cleaning", "window-cleaning", "move-in-cleaning", "gutter-cleaning"].filter((id) => fixture.services.some((service) => service.id === id));
const nameOf = (id: string) => fixture.services.find((service) => service.id === id)!.name;
const card = (page: Page, id: string) => page.getByRole("link", { name: new RegExp(`^${nameOf(id)}\\s*,\\s*view service$`) });
const panel = (page: Page, name: string) => page.locator("[data-category-panel]").filter({ has: page.getByRole("heading", { name, exact: true }) });
const switcher = (page: Page) => page.getByRole("navigation", { name: "Service categories" });
const categoryTitle = (page: Page, name: string) => catalog(page).getByRole("heading", { level: 3, name, exact: true });
const visibleRows = (page: Page) => page.locator("[data-service-row]").filter({ visible: true });

/** Only this category's list shows, with the way back and the switcher marking it. */
async function expectCategoryOpen(page: Page, name: string, count: number) {
  await expect(page.locator("[data-catalog-directory]")).toBeHidden();
  await expect(categoryTitle(page, name)).toBeVisible();
  await expect(visibleRows(page)).toHaveCount(count);
  await expect(switcher(page).getByRole("link", { name: "All categories" })).toBeVisible();
  await expect(switcher(page).locator("[aria-current]")).toHaveText(name);
}

async function expectDirectory(page: Page) {
  await expect(page.locator("[data-category-panel]").filter({ visible: true })).toHaveCount(5);
  await expect(visibleRows(page)).toHaveCount(0);
  await expect(switcher(page)).toBeHidden();
}

/** Below the sticky header by a clear margin. */
async function expectClearOfHeader(page: Page, target: ReturnType<Page["locator"]>) {
  await expect(target).toBeInViewport();
  await expect.poll(async () => {
    const header = (await page.getByRole("banner").boundingBox())!;
    return (await target.boundingBox())!.y - (header.y + header.height);
  }).toBeGreaterThanOrEqual(8);
}

/** The row is focused, in view and clear of the sticky header. */
async function expectRevealed(page: Page, id: string) {
  await expect(page).toHaveURL(new RegExp(`/services#service-${id}$`));
  await expect(row(page, id)).toBeFocused();
  await expectClearOfHeader(page, row(page, id));
}

/** Goes to a row by its own address, as a link from another page or a shared link does. */
async function jumpToRow(page: Page, id: string) {
  await page.evaluate((hash) => { if (window.location.hash === hash) window.location.hash = ""; window.location.hash = hash; }, `#service-${id}`);
}

/** Moves keyboard focus to the element with Tab (or Shift+Tab), as a keyboard user would. */
async function tabTo(page: Page, target: ReturnType<Page["locator"]>, key: "Tab" | "Shift+Tab" = "Tab") {
  for (let presses = 0; presses < 80 && !(await target.evaluate((element) => element === document.activeElement)); presses += 1) {
    await page.keyboard.press(key);
  }
  await expect(target).toBeFocused();
}

const escaped = (value: string) => value.replaceAll("&", "&amp;");
/** The opening tag of the first <a> carrying this attribute, whatever the attribute order. */
const anchor = (html: string, attribute: string) => html.match(new RegExp(`<a\\s[^>]*${attribute}[^>]*>`))?.[0] ?? "";

async function expectAccessible(page: Page) {
  expect((await new AxeBuilder({ page }).withTags(tags).analyze()).violations).toEqual([]);
}

async function expectNoHorizontalOverflow(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
}

async function layoutShift(page: Page) {
  return page.evaluate(() => new Promise<number>((resolve) => {
    let total = 0;
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries() as (PerformanceEntry & { value: number; hadRecentInput: boolean })[]) {
        if (!entry.hadRecentInput) total += entry.value;
      }
    }).observe({ type: "layout-shift", buffered: true });
    setTimeout(() => resolve(total), 750);
  }));
}

async function expectAllPhotosLoaded(page: Page) {
  await page.locator("img").evaluateAll((images) => Promise.all(images.map((image) => {
    (image as HTMLImageElement).loading = "eager";
    return (image as HTMLImageElement).decode().catch(() => undefined);
  })));
  const broken = await page.locator("main img").evaluateAll((images) => images
    .filter((image) => !(image as HTMLImageElement).complete || (image as HTMLImageElement).naturalWidth === 0)
    .map((image) => (image as HTMLImageElement).currentSrc));
  expect(broken).toEqual([]);
}

test.describe("initial HTML", () => {
  test("carries one H1, the metadata, the featured links and the server catalog", async ({ request }) => {
    const response = await request.get("/services");
    expect(response.status()).toBe(200);
    const html = await response.text();
    expect(html.match(/<h1[\s>]/g)).toHaveLength(1);
    expect(html).toContain("<title>Home services in Lee County | Mercurius Marketplace</title>");
    expect(html).toContain('name="description" content="Browse local home services in Lee County, Florida, and see package pricing where available. Booking opens by invitation."');
    expect(html).not.toMatch(/rel="canonical"/);
    for (const heading of ["Featured services", "All home services", "Want to know when booking opens?"]) expect(html).toContain(heading);
    // TRACE-205: each featured card is a plain link to that service's own page, and its catalog
    // row's name links there too, so both work before scripts run.
    for (const id of featured) {
      expect(anchor(html, `data-featured-service="${id}"`)).toContain(`href="/services/${id}"`);
      expect(anchor(html, `data-service-page-link="${id}"`)).toContain(`href="/services/${id}"`);
    }
    expect(html.match(/data-service-page-link=/g)).toHaveLength(reviewedIds.length);
    // Every catalog service's row (with its stable anchor), name, description and link is in the
    // HTML before any script runs.
    for (const service of fixture.services) {
      expect(html).toMatch(new RegExp(`<li[^>]*id="service-${service.id}"[^>]*data-service-row="${service.id}"`));
      expect(html).toContain(`href="/early-access?service=${service.id}"`);
      expect(html).toContain(escaped(service.name));
      if (service.descriptor) expect(html).toContain(escaped(service.descriptor));
    }
    // Every category has a panel link to its own section, and nothing is server-rendered as hidden.
    for (const { id, name } of fixture.categories) {
      expect(html).toContain(`href="#category-${id}"`);
      expect(html).toMatch(new RegExp(`<section[^>]*id="category-${id}"`));
      expect(html).toContain(escaped(name));
    }
    expect(html.slice(html.indexOf("data-services-catalog"), html.indexOf("Want to know when booking opens?"))).not.toContain(' hidden=""');
    expect(html).toContain("Representative photos");
    expect(html).not.toMatch(/href="\/request/);
  });

  test("works without scripts: panels, featured cards and shared links open the right list", async ({ browser }) => {
    const context = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 1440, height: 900 }, baseURL: app });
    const page = await context.newPage();
    await page.goto("/services");
    await expectDirectory(page);
    await page.getByRole("link", { name: "Browse cleaning services" }).click();
    await expect(visibleRows(page)).toHaveCount(2);
    await expectClearOfHeader(page, categoryTitle(page, "Cleaning"));
    await switcher(page).getByRole("link", { name: "All categories" }).click();
    await expectDirectory(page);
    await page.goto("/services#service-pool-service");
    await expect(visibleRows(page)).toHaveCount(1);
    await expectClearOfHeader(page, row(page, "pool-service"));
    await page.goto("/services#service-handyman");
    await expectClearOfHeader(page, row(page, "handyman"));
    await context.close();
  });
});

for (const viewport of [{ name: "desktop", width: 1440, height: 900 }, { name: "phone", width: 390, height: 844 }]) {
  test.describe(`${viewport.name} ${viewport.width}px`, () => {
    test("the hero, featured cards and catalog render without shift or overflow, and pass axe", async ({ page }) => {
      await open(page, viewport);
      const join = page.getByRole("main").getByRole("link", { name: "Join early access" }).first();
      const browse = page.getByRole("link", { name: "Browse all services" });
      await expect(join).toHaveAttribute("href", "/early-access");
      await expect(browse).toHaveAttribute("href", "#all-services");
      // Both actions and the featured heading are on the first screen.
      for (const target of [join, browse, page.getByRole("heading", { name: "Featured services" })]) {
        const box = (await target.boundingBox())!;
        expect(box.y + Math.min(box.height, 40)).toBeLessThanOrEqual(viewport.height);
      }
      const cards = page.locator("[data-featured-service]");
      await expect(cards).toHaveCount(4);
      const boxes = await Promise.all([0, 1, 2, 3].map(async (index) => (await cards.nth(index).boundingBox())!));
      const columns = new Set(boxes.map((box) => Math.round(box.x))).size;
      expect(columns).toBe(viewport.width >= 1024 ? 4 : 2);
      // Equal card widths and equal 3:2 photo boxes.
      expect(new Set(boxes.map((box) => Math.round(box.width))).size).toBe(1);
      for (const image of await page.locator("[data-featured-service] img").all()) {
        await expect(image).toHaveAttribute("alt", "");
        const box = (await image.boundingBox())!;
        expect(Math.abs(box.width / box.height - 1.5)).toBeLessThan(0.02);
      }
      await expect(catalog(page).getByText("Showing 6 services in 5 categories · 2 with live provider coverage")).toBeVisible();
      await expectDirectory(page);
      const panels = page.locator("[data-category-panel]");
      expect(await panels.getByRole("heading").allTextContents()).toEqual(fixture.categories.map(({ name }) => name));
      const panelBoxes = await Promise.all([0, 1, 2, 3, 4].map(async (index) => (await panels.nth(index).boundingBox())!));
      expect(new Set(panelBoxes.map((box) => Math.round(box.x))).size).toBe(viewport.width >= 1024 ? 3 : 1);
      await expect(panel(page, "Cleaning")).toContainText("2 services");
      await expect(panel(page, "Cleaning").getByRole("listitem")).toHaveText(["House Cleaning", "Window Cleaning"]);
      for (const one of await panels.all()) {
        await expect(one.getByRole("link")).toHaveCount(1);
        await expect(one.locator("img")).toHaveAttribute("alt", "");
      }
      // One closing action, and its photo is decorative.
      const closing = page.getByRole("region", { name: "Want to know when booking opens?" });
      await expect(closing.getByRole("link")).toHaveCount(1);
      await expect(closing.locator("img")).toHaveAttribute("alt", "");
      expect(await layoutShift(page)).toBeLessThan(0.05);
      await expectAllPhotosLoaded(page);
      await expectNoHorizontalOverflow(page);
      await expectAccessible(page);
    });

    test("a homeowner jumps to the directory, opens a category and switches between them", async ({ page }) => {
      await open(page, viewport);
      await page.getByRole("link", { name: "Browse all services" }).click();
      await expect(page).toHaveURL(/\/services#all-services$/);
      const heading = page.getByRole("heading", { level: 2, name: "All home services" });
      await expect(heading).toBeInViewport();
      // The heading clears the sticky header.
      await expect.poll(async () => {
        const header = (await page.getByRole("banner").boundingBox())!;
        return (await heading.boundingBox())!.y - (header.y + header.height);
      }).toBeGreaterThanOrEqual(8);
      await expect(heading).toBeFocused();
      // The next Tab is the first category panel.
      await page.keyboard.press("Tab");
      await expect(page.getByRole("link", { name: "Browse lawn & landscape services" })).toBeFocused();

      await page.getByRole("link", { name: "Browse outdoor & exterior services" }).click();
      await expect(page).toHaveURL(/\/services#category-outdoor-exterior$/);
      await expectCategoryOpen(page, "Outdoor & Exterior", 1);
      await expect(categoryTitle(page, "Outdoor & Exterior")).toBeFocused();
      await expectClearOfHeader(page, switcher(page));
      await expect(catalog(page).getByText("1 service · 1 with live provider coverage").filter({ visible: true })).toHaveCount(1);
      await expect(row(page, "pool-service")).toContainText("Package pricing from $140/weekly visit");
      await expectNoHorizontalOverflow(page);
      await expectAccessible(page);

      await switcher(page).getByRole("link", { name: "Repairs & Trades" }).click();
      await expectCategoryOpen(page, "Repairs & Trades", 1);
      await expect(row(page, "handyman")).toContainText("Quote available");
      await switcher(page).getByRole("link", { name: "Lawn & Landscape" }).click();
      await expectCategoryOpen(page, "Lawn & Landscape", 2);
      await expect(row(page, "lawn-mowing")).toContainText("Not available yet in your area");
      // Two columns on a wide screen, one on a phone.
      const [first, second] = await Promise.all(["lawn-mowing", "irrigation-maintenance"].map(async (id) => (await row(page, id).boundingBox())!));
      expect(first.y === second.y).toBe(viewport.width >= 1024);

      await switcher(page).getByRole("link", { name: "Specialty" }).click();
      await expect(switcher(page).getByRole("link", { name: "Specialty" })).toBeInViewport({ ratio: 1 });
      await expect(catalog(page).getByText("No services are listed in this category yet.")).toBeVisible();
      await catalog(page).getByRole("link", { name: "Show all categories" }).click();
      await expectDirectory(page);
      await expect(heading).toBeFocused();
      await expectClearOfHeader(page, heading);
      await expectNoHorizontalOverflow(page);
    });

    test("Back and Forward move between the directory, a category and a service", async ({ page }) => {
      await open(page, viewport);
      await page.getByRole("link", { name: "Browse repairs & trades services" }).click();
      await expectCategoryOpen(page, "Repairs & Trades", 1);
      await switcher(page).getByRole("link", { name: "Cleaning" }).click();
      await expectCategoryOpen(page, "Cleaning", 2);
      await page.goBack();
      await expectCategoryOpen(page, "Repairs & Trades", 1);
      await expect(categoryTitle(page, "Repairs & Trades")).toBeFocused();
      // Back to the directory returns to the panel that was opened.
      await page.goBack();
      await expect(page).toHaveURL(/\/services$/);
      await expectDirectory(page);
      await expect(page.getByRole("link", { name: "Browse repairs & trades services" })).toBeFocused();
      await expectClearOfHeader(page, panel(page, "Repairs & Trades"));
      await page.goForward();
      await expectCategoryOpen(page, "Repairs & Trades", 1);
    });

    test("Back from early access returns to the service it was opened from", async ({ page }) => {
      await open(page, viewport);
      await page.getByRole("link", { name: "Browse all services" }).click();
      await page.getByRole("link", { name: "Browse cleaning services" }).click();
      await row(page, "window-cleaning").getByRole("link", { name: "Join early access for Window Cleaning" }).click();
      await expect(page).toHaveURL(/\/early-access\?service=window-cleaning$/, { timeout: 15_000 });
      await expect(page.getByRole("checkbox", { name: "Window Cleaning" })).toBeChecked();
      await page.goBack();
      await expectRevealed(page, "window-cleaning");
      await expectCategoryOpen(page, "Cleaning", 2);
      await page.goBack();
      await expect(page).toHaveURL(/#all-services$/);
      await expectDirectory(page);
    });

    test("the skip link leaves an open category alone", async ({ page }) => {
      await open(page, { ...viewport, path: "/services#category-cleaning" });
      await expectCategoryOpen(page, "Cleaning", 2);
      await page.getByRole("link", { name: "Skip to main content" }).focus();
      await page.keyboard.press("Enter");
      await expect(page).toHaveURL(/#main-content$/);
      await expectCategoryOpen(page, "Cleaning", 2);
    });

    test("each featured card links to its service page, and each row is still reached by its own address", async ({ page }) => {
      await open(page, viewport);
      for (const id of featured) {
        await page.evaluate(() => window.scrollTo(0, 0));
        await expect(card(page, id)).toHaveAttribute("href", `/services/${id}`);
                await jumpToRow(page, id);
        await expectRevealed(page, id);
        // TRACE-205: the row's name leads to the service page.
        await expect(row(page, id).getByRole("link", { name: `${nameOf(id)}: view service`, exact: true })).toHaveAttribute("href", `/services/${id}`);
        // The row keeps its own early-access action for that service.
        await expect(row(page, id).getByRole("link", { name: `Join early access for ${nameOf(id)}`, exact: true }))
          .toHaveAttribute("href", `/early-access?service=${id}`);
      }
      await expectCategoryOpen(page, "Repairs & Trades", 1);
      // The same card again, after another category has hidden its row.
      await switcher(page).getByRole("link", { name: "Lawn & Landscape" }).click();
      await expect(row(page, "handyman")).toBeHidden();
      await page.evaluate(() => window.scrollTo(0, 0));
      await jumpToRow(page, "handyman");
      await expectRevealed(page, "handyman");
      await expectCategoryOpen(page, "Repairs & Trades", 1);
      await expectNoHorizontalOverflow(page);
      // A service without a reviewed page has no such link.
      await expect(page.locator("[data-service-page-link]")).toHaveCount(reviewedIds.length);
      // The card opens the service page.
      await page.evaluate(() => window.scrollTo(0, 0));
      await card(page, "handyman").click();
      await expect(page).toHaveURL(/\/services\/handyman$/, { timeout: 15_000 });
      await expect(page.getByRole("heading", { level: 1 })).toContainText("Get those home projects");
    });

    test("by keyboard, Pool Service reaches its row from another open category, and its action opens early access with it selected", async ({ page }) => {
      await open(page, viewport);
      // A category that hides Pool Service.
      const cleaning = page.getByRole("link", { name: "Browse cleaning services" });
      await tabTo(page, cleaning);
      expect(await cleaning.evaluate((element) => getComputedStyle(element, "::after").boxShadow)).not.toBe("none");
      await page.keyboard.press("Enter");
      await expectCategoryOpen(page, "Cleaning", 2);
      await expect(categoryTitle(page, "Cleaning")).toBeFocused();
      expect(await categoryTitle(page, "Cleaning").evaluate((element) => getComputedStyle(element).boxShadow)).not.toBe("none");

      // The featured card shows keyboard focus; the row is reached by its own address.
      await tabTo(page, card(page, "pool-service"), "Shift+Tab");
      expect(await card(page, "pool-service").evaluate((element) => getComputedStyle(element).boxShadow)).not.toBe("none");
      await jumpToRow(page, "pool-service");
      await expectRevealed(page, "pool-service");
      await expectCategoryOpen(page, "Outdoor & Exterior", 1);
      // A visible focus indicator on the row.
      expect(await row(page, "pool-service").evaluate((element) => getComputedStyle(element).boxShadow)).not.toBe("none");
      await expectAccessible(page);

      // The next Tab is the row's link to its service page (TRACE-205), then the row's own action.
      await page.keyboard.press("Tab");
      await expect(row(page, "pool-service").getByRole("link", { name: "Pool Service: view service", exact: true })).toBeFocused();
      await page.keyboard.press("Tab");
      const action = row(page, "pool-service").getByRole("link", { name: "Join early access for Pool Service", exact: true });
      await expect(action).toBeFocused();
      await page.keyboard.press("Enter");
      // The client navigation renders the early-access page on the server first.
      await expect(page).toHaveURL(/\/early-access\?service=pool-service$/, { timeout: 15_000 });
      await expect(page.getByRole("checkbox", { name: "Pool Service" })).toBeChecked();
    });

    test("a homeowner joins early access from the hero", async ({ page }) => {
      await open(page, viewport);
      await page.getByRole("main").getByRole("link", { name: "Join early access" }).first().click();
      await expect(page).toHaveURL(/\/early-access$/);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    });
  });
}

test("a shared link to a catalog row opens with that row in view and focused", async ({ page }) => {
  await open(page, { width: 390, height: 844, path: "/services#service-house-cleaning" });
  await expectRevealed(page, "house-cleaning");
  await expectCategoryOpen(page, "Cleaning", 2);
  // Out to the directory, then back to the row through the browser history.
  await page.getByRole("link", { name: "Browse all services" }).click();
  await expect(page).toHaveURL(/\/services#all-services$/);
  await expectDirectory(page);
  await page.goBack();
  await expectRevealed(page, "house-cleaning");
});

test("a linked service stays put when pricing arrives after it is shown", async ({ page }) => {
  let release = () => {};
  const held = new Promise<void>((resolve) => { release = resolve; });
  await open(page, { width: 390, height: 844, path: "/services#service-window-cleaning", holdPackages: held });
  await expectRevealed(page, "window-cleaning");
  await expect(catalog(page).getByText("Checking current pricing and availability…").filter({ visible: true })).toHaveCount(1);
  const before = (await row(page, "window-cleaning").boundingBox())!.y;
  release();
  await expect(row(page, "window-cleaning")).toContainText("Not available yet in your area");
  expect(Math.abs((await row(page, "window-cleaning").boundingBox())!.y - before)).toBeLessThanOrEqual(2);
});

test("an invited homeowner goes straight to the request for the invited service only (TRACE-171)", async ({ page }) => {
  await open(page, { width: 1440, invitedFor: ["pool-service"], path: "/services#service-pool-service" });
  const request = row(page, "pool-service").getByRole("link", { name: "Request service for Pool Service", exact: true });
  await expect(request).toHaveAttribute("href", "/request?service=pool-service");
  // A service outside the invitation keeps early access, as does every other row.
  await expect(row(page, "handyman").locator("a:not([data-service-page-link])")).toHaveAttribute("href", "/early-access?service=handyman");
  await expect(page.locator('[data-service-row] a[href^="/request"]')).toHaveCount(1);
  await expectAccessible(page);
  await request.click();
  await expect(page).toHaveURL(/\/request\?service=pool-service$/, { timeout: 15_000 });
});

test("a failed admission read keeps every row on early access (TRACE-171)", async ({ page }) => {
  await open(page, { width: 1440, invitedFor: "fail", path: "/services#service-pool-service" });
  await expect(row(page, "pool-service")).toContainText("Package pricing from $140");
  await expect(page.locator('[data-service-row] a[href^="/request"]')).toHaveCount(0);
  await expect(row(page, "pool-service").getByRole("link", { name: "Join early access for Pool Service", exact: true })).toBeVisible();
});

test("a failed pricing read keeps the catalog, says so, and recovers on retry", async ({ page }) => {
  await open(page, { width: 1440, packagesFail: (attempt) => attempt === 1, path: "/services#category-outdoor-exterior" });
  const alert = catalog(page).getByRole("alert");
  await expect(alert).toContainText("We couldn’t load current pricing and availability.");
  // The server catalog stays, with no price or availability claim.
  await expect(catalog(page).locator("[data-service-row]")).toHaveCount(6);
  await expect(catalog(page).locator("[data-availability]")).toHaveCount(0);
  await expect(catalog(page).getByText("1 service", { exact: true }).filter({ visible: true })).toHaveCount(1);
  await expectAccessible(page);
  await alert.getByRole("button", { name: "Try again" }).click();
  await expect(alert).toHaveCount(0);
  await expect(row(page, "pool-service")).toContainText("Package pricing from $140/weekly visit");
});

for (const width of [320, 768]) {
  test(`${width}px: no horizontal overflow and axe passes`, async ({ page }) => {
    await open(page, { width });
    await expectDirectory(page);
    await expectNoHorizontalOverflow(page);
    await expectAccessible(page);
    await jumpToRow(page, "pool-service");
    await expect(row(page, "pool-service")).toContainText("Package pricing from $140");
    await expectNoHorizontalOverflow(page);
    await expectAccessible(page);
  });
}
