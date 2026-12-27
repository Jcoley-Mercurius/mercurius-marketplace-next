import { expect, test, type Page } from "@playwright/test";

// TRACE-217 (provisional), Slice 3: the two support pages together (SE-A02, A06, A07). Page
// behaviour is covered in help-center.spec.ts and contact-center.spec.ts; this file covers
// moving between the pages, the shared shell, the light-only launch, enlarged text and
// keyboard order. The contact endpoint is always answered by the test.
const app = "http://127.0.0.1:3103";
const supabase = "http://127.0.0.1:55831";
const pages = [
  { path: "/faq", heading: "How can we help?" },
  { path: "/contact", heading: "Contact Mercurius." },
] as const;

async function open(page: Page, path: string, size = { width: 1440, height: 900 }) {
  const posts: unknown[] = [];
  await page.route("**/*", (route) => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.origin === app && url.pathname === "/api/contact-submissions") {
      posts.push(request.postDataJSON());
      return route.fulfill({ status: 201, contentType: "application/json", body: JSON.stringify({ submitted: true }) });
    }
    return [app, supabase].includes(url.origin) ? route.continue() : route.abort();
  });
  await page.setViewportSize(size);
  await page.goto(path);
  return posts;
}
const main = (page: Page) => page.getByRole("main");
const subnav = (page: Page) => page.getByRole("navigation", { name: "Help and contact" });
const overflow = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);

