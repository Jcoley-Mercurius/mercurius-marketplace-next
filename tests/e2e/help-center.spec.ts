import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

// TRACE-218 (provisional) synthetic browser evidence for the Help Center on /faq (SE-A01, A02,
// A06, A07). Search runs in the page; the test proves nothing typed is sent anywhere.
const app = "http://127.0.0.1:3103";
const supabase = "http://127.0.0.1:55831";
const widths = [320, 390, 768, 1440];
const QUESTIONS = [
  "What is Mercurius?",
  "Where is Mercurius available?",
  "How does requesting a service work?",
  "What services can I request?",
  "How does pricing work?",
  "What if a service is not available yet?",
  "Can I reschedule or cancel a confirmed service?",
  "How does Mercurius evaluate service providers?",
  "How do I get help with a request or service?",
  "How can my company join the Mercurius network?",
];

async function open(page: Page, path = "/faq", width = 1440, height = 900) {
  await page.route("**/*", (route) => [app, supabase].includes(new URL(route.request().url()).origin) ? route.continue() : route.abort());
  await page.setViewportSize({ width, height });
  await page.goto(path);
}
const main = (page: Page) => page.getByRole("main");
const results = (page: Page) => main(page).locator("details");
const shown = (page: Page) => results(page).locator("summary").allInnerTexts().then((texts) => texts.map((text) => text.trim()));
const count = (page: Page) => main(page).getByRole("status");
const searchBox = (page: Page) => main(page).getByRole("searchbox", { name: "Search questions or topics" });
async function search(page: Page, query: string) {
  await searchBox(page).fill(query);
  await searchBox(page).press("Enter");
}
async function expectNoOverflow(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
}
async function expectAccessible(page: Page) {
  const report = await new AxeBuilder({ page }).include("main").include("nav[aria-label='Help and contact']").withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze();
  expect(report.violations).toEqual([]);
}

