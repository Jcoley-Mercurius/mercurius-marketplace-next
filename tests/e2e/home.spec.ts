import { test, expect, type Page, type Route } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { syntheticSession } from "../fixtures/browser-session";

// TRACE-215 synthetic browser evidence for the home page (Homepage 2.0 B+). The page's server
// read gets the synthetic catalog from tests/fixtures/portal-server.mjs; the two browser reads
// behind "Explore provider profiles" are mocked here. No production data.
const app = "http://127.0.0.1:3103";
const supabase = "http://127.0.0.1:55831";
const tags = ["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"];
const uuid = (n: number) => `00000000-0000-4000-8000-0000000000${String(n).padStart(2, "0")}`;
const LONG = "Synthetic Exterior Surface Cleaning, Sealing & Restoration Specialists of Southwest Florida";
const businesses = [
  { id: uuid(11), name: "Synthetic Lawn & Garden Co", logo_url: null },
  { id: uuid(12), name: "Synthetic Sparkle Cleaning", logo_url: `${app}/synthetic-missing-logo.png` },
  { id: uuid(13), name: "Synthetic Pool Care", logo_url: null },
  { id: uuid(14), name: LONG, logo_url: null },
  { id: uuid(15), name: "Synthetic Fifth Business", logo_url: null },
];
const placementFor = (business: { id: string }, index: number) => ({ id: uuid(60 + index), contractor_id: business.id, created_at: `2026-01-0${9 - index}T00:00:00Z` });

type Setup = {
  width?: number; height?: number;
  /** Placements returned by the first read; "fail" is an outage of it. */
  placements?: { id: string; contractor_id: string; created_at: string }[] | "fail";
  /** The public listing; "fail" is an outage of it. */
  listing?: typeof businesses | "fail";
  /** Holds the placements read until this settles. */
  hold?: Promise<void>;
  role?: "homeowner" | "vendor" | "admin";
  /** For a signed-in homeowner: invited services, or an outage of the admission read. */
  invitedFor?: string[] | "fail";
};

async function open(page: Page, setup: Setup = {}) {
  const reads: string[] = [];
  await page.setViewportSize({ width: setup.width ?? 1440, height: setup.height ?? 900 });
  if (setup.role) await syntheticSession(page.context(), setup.role);
  await page.route("**/*", async (route: Route) => {
    const url = new URL(route.request().url());
    if (url.origin === app) return url.pathname.startsWith("/api/") ? route.abort() : route.continue();
    if (url.origin !== supabase) return route.abort();
    if (url.pathname === "/rest/v1/featured_providers") {
      reads.push(`${url.pathname}${url.search}`);
      await setup.hold;
      if (setup.placements === "fail") return route.fulfill({ status: 500, json: { message: "Synthetic outage" } });
      return route.fulfill({ json: setup.placements ?? businesses.slice(0, 4).map(placementFor) });
    }
    if (url.pathname === "/rest/v1/rpc/r0_public_providers") {
      reads.push(url.pathname);
      if (setup.listing === "fail") return route.fulfill({ status: 500, json: { message: "Synthetic outage" } });
      return route.fulfill({ json: setup.listing ?? businesses });
    }
    if (url.pathname === "/rest/v1/rpc/r0_my_trial_access" && setup.invitedFor) {
      return setup.invitedFor === "fail"
        ? route.fulfill({ status: 500, json: { message: "Synthetic outage" } })
        : route.fulfill({ json: { homeowner: true, cells: setup.invitedFor.map((service_id) => ({ zip_code: "33904", service_id, service_name: service_id, state: "active", changed_at: null })) } });
    }
    return setup.role ? route.continue() : route.fulfill({ status: 401, json: { message: "Synthetic authentication required" } });
  });
  await page.goto("/");
  return { reads };
}

const main = (page: Page) => page.getByRole("main");
const spotlight = (page: Page) => page.locator("[data-spotlight]");
const overflow = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

