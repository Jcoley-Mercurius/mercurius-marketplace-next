import { test, expect, type APIRequestContext, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { fixture, mockServiceReads, providerA, providerB, supabase, type Setup } from "../fixtures/service-detail-mock";

// TRACE-205 synthetic browser evidence for the service pages (/services/<id>). The server's
// catalog read is the fixture server's; the browser reads are mocked in
// tests/fixtures/service-detail-mock.ts from the pricing explorer's fixture. No production data.
const tags = ["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"];
const origin = "https://www.mercuriusmarketplace.com";
const pages = [
  { id: "lawn-mowing", name: "Lawn Care", h1: "A better-looking lawn. Less work for you.", title: "Lawn care in Lee County, Florida | Mercurius Marketplace" },
  { id: "house-cleaning", name: "House Cleaning", h1: "A cleaner home. More time for you.", title: "House cleaning in Lee County, Florida | Mercurius Marketplace" },
  { id: "pool-service", name: "Pool Service", h1: "A well-cared-for pool. More time to enjoy it.", title: "Pool service in Lee County, Florida | Mercurius Marketplace" },
  { id: "handyman", name: "Handyman", h1: "Get those home projects taken care of.", title: "Handyman services in Lee County, Florida | Mercurius Marketplace" },
  // TRACE-207, Wave 2.
  { id: "deep-cleaning", name: "Deep Cleaning", h1: "A deeper clean. A fresher home.", title: "Deep cleaning in Lee County, Florida | Mercurius Marketplace" },
  { id: "window-cleaning", name: "Window Cleaning", h1: "Clearer windows. Brighter spaces.", title: "Window cleaning in Lee County, Florida | Mercurius Marketplace" },
  { id: "move-in-cleaning", name: "Move-In Cleaning", h1: "A fresh start for your new home.", title: "Move-in cleaning in Lee County, Florida | Mercurius Marketplace" },
  { id: "gutter-cleaning", name: "Gutter Cleaning", h1: "Clear gutters. Better peace of mind.", title: "Gutter cleaning in Lee County, Florida | Mercurius Marketplace" },
  // TRACE-210, Wave 3.
  { id: "lawn-fertilization", name: "Lawn Fertilization", h1: "A healthier lawn. A greener home.", title: "Lawn fertilization in Lee County, Florida | Mercurius Marketplace" },
  { id: "shrub-hedge-trimming", name: "Shrub & Hedge Trimming", h1: "Beautiful landscaping, thoughtfully maintained.", title: "Shrub and hedge trimming in Lee County, Florida | Mercurius Marketplace", questions: "Shrub and hedge trimming questions" },
  { id: "mulching-bed-care", name: "Mulching & Bed Care", h1: "Fresh beds. A more inviting home.", title: "Mulching and bed care in Lee County, Florida | Mercurius Marketplace", questions: "Mulching and bed care questions" },
  { id: "pest-control", name: "Pest Control", h1: "More peace of mind at home.", title: "Pest control in Lee County, Florida | Mercurius Marketplace" },
  { id: "painting-interior", name: "Interior Painting", h1: "A fresh look for the place you call home.", title: "Interior painting in Lee County, Florida | Mercurius Marketplace" },
] as const satisfies readonly { id: string; name: string; h1: string; title: string; questions?: string }[];
const wave3 = ["lawn-fertilization", "shrub-hedge-trimming", "mulching-bed-care", "pest-control", "painting-interior"] as const;

/**
 * What the server's own catalog read returns until the next call. The pricing fixture has no
 * Shrub & Hedge Trimming row, so the synthetic one is added on both sides (TRACE-210).
 */
const serverCatalog = (request: APIRequestContext, query = "source=pricing&add=shrub-hedge-trimming") => request.get(`${supabase}/__fixture/public-catalog?${query}`);

test.beforeEach(async ({ request }) => { await serverCatalog(request); });
test.afterEach(async ({ request }) => { await serverCatalog(request, "source=default"); });

async function open(page: Page, id: string, setup: Setup = {}) {
  const calls = await mockServiceReads(page, { addServices: ["shrub-hedge-trimming"], ...setup });
  await page.goto(`/services/${id}`);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  return calls;
}

const panel = (page: Page) => page.locator("[data-pricing-panel]");
const status = (page: Page) => page.locator("[data-service-status]");
const providers = (page: Page) => page.locator("[data-service-providers]");
const actions = (page: Page) => page.locator("[data-service-action]");
const text = (html: string) => html.replace(/<script[\s\S]*?<\/script>/g, "").replace(/<!--.*?-->/g, "").replace(/<[^>]+>/g, " ").replace(/&#x27;/g, "'").replace(/&amp;/g, "&").replace(/\s+/g, " ");

async function expectNoHorizontalOverflow(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
}
const expectAccessible = async (page: Page) => expect((await new AxeBuilder({ page }).withTags(tags).analyze()).violations).toEqual([]);

test.describe("initial HTML", () => {
  for (const { id, name, h1, title, ...rest } of pages) {
    test(`${id}: identity, distinct copy, metadata and canonical are server-rendered, with no price or state`, async ({ request }) => {
      const response = await request.get(`/services/${id}`);
      expect(response.status()).toBe(200);
      const html = await response.text();
      const body = text(html.slice(html.indexOf("<body")));
      expect(html.match(/<h1[\s>]/g)).toHaveLength(1);
      expect(body).toContain(h1);
      expect(html).toContain(`<title>${title}</title>`);
      expect(html).toMatch(/<meta name="description" content="[^"]{80,170}"/);
      expect(html.match(/rel="canonical"/g)).toHaveLength(1);
      expect(html).toContain(`<link rel="canonical" href="${origin}/services/${id}"`);
      expect(html).toContain(`<meta property="og:url" content="${origin}/services/${id}"`);
      expect(html).toContain(`<meta property="og:title" content="${title}"`);
      expect(html).toMatch(new RegExp(`<meta property="og:image" content="${origin}/images/`));
      expect(html).not.toMatch(/name="robots" content="[^"]*noindex/);
      expect(html).not.toContain("application/ld+json");
      // Breadcrumb, sections and the way back.
      expect(html).toMatch(/<nav aria-label="Breadcrumb"[\s\S]*?href="\/services"[\s\S]*?aria-current="page"/);
      for (const heading of ["Explore related services", "What affects your price?", "questions" in rest ? rest.questions : `${name === "Handyman" ? "Handyman work" : name.charAt(0) + name.slice(1).toLowerCase()} questions`]) expect(body).toContain(heading);
      expect(html).toContain('href="/pricing"');
      // The action in the HTML is early access with this service selected, for every visitor.
      expect(html.match(new RegExp(`href="/early-access\\?service=${id}"`, "g"))!.length).toBeGreaterThanOrEqual(3);
      expect(html).not.toContain(`href="/request?service=`);
      // No price, state or provider is in the HTML before the governed reads load.
      expect(body).not.toMatch(/\$\d|Live price|Quote available|Custom quote|Not available yet|Synthetic (Home|Gulf)/);
      // The built-in redundant invitation banner of the marketing pages is not repeated.
      expect(html).not.toContain("bg-cta-section");
    });
  }

  test("the pages do not share their copy", async ({ request }) => {
    const bodies = await Promise.all(pages.map(async ({ id }) => {
      const html = await (await request.get(`/services/${id}`)).text();
      const main = html.slice(html.indexOf("data-service-detail"), html.indexOf("<footer"));
      return { description: html.match(/<meta name="description" content="([^"]+)"/)![1], paragraphs: [...main.matchAll(/<p[^>]*>([^<]{60,})<\/p>/g)].map((match) => match[1]) };
    }));
    expect(new Set(bodies.map((body) => body.description)).size).toBe(pages.length);
    for (const [index, body] of bodies.entries()) {
      const others = new Set(bodies.filter((_, other) => other !== index).flatMap((other) => other.paragraphs));
      const own = body.paragraphs.filter((paragraph) => !others.has(paragraph));
      // Shared lines are the fixed disclosures; each page's overview, factors and answers are its own.
      expect(own.length).toBeGreaterThanOrEqual(5);
    }
  });
});

test.describe("addresses that are not a service page", () => {
  for (const path of ["/services/not-a-service", "/services/tree-trimming", "/services/plumbing-repair", "/services/irrigation-maintenance", "/services/exterior-painting", "/services/Lawn-Mowing", "/services/lawn-mowing/extra", "/services/constructor", "/services/%3Cscript%3E", "/pricing/lawn-mowing", "/services/lawn-mowing/fort-myers"]) {
    test(`${path} is a 404`, async ({ request }) => {
      const response = await request.get(path);
      expect(response.status()).toBe(404);
      const html = await response.text();
      expect(html).not.toContain("data-service-detail");
      expect(html).not.toMatch(/rel="canonical"/);
    });
  }

  test("an approved service the catalog read confirms is inactive is a 404, and the others are unaffected", async ({ request }) => {
    await serverCatalog(request, "source=pricing&omit=pool-service");
    expect((await request.get("/services/pool-service")).status()).toBe(404);
    expect((await request.get("/services/handyman")).status()).toBe(200);
    // A related service that is inactive loses its tile; nothing links to the missing page.
    // (The footer's fixed link is outside the page's own content; see the record's known limits.)
    const html = await (await request.get("/services/gutter-cleaning")).text();
    const main = html.slice(html.indexOf("data-service-detail"), html.indexOf("<footer"));
    expect(main).toContain('data-related-service="handyman"');
    expect(main).not.toContain('href="/services/pool-service"');
  });

  test("a failed catalog read is not a 404: the reviewed page renders and claims nothing", async ({ request, page }) => {
    await serverCatalog(request, "source=fail");
    const response = await request.get("/services/pool-service");
    expect(response.status()).toBe(200);
    const html = await response.text();
    expect(html).toContain('data-catalog-read="unavailable"');
    expect(text(html)).toContain("A well-cared-for pool. More time to enjoy it.");
    expect(html).toContain(`<link rel="canonical" href="${origin}/services/pool-service"`);
    // Only another reviewed page is linked as related; no catalog row is asserted.
    expect([...html.matchAll(/data-related-service="([^"]+)" data-related-kind="([^"]+)"/g)].map((match) => `${match[1]}:${match[2]}`)).toEqual(["lawn-mowing:page", "pest-control:page", "gutter-cleaning:page"]);
    // In the browser, a failed lookup is an honest error with its own retry, not "not available".
    await mockServiceReads(page, { fail: (path, attempt) => path === "/rest/v1/services_catalog" && attempt === 1 });
    await page.goto("/services/pool-service");
    await expect(panel(page)).toHaveAttribute("data-pricing-panel", "error");
    await expect(panel(page).getByRole("alert")).toContainText("We couldn’t load current pricing and availability.");
    await expect(page.locator("[data-service-pricing]")).not.toContainText(/\$\d|Live price|Not available yet|Custom quote/);
    await expect(status(page)).toHaveText("");
    await expect(actions(page).first()).toHaveAttribute("href", "/early-access?service=pool-service");
    // The provider section loaded on its own.
    await expect(providers(page)).toHaveAttribute("data-service-providers", "ready");
    await panel(page).getByRole("button", { name: "Try again" }).click();
    await expect(panel(page)).toHaveAttribute("data-pricing-panel", "fixed");
    await expect(status(page)).toHaveText("Live price");
  });
});

test.describe("sitemap", () => {
  const locs = async (request: APIRequestContext) => {
    const response = await request.get("/sitemap.xml");
    return { status: response.status(), urls: [...(await response.text()).matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]) };
  };

  test("lists each active service page once, beside the existing entries", async ({ request }) => {
    const { status: code, urls } = await locs(request);
    expect(code).toBe(200);
    for (const path of ["/", "/services", "/providers", "/plan-builder", ...pages.map(({ id }) => `/services/${id}`)]) expect(urls).toContain(new URL(path, origin).href.replace(/\/$/, path === "/" ? "/" : ""));
    expect(new Set(urls).size).toBe(urls.length);
    expect(urls.filter((url) => /\/services\/./.test(url))).toHaveLength(13);
    expect(urls.some((url) => /\/pricing\//.test(url))).toBe(false);
  });

  test("leaves out a service the catalog confirms is inactive", async ({ request }) => {
    await serverCatalog(request, "source=pricing&add=shrub-hedge-trimming&omit=handyman");
    const { urls } = await locs(request);
    expect(urls).not.toContain(`${origin}/services/handyman`);
    expect(urls.filter((url) => /\/services\/./.test(url))).toHaveLength(12);
  });

  test("fails rather than serving a partial sitemap when the catalog cannot be read", async ({ request }) => {
    await serverCatalog(request, "source=fail");
    expect((await locs(request)).status).toBeGreaterThanOrEqual(500);
  });
});

test.describe("pricing states", () => {
  test("fixed: published rates with their own frequency labels, and the Live price status", async ({ page }) => {
    const { writes } = await open(page, "house-cleaning");
    await expect(status(page)).toHaveText("Live price");
    await expect(panel(page)).toHaveAttribute("data-pricing-panel", "fixed");
    const rates = panel(page).locator("[data-rate]");
    await expect(rates).toHaveCount(2);
    await expect(rates.nth(0)).toHaveText("One-timeFrom $150");
    await expect(rates.nth(1)).toHaveText("RecurringFrom $120/visit (weekly)");
    await expect(panel(page)).toContainText("Published starting rates from active provider packages, not a final quote.");
    await expect(panel(page)).toContainText("Coverage is not confirmed for your specific address.");
    await expect(page.getByRole("heading", { level: 2, name: "House cleaning pricing" })).toBeVisible();
    await expectAccessible(page);
    // Opening the page only reads.
    expect(writes).toEqual([]);
  });

  test("fixed, recurring only: the frequency is not converted and no one-time rate is invented", async ({ page }) => {
    await open(page, "pool-service");
    const rates = panel(page).locator("[data-rate]");
    await expect(rates.nth(0)).toHaveText("One-timeNot offered");
    await expect(rates.nth(1)).toHaveText("RecurringFrom $85/visit (every 2 weeks)");
    await expect(panel(page)).not.toContainText(/month|weekly\)/);
  });

  test("quote: no number anywhere in the pricing panel, although the catalog row carries reference prices", async ({ page }) => {
    await open(page, "lawn-mowing");
    await expect(status(page)).toHaveText("Quote available");
    await expect(panel(page)).toHaveAttribute("data-pricing-panel", "quote");
    await expect(panel(page)).toContainText("Custom quote");
    await expect(panel(page)).toContainText("A provider confirms your scope and price before work begins. No amount is shown until then.");
    await expect(page.locator("[data-service-pricing]")).not.toContainText(/\d/);
    await expectAccessible(page);
  });

  test("not available: the CFG-002 wording, no price and no promise", async ({ page }) => {
    await open(page, "handyman", { noPackagesFor: ["handyman"] });
    await expect(status(page)).toHaveText("Not available yet in your area");
    await expect(panel(page)).toHaveAttribute("data-pricing-panel", "sourcing");
    await expect(panel(page)).toContainText("A provider, a price or a date is not promised.");
    await expect(page.locator("[data-service-detail]")).not.toContainText(/sourcing|\$\d/i);
    // Nobody is listed for it, which the provider section says separately.
    await expect(providers(page)).toHaveAttribute("data-service-providers", "empty");
    await expect(providers(page)).toContainText("No provider is listed for this service yet.");
    await expect(providers(page).getByRole("link", { name: "Join early access: Handyman" })).toHaveAttribute("href", "/early-access?service=handyman");
    await expect(providers(page).getByRole("link", { name: "Browse all providers" })).toHaveAttribute("href", "/providers");
    await expectAccessible(page);
  });

  test("loading: no price or state is shown, and nothing moves when it arrives", async ({ page }) => {
    let release!: () => void;
    const hold = new Promise<void>((resolve) => { release = resolve; });
    await open(page, "house-cleaning", { hold });
    await expect(panel(page)).toHaveAttribute("data-pricing-panel", "loading");
    await expect(panel(page).getByRole("status")).toHaveText("Checking current pricing and availability…");
    await expect(page.locator("[data-service-pricing]")).not.toContainText(/\$\d|Live price|Not available/);
    const before = await page.getByRole("heading", { level: 1 }).boundingBox();
    const actionBefore = await actions(page).first().boundingBox();
    release();
    await expect(status(page)).toHaveText("Live price");
    expect(await page.getByRole("heading", { level: 1 }).boundingBox()).toEqual(before);
    expect(await actions(page).first().boundingBox()).toEqual(actionBefore);
  });
});

test.describe("providers", () => {
  test("lists the providers the public listing holds for exactly this service, with the directory's cards and links", async ({ page }) => {
    await open(page, "house-cleaning");
    await expect(providers(page)).toHaveAttribute("data-service-providers", "ready");
    const links = providers(page).locator("[data-provider-profile-link]");
    await expect(links).toHaveCount(2);
    await expect(links.nth(0)).toHaveAttribute("href", `/providers/${providerA}?service=house-cleaning`);
    await expect(links.nth(1)).toHaveAttribute("href", `/providers/${providerB}?service=house-cleaning`);
    await expect(providers(page)).toContainText("Synthetic Home Services");
    await expect(providers(page)).toContainText("Synthetic Gulf Cleaning");
    await expect(providers(page)).toContainText("From $120");
    await expect(providers(page)).toContainText("$165");
    await expect(providers(page)).not.toContainText(/review|rating|★|verified/i);
    await expect(providers(page)).toContainText("A listing here is not confirmation of coverage at your address.");
    // A provider listed for other services only is not shown here.
    await page.goto("/services/lawn-mowing");
    await expect(providers(page).locator("[data-provider-profile-link]")).toHaveCount(1);
    await expect(providers(page)).not.toContainText("Synthetic Gulf Cleaning");
    await expect(providers(page)).not.toContainText("$");
  });

  test("a failed offer read keeps the listed providers, unpriced, and says so", async ({ page }) => {
    await open(page, "house-cleaning", { offersFail: true });
    await expect(providers(page)).toHaveAttribute("data-offers", "unavailable");
    await expect(providers(page).locator("[data-provider-profile-link]")).toHaveCount(2);
    await expect(providers(page)).not.toContainText("$");
    // The page's own pricing came from the catalog read and is unaffected.
    await expect(status(page)).toHaveText("Live price");
    await expectAccessible(page);
  });

  test("a failed listing read is an error with its own retry, separate from pricing and from an empty result", async ({ page }) => {
    await open(page, "house-cleaning", { noPackages: true, listingFails: (attempt) => attempt === 1 });
    await expect(providers(page)).toHaveAttribute("data-service-providers", "error");
    await expect(providers(page)).toContainText("We couldn’t load providers right now.");
    await expect(providers(page)).not.toContainText("No provider is listed");
    await expect(providers(page).getByRole("link", { name: "Browse all providers" })).toHaveAttribute("href", "/providers");
    // Pricing resolved on its own.
    await expect(panel(page)).toHaveAttribute("data-pricing-panel", "sourcing");
    await expectAccessible(page);
    await providers(page).getByRole("button", { name: "Try again" }).click();
    await expect(providers(page)).toHaveAttribute("data-service-providers", "empty");
    await expect(panel(page)).toHaveAttribute("data-pricing-panel", "sourcing");
  });

  test("a verified empty listing offers early access and the directory, with no placeholder card", async ({ page }) => {
    await open(page, "house-cleaning", { listing: "empty" });
    await expect(providers(page)).toHaveAttribute("data-service-providers", "empty");
    await expect(providers(page).locator("[data-provider-profile-link]")).toHaveCount(0);
    await expect(page.locator("[data-service-detail]")).not.toContainText(/example only|Provider profile/i);
  });
});

test.describe("navigation", () => {
  test("related services use real catalog ids: a reviewed page links to it, any other to its Services row", async ({ page }) => {
    await open(page, "pool-service");
    const related = page.locator("[data-related-service]");
    await expect(related).toHaveCount(3);
    await expect(page.locator('[data-related-service="lawn-mowing"]')).toHaveAttribute("href", "/services/lawn-mowing");
    await expect(page.locator('[data-related-service="pest-control"]')).toHaveAttribute("href", "/services/pest-control");
    await expect(page.locator('[data-related-service="gutter-cleaning"]')).toHaveAttribute("href", "/services/gutter-cleaning");
    for (const id of await related.evaluateAll((links) => links.map((link) => link.getAttribute("data-related-service")!))) expect(fixture.services.map((service) => service.id)).toContain(id);
    for (const image of await related.locator("img").all()) {
      await image.scrollIntoViewIfNeeded();
      await expect.poll(() => image.evaluate((element: HTMLImageElement) => element.complete && element.naturalWidth > 0)).toBe(true);
    }
    await page.locator('[data-related-service="lawn-mowing"]').click();
    await expect(page).toHaveURL(/\/services\/lawn-mowing$/, { timeout: 15_000 });
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("A better-looking lawn. Less work for you.");
  });

  test("the breadcrumb returns to Services and the closing returns to pricing", async ({ page }) => {
    await open(page, "handyman");
    const crumb = page.getByRole("navigation", { name: "Breadcrumb" });
    await expect(crumb.getByRole("link", { name: "Services" })).toHaveAttribute("href", "/services");
    await expect(crumb.locator("[aria-current=page]")).toHaveText("Handyman");
    await expect(page.getByRole("link", { name: "Back to pricing" })).toHaveAttribute("href", "/pricing");
    await page.getByRole("link", { name: "Back to pricing" }).click();
    await expect(page).toHaveURL(/\/pricing$/, { timeout: 15_000 });
  });

  test("the pricing explorer links a reviewed service's name and rates to its page, and no other row", async ({ page }) => {
    await mockServiceReads(page, { addServices: ["shrub-hedge-trimming"] });
    await page.goto("/pricing");
    const row = (id: string) => page.locator(`[data-pricing-row="${id}"]`);
    await expect(row("house-cleaning")).toBeVisible();
    await expect(row("house-cleaning").getByRole("link", { name: "House Cleaning: view service" })).toHaveAttribute("href", "/services/house-cleaning");
    await expect(row("house-cleaning").getByRole("link", { name: "View service: House Cleaning, one-time From $150" })).toHaveAttribute("href", "/services/house-cleaning");
    await expect(row("house-cleaning").getByRole("link", { name: "View service: House Cleaning, recurring From $120/visit (weekly)" })).toHaveAttribute("href", "/services/house-cleaning");
    await expect(row("lawn-mowing").getByRole("link", { name: "View service: Lawn Care, Custom quote" })).toHaveAttribute("href", "/services/lawn-mowing");
    // A fixed service without a reviewed page keeps plain text.
    await expect(row("trash-can-cleaning").getByRole("link")).toHaveCount(0);
    // Every link in the list is to a reviewed page, and nothing else is linked.
    const reviewed = pages.map(({ id }) => `/services/${id}`);
    const shown = await page.locator("[data-pricing-row] [data-service-page-link]").evaluateAll((links) => [...new Set(links.map((link) => link.getAttribute("href")!))]);
    expect(shown.length).toBeGreaterThanOrEqual(7);
    for (const href of shown) expect(reviewed).toContain(href);
    // Some rows are further down the list; found by search, each reviewed service links to its page (TRACE-207, TRACE-210).
    for (const { id, name } of pages) {
      await page.getByRole("searchbox").fill(name);
      await expect(row(id).getByRole("link", { name: `${name}: view service`, exact: true }), id).toHaveAttribute("href", `/services/${id}`);
      // Every link in the row (name, and each price or quote cell) goes to that page, and nowhere else.
      const hrefs = await row(id).getByRole("link").evaluateAll((links) => links.map((link) => link.getAttribute("href")));
      expect(hrefs.length, id).toBeGreaterThanOrEqual(2);
      expect([...new Set(hrefs)], id).toEqual([`/services/${id}`]);
    }
    await page.getByRole("searchbox").fill("");
    // The page and the explorer show the same rate from the same response.
    await row("house-cleaning").getByRole("link", { name: "House Cleaning: view service" }).click();
    await expect(page).toHaveURL(/\/services\/house-cleaning$/, { timeout: 15_000 });
    await expect(panel(page).locator("[data-rate]").nth(1)).toHaveText("RecurringFrom $120/visit (weekly)");
  });
});

test.describe("Wave 2 navigation and related status (TRACE-207)", () => {
  const relatedOf = (page: Page) => page.locator("[data-related-service]").evaluateAll((links) => links.map((link) => `${link.getAttribute("data-related-service")}:${link.getAttribute("href")}`));
  const statusOf = (page: Page, id: string) => page.locator(`[data-related-service="${id}"] [data-related-status]`);

  test("House Cleaning, Pool Service and Handyman now open the Wave 2 pages from their related tiles", async ({ page }) => {
    await open(page, "house-cleaning");
    expect(await relatedOf(page)).toEqual(["deep-cleaning:/services/deep-cleaning", "window-cleaning:/services/window-cleaning", "move-in-cleaning:/services/move-in-cleaning"]);
    await open(page, "handyman");
    expect(await relatedOf(page)).toEqual(["plumbing-repair:/services#service-plumbing-repair", "painting-interior:/services/painting-interior", "gutter-cleaning:/services/gutter-cleaning"]);
  });

  test("each Wave 2 page links its three related services to their reviewed pages, with photos that load", async ({ page }) => {
    const graph: Record<string, string[]> = {
      "deep-cleaning": ["house-cleaning", "move-in-cleaning", "window-cleaning"], "window-cleaning": ["house-cleaning", "deep-cleaning", "gutter-cleaning"],
      "move-in-cleaning": ["house-cleaning", "deep-cleaning", "window-cleaning"], "gutter-cleaning": ["handyman", "pool-service", "window-cleaning"],
    };
    for (const [id, related] of Object.entries(graph)) {
      await open(page, id);
      expect(await relatedOf(page), id).toEqual(related.map((target) => `${target}:/services/${target}`));
      for (const image of await page.locator("[data-related-service] img").all()) {
        await image.scrollIntoViewIfNeeded();
        await expect.poll(() => image.evaluate((element: HTMLImageElement) => element.complete && element.naturalWidth > 0)).toBe(true);
      }
    }
    await page.locator('[data-related-service="window-cleaning"]').click();
    await expect(page).toHaveURL(/\/services\/window-cleaning$/, { timeout: 15_000 });
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Clearer windows. Brighter spaces.");
  });

  test("a related tile names that service's state from the page's one catalog read, in the pricing page's words", async ({ page }) => {
    const { backend, writes } = await open(page, "deep-cleaning");
    await expect(statusOf(page, "house-cleaning")).toHaveText(", Live price");
    // One catalog read serves the status, the panel and every tile, and loading the page writes nothing.
    expect(backend.filter((call) => call.includes("services_catalog")), backend.join("\n")).toHaveLength(1);
    expect(writes).toEqual([]);
    await expect(statusOf(page, "house-cleaning")).toHaveAttribute("data-related-status", "fixed");
    await expect(statusOf(page, "move-in-cleaning")).toHaveText(", Not available yet in your area");
    await open(page, "window-cleaning");
    await expect(statusOf(page, "gutter-cleaning")).toHaveText(", Quote available");
    // No amount is squeezed into a tile, and the state is part of the one link's name.
    for (const tile of await page.locator("[data-related-service]").all()) await expect(tile).not.toContainText(/\$\d/);
    await expect(page.getByRole("link", { name: "Gutter Cleaning , Quote available" })).toHaveAttribute("href", "/services/gutter-cleaning");
    await expect(page.locator("[data-related-service] a, [data-related-service] button")).toHaveCount(0);
  });

  test("while the catalog is loading or after it fails, a tile claims no state and does not move", async ({ page }) => {
    await mockServiceReads(page, { fail: (path, attempt) => path === "/rest/v1/services_catalog" && attempt === 1 });
    await page.goto("/services/deep-cleaning");
    await expect(panel(page)).toHaveAttribute("data-pricing-panel", "error");
    for (const id of ["house-cleaning", "move-in-cleaning", "window-cleaning"]) {
      await expect(statusOf(page, id)).toHaveAttribute("data-related-status", "unknown");
      await expect(statusOf(page, id)).toHaveText("");
    }
    const before = (await page.locator('[data-related-service="house-cleaning"]').boundingBox())!.height;
    await panel(page).getByRole("button", { name: "Try again" }).click();
    await expect(statusOf(page, "house-cleaning")).toHaveText(", Live price");
    expect(Math.abs((await page.locator('[data-related-service="house-cleaning"]').boundingBox())!.height - before)).toBeLessThanOrEqual(1);
  });

  test("Wave 2 pricing states: a published rate, a quote and not available yet, each with early access for that service", async ({ page }) => {
    await open(page, "deep-cleaning");
    await expect(status(page)).toHaveText("Live price");
    await expect(panel(page).locator("[data-rate]").first()).toContainText("From $");
    await open(page, "gutter-cleaning");
    await expect(status(page)).toHaveText("Quote available");
    await expect(page.locator("[data-service-pricing]")).not.toContainText(/\$\d/);
    await open(page, "move-in-cleaning");
    await expect(status(page)).toHaveText("Not available yet in your area");
    await expect(page.locator("[data-service-pricing]")).not.toContainText(/\$\d/);
    for (const action of await actions(page).all()) await expect(action).toHaveAttribute("href", "/early-access?service=move-in-cleaning");
    await expect(page.getByRole("link", { name: "Back to pricing" })).toHaveAttribute("href", "/pricing");
  });

  test("the footer's four named services open their pages and All Services stays the directory", async ({ page }) => {
    await open(page, "gutter-cleaning");
    const footer = page.locator("footer");
    for (const [name, href] of [["Lawn Care", "/services/lawn-mowing"], ["Pool Service", "/services/pool-service"], ["House Cleaning", "/services/house-cleaning"], ["Handyman", "/services/handyman"], ["All Services", "/services"]]) {
      await expect(footer.getByRole("link", { name, exact: true })).toHaveAttribute("href", href);
    }
    await expect(footer.locator('a[href^="/services/"]')).toHaveCount(4);
  });

  for (const width of [1440, 390, 320]) {
    test(`${width}px: the Wave 2 pages have no horizontal overflow, pass axe and keep 44 px targets`, async ({ page }) => {
      for (const id of ["deep-cleaning", "window-cleaning", "move-in-cleaning", "gutter-cleaning"]) {
        await open(page, id, { width });
        await expect(status(page)).not.toHaveText("");
        await expect(providers(page)).not.toHaveAttribute("data-service-providers", "loading");
        await expectNoHorizontalOverflow(page);
        await expectAccessible(page);
        for (const target of await page.locator("[data-service-detail] a, [data-service-detail] button, [data-service-detail] summary").all()) expect((await target.boundingBox())!.height, await target.textContent() ?? "").toBeGreaterThanOrEqual(44);
      }
    });
  }
});

test.describe("Wave 3 pages, links and states (TRACE-210)", () => {
  const relatedOf = (page: Page) => page.locator("[data-related-service]").evaluateAll((links) => links.map((link) => `${link.getAttribute("data-related-service")}:${link.getAttribute("href")}`));
  const statusOf = (page: Page, id: string) => page.locator(`[data-related-service="${id}"] [data-related-status]`);
  const loaded = async (page: Page, selector: string) => {
    for (const image of await page.locator(selector).all()) {
      await image.scrollIntoViewIfNeeded();
      await expect.poll(() => image.evaluate((element: HTMLImageElement) => element.complete && element.naturalWidth > 0)).toBe(true);
    }
  };

  test("the five incoming links now open the Wave 3 pages: Lawn Care x3, Pool Service and Handyman", async ({ page }) => {
    await open(page, "lawn-mowing");
    expect(await relatedOf(page)).toEqual(["lawn-fertilization:/services/lawn-fertilization", "shrub-hedge-trimming:/services/shrub-hedge-trimming", "mulching-bed-care:/services/mulching-bed-care"]);
    await open(page, "pool-service");
    expect(await relatedOf(page)).toEqual(["lawn-mowing:/services/lawn-mowing", "pest-control:/services/pest-control", "gutter-cleaning:/services/gutter-cleaning"]);
    await open(page, "handyman");
    // Plumbing Repair has no reviewed page and stays a catalog row.
    expect(await relatedOf(page)).toEqual(["plumbing-repair:/services#service-plumbing-repair", "painting-interior:/services/painting-interior", "gutter-cleaning:/services/gutter-cleaning"]);
    expect((await page.request.get("/services/plumbing-repair")).status()).toBe(404);
  });

  test("each Wave 3 page shows its hero, three related tiles to reviewed pages and its closing photo, all loaded: 25 placements", async ({ page }) => {
    const graph: Record<(typeof wave3)[number], string[]> = {
      "lawn-fertilization": ["lawn-mowing", "shrub-hedge-trimming", "mulching-bed-care"], "shrub-hedge-trimming": ["lawn-mowing", "lawn-fertilization", "mulching-bed-care"],
      "mulching-bed-care": ["lawn-mowing", "shrub-hedge-trimming", "lawn-fertilization"], "pest-control": ["lawn-mowing", "gutter-cleaning", "pool-service"],
      "painting-interior": ["handyman", "house-cleaning", "move-in-cleaning"],
    };
    let placements = 0;
    for (const id of wave3) {
      await open(page, id);
      expect(await relatedOf(page), id).toEqual(graph[id].map((target) => `${target}:/services/${target}`));
      const sources = await page.locator("[data-service-detail] img").evaluateAll((images) => images.map((image) => (image as HTMLImageElement).currentSrc || image.getAttribute("src")!));
      expect(sources.filter((source) => source.includes(`/images/service-detail/${id}-hero-`)), id).toHaveLength(1);
      expect(sources.filter((source) => source.includes(`/images/service-detail/${id}-closing-`)), id).toHaveLength(1);
      await loaded(page, "[data-service-detail] img");
      placements += await page.locator("[data-service-detail] img").count();
      const captions = page.locator("[data-service-detail]").getByText("Representative image", { exact: true });
      expect(await captions.count(), id).toBeGreaterThanOrEqual(2);
      for (const caption of await captions.all()) await expect(caption, id).toBeVisible();
    }
    expect(placements).toBe(25);
    await page.locator('[data-related-service="house-cleaning"]').click();
    await expect(page).toHaveURL(/\/services\/house-cleaning$/, { timeout: 15_000 });
  });

  test("states come from the catalog read, not the page: a published rate, a quote and not available yet", async ({ page }) => {
    // Pest Control has a published recurring package in the fixture.
    const { backend, writes } = await open(page, "pest-control");
    await expect(status(page)).toHaveText("Live price");
    await expect(panel(page)).toContainText("From $");
    expect(backend.filter((call) => call.includes("services_catalog"))).toHaveLength(1);
    expect(writes).toEqual([]);
    // The same page with no package reads "Not available yet", with no amount anywhere.
    await open(page, "pest-control", { noPackagesFor: ["pest-control"] });
    await expect(status(page)).toHaveText("Not available yet in your area");
    await expect(page.locator("[data-service-pricing]")).not.toContainText(/\$\d/);
    // A quote-only package: a quote, no number, and the provider is listed for exactly this service.
    await open(page, "lawn-fertilization", { quoteFor: ["lawn-fertilization", "shrub-hedge-trimming"] });
    await expect(status(page)).toHaveText("Quote available");
    await expect(page.locator("[data-service-pricing]")).not.toContainText(/\$\d/);
    await expect(statusOf(page, "shrub-hedge-trimming")).toHaveText(", Quote available");
    await expect(statusOf(page, "mulching-bed-care")).toHaveText(", Not available yet in your area");
    await expect(providers(page).locator(`a[href="/providers/${providerA}?service=lawn-fertilization"]`)).toHaveCount(1);
    await expect(providers(page).locator(`a[href^="/providers/${providerB}"]`)).toHaveCount(0);
    // With no package the fixture's default is "Not available yet", and the action is still early access for this service.
    await open(page, "painting-interior");
    await expect(status(page)).toHaveText("Not available yet in your area");
    for (const action of await actions(page).all()) await expect(action).toHaveAttribute("href", "/early-access?service=painting-interior");
    await expect(page.getByRole("link", { name: "Back to pricing" })).toHaveAttribute("href", "/pricing");
    await expect(page.locator('nav[aria-label="Breadcrumb"] a')).toHaveAttribute("href", "/services");
  });

  test("a Wave 3 page the catalog confirms is inactive is a 404 and loses its incoming tile; a failed read is not a 404", async ({ request }) => {
    await serverCatalog(request, "source=pricing&add=shrub-hedge-trimming&omit=pest-control");
    expect((await request.get("/services/pest-control")).status()).toBe(404);
    const pool = await request.get("/services/pool-service");
    expect(pool.status()).toBe(200);
    const html = await pool.text();
    const main = html.slice(html.indexOf("data-service-detail"), html.indexOf("<footer"));
    expect(main).toContain('href="/services/lawn-mowing"');
    expect(main).not.toContain('href="/services/pest-control"');
    await serverCatalog(request, "source=fail");
    const degraded = await request.get("/services/pest-control");
    expect(degraded.status()).toBe(200);
    expect(text(await degraded.text())).not.toMatch(/\$\d|Live price|Quote available/);
  });

  for (const width of [1440, 768, 390, 320]) {
    test(`${width}px: the Wave 3 pages have no horizontal overflow, pass axe and keep 44 px targets`, async ({ page }) => {
      for (const id of wave3) {
        await open(page, id, { width, quoteFor: ["lawn-fertilization", "shrub-hedge-trimming", "mulching-bed-care", "painting-interior"] });
        await expect(status(page)).not.toHaveText("");
        await expect(providers(page)).not.toHaveAttribute("data-service-providers", "loading");
        await expectNoHorizontalOverflow(page);
        await expectAccessible(page);
        const h1 = (await page.getByRole("heading", { level: 1 }).boundingBox())!;
        expect(h1.x).toBeGreaterThanOrEqual(0);
        expect(h1.x + h1.width).toBeLessThanOrEqual(width);
        // The coloured part of a long headline wraps rather than running off a narrow screen.
        for (const rect of await page.locator("[data-headline-accent]").evaluate((accent) => [...accent.getClientRects()].map(({ left, right }) => ({ left, right })))) {
          expect(rect.left, id).toBeGreaterThanOrEqual(0);
          expect(rect.right, id).toBeLessThanOrEqual(width);
        }
        for (const target of await page.locator("[data-service-detail] a, [data-service-detail] button, [data-service-detail] summary").all()) expect((await target.boundingBox())!.height, await target.textContent() ?? "").toBeGreaterThanOrEqual(44);
      }
    });
  }
});

test.describe("the visitor's action", () => {
  test("anyone not invited for this service gets early access with it selected, in all three places", async ({ page }) => {
    const { writes, backend } = await open(page, "house-cleaning");
    await expect(status(page)).toHaveText("Live price");
    await expect(actions(page)).toHaveCount(3);
    for (const action of await actions(page).all()) {
      await expect(action).toHaveAttribute("data-service-action", "early_access");
      await expect(action).toHaveAttribute("href", "/early-access?service=house-cleaning");
      await expect(action).toHaveAccessibleName("Join early access: House Cleaning");
    }
    await expect(page.locator("[data-service-detail]").getByRole("button", { name: /book|request|schedule/i })).toHaveCount(0);
    await expect(page.locator("[data-service-detail] form")).toHaveCount(0);
    expect(writes).toEqual([]);
    // Only reads of public catalog, listing and offer data.
    expect([...new Set(backend.map((call) => call.replace(/^(GET|POST|HEAD) /, "")))].filter((path) => !/^\/rest\/v1\/(service_categories|services_catalog|vendor_packages|package_tiers|package_addons|package_qualifying_questions|rpc\/(pricing_server_now|r0_public_providers))$/.test(path))).toEqual([]);
  });

  test("an invited account gets the request link for its admitted service only (TRACE-171)", async ({ page }) => {
    const { writes } = await open(page, "house-cleaning", { invitedFor: ["house-cleaning"] });
    for (const action of await actions(page).all()) {
      await expect(action).toHaveAttribute("data-service-action", "request");
      await expect(action).toHaveAttribute("href", "/request?service=house-cleaning");
      await expect(action).toHaveAccessibleName("Request service: House Cleaning");
    }
    expect(writes).toEqual([]);
    // The same account on a service it was not admitted for keeps early access.
    await page.goto("/services/handyman");
    await expect(status(page)).not.toHaveText("");
    for (const action of await actions(page).all()) await expect(action).toHaveAttribute("href", "/early-access?service=handyman");
  });

  test("an admission read that fails leaves early access in place", async ({ page }) => {
    await open(page, "house-cleaning", { invitedFor: "fail" });
    await expect(status(page)).toHaveText("Live price");
    for (const action of await actions(page).all()) await expect(action).toHaveAttribute("href", "/early-access?service=house-cleaning");
  });
});

test.describe("keyboard, layout and images", () => {
  test("questions open and close by keyboard, and focus is visible", async ({ page }) => {
    await open(page, "house-cleaning");
    const first = page.locator("details").first();
    const summary = first.locator("summary");
    await summary.focus();
    expect(await summary.evaluate((element) => getComputedStyle(element).boxShadow)).not.toBe("none");
    await expect(first).not.toHaveAttribute("open", "");
    await page.keyboard.press("Enter");
    await expect(first).toHaveAttribute("open", "");
    await expect(first).toContainText("No. A published rate is a starting rate from an active provider package.");
    await page.keyboard.press("Space");
    await expect(first).not.toHaveAttribute("open", "");
    await page.keyboard.press("Tab");
    await expect(page.locator("details").nth(1).locator("summary")).toBeFocused();
    await expect(page.locator("details").last()).toContainText("Joining does not create a request or a booking.");
  });

  test("tab order follows the page: breadcrumb, action, pricing action, related, providers, questions, closing", async ({ page }) => {
    await open(page, "house-cleaning");
    await expect(providers(page)).toHaveAttribute("data-service-providers", "ready");
    await page.getByRole("navigation", { name: "Breadcrumb" }).getByRole("link").focus();
    const order: string[] = [];
    for (let step = 0; step < 14; step += 1) {
      await page.keyboard.press("Tab");
      order.push(await page.evaluate(() => {
        const element = document.activeElement as HTMLElement;
        return element.getAttribute("data-placement") ?? element.getAttribute("data-related-service") ?? (element.hasAttribute("data-provider-profile-link") ? "profile" : element.tagName === "SUMMARY" ? "question" : element.textContent!.trim());
      }));
    }
    expect(order).toEqual(["hero", "pricing", "deep-cleaning", "window-cleaning", "move-in-cleaning", "profile", "profile", "Browse all providers", "question", "question", "question", "question", "closing", "Back to pricing"]);
  });

  for (const width of [1440, 768, 390, 320]) {
    test(`${width}px: no horizontal overflow, 44 px targets and axe pass in the fixed and quote states`, async ({ page }) => {
      for (const id of ["house-cleaning", "lawn-mowing"]) {
        await open(page, id, { width });
        await expect(status(page)).not.toHaveText("");
        await expect(providers(page)).toHaveAttribute("data-service-providers", "ready");
        await expectNoHorizontalOverflow(page);
        await expectAccessible(page);
        for (const target of await page.locator("[data-service-detail] a, [data-service-detail] button, [data-service-detail] summary").all()) {
          const box = (await target.boundingBox())!;
          expect(box.height, await target.textContent() ?? "").toBeGreaterThanOrEqual(44);
        }
        // Desktop: text beside the photo; narrower: the photo follows the action.
        const title = (await page.getByRole("heading", { level: 1 }).boundingBox())!;
        const photo = (await page.locator("[data-service-hero-photo]").boundingBox())!;
        if (width >= 1024) expect(photo.x).toBeGreaterThan(title.x + title.width - 1);
        else expect(photo.y).toBeGreaterThan((await actions(page).first().boundingBox())!.y);
      }
    });
  }

  test("without images the page keeps its layout, text and actions", async ({ page }) => {
    await page.route("**/images/**", (route) => route.abort());
    await open(page, "house-cleaning", { width: 390 });
    await expect(status(page)).toHaveText("Live price");
    await expectNoHorizontalOverflow(page);
    for (const frame of await page.locator("[data-service-hero-photo] > div, [data-service-closing-photo] > div").all()) {
      const box = (await frame.boundingBox())!;
      expect(box.height).toBeGreaterThan(100);
    }
    await expect(page.locator("[data-related-service]")).toHaveCount(3);
    await expect(page.getByRole("heading", { level: 2, name: "Ready for a cleaner home?" })).toBeVisible();
    await expect(actions(page)).toHaveCount(3);
  });
});