test.describe("/faq Help Center", () => {
  for (const width of widths) {
    test(`${width}px: axe, reflow and 44px targets in the default, search and empty views`, async ({ page }) => {
      await open(page, "/faq", width);
      await expectAccessible(page);
      await expectNoOverflow(page);
      for (const control of await main(page).locator("button, a, summary").all()) {
        if (!(await control.isVisible())) continue;
        const box = (await control.boundingBox())!;
        // Links inside a sentence are exempt from the target size rule (WCAG 2.5.8, inline).
        if (await control.evaluate((node) => node.closest("p") !== null)) continue;
        expect(box.height, await control.innerText()).toBeGreaterThanOrEqual(44);
      }
      await search(page, "pricing");
      await expectAccessible(page);
      await expectNoOverflow(page);
      await search(page, `${"unmatchable".repeat(40)} ${"long query ".repeat(1)}`);
      await expect(main(page).getByRole("heading", { name: "No matching answers" })).toBeVisible();
      await expectAccessible(page);
      await expectNoOverflow(page);
    });
  }

  test("the server HTML carries every question, answer and link without scripts", async ({ request }) => {
    const response = await request.get("/faq");
    expect(response.status()).toBe(200);
    expect(response.headers()["x-robots-tag"] ?? "").not.toContain("noindex");
    const html = await response.text();
    expect(html).toContain("<title>Mercurius Marketplace</title>");
    expect(html).not.toMatch(/<meta[^>]+name="robots"[^>]+noindex/);
    for (const question of QUESTIONS) expect(html, question).toContain(question);
    for (const phrase of ["Applying does not guarantee approval, exclusivity, or a specific volume of jobs.", "contact the appropriate emergency service first.", "Read the rescheduling policy", "Apply to join the network"]) expect(html).toContain(phrase);
    expect(html.match(/<details/g)).toHaveLength(10);
  });

  test("default view: ten answers in order, six topics, and the support navigation", async ({ page }) => {
    await open(page);
    await expect(main(page).getByRole("heading", { level: 1 })).toHaveText("How can we help?");
    expect(await shown(page)).toEqual(QUESTIONS);
    await expect(count(page)).toHaveText("10 answers");
    await expect(main(page).getByRole("region", { name: "Browse by topic" }).getByRole("button")).toHaveCount(6);
    const subnav = page.getByRole("navigation", { name: "Help and contact" });
    await expect(subnav.getByRole("link", { name: "Help Center" })).toHaveAttribute("aria-current", "page");
    await expect(subnav.getByRole("link", { name: "Contact us" })).toHaveAttribute("href", "/contact");
    await expect(subnav.getByRole("link", { name: "Contact us" })).not.toHaveAttribute("aria-current");
    // The shared footer keeps both of its existing entries for this page.
    const footer = page.getByRole("contentinfo");
    await expect(footer.getByRole("link", { name: "FAQ", exact: true })).toHaveAttribute("href", "/faq");
    await expect(footer.getByRole("link", { name: "Help Center", exact: true })).toHaveAttribute("href", "/faq");
    // Geist on the page, and on the shared header and footer of this page (owner, 2026-12-27).
    for (const selector of ["h1", "header[data-public-header] a", "footer a"]) expect(await page.evaluate((query) => getComputedStyle(document.querySelector(query)!).fontFamily, selector), selector).toContain("Geist");
  });

  test("answers disclose with the keyboard and keep their original links", async ({ page }) => {
    await open(page);
    const pricing = results(page).filter({ hasText: "How does pricing work?" });
    await expect(pricing.getByRole("link")).toBeHidden();
    await pricing.locator("summary").focus();
    await page.keyboard.press("Enter");
    await expect(pricing).toHaveAttribute("open", "");
    await expect(pricing.getByRole("link", { name: "View pricing and availability" })).toHaveAttribute("href", "/pricing");
    await page.keyboard.press("Enter");
    await expect(pricing).not.toHaveAttribute("open", "");
    const links: Record<string, [string, string]> = {
      "How does requesting a service work?": ["Join early access", "/early-access"],
      "What services can I request?": ["Explore services", "/services"],
      "Can I reschedule or cancel a confirmed service?": ["Read the rescheduling policy", "/reschedule-policy"],
      "How do I get help with a request or service?": ["Contact support", "/contact"],
      "How can my company join the Mercurius network?": ["Apply to join the network", "/vendors/apply"],
    };
    for (const [question, [label, href]] of Object.entries(links)) {
      const row = results(page).filter({ hasText: question });
      await row.locator("summary").click();
      await expect(row.getByRole("link", { name: label })).toHaveAttribute("href", href);
    }
    for (const href of ["/early-access", "/services", "/pricing", "/reschedule-policy", "/contact", "/vendors/apply", "/plan-builder"]) expect((await page.request.get(href)).status(), href).toBe(200);
  });

  test("an explicit search ranks results under the search, opens the best match and moves focus", async ({ page }) => {
    await open(page);
    await searchBox(page).fill("pricing");
    // Typing alone does not search.
    await expect(count(page)).toHaveText("10 answers");
    await main(page).getByRole("button", { name: "Search", exact: true }).click();
    const heading = main(page).getByRole("heading", { name: "Search results" });
    await expect(heading).toBeFocused();
    await expect(count(page)).toHaveText("5 answers for “pricing”");
    expect(await shown(page)).toEqual(["How does pricing work?", "What is Mercurius?", "How does requesting a service work?", "What services can I request?", "What if a service is not available yet?"]);
    await expect(results(page).first()).toHaveAttribute("open", "");
    await expect(main(page).getByRole("region", { name: "Browse by topic" })).toHaveCount(0);
    await expect(main(page).getByRole("region", { name: "Already have an account?" })).toBeVisible();

    await search(page, "How do I reschedule my appointment?");
    expect(await shown(page)).toEqual(["Can I reschedule or cancel a confirmed service?"]);
    await expect(count(page)).toHaveText("1 answer for “How do I reschedule my appointment?”");

    await main(page).getByRole("button", { name: "Reset and browse all" }).click();
    await expect(main(page).getByRole("heading", { name: "Frequently asked questions" })).toBeFocused();
    await expect(searchBox(page)).toHaveValue("");
    expect(await shown(page)).toEqual(QUESTIONS);
    await expect(main(page).getByRole("region", { name: "Browse by topic" })).toBeVisible();
  });

  test("popular searches behave like a submitted search", async ({ page }) => {
    await open(page);
    await main(page).getByRole("button", { name: "Vendors", exact: true }).first().click();
    await expect(searchBox(page)).toHaveValue("Vendor application");
    await expect(main(page).getByRole("heading", { name: "Search results" })).toBeFocused();
    expect((await shown(page))[0]).toBe("How can my company join the Mercurius network?");
    await main(page).getByRole("button", { name: "Clear search" }).click();
    await expect(searchBox(page)).toBeFocused();
    await expect(searchBox(page)).toHaveValue("");
  });

  test("a search clears the topic and audience; a topic clears the search and audience", async ({ page }) => {
    await open(page);
    const audience = (name: string) => main(page).getByRole("group", { name: "Filter by audience" }).getByRole("button", { name });
    await audience("Vendors").click();
    await expect(main(page).getByRole("heading", { name: "Questions for vendors" })).toBeVisible();
    await expect(count(page)).toHaveText("7 answers");
    await expect(audience("Vendors")).toHaveAttribute("aria-pressed", "true");

    await search(page, "reschedule");
    await expect(audience("All questions")).toHaveAttribute("aria-pressed", "true");
    expect(await shown(page)).toEqual(["Can I reschedule or cancel a confirmed service?"]);
    // The audience can then narrow the result.
    await audience("Vendors").click();
    await expect(main(page).getByRole("heading", { name: "No matching answers" })).toBeVisible();
    await expect(count(page)).toHaveText("0 answers for “reschedule”");

    await main(page).getByRole("button", { name: "Browse all questions" }).click();
    await main(page).getByRole("region", { name: "Browse by topic" }).getByRole("button", { name: /Requests & appointments/ }).click();
    await expect(main(page).getByRole("heading", { name: "Requests & appointments" })).toBeFocused();
    await expect(searchBox(page)).toHaveValue("");
    await expect(audience("All questions")).toHaveAttribute("aria-pressed", "true");
    expect(await shown(page)).toEqual(["How does requesting a service work?", "Can I reschedule or cancel a confirmed service?"]);
    await audience("Homeowners").click();
    await expect(count(page)).toHaveText("2 answers");
  });

  test("no results offers a reset and Contact, and a 450-character query wraps", async ({ page }) => {
    await open(page, "/faq", 390, 844);
    await search(page, "cryptocurrency");
    await expect(main(page).getByRole("heading", { name: "No matching answers" })).toBeVisible();
    await expect(main(page).getByText("support unavailable", { exact: false })).toHaveCount(0);
    await expect(main(page).getByRole("link", { name: "Contact Mercurius" }).first()).toHaveAttribute("href", "/contact");
    await search(page, "q".repeat(450));
    await expect(count(page)).toContainText("0 answers for");
    await expectNoOverflow(page);
    await main(page).getByRole("button", { name: "Browse all questions" }).click();
    expect(await shown(page)).toEqual(QUESTIONS);
  });

  test("a fragment for a known answer opens it; anything else is ignored", async ({ page }) => {
    await open(page, "/faq#how-does-pricing-work");
    await expect(results(page).filter({ hasText: "How does pricing work?" })).toHaveAttribute("open", "");
    await expect(page.locator("details[open]")).toHaveCount(1);
    // A fresh load: the same page with a new fragment would keep the open answer.
    await page.goto("about:blank");
    await page.goto("/faq#%3Cimg%20src%3Dx%3E");
    await expect(page.locator("details[open]")).toHaveCount(0);
    expect(await shown(page)).toEqual(QUESTIONS);
  });

  test("searching sends nothing, stores nothing and leaves the URL alone", async ({ page }) => {
    const requests: { method: string; url: string; body: string | null }[] = [];
    await open(page);
    await page.waitForLoadState("networkidle");
    page.on("request", (request) => requests.push({ method: request.method(), url: request.url(), body: request.postData() }));
    const SECRET = "zebra-private-phrase";
    await search(page, SECRET);
    await search(page, "pricing");
    await main(page).getByRole("group", { name: "Filter by audience" }).getByRole("button", { name: "Homeowners" }).click();
    await page.waitForTimeout(500);
    // The only traffic is Next's own prefetch of the links a result shows: plain GETs to this
    // site, none of them carrying what was typed.
    for (const request of requests) {
      expect(request.method, request.url).toBe("GET");
      expect(new URL(request.url).origin).toBe(app);
      expect(request.body).toBeNull();
      expect(decodeURIComponent(request.url).toLowerCase()).not.toContain("zebra");
      expect(new URL(request.url).search).not.toMatch(/pricing|homeowner/i);
    }
    expect(page.url()).toBe(`${app}/faq`);
    // Every control that chooses a search, topic or audience sits inside the existing analytics opt-out.
    expect(await main(page).locator("form[role=search] button, [role=group] button").evaluateAll((nodes) => nodes.every((node) => node.closest("[data-analytics-private]") !== null))).toBe(true);
    await expect(main(page).getByRole("search")).toHaveAttribute("data-private");
    const stored = await page.evaluate(() => JSON.stringify([{ ...localStorage }, { ...sessionStorage }, document.cookie]));
    expect(stored).not.toContain(SECRET);
    expect(stored).not.toContain("pricing");
  });

  test("account support keeps the existing guards and a public fallback", async ({ page }) => {
    await open(page, "/faq", 390, 844);
    await main(page).getByRole("button", { name: "Account support" }).click();
    const band = main(page).getByRole("region", { name: "Already have an account?" });
    await expect(band).toBeFocused();
    await expect(band.getByRole("link", { name: "Homeowner support" })).toHaveAttribute("href", "/support");
    await expect(band.getByRole("link", { name: "Vendor support" })).toHaveAttribute("href", "/vendor/support");
    await expect(band.getByRole("link", { name: "Can’t sign in? Contact us" })).toHaveAttribute("href", "/contact");
    // Signed out, the existing guards send each link to its own sign-in with the return path.
    await band.getByRole("link", { name: "Vendor support" }).click();
    await expect(page).toHaveURL(`${app}/login/vendor?redirect=%2Fvendor%2Fsupport`);
    await page.goto("/faq");
    await main(page).getByRole("region", { name: "Already have an account?" }).getByRole("link", { name: "Homeowner support" }).click();
    await expect(page).toHaveURL(`${app}/login?redirect=%2Fsupport`);
  });

  test("the skip link reaches the main content past both navigations", async ({ page }) => {
    await open(page);
    await page.keyboard.press("Tab");
    await expect(page.getByRole("link", { name: "Skip to main content" })).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(main(page)).toBeFocused();
  });
});