/** Scrolls the whole page so every lazy image is requested, then waits for them to settle. */
async function loadEverything(page: Page) {
  await page.evaluate(async () => {
    for (let y = 0; y <= document.documentElement.scrollHeight; y += 500) {
      window.scrollTo(0, y);
      await new Promise((done) => setTimeout(done, 40));
    }
    window.scrollTo(0, 0);
  });
  await expect.poll(() => page.evaluate(() => [...document.querySelectorAll("main img")].filter((img) => (img as HTMLElement).offsetParent !== null).every((img) => (img as HTMLImageElement).complete))).toBe(true);
}

test.afterEach(async ({ request }) => {
  await request.get(`${supabase}/__fixture/public-catalog?source=default`);
});

test("the page has its title, description, one h1 and the approved sections in order", async ({ page }) => {
  await open(page);
  await expect(page).toHaveTitle("Local home services in Lee County, Florida | Mercurius Marketplace");
  await expect(page.locator('meta[name="description"]')).toHaveAttribute("content", /Lee County, Florida\. Booking opens by invitation\.$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Local home services. One managed experience.");
  await expect(main(page).getByRole("heading", { level: 2 })).toHaveText([
    "What does your home need?", "More than finding a pro.", "Your home. Your plan.", "Meet the people behind the work.",
    "Know what to expect before work begins.", "Local by design.", "Reach local homeowners, grow on your terms.", "A better home service experience starts here.",
  ]);
  // The shared shell is the one every public page uses.
  await expect(page.getByRole("banner")).toHaveCount(1);
  await expect(page.getByRole("contentinfo")).toHaveCount(1);
  await expect(page.locator("header[data-public-header]")).toHaveCount(1);
});

test("the content is in the server response, before any script runs", async ({ request }) => {
  const html = await (await request.get(`${app}/`)).text();
  for (const text of [
    "Local home services.", "What does your home need?", "Lawn Care", "House Cleaning", "Pool Service", "Handyman", "More than finding a pro.",
    "Your home. Your plan.", "Build my home plan", "Meet the people behind the work.", "Know what to expect before work begins.", "Local by design.",
    "David Wilson", "CC BY 2.0", "A better home service experience starts here.",
  ]) expect(html, text).toContain(text);
  expect(html).toContain('id="bundle-builder"');
  expect(html.match(/<h1[\s>]/g)).toHaveLength(1);
  // One eager, high-priority image: the hero.
  const images = html.match(/<img\b[^>]*>/g) ?? [];
  expect(images.filter((tag) => /fetchpriority="high"/i.test(tag))).toHaveLength(1);
  expect(images.filter((tag) => /loading="eager"/.test(tag))).toHaveLength(1);
  expect(images.filter((tag) => /loading="lazy"/.test(tag)).length).toBe(images.length - 1);
});

test("with scripts off the page still shows every section and link", async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  await page.goto(`${app}/`);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  for (const name of ["What does your home need?", "Your home. Your plan.", "Local by design.", "A better home service experience starts here."]) {
    await expect(page.getByRole("heading", { level: 2, name })).toBeVisible();
  }
  await expect(page.getByRole("main").getByRole("link", { name: "Build my home plan" })).toBeVisible();
  // The provider rows need a script; the directory link beside them does not.
  await expect(page.getByRole("main").getByRole("link", { name: "Find a Pro" })).toHaveAttribute("href", "/providers");
  await context.close();
});