test.describe("Help Center and Contact together", () => {
  test("the support navigation moves between the two pages without a full reload", async ({ page }) => {
    await open(page, "/faq");
    await page.evaluate(() => { (window as unknown as { marker: boolean }).marker = true; });
    await subnav(page).getByRole("link", { name: "Contact us" }).click();
    await expect(page).toHaveURL(/\/contact$/);
    await expect(page.getByRole("heading", { level: 1, name: "Contact Mercurius." })).toBeVisible();
    await expect(subnav(page).getByRole("link", { name: "Contact us" })).toHaveAttribute("aria-current", "page");
    await expect(subnav(page).getByRole("link", { name: "Help Center" })).not.toHaveAttribute("aria-current", "page");
    await subnav(page).getByRole("link", { name: "Help Center" }).click();
    await expect(page).toHaveURL(/\/faq$/);
    await expect(subnav(page).getByRole("link", { name: "Help Center" })).toHaveAttribute("aria-current", "page");
    expect(await page.evaluate(() => (window as unknown as { marker?: boolean }).marker)).toBe(true);
    await page.goBack();
    await expect(page).toHaveURL(/\/contact$/);
    await expect(page.getByRole("heading", { level: 1, name: "Contact Mercurius." })).toBeVisible();
  });

  test("every Help Center route to Contact lands on the working form", async ({ page }) => {
    for (const reach of [
      async () => main(page).getByRole("link", { name: "Contact Mercurius" }).last().click(),
      async () => main(page).getByRole("link", { name: "Can’t sign in? Contact us" }).click(),
      async () => {
        await main(page).getByRole("searchbox").fill("cryptocurrency");
        await main(page).getByRole("searchbox").press("Enter");
        await main(page).locator("section", { hasText: "No matching answers" }).getByRole("link", { name: "Contact Mercurius" }).first().click();
      },
    ]) {
      await page.goto("about:blank");
      await open(page, "/faq");
      await reach();
      await expect(page).toHaveURL(/\/contact$/);
      await expect(main(page).getByLabel("First name", { exact: true })).toBeEditable();
    }
  });

  test("header and footer entries for both pages still work, and the mobile menu opens", async ({ page }) => {
    await open(page, "/contact", { width: 390, height: 844 });
    const footer = page.getByRole("contentinfo");
    await expect(footer.getByRole("link", { name: "Contact Us", exact: true })).toHaveAttribute("href", "/contact");
    await expect(footer.getByRole("link", { name: "FAQ", exact: true })).toHaveAttribute("href", "/faq");
    await expect(footer.getByRole("link", { name: "Help Center", exact: true })).toHaveAttribute("href", "/faq");
    await footer.getByRole("link", { name: "Help Center", exact: true }).click();
    await expect(page).toHaveURL(/\/faq$/);
    await page.locator("header[data-public-header]").getByRole("button").first().click();
    await expect(page.getByRole("link", { name: "For Homeowners" }).first()).toBeVisible();
  });

  for (const { path, heading } of pages) {
    test(`${path} stays light when the device asks for dark (light-only launch)`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: "dark" });
      await open(page, path);
      await expect(page.getByRole("heading", { level: 1, name: heading })).toBeVisible();
      await expect(page.locator("html")).toHaveClass(/light/);
      await expect(page.locator("html")).not.toHaveClass(/dark/);
      expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe("rgb(255, 255, 255)");
    });

    test(`${path} reflows at 400% zoom and with text at 200%`, async ({ page }) => {
      // 1280 px at 400% zoom is a 320 px wide layout viewport.
      await open(page, path, { width: 320, height: 256 });
      await expect(page.getByRole("heading", { level: 1, name: heading })).toBeVisible();
      expect(await overflow(page)).toBeLessThanOrEqual(0);

      // Text-only enlargement: the root font size doubled at a common laptop width.
      await page.goto("about:blank");
      await open(page, path, { width: 1280, height: 800 });
      await page.addStyleTag({ content: "html { font-size: 200% !important; }" });
      expect(await overflow(page)).toBeLessThanOrEqual(0);
      const clipped = await main(page).locator("h1, h2, h3, p, a, button, label, summary").evaluateAll((nodes) => nodes
        .filter((node) => (node as HTMLElement).offsetParent !== null && !node.closest(".sr-only") && !node.classList.contains("sr-only"))
        .filter((node) => node.scrollWidth > node.clientWidth + 1 && getComputedStyle(node).overflowX !== "visible")
        .map((node) => node.textContent?.trim().slice(0, 40)));
      expect(clipped).toEqual([]);

      // WCAG 1.4.12 text spacing.
      await page.addStyleTag({ content: "html { font-size: 100% !important; } * { line-height: 1.5 !important; letter-spacing: 0.12em !important; word-spacing: 0.16em !important; } p { margin-bottom: 2em !important; }" });
      await page.setViewportSize({ width: 390, height: 844 });
      expect(await overflow(page)).toBeLessThanOrEqual(0);
    });
  }

  test("/contact by keyboard alone: order follows the page, and Enter sends", async ({ page }) => {
    const posts = await open(page, "/contact");
    await page.locator("#main-content").focus();
    const stops: string[] = [];
    for (let index = 0; index < 20; index += 1) {
      await page.keyboard.press("Tab");
      stops.push(await page.evaluate(() => { const node = document.activeElement as HTMLElement; return node.id || node.textContent!.trim().replace(/\s+/g, " ").slice(0, 32); }));
    }
    expect(stops).toEqual([
      "Send a message", "Email & phone", "Browse help instead",
      "What do you need help with?Optio",
      "Getting started", "Pricing or availability", "Existing service", "Schedule or cancellation", "Vendor application", "Active vendor support", "Something else",
      "firstName", "lastName", "email", "phone", "subject", "message",
      "Send message", "Privacy policy", "hello@mercuriusmarketplace.com",
    ]);

    await page.locator("#firstName").focus();
    for (const text of ["Sample", "Person", "sample.person@example.invalid", "", "Keyboard subject"]) {
      await page.keyboard.type(text);
      await page.keyboard.press("Tab");
    }
    await page.keyboard.type("Synthetic keyboard message.");
    await page.locator("#subject").focus();
    await page.keyboard.press("Enter");
    await expect(main(page).getByRole("status").filter({ hasText: "Message received" })).toBeFocused();
    expect(posts).toHaveLength(1);
    expect(posts[0]).toMatchObject({ first_name: "Sample", subject: "Keyboard subject", message: "Synthetic keyboard message.", phone: null });
  });

  test("/faq by keyboard alone: search, open the first result, reset", async ({ page }) => {
    await open(page, "/faq");
    await main(page).getByRole("searchbox").focus();
    await page.keyboard.type("reschedule");
    await page.keyboard.press("Enter");
    await expect(main(page).getByRole("heading", { name: "Search results" })).toBeFocused();
    await expect(main(page).locator("details[open] summary")).toHaveText(/Can I reschedule or cancel a confirmed service\?/);
    await main(page).getByRole("button", { name: "Reset and browse all" }).focus();
    await page.keyboard.press("Enter");
    await expect(main(page).locator("details")).toHaveCount(10);
    await expect(main(page).getByRole("heading", { name: "Browse by topic" })).toBeVisible();
  });
});
