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
] as const;

/** What the server's own catalog read returns until the next call. */
const serverCatalog = (request: APIRequestContext, query = "source=pricing") => request.get(`${supabase}/__fixture/public-catalog?${query}`);

test.beforeEach(async ({ request }) => { await serverCatalog(request); });
test.afterEach(async ({ request }) => { await serverCatalog(request, "source=default"); });

async function open(page: Page, id: string, setup: Setup = {}) {
  const calls = await mockServiceReads(page, setup);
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
  for (const { id, name, h1, title } of pages) {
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
      for (const heading of ["Explore related services", "What affects your price?", `${name === "Handyman" ? "Handyman work" : name.replace(/ (C|S)/, (match) => match.toLowerCase())} questions`]) expect(body).toContain(heading);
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

  test("the four pages do not share their copy", async ({ request }) => {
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
  for (const path of ["/services/not-a-service", "/services/tree-trimming", "/services/Lawn-Mowing", "/services/lawn-mowing/extra", "/services/constructor", "/services/%3Cscript%3E", "/pricing/lawn-mowing", "/services/lawn-mowing/fort-myers"]) {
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
    const html = await (await request.get("/services/lawn-mowing")).text();
    expect(html).not.toContain('href="/services/pool-service"');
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
    expect([...html.matchAll(/data-related-service="([^"]+)" data-related-kind="([^"]+)"/g)].map((match) => `${match[1]}:${match[2]}`)).toEqual(["lawn-mowing:page"]);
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
    expect(urls.filter((url) => /\/services\/./.test(url))).toHaveLength(4);
    expect(urls.some((url) => /\/pricing\//.test(url))).toBe(false);
  });

  test("leaves out a service the catalog confirms is inactive", async ({ request }) => {
    await serverCatalog(request, "source=pricing&omit=handyman");
    const { urls } = await locs(request);
    expect(urls).not.toContain(`${origin}/services/handyman`);
    expect(urls.filter((url) => /\/services\/./.test(url))).toHaveLength(3);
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
    await expect(page.locator('[data-related-service="pest-control"]')).toHaveAttribute("href", "/services#service-pest-control");
    await expect(page.locator('[data-related-service="gutter-cleaning"]')).toHaveAttribute("href", "/services#service-gutter-cleaning");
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
    await mockServiceReads(page);
    await page.goto("/pricing");
    const row = (id: string) => page.locator(`[data-pricing-row="${id}"]`);
    await expect(row("house-cleaning")).toBeVisible();
    await expect(row("house-cleaning").getByRole("link", { name: "House Cleaning: view service" })).toHaveAttribute("href", "/services/house-cleaning");
    await expect(row("house-cleaning").getByRole("link", { name: "View service: House Cleaning, one-time From $150" })).toHaveAttribute("href", "/services/house-cleaning");
    await expect(row("house-cleaning").getByRole("link", { name: "View service: House Cleaning, recurring From $120/visit (weekly)" })).toHaveAttribute("href", "/services/house-cleaning");
    await expect(row("lawn-mowing").getByRole("link", { name: "View service: Lawn Care, Custom quote" })).toHaveAttribute("href", "/services/lawn-mowing");
    // A fixed service without a reviewed page keeps plain text.
    await expect(row("trash-can-cleaning").getByRole("link")).toHaveCount(0);
    await expect(page.locator("[data-pricing-row] [data-service-page-link]").evaluateAll((links) => [...new Set(links.map((link) => link.getAttribute("href")))].sort()))
      .resolves.toEqual(["/services/house-cleaning", "/services/lawn-mowing", "/services/pool-service", "/services/handyman"].sort());
    // The page and the explorer show the same rate from the same response.
    await row("house-cleaning").getByRole("link", { name: "House Cleaning: view service" }).click();
    await expect(page).toHaveURL(/\/services\/house-cleaning$/, { timeout: 15_000 });
    await expect(panel(page).locator("[data-rate]").nth(1)).toHaveText("RecurringFrom $120/visit (weekly)");
  });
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
