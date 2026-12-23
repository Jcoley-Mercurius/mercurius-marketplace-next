import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Locator, type Page } from "@playwright/test";

// TRACE-200 synthetic browser evidence for the /how-it-works walkthrough, the /homeowners
// introduction and the /vendors provider walkthrough. No production data.
const app = "http://127.0.0.1:3103";
const supabase = "http://127.0.0.1:55831";
const widths = [320, 390, 768, 1024, 1440];

async function open(page: Page, path: string, width = 1440, height = 900) {
  await page.route("**/*", (route) => [app, supabase].includes(new URL(route.request().url()).origin) ? route.continue() : route.abort());
  await page.setViewportSize({ width, height });
  await page.goto(path);
}
const main = (page: Page) => page.getByRole("main");
const section = (page: Page, name: string) => main(page).getByRole("region", { name });
const loadPhotos = (scope: Locator) => scope.locator("img").evaluateAll((images) => Promise.all((images as HTMLImageElement[]).map((image) => { image.loading = "eager"; return image.decode(); })));

async function expectNoOverflow(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
}
async function expectAccessible(page: Page, include: string) {
  const results = await new AxeBuilder({ page }).include(include).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze();
  expect(results.violations).toEqual([]);
}

test.describe("/how-it-works", () => {
  for (const width of widths) {
    test(`${width}px: axe, reflow, photos and 44px actions`, async ({ page }) => {
      await open(page, "/how-it-works", width);
      await expectAccessible(page, "main");
      await expectNoOverflow(page);
      await loadPhotos(main(page));
      for (const name of ["Join early access", "Browse services"]) {
        for (const link of await main(page).getByRole("link", { name, exact: true }).all()) expect((await link.boundingBox())!.height).toBeGreaterThanOrEqual(44);
      }
    });
  }

  test("actions keep their hierarchy and destinations, and the title is unchanged", async ({ page }) => {
    await open(page, "/how-it-works");
    await expect(page).toHaveTitle("Mercurius Marketplace");
    await expect(page.locator('meta[name="description"]')).toHaveAttribute("content", "Managed home services with local providers throughout Lee County, Florida");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("How booking a home service works");
    for (const name of ["How booking a home service works", "Tell us what your home needs"]) {
      const links = section(page, name).getByRole("link");
      await expect(links).toHaveText(["Join early access", "Browse services"]);
      await expect(links.nth(0)).toHaveAttribute("href", "/early-access");
      await expect(links.nth(1)).toHaveAttribute("href", "/services");
    }
    await expect(main(page).getByRole("link", { name: "Read the full policy" })).toHaveAttribute("href", "/reschedule-policy");
    await expect(main(page).getByRole("link", { name: "Contact us" })).toHaveAttribute("href", "/contact");
    for (const path of ["/early-access", "/services", "/reschedule-policy", "/contact"]) expect((await page.request.get(path)).status(), path).toBe(200);
  });

  test("five steps each say who does what, with a labelled example that holds no control", async ({ page }) => {
    await open(page, "/how-it-works");
    const walkthrough = section(page, "Once you’re invited: one job, start to finish");
    await expect(walkthrough.getByRole("heading", { level: 3 })).toHaveText([
      "Choose a service and describe the job", "Get matched with a provider", "See the price before work starts", "Set the time and pay", "Check the finished work",
    ]);
    for (const name of ["request", "match", "quote", "appointment", "completion update"]) await expect(walkthrough.getByRole("figure", { name: `Example: ${name}` })).toBeVisible();
    await expect(walkthrough.getByRole("term").filter({ hasText: /^You$/ })).toHaveCount(5);
    await expect(walkthrough.locator("a, button, input")).toHaveCount(0);
  });

  test("keyboard: the page's links follow reading order with a visible focus ring", async ({ page }) => {
    await open(page, "/how-it-works");
    await page.locator("#main-content").focus();
    for (const name of ["Join early access", "Browse services", "Read the full policy", "Contact us", "Join early access", "Browse services"]) {
      await page.keyboard.press("Tab");
      const focused = page.locator(":focus");
      await expect(focused).toHaveText(name);
      expect(await focused.evaluate((element) => { const style = getComputedStyle(element); return style.outlineStyle !== "none" && style.outlineWidth !== "0px" || style.boxShadow !== "none"; })).toBe(true);
    }
    await section(page, "How booking a home service works").getByRole("link", { name: "Join early access" }).focus();
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/\/early-access$/, { timeout: 15_000 });
  });

  for (const width of [390, 1440]) {
    test(`${width}px: photos loading late never move the layout`, async ({ page }) => {
      await page.addInitScript(() => {
        (window as unknown as { shift: number }).shift = 0;
        new PerformanceObserver((list) => { for (const entry of list.getEntries()) (window as unknown as { shift: number }).shift += (entry as unknown as { value: number }).value; }).observe({ type: "layout-shift", buffered: true });
      });
      await open(page, "/how-it-works", width);
      await loadPhotos(main(page));
      expect(await page.evaluate(() => (window as unknown as { shift: number }).shift)).toBeLessThan(0.02);
    });
  }
});