test("every action leads to its approved destination and none takes a request", async ({ page }) => {
  await open(page);
  const link = (name: string | RegExp) => main(page).getByRole("link", { name });
  const early = link("Join early access");
  await expect(early).toHaveCount(2);
  for (const item of await early.all()) await expect(item).toHaveAttribute("href", "/early-access");
  await expect(link("Explore services")).toHaveAttribute("href", "/services");
  await expect(link("Browse all services")).toHaveAttribute("href", "/services");
  await expect(link("See how Mercurius works")).toHaveAttribute("href", "/how-it-works");
  await expect(link("Build my home plan")).toHaveAttribute("href", "/plan-builder");
  await expect(link("Review details in Plan Builder")).toHaveAttribute("href", "/plan-builder");
  await expect(link("Find a Pro")).toHaveAttribute("href", "/providers");
  await expect(link("Explore pricing")).toHaveAttribute("href", "/pricing");
  await expect(link("Explore the vendor experience")).toHaveAttribute("href", "/vendors");
  await expect(link("Apply as a provider")).toHaveAttribute("href", "/vendors/apply");
  await expect(link("“Cape Coral, Florida”")).toHaveAttribute("href", "https://commons.wikimedia.org/wiki/File:Cape_Coral,_Florida.jpg");
  await expect(link("CC BY 2.0")).toHaveAttribute("href", "https://creativecommons.org/licenses/by/2.0/");
  await expect(page.locator('a[href^="/request"], a[href*="checkout"]')).toHaveCount(0);
  await expect(main(page)).not.toContainText("$");
  await expect(main(page)).not.toContainText("%");
  await expect(main(page).locator("form, input, select, textarea")).toHaveCount(0);
  // Every internal destination answers.
  const hrefs = await main(page).locator('a[href^="/"]').evaluateAll((links) => [...new Set(links.map((a) => (a as HTMLAnchorElement).getAttribute("href")!.split("#")[0]))]);
  for (const href of hrefs.filter((href) => !href.startsWith("/providers/"))) expect((await page.request.get(`${app}${href}`)).status(), href).toBe(200);
});

test("the four services form the mosaic, named by the catalog and linked to their pages", async ({ page }) => {
  await open(page);
  const list = page.locator("[data-home-services]");
  await expect(list).toHaveAttribute("data-home-services", "mosaic");
  await expect(list.locator("a[data-home-service]")).toHaveCount(4);
  for (const [id, name] of [["lawn-mowing", "Lawn Care"], ["house-cleaning", "House Cleaning"], ["pool-service", "Pool Service"], ["handyman", "Handyman"]]) {
    const tile = list.locator(`a[data-home-service="${id}"]`);
    await expect(tile).toContainText(name);
    expect(await tile.getAttribute("href")).toMatch(new RegExp(`^/services(/${id}|#.+)$`));
    await expect(tile.locator("img")).toHaveAttribute("alt", "");
  }
  // Lawn care is the tall tile; cleaning and pool sit beside it, above the wide handyman tile.
  const box = async (id: string) => (await list.locator(`a[data-home-service="${id}"]`).boundingBox())!;
  const [lawn, cleaning, pool, handyman] = await Promise.all(["lawn-mowing", "house-cleaning", "pool-service", "handyman"].map(box));
  expect(lawn.height).toBeGreaterThan(cleaning.height * 1.5);
  expect(Math.abs(cleaning.y - pool.y)).toBeLessThan(2);
  expect(handyman.y).toBeGreaterThan(cleaning.y + cleaning.height - 1);
  expect(handyman.width).toBeGreaterThan(cleaning.width * 1.8);
  expect(Math.abs(lawn.y + lawn.height - (handyman.y + handyman.height))).toBeLessThan(3);
});

test("a service missing from the catalog is left out and the rest form an even row", async ({ page, request }) => {
  await request.get(`${supabase}/__fixture/public-catalog?source=default&omit=pool-service`);
  await open(page);
  const list = page.locator("[data-home-services]");
  await expect(list).toHaveAttribute("data-home-services", "grid");
  await expect(list.locator("a[data-home-service]")).toHaveCount(3);
  await expect(list.locator('a[data-home-service="pool-service"]')).toHaveCount(0);
  const boxes = await list.locator("a[data-home-service] img").evaluateAll((images) => images.map((img) => img.getBoundingClientRect().height));
  expect(Math.max(...boxes) - Math.min(...boxes)).toBeLessThan(2);
  expect(await overflow(page)).toBe(0);
});

test("with no featured service in the catalog the section keeps its heading and the Services link", async ({ page, request }) => {
  await request.get(`${supabase}/__fixture/public-catalog?source=default&omit=lawn-mowing&omit=house-cleaning&omit=pool-service&omit=handyman`);
  await open(page);
  await expect(page.locator("[data-home-services]")).toHaveCount(0);
  const section = page.getByRole("region", { name: "What does your home need?" });
  await expect(section.getByRole("link", { name: "Browse all services" })).toHaveAttribute("href", "/services");
  await expect(section).toContainText("The Services page lists the full catalog.");
  await expect(section.locator("img")).toHaveCount(0);
});

