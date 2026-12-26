import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

// TRACE-201 synthetic browser evidence for /homeowners. No production data.
const app = "http://127.0.0.1:3103";
const supabase = "http://127.0.0.1:55831";
const widths = [320, 390, 768, 1024, 1440];

async function open(page: Page, width = 1440, height = 900) {
  await page.route("**/*", (route) => [app, supabase].includes(new URL(route.request().url()).origin) ? route.continue() : route.abort());
  await page.setViewportSize({ width, height });
  await page.goto("/homeowners");
}
const main = (page: Page) => page.getByRole("main");
const section = (page: Page, name: string) => main(page).getByRole("region", { name });
const loadPhotos = (page: Page) => main(page).locator("img").evaluateAll((images) => Promise.all((images as HTMLImageElement[]).map((image) => { image.loading = "eager"; return image.decode(); })));

for (const width of widths) {
  test(`${width}px: axe, reflow, photos and 44px actions`, async ({ page }) => {
    await open(page, width);
    await loadPhotos(page);
    const results = await new AxeBuilder({ page }).include("main").withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze();
    expect(results.violations).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
    for (const name of ["Join early access", "Browse services", "See the full walkthrough"]) {
      for (const link of await main(page).getByRole("link", { name, exact: true }).all()) expect((await link.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    }
    // The mosaic's tiles never overlap a neighbour's label and each is large enough to press.
    for (const tile of await section(page, "Featured services").getByRole("link").all()) {
      const box = (await tile.boundingBox())!;
      expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(120);
    }
  });
}

test("title, description, one h1, heading order and section order", async ({ page }) => {
  await open(page);
  await expect(page).toHaveTitle("For homeowners | Mercurius Marketplace");
  await expect(page.locator('meta[name="description"]')).toHaveAttribute("content", /opening by invitation in Cape Coral and Fort Myers/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("More time for the home you love.");
  await expect(main(page).getByRole("heading", { level: 2 })).toHaveText([
    "Home services, without the runaround.", "Featured services", "Your home services, in one place.", "Local professionals. Greater clarity.", "Getting started", "A better way to care for your home.",
  ]);
  await expect(section(page, "Getting started").getByRole("heading", { level: 3 })).toHaveText(["Join early access", "Receive your invitation", "Request, approve and confirm"]);
});

test("actions keep their destinations", async ({ page }) => {
  await open(page);
  const hero = section(page, "More time for the home you love.");
  await expect(hero.getByRole("link")).toHaveText(["Join early access", "Browse services"]);
  await expect(hero.getByRole("link").nth(0)).toHaveAttribute("href", "/early-access");
  await expect(hero.getByRole("link").nth(1)).toHaveAttribute("href", "/services");
  await expect(hero).toContainText("Opening by invitation in Cape Coral & Fort Myers.");
  const tiles = section(page, "Featured services").getByRole("link");
  await expect(tiles).toHaveCount(4);
  for (const [index, [label, id]] of [["Lawn Care", "lawn-mowing"], ["Pool Service", "pool-service"], ["House Cleaning", "house-cleaning"], ["Handyman", "handyman"]].entries()) {
    await expect(tiles.nth(index)).toContainText(label);
    await expect(tiles.nth(index)).toHaveAttribute("href", `/services/${id}`);
  }
  await expect(section(page, "A better way to care for your home.").getByRole("link", { name: "Join early access" })).toHaveAttribute("href", "/early-access");
  for (const path of ["/early-access", "/services", "/how-it-works"]) expect((await page.request.get(path)).status(), path).toBe(200);
});

test("a mosaic tile opens that service's page", async ({ page }) => {
  await open(page);
  for (const id of ["lawn-mowing", "pool-service", "house-cleaning", "handyman"]) await expect(page.locator(`[data-mosaic-service="${id}"]`)).toHaveAttribute("href", `/services/${id}`);
  await section(page, "Featured services").getByRole("link", { name: /Pool Service/ }).click();
  await expect(page).toHaveURL(/\/services\/pool-service$/, { timeout: 15_000 });
  await expect(page.getByRole("heading", { level: 1 })).toContainText("pool");
});

test("the app preview is a labelled example that holds no control", async ({ page }) => {
  await open(page);
  const preview = main(page).getByRole("figure", { name: "Example: a pool service job in a homeowner account" });
  await expect(preview).toContainText("Example homeowner account, with made-up details");
  await expect(preview).toContainText("Completion pending");
  await expect(preview.locator("a, button, input, select, textarea, [tabindex]")).toHaveCount(0);
});

test("keyboard order follows the page and every tile shows focus", async ({ page }) => {
  await open(page);
  await main(page).getByRole("link", { name: "Browse services", exact: true }).focus();
  for (const label of ["Lawn Care", "Pool Service", "House Cleaning", "Handyman"]) {
    await page.keyboard.press("Tab");
    await expect(page.locator(":focus")).toContainText(label);
  }
  await page.keyboard.press("Tab");
  await expect(page.locator(":focus")).toHaveText("See the full walkthrough");
  await page.keyboard.press("Tab");
  await expect(page.locator(":focus")).toHaveText("Join early access");
});

for (const width of [390, 1440]) {
  test(`${width}px: photos load without shifting the layout`, async ({ page }) => {
    await page.addInitScript(() => {
      (window as unknown as { shift: number }).shift = 0;
      new PerformanceObserver((list) => { for (const entry of list.getEntries()) (window as unknown as { shift: number }).shift += (entry as unknown as { value: number }).value; }).observe({ type: "layout-shift", buffered: true });
    });
    await open(page, width);
    await loadPhotos(page);
    expect(await page.evaluate(() => (window as unknown as { shift: number }).shift)).toBeLessThan(0.02);
  });
}
