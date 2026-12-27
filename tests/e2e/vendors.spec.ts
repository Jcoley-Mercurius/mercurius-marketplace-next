import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

// TRACE-202 synthetic browser evidence for /vendors. No production data.
const app = "http://127.0.0.1:3103";
const supabase = "http://127.0.0.1:55831";
const widths = [320, 390, 768, 1024, 1440];

async function open(page: Page, width = 1440, height = 900) {
  await page.route("**/*", (route) => [app, supabase].includes(new URL(route.request().url()).origin) ? route.continue() : route.abort());
  await page.setViewportSize({ width, height });
  await page.goto("/vendors");
}
const main = (page: Page) => page.getByRole("main");
const section = (page: Page, name: string) => main(page).getByRole("region", { name });
const loadPhotos = (page: Page) => main(page).locator("img").evaluateAll((images) => Promise.all((images as HTMLImageElement[]).map((image) => { image.loading = "eager"; return image.decode(); })));
const headline = "Reach local homeowners, grow on your terms.";

for (const width of widths) {
  test(`${width}px: axe, reflow, photos, 44px actions and the headline wrap`, async ({ page }) => {
    await open(page, width);
    await loadPhotos(page);
    const results = await new AxeBuilder({ page }).include("main").withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze();
    expect(results.violations).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
    for (const name of ["Apply as a provider", "See how it works", "Browse live provider profiles", "Contact Mercurius"]) {
      for (const link of await main(page).getByRole("link", { name, exact: true }).all()) expect((await link.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    }
    for (const summary of await main(page).locator("summary").all()) expect((await summary.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    // "your terms." never splits, and the headline never runs under the photo.
    const title = page.getByRole("heading", { level: 1 });
    expect(await title.locator("span").evaluate((span) => span.getClientRects().length)).toBe(1);
    const text = await title.evaluate((heading) => { const range = document.createRange(); range.selectNodeContents(heading); return Math.max(...[...range.getClientRects()].map((rect) => rect.right)); });
    const photo = (await page.locator("[data-vendors-hero-photo]").boundingBox())!;
    if (width >= 1024) expect(text).toBeLessThanOrEqual(photo.x + photo.width * 0.12);
  });
}

test("title, description, one h1, heading order and section order", async ({ page }) => {
  await open(page);
  await expect(page).toHaveTitle("For vendors | Mercurius Marketplace");
  await expect(page.locator('meta[name="description"]')).toHaveAttribute("content", /Cape Coral, Fort Myers and greater Lee County/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(headline);
  await expect(main(page).getByRole("heading", { level: 2 })).toHaveText([
    "What Mercurius handles for you.", "Your Marketplace work, in one place.", "More ways to build your business.", "How to get started", "Join the local provider network.",
  ]);
  await expect(section(page, "More ways to build your business.").getByRole("heading", { level: 3 })).toHaveText(["Quote tools", "Route planning", "Business insights", "Community opportunities"]);
  await expect(section(page, "How to get started").getByRole("heading", { level: 3 })).toHaveText(["Apply", "Set up your profile", "Choose your jobs", "Before you apply"]);
});

test("the terms row states the fee, the commission and the choice", async ({ page }) => {
  await open(page);
  await expect(main(page).getByRole("list", { name: "Marketplace terms" }).getByRole("listitem")).toHaveText([
    "Free to joinNo setup fee or lead fees", "10% commissionOn completed Marketplace jobs", "You choose the workAccept or decline matched offers",
  ]);
});

test("actions keep their destinations, in the page and in the header", async ({ page }) => {
  await open(page);
  const hero = section(page, headline);
  await expect(hero.getByRole("link")).toHaveText(["Apply as a provider", "See how it works"]);
  await expect(hero).toContainText("Cape Coral, Fort Myers & greater Lee County");
  const apply = main(page).getByRole("link", { name: "Apply as a provider" });
  await expect(apply).toHaveCount(2);
  for (const link of await apply.all()) await expect(link).toHaveAttribute("href", "/vendors/apply");
  await expect(page.getByRole("banner").getByRole("link", { name: "Apply as a provider" })).toHaveAttribute("href", "/vendors/apply");
  await expect(page.getByRole("banner").getByRole("link", { name: "For Vendors" })).toHaveAttribute("aria-current", "page");
  await expect(main(page).getByRole("link", { name: "Browse live provider profiles" })).toHaveAttribute("href", "/providers");
  await expect(main(page).getByRole("link", { name: "Contact Mercurius" })).toHaveAttribute("href", "/contact");
  for (const path of ["/vendors/apply", "/providers", "/contact"]) expect((await page.request.get(path)).status(), path).toBe(200);
  // TRACE-216: the application has its own focused header, without the marketing actions.
  await page.goto("/vendors/apply");
  await expect(page.getByRole("banner").getByRole("link", { name: "For Vendors" })).toHaveAttribute("href", "/vendors");
  await expect(page.getByRole("banner").getByRole("link", { name: "Join early access" })).toHaveCount(0);
  // Elsewhere the header keeps its early-access action.
  for (const path of ["/providers", "/contact", "/how-it-works"]) {
    await page.goto(path);
    await expect(page.getByRole("banner").getByRole("link", { name: "Join early access" }), path).toHaveAttribute("href", "/early-access");
  }
});

for (const width of [390, 1440]) {
  test(`${width}px: See how it works opens the steps by keyboard, clear of the header`, async ({ page }) => {
    await open(page, width);
    await main(page).getByRole("link", { name: "See how it works" }).focus();
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/\/vendors#how-it-works$/);
    const title = page.getByRole("heading", { name: "How to get started" });
    await expect(title).toBeInViewport({ ratio: 1 });
    const header = (await page.getByRole("banner").boundingBox())!;
    await expect.poll(async () => (await title.boundingBox())!.y).toBeGreaterThanOrEqual(header.y + header.height);
    // Focus moved with the link: the next Tab reaches the first answer.
    await page.keyboard.press("Tab");
    await expect(page.locator(":focus")).toHaveText("What does it cost?");
  });
}

test("the answers open by keyboard and carry the payout and eligibility terms", async ({ page }) => {
  await open(page);
  const steps = section(page, "How to get started");
  await expect(steps.locator("summary")).toHaveText(["What does it cost?", "What do I need to apply?", "How do approval and storefront review work?", "How do matched offers work?", "When am I paid?"]);
  const paid = steps.locator("details").nth(4);
  await expect(paid.locator("p")).toBeHidden();
  await paid.locator("summary").focus();
  await page.keyboard.press("Enter");
  await expect(paid.locator("p")).toContainText("A payout becomes eligible 48 hours after the homeowner confirms the work is complete");
  const cost = steps.locator("details").nth(0);
  await cost.locator("summary").click();
  await expect(cost.locator("p")).toHaveText("Joining is free, with no setup fee or lead fees. On a completed Marketplace job, Mercurius keeps 10% of the service subtotal. Tips are all yours.");
  await expect(steps).toContainText("Homeowner booking opens by invitation. Early offers may be limited.");
});

test("the portal preview is a labelled illustration that holds no control", async ({ page }) => {
  await open(page);
  const preview = main(page).getByRole("figure", { name: "Example: a matched offer in the vendor portal" });
  await expect(preview).toContainText("Illustrative preview, with made-up details");
  for (const label of ["Matched offer", "Public profile", "Job record", "Up to 4 hours"]) await expect(preview).toContainText(label);
  await expect(preview.locator("a, button, input, select, textarea, [tabindex]")).toHaveCount(0);
});

test("keyboard order follows the page", async ({ page }) => {
  await open(page);
  await main(page).getByRole("link", { name: "Apply as a provider" }).first().focus();
  for (const label of ["See how it works", "Browse live provider profiles", "What does it cost?", "What do I need to apply?", "How do approval and storefront review work?", "How do matched offers work?", "When am I paid?", "Contact Mercurius", "Apply as a provider"]) {
    await page.keyboard.press("Tab");
    await expect(page.locator(":focus")).toHaveText(label);
  }
});

test("the page is white: every section shares the page background", async ({ page }) => {
  await open(page);
  const colours = await main(page).locator("section").evaluateAll((sections) => sections.map((element) => getComputedStyle(element).backgroundColor));
  expect(new Set(colours).size).toBe(1);
  expect(colours[0]).toBe(await page.evaluate(() => getComputedStyle(document.body).backgroundColor));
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