test("when the catalog cannot be read the tiles use the standing service names", async ({ page, request }) => {
  await request.get(`${supabase}/__fixture/public-catalog?source=fail`);
  await open(page);
  const tiles = page.locator("[data-home-services] a[data-home-service]");
  await expect(tiles).toHaveCount(4);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  for (const tile of await tiles.all()) expect(await tile.getAttribute("href")).toMatch(/^\/services/);
});

test("provider rows are the placed, listed businesses in the order read, with two reads in all", async ({ page }) => {
  const { reads } = await open(page);
  await expect(spotlight(page)).toHaveAttribute("data-spotlight", "ready");
  const rows = spotlight(page).getByRole("listitem");
  await expect(rows).toHaveCount(4);
  await expect(rows.getByRole("link")).toHaveText([/^S?L?\s*Synthetic Lawn & Garden Co/, /Synthetic Sparkle Cleaning/, /Synthetic Pool Care/, new RegExp(LONG.slice(0, 30))]);
  for (const [index, business] of businesses.slice(0, 4).entries()) await expect(rows.nth(index).getByRole("link")).toHaveAttribute("href", `/providers/${business.id}`);
  await expect(spotlight(page)).not.toContainText("Synthetic Fifth Business");
  await expect(spotlight(page)).toContainText("Approved providers selected by Mercurius");
  // One read of placements (active, newest first, four at most) and one of the listing; none per row.
  expect(reads).toHaveLength(2);
  const placements = new URL(reads[0], supabase).searchParams;
  expect(placements.get("is_active")).toBe("eq.true");
  expect(placements.get("order")).toBe("created_at.desc");
  expect(placements.get("limit")).toBe("4");
  expect(reads[1]).toBe("/rest/v1/rpc/r0_public_providers");
  // A missing or broken logo falls back to initials; the section photo is never a row's image.
  await rows.nth(1).scrollIntoViewIfNeeded();
  await expect(rows.nth(1)).toContainText("SS");
  await expect(rows.nth(0)).toContainText("SL");
  await expect(rows.locator('img[src^="/images/home/"]')).toHaveCount(0);
  await expect(main(page)).toContainText("Representative image; not a listed provider.");
});

for (const count of [1, 2, 3]) {
  test(`${count} placed business${count > 1 ? "es" : ""} show${count > 1 ? "" : "s"} as ${count} row${count > 1 ? "s" : ""} with no filler`, async ({ page }) => {
    await open(page, { placements: businesses.slice(0, count).map(placementFor) });
    await expect(spotlight(page).getByRole("listitem")).toHaveCount(count);
    expect(await overflow(page)).toBe(0);
  });
}

test("a placement whose business left the public listing is not shown or replaced", async ({ page }) => {
  await open(page, { listing: [businesses[0], businesses[2], businesses[4]] });
  const rows = spotlight(page).getByRole("listitem");
  await expect(rows).toHaveCount(2);
  await expect(spotlight(page)).not.toContainText("Synthetic Sparkle Cleaning");
  await expect(spotlight(page)).not.toContainText("Synthetic Fifth Business");
});

test("with no placements the section says so and points to the directory, without reading the listing", async ({ page }) => {
  const { reads } = await open(page, { placements: [] });
  await expect(spotlight(page)).toHaveAttribute("data-spotlight", "empty");
  await expect(spotlight(page)).toContainText("Featured placements are currently being curated.");
  await expect(spotlight(page).getByRole("link", { name: "Browse the provider directory" })).toHaveAttribute("href", "/providers");
  await expect(spotlight(page).getByRole("listitem")).toHaveCount(0);
  expect(reads).toHaveLength(1);
});

test("placements none of whose businesses are listed read as none", async ({ page }) => {
  await open(page, { listing: [businesses[4]] });
  await expect(spotlight(page)).toHaveAttribute("data-spotlight", "empty");
});