test.describe("/homeowners introduction", () => {
  for (const width of [320, 1440]) {
    test(`${width}px: three short steps lead to the full walkthrough`, async ({ page }) => {
      await open(page, "/homeowners", width);
      const intro = section(page, "Getting started");
      await expect(intro.getByRole("listitem")).toHaveCount(3);
      await expect(intro.getByRole("link")).toHaveCount(1);
      await expectAccessible(page, '[aria-labelledby="getting-started-title"]');
      await expectNoOverflow(page);
      await intro.getByRole("link", { name: "See the full walkthrough" }).click();
      await expect(page).toHaveURL(/\/how-it-works$/, { timeout: 15_000 });
    });
  }
});

test.describe("/vendors walkthrough", () => {
  for (const width of widths) {
    test(`${width}px: axe and reflow`, async ({ page }) => {
      await open(page, "/vendors", width);
      await expectAccessible(page, "#how-it-works");
      await expectNoOverflow(page);
      await loadPhotos(page.locator("#how-it-works"));
      await expect(section(page, "How it works for providers").getByRole("heading", { level: 3 })).toHaveText(["Apply", "We review your application", "Set up your profile", "Answer matched offers", "Finish the work and get paid"]);
    });
  }

  for (const width of [390, 1440]) {
    test(`${width}px: both See How It Works links open the section by keyboard, clear of the header`, async ({ page }) => {
      await open(page, "/vendors", width);
      const links = main(page).getByRole("link", { name: "See How It Works" });
      await expect(links).toHaveCount(2);
      for (const index of [0, 1]) {
        await page.goto("/vendors");
        await links.nth(index).focus();
        await page.keyboard.press("Enter");
        await expect(page).toHaveURL(/\/vendors#how-it-works$/);
        const title = page.getByRole("heading", { name: "How it works for providers" });
        await expect(title).toBeInViewport({ ratio: 1 });
        const header = (await page.getByRole("banner").boundingBox())!;
        await expect.poll(async () => (await title.boundingBox())!.y).toBeGreaterThanOrEqual(header.y + header.height);
        // Focus moved with the link: the next Tab reaches the section's own action.
        await page.keyboard.press("Tab");
        await expect(page.locator(":focus")).toHaveText("Apply to Join");
        await expect(page.locator(":focus")).toHaveAttribute("href", "/vendors/apply");
      }
    });
  }

  test("Apply to Join stays the primary action and its destination works", async ({ page }) => {
    await open(page, "/vendors");
    const apply = main(page).getByRole("link", { name: "Apply to Join" });
    await expect(apply).toHaveCount(2);
    for (const link of await apply.all()) await expect(link).toHaveAttribute("href", "/vendors/apply");
    await expect(page.locator('main a[href="/how-it-works"]')).toHaveCount(0);
    expect((await page.request.get("/vendors/apply")).status()).toBe(200);
  });
});