for (const failing of ["placements", "listing"] as const) {
  test(`a failed read of the ${failing} is an error state, never an empty list or an invented business`, async ({ page }) => {
    await open(page, { [failing]: "fail" });
    await expect(spotlight(page)).toHaveAttribute("data-spotlight", "error");
    await expect(spotlight(page)).toContainText("Spotlight placements could not be confirmed right now.");
    await expect(spotlight(page).getByRole("link", { name: "Browse the provider directory" })).toHaveAttribute("href", "/providers");
    await expect(spotlight(page).getByRole("listitem")).toHaveCount(0);
    // The rest of the page is unaffected.
    await expect(page.getByRole("heading", { level: 2, name: "Know what to expect before work begins." })).toBeVisible();
  });
}

test("while the rows load the section announces it and keeps its place", async ({ page }) => {
  let release = () => {};
  const hold = new Promise<void>((done) => { release = done; });
  await open(page, { hold });
  await expect(spotlight(page)).toHaveAttribute("data-spotlight", "loading");
  await expect(spotlight(page).getByRole("status")).toContainText("Loading provider profiles");
  release();
  await expect(spotlight(page)).toHaveAttribute("data-spotlight", "ready");
});

test("a long business name wraps inside its row at 320px", async ({ page }) => {
  await open(page, { width: 320, height: 720 });
  const row = spotlight(page).getByRole("listitem").nth(3);
  await expect(row).toContainText(LONG);
  const [rowBox, list] = [await row.boundingBox(), await spotlight(page).boundingBox()];
  expect(rowBox!.x + rowBox!.width).toBeLessThanOrEqual(list!.x + list!.width + 0.5);
  expect(await overflow(page)).toBe(0);
});

test("the Plan Builder preview is static, keeps its anchor and stores nothing", async ({ page }) => {
  await open(page);
  const callout = page.getByRole("region", { name: "Your home. Your plan." });
  await expect(callout).toHaveAttribute("id", "bundle-builder");
  await expect(callout.locator("[data-plan-preview]")).toContainText("Illustrative preview");
  await expect(callout.locator("[data-plan-preview]")).toContainText("Illustrative example · not a quote");
  await expect(callout).toContainText("No request is placed by viewing this preview.");
  await expect(callout.locator("button, input, select, textarea, [role=checkbox], [role=switch], [role=slider]")).toHaveCount(0);
  await expect(callout).not.toContainText("$");
  await expect(callout).not.toContainText(/ZIP|total|per (visit|month)/i);
  await loadEverything(page);
  expect(await page.evaluate(() => ({ local: Object.keys(localStorage).filter((key) => /plan|bundle|handoff/i.test(key)), session: Object.keys(sessionStorage).filter((key) => /plan|bundle|handoff/i.test(key)) }))).toEqual({ local: [], session: [] });
  // The anchor older links use still lands on the section.
  await page.goto("/#bundle-builder");
  await expect(callout).toBeInViewport();
});

test("fourteen image placements on a wide screen, ten on a phone, all loaded from the reviewed set", async ({ page }) => {
  const visibleImages = () => page.evaluate(() => [...document.querySelectorAll("main img")].filter((img) => (img as HTMLElement).offsetParent !== null)
    .map((img) => ({ src: (img as HTMLImageElement).currentSrc, ok: (img as HTMLImageElement).naturalWidth > 0, alt: img.getAttribute("alt"), loading: img.getAttribute("loading") })));
  await open(page, { placements: [] });
  await loadEverything(page);
  const wide = await visibleImages();
  expect(wide).toHaveLength(14);
  expect(wide.filter(({ loading }) => loading === "eager")).toHaveLength(1);
  for (const image of wide) {
    expect(image.ok, image.src).toBe(true);
    expect(new URL(image.src).pathname).toMatch(/^\/images\/home\/[a-z0-9-]+-full-\d+\.webp$/);
    expect(image.alt).not.toBeNull();
  }
  expect(new Set(wide.map(({ src }) => new URL(src).pathname.replace(/-full-\d+\.webp$/, ""))).size).toBe(10);
  await expect(page.locator("[data-plan-rail]")).toBeVisible();

  await page.setViewportSize({ width: 390, height: 844 });
  await page.reload();
  await loadEverything(page);
  const narrow = await visibleImages();
  expect(narrow).toHaveLength(10);
  for (const image of narrow) expect(image.ok, image.src).toBe(true);
  await expect(page.locator("[data-plan-rail]")).toBeHidden();
});

test("only the hero image is requested before the visitor scrolls", async ({ page }) => {
  const images: string[] = [];
  page.on("request", (request) => { if (new URL(request.url()).pathname.startsWith("/images/home/")) images.push(new URL(request.url()).pathname); });
  await open(page, { width: 390, height: 844, placements: [] });
  await page.waitForLoadState("networkidle");
  expect(images.filter((path) => path.includes("/hero-"))).toHaveLength(1);
  // The browser may fetch the next image early; those far below the first screen wait.
  for (const key of ["cape-coral-aerial", "vendor-recruitment", "closing-home"]) expect(images.filter((path) => path.includes(key)), key).toEqual([]);
});

for (const width of [320, 390, 768, 1024, 1440]) {
  test(`the page reflows at ${width}px with no sideways scroll, clipped text or small target`, async ({ page }) => {
    await open(page, { width, height: 900 });
    await expect(spotlight(page)).toHaveAttribute("data-spotlight", "ready");
    await loadEverything(page);
    expect(await overflow(page)).toBe(0);
    // Nothing in the page body is wider than the viewport or pushed outside it.
    const stray = await page.evaluate((viewport) => [...document.querySelectorAll("main *")].filter((node) => {
      const box = node.getBoundingClientRect();
      return box.width > 0 && (box.right > viewport + 0.5 || box.left < -0.5);
    }).map((node) => `${node.tagName}.${(node as HTMLElement).className}`.slice(0, 80)), width);
    expect(stray).toEqual([]);
    // Text is not cut off inside its own box.
    const clipped = await page.evaluate(() => [...document.querySelectorAll("main h1, main h2, main h3, main p, main a, main li span")].filter((node) => {
      const style = getComputedStyle(node);
      return node.scrollWidth > node.clientWidth + 1 && style.overflowX !== "visible" && style.display !== "inline";
    }).map((node) => node.textContent?.slice(0, 40)));
    expect(clipped).toEqual([]);
    // WCAG 2.2 target size: standalone actions are at least 44px tall (links inside a sentence are exempt).
    const small = await page.evaluate(() => [...document.querySelectorAll("main a")].filter((link) => {
      const box = link.getBoundingClientRect();
      const inline = getComputedStyle(link).display === "inline";
      return box.width > 0 && !inline && box.height < 44;
    }).map((link) => `${link.textContent?.trim().slice(0, 40)} ${Math.round(link.getBoundingClientRect().height)}`));
    expect(small).toEqual([]);
  });
}

for (const width of [320, 1440]) {
  test(`the page has no detectable accessibility violations at ${width}px`, async ({ page }) => {
    await open(page, { width });
    await expect(spotlight(page)).toHaveAttribute("data-spotlight", "ready");
    await loadEverything(page);
    const results = await new AxeBuilder({ page }).withTags(tags).analyze();
    expect(results.violations.map(({ id, nodes }) => `${id}: ${nodes.map((node) => node.target.join(" ")).join(", ")}`)).toEqual([]);
  });
}

for (const state of ["empty", "error"] as const) {
  test(`the ${state} provider state has no detectable accessibility violations`, async ({ page }) => {
    await open(page, { width: 390, placements: state === "empty" ? [] : "fail" });
    await expect(spotlight(page)).toHaveAttribute("data-spotlight", state);
    const results = await new AxeBuilder({ page }).withTags(tags).include("main").analyze();
    expect(results.violations.map(({ id }) => id)).toEqual([]);
  });
}

test("the keyboard reaches every action in reading order with a visible focus ring", async ({ page }) => {
  await open(page, { placements: businesses.slice(0, 1).map(placementFor) });
  await expect(spotlight(page)).toHaveAttribute("data-spotlight", "ready");
  const expected = await main(page).locator("a[href]").evaluateAll((links) => links.filter((link) => (link as HTMLElement).offsetParent !== null).map((link) => link.textContent!.trim()));
  await main(page).locator("a[href]").first().focus();
  const reached: string[] = [];
  for (let index = 0; index < expected.length; index += 1) {
    const focused = page.locator(":focus");
    reached.push((await focused.textContent())!.trim());
    const ring = await focused.evaluate((node) => { const style = getComputedStyle(node); return style.outlineStyle !== "none" && parseFloat(style.outlineWidth) > 0 || style.boxShadow !== "none"; });
    expect(ring, reached.at(-1)).toBe(true);
    await page.keyboard.press("Tab");
  }
  expect(reached).toEqual(expected);
  expect(expected[0]).toBe("Join early access");
});

test("the page is white, with navy for early access and green for the plan and vendor actions", async ({ page }) => {
  await open(page);
  const colour = (locator: ReturnType<Page["locator"]>, property: string) => locator.evaluate((node, name) => getComputedStyle(node).getPropertyValue(name), property);
  expect(await colour(page.locator("body"), "background-color")).toBe("rgb(255, 255, 255)");
  // No tinted band: every section is transparent over the white page.
  const tinted = await page.evaluate(() => [...document.querySelectorAll("main section")].map((section) => getComputedStyle(section).backgroundColor).filter((value) => !["rgba(0, 0, 0, 0)", "rgb(255, 255, 255)"].includes(value)));
  expect(tinted).toEqual([]);
  const early = await colour(main(page).getByRole("link", { name: "Join early access" }).first(), "background-color");
  const plan = await colour(main(page).getByRole("link", { name: "Build my home plan" }), "background-color");
  const vendor = await colour(main(page).getByRole("link", { name: "Explore the vendor experience" }), "background-color");
  expect(plan).toBe(vendor);
  expect(early).not.toBe(plan);
  expect(await colour(page.locator("html"), "color-scheme")).toContain("light");
  // Type comes from the shared shell: the page sets no family of its own.
  expect(await colour(page.getByRole("heading", { level: 1 }), "font-family")).toBe(await colour(page.getByRole("banner"), "font-family"));
  // TRACE-217: that family is Geist, loaded, not the system fallback (the variable has to sit on <html>).
  expect(await colour(page.locator("body"), "font-family")).toMatch(/^GeistSans/);
  expect(await page.evaluate(async () => { await document.fonts.ready; return [...document.fonts].some((font) => font.family === "GeistSans" && font.status === "loaded"); })).toBe(true);
});

test("nothing on the page moves by itself, with or without reduced motion", async ({ browser }) => {
  const context = await browser.newContext({ reducedMotion: "no-preference", viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  await page.route("**/*", (route) => (new URL(route.request().url()).origin === app ? route.continue() : route.fulfill({ status: 401, json: {} })));
  await page.goto(`${app}/`);
  const moving = await page.evaluate(() => [...document.querySelectorAll("main *")].filter((node) => {
    const style = getComputedStyle(node);
    return style.animationName !== "none" || parseFloat(style.opacity) < 1;
  }).map((node) => `${node.tagName}.${(node as HTMLElement).className}`.slice(0, 60)));
  expect(moving).toEqual([]);
  await context.close();
});

test("the page keeps a stable layout while images and provider rows arrive", async ({ page }) => {
  await page.addInitScript(() => {
    (window as unknown as { __cls: number }).__cls = 0;
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries() as unknown as { hadRecentInput: boolean; value: number }[]) if (!entry.hadRecentInput) (window as unknown as { __cls: number }).__cls += entry.value;
    }).observe({ type: "layout-shift", buffered: true });
  });
  await open(page, { width: 390, height: 844 });
  await expect(spotlight(page)).toHaveAttribute("data-spotlight", "ready");
  await loadEverything(page);
  expect(await page.evaluate(() => (window as unknown as { __cls: number }).__cls)).toBeLessThan(0.1);
});

test.describe("signed-in visitors", () => {
  for (const role of ["homeowner", "vendor", "admin"] as const) {
    test(`a signed-in ${role} sees the same page body, with no request link`, async ({ page }) => {
      await open(page, { role, invitedFor: role === "homeowner" ? [] : undefined });
      await expect(page.getByRole("heading", { level: 1 })).toHaveText("Local home services. One managed experience.");
      await expect(main(page).getByRole("link", { name: "Join early access" }).first()).toHaveAttribute("href", "/early-access");
      await expect(main(page).locator('a[href^="/request"]')).toHaveCount(0);
      await expect(main(page).locator("[data-home-services] a[data-home-service]")).toHaveCount(4);
    });
  }

  for (const [label, invitedFor] of [["an invited homeowner", ["pool-service"]], ["a homeowner whose invitation could not be read", "fail"]] as const) {
    test(`${label} gets no request action from the page body`, async ({ page }) => {
      await open(page, { role: "homeowner", invitedFor: invitedFor as string[] | "fail" });
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await expect(main(page).locator('a[href^="/request"]')).toHaveCount(0);
      await expect(main(page).getByRole("link", { name: /^(Request|Book)/i })).toHaveCount(0);
    });
  }
});

// TRACE-221: on large screens the page grows with the window, and the header lines up with it.
const edges = (page: Page) => page.evaluate(() => {
  const left = (node: Element | null) => Math.round(node!.getBoundingClientRect().left);
  const right = (node: Element | null) => Math.round(node!.getBoundingClientRect().right);
  const actions = [...document.querySelectorAll("[data-public-header] a, [data-public-header] button")].filter((node) => (node as HTMLElement).offsetParent);
  return {
    logo: left(document.querySelector("[data-public-header] a")), heading: left(document.querySelector("h1")),
    headerRight: Math.max(...actions.map(right)), contentRight: right(document.querySelector("main section > *")),
    footerLeft: left(document.querySelector("footer .container-wide > *")),
    sideways: document.documentElement.scrollWidth - document.documentElement.clientWidth, width: document.documentElement.clientWidth,
  };
});

for (const [width, content] of [[1280, 1216], [1439, 1216], [1440, 1324], [1920, 1606], [2560, 1600]] as const) {
  test(`at ${width}px the content is ${content}px wide and the header and footer share its edges`, async ({ page }) => {
    await open(page, { width, height: 1000 });
    await expect(spotlight(page)).toHaveAttribute("data-spotlight", "ready");
    const found = await edges(page);
    expect(found.sideways).toBe(0);
    expect(Math.abs(found.contentRight - found.heading - content)).toBeLessThanOrEqual(2);
    expect(found.logo).toBe(found.heading);
    expect(found.footerLeft).toBe(found.heading);
    expect(Math.abs(found.headerRight - found.contentRight)).toBeLessThanOrEqual(1);
    // Centred: the same margin on both sides.
    expect(Math.abs(found.heading - (found.width - found.contentRight))).toBeLessThanOrEqual(1);
  });
}

test("at 1920px every photo is served a file at least as wide as it is shown", async ({ page }) => {
  await open(page, { width: 1920, height: 1080 });
  await expect(spotlight(page)).toHaveAttribute("data-spotlight", "ready");
  await loadEverything(page);
  const short = await page.evaluate(() => [...document.querySelectorAll<HTMLImageElement>("main img")]
    .filter((image) => image.offsetParent && image.getBoundingClientRect().width > 100)
    .filter((image) => image.naturalWidth < Math.floor(image.getBoundingClientRect().width))
    .map((image) => `${image.currentSrc.split("/").pop()} shown at ${Math.round(image.getBoundingClientRect().width)}`));
  expect(short).toEqual([]);
});

test("a page that has not opted in keeps the 1280px column, with the header on the same edges", async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1000 });
  await page.goto("/how-it-works");
  const found = await page.evaluate(() => {
    const box = (node: Element | null) => node!.getBoundingClientRect();
    return { logo: Math.round(box(document.querySelector("[data-public-header] a")).left), column: Math.round(box(document.querySelector("main .container-wide")).width), columnLeft: Math.round(box(document.querySelector("main .container-wide")).left) };
  });
  expect(found.column).toBe(1280);
  expect(found.logo).toBe(found.columnLeft + 32);
});
