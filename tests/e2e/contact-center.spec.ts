import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page, type Route } from "@playwright/test";

// TRACE-218 (provisional), Slice 2: synthetic browser evidence for /contact (SE-A02, A03, A04,
// A06, A07). POST /api/contact-submissions is always answered by the test, so no submission is
// saved and no email is queued; the route itself is unchanged and keeps its own tests.
const app = "http://127.0.0.1:3103";
const supabase = "http://127.0.0.1:55831";
const widths = [320, 390, 768, 1440];
const REQUEST_ID = "00000000-0000-4000-8000-0000000000aa";
const sample = { first: "Sample", last: "Person", email: "sample.person@example.invalid", subject: "Synthetic subject", message: "Synthetic message for a browser test." };

type Answer = { status: number; body?: unknown; delayMs?: number; abort?: boolean };
async function open(page: Page, options: { path?: string; width?: number; answers?: Answer[] } = {}) {
  const posts: Record<string, unknown>[] = [];
  const answers = options.answers ?? [{ status: 201, body: { submitted: true } }];
  await page.route("**/*", async (route: Route) => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.origin === app && url.pathname === "/api/contact-submissions") {
      posts.push(request.postDataJSON());
      const answer = answers[Math.min(posts.length, answers.length) - 1];
      if (answer.delayMs) await new Promise((resolve) => setTimeout(resolve, answer.delayMs));
      if (answer.abort) return route.abort("connectionreset");
      return route.fulfill({ status: answer.status, contentType: "application/json", body: JSON.stringify(answer.body ?? {}) });
    }
    return [app, supabase].includes(url.origin) ? route.continue() : route.abort();
  });
  await page.setViewportSize({ width: options.width ?? 1440, height: 900 });
  await page.goto(options.path ?? "/contact");
  await expect(page.getByRole("heading", { level: 1, name: "Contact Mercurius." })).toBeVisible();
  return posts;
}
const main = (page: Page) => page.getByRole("main");
const field = (page: Page, label: string) => main(page).getByLabel(label, { exact: true });
const send = (page: Page) => main(page).getByRole("button", { name: "Send message" });
const guideToggle = (page: Page) => main(page).getByRole("button", { name: /What do you need help with\?/ });
const topic = (page: Page, name: string) => main(page).getByRole("button", { name, exact: true });
async function fill(page: Page, values: Partial<typeof sample> = sample) {
  if (values.first !== undefined) await field(page, "First name").fill(values.first);
  if (values.last !== undefined) await field(page, "Last name").fill(values.last);
  if (values.email !== undefined) await field(page, "Email address").fill(values.email);
  if (values.subject !== undefined) await field(page, "Subject").fill(values.subject);
  if (values.message !== undefined) await field(page, "How can we help?").fill(values.message);
}
async function expectNoOverflow(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
}
async function expectAccessible(page: Page) {
  // From the top of the page, so the sticky header is not covering the support navigation.
  await page.evaluate(() => window.scrollTo(0, 0));
  const report = await new AxeBuilder({ page }).include("main").include("nav[aria-label='Help and contact']").withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze();
  expect(report.violations).toEqual([]);
}
async function expectTargets(page: Page) {
  for (const control of await main(page).locator("button, a, input:not([tabindex='-1']), textarea").all()) {
    if (!(await control.isVisible())) continue;
    // Links and buttons inside a sentence are exempt from the target size rule (WCAG 2.5.8, inline).
    if (await control.evaluate((node) => node.matches("a, button") && node.closest("p, [role=alert]") !== null && !node.matches("[data-slot=button]"))) continue;
    expect((await control.boundingBox())!.height, await control.evaluate((node) => node.textContent || node.id)).toBeGreaterThanOrEqual(44);
  }
}

test.describe("/contact", () => {
  for (const width of widths) {
    test(`${width}px: axe, reflow and 44px targets idle, guided with errors, failed and saved`, async ({ page }) => {
      await open(page, { width, answers: [{ status: 500, body: { error: "x" } }, { status: 201, body: { submitted: true } }] });
      await expectAccessible(page);
      await expectNoOverflow(page);
      await expectTargets(page);

      if (width < 1024) await guideToggle(page).click();
      await topic(page, "Schedule or cancellation").click();
      await field(page, "Email address").fill("not-an-email");
      await field(page, "How can we help?").fill("m".repeat(5000));
      await send(page).click();
      await expect(main(page).getByText("Enter a valid email address.")).toBeVisible();
      await expectAccessible(page);
      await expectNoOverflow(page);
      await expectTargets(page);

      await fill(page, { ...sample, message: undefined });
      await send(page).click();
      await expect(main(page).getByRole("alert")).toBeFocused();
      await expectAccessible(page);
      await expectNoOverflow(page);

      await send(page).click();
      await expect(main(page).getByRole("heading", { name: "Message received" })).toBeVisible();
      await expectAccessible(page);
      await expectNoOverflow(page);
      await expectTargets(page);
    });
  }

  test("the server HTML carries the form, the channels and the default metadata", async ({ request }) => {
    const response = await request.get(`/contact?request=${REQUEST_ID}`);
    expect(response.status()).toBe(200);
    expect(response.headers()["x-robots-tag"] ?? "").not.toContain("noindex");
    const html = await response.text();
    expect(html).toContain("<title>Mercurius Marketplace</title>");
    expect(html).not.toMatch(/<meta[^>]+name="robots"[^>]+noindex/);
    for (const phrase of ["Send us a message", "First name", "Email address", "How can we help?", "mailto:hello@mercuriusmarketplace.com", "tel:+12393393895", "239-339-3895", "Response within one business day.", "9 a.m.–5 p.m. Eastern. Closed weekends.", "Mercurius is not emergency dispatch.", "Please do not include passwords or payment details."]) expect(html, phrase).toContain(phrase);
    for (const absent of ["24/7", "same-day", "same day", "ticket", "case number"]) expect(html.toLowerCase(), absent).not.toContain(absent);
    // The server render knows nothing about the request reference.
    expect(html.split(REQUEST_ID).length - 1).toBe(0);
  });

  test("default view: support navigation, fields, channels, and Geist on header and footer", async ({ page }) => {
    await open(page);
    const nav = page.getByRole("navigation", { name: "Help and contact" });
    await expect(nav.getByRole("link", { name: "Contact us" })).toHaveAttribute("aria-current", "page");
    await expect(nav.getByRole("link", { name: "Help Center" })).toHaveAttribute("href", "/faq");
    for (const [label, type, autocomplete, max] of [["First name", "text", "given-name", "100"], ["Last name", "text", "family-name", "100"], ["Email address", "email", "email", "254"], ["Phone number (optional)", "tel", "tel", "50"], ["Subject", "text", "off", "200"]]) {
      await expect(field(page, label)).toHaveAttribute("type", type);
      await expect(field(page, label)).toHaveAttribute("autocomplete", autocomplete);
      await expect(field(page, label)).toHaveAttribute("maxlength", max);
    }
    await expect(field(page, "Phone number (optional)")).not.toHaveAttribute("required", "");
    await expect(field(page, "How can we help?")).toHaveAttribute("maxlength", "5000");
    await expect(main(page).getByText("0 / 5,000")).toBeVisible();
    await field(page, "How can we help?").fill("x".repeat(1234));
    await expect(main(page).getByText("1,234 / 5,000")).toBeVisible();
    const channels = main(page).getByRole("complementary", { name: "Reach our team" });
    await expect(channels.getByRole("link", { name: "hello@mercuriusmarketplace.com" })).toHaveAttribute("href", "mailto:hello@mercuriusmarketplace.com");
    await expect(channels.getByRole("link", { name: "239-339-3895" })).toHaveAttribute("href", "tel:+12393393895");
    await expect(channels.getByRole("link", { name: "Plan Builder" })).toHaveAttribute("href", "/plan-builder");
    await expect(channels.getByRole("link", { name: "Vendor information" })).toHaveAttribute("href", "/vendors");
    await expect(main(page).getByText("Existing request context")).toHaveCount(0);
    for (const selector of ["h1", "header[data-public-header] a", "footer a", "main input"]) expect(await page.evaluate((query) => getComputedStyle(document.querySelector(query)!).fontFamily, selector), selector).toContain("Geist");
    for (const path of ["/faq", "/privacy", "/plan-builder", "/vendors", "/early-access", "/pricing", "/reschedule-policy", "/vendors/apply"]) expect((await page.request.get(path)).status(), path).toBe(200);
  });

  test("shortcuts move focus to the first field and to the channels, on a phone too", async ({ page }) => {
    await open(page, { width: 390 });
    await main(page).getByRole("button", { name: "Send a message" }).click();
    await expect(field(page, "First name")).toBeFocused();
    await main(page).getByRole("button", { name: "Email & phone" }).click();
    await expect(main(page).getByRole("complementary", { name: "Reach our team" })).toBeFocused();
    await expect(main(page).getByRole("link", { name: "Browse help instead" })).toHaveAttribute("href", "/faq");
  });

  test("a saved message posts the existing body once, confirms, and clears the form", async ({ page }) => {
    const posts = await open(page);
    await fill(page, { ...sample, first: "  Sample ", email: " Sample.Person@example.invalid " });
    await send(page).click();
    const confirmation = main(page).getByRole("status").filter({ hasText: "Message received" });
    await expect(confirmation).toBeFocused();
    await expect(confirmation).toContainText("Expect a response within one business day.");
    await expect(confirmation).not.toContainText(/email|reference|ticket|case/i);
    expect(posts).toHaveLength(1);
    const { intake, ...body } = posts[0] as { intake: { trap: string; elapsedMs: number } };
    expect(body).toEqual({ first_name: "Sample", last_name: "Person", email: "Sample.Person@example.invalid", phone: null, subject: sample.subject, message: sample.message, request_id: null });
    expect(Object.keys(intake).sort()).toEqual(["elapsedMs", "trap"]);
    expect(intake.trap).toBe("");
    expect(intake.elapsedMs).toBeGreaterThan(0);
    await confirmation.getByRole("button", { name: "Send another message" }).click();
    await expect(field(page, "First name")).toBeFocused();
    for (const label of ["First name", "Last name", "Email address", "Subject", "How can we help?"]) await expect(field(page, label)).toHaveValue("");
    expect(posts).toHaveLength(1);
  });

  test("a phone number is sent when given", async ({ page }) => {
    const posts = await open(page);
    await fill(page);
    await field(page, "Phone number (optional)").fill(" 555-0100 ");
    await send(page).click();
    await expect(main(page).getByRole("heading", { name: "Message received" })).toBeVisible();
    expect(posts[0]).toMatchObject({ phone: "555-0100" });
  });

  test("a well-formed request reference is sent but never shown; a malformed one is ignored", async ({ page }) => {
    const posts = await open(page, { path: `/contact?request=${REQUEST_ID}` });
    const note = main(page).getByText("Existing request context");
    await expect(note).toBeVisible();
    await expect(main(page)).toContainText("Sending this inquiry does not change or cancel your request.");
    expect(await page.locator("body").innerText()).not.toContain(REQUEST_ID);
    expect(await page.content().then((html) => html.replace(/<script[\s\S]*?<\/script>/g, ""))).not.toContain(REQUEST_ID);
    await fill(page);
    await send(page).click();
    await expect(main(page).getByRole("heading", { name: "Message received" })).toBeVisible();
    expect(posts[0]).toMatchObject({ request_id: REQUEST_ID, message: sample.message });

    await page.goto("about:blank");
    const second = await open(page, { path: "/contact?request=12345" });
    await expect(main(page).getByText("Existing request context")).toHaveCount(0);
    await fill(page);
    await send(page).click();
    await expect(main(page).getByRole("heading", { name: "Message received" })).toBeVisible();
    expect(second.at(-1)).toMatchObject({ request_id: null });
  });

  test("known-invalid input is not sent: errors are tied to their fields and focus goes to the first", async ({ page }) => {
    const posts = await open(page);
    await send(page).click();
    await expect(field(page, "First name")).toBeFocused();
    for (const [label, message] of [["First name", "Enter first name."], ["Last name", "Enter last name."], ["Email address", "Enter email address."], ["Subject", "Enter subject."], ["How can we help?", "Enter a message."]]) {
      await expect(field(page, label)).toHaveAttribute("aria-invalid", "true");
      await expect(field(page, label)).toHaveAccessibleDescription(new RegExp(message.replace(".", "\\.")));
    }
    await expect(field(page, "Phone number (optional)")).not.toHaveAttribute("aria-invalid", "true");

    await fill(page, { ...sample, email: "not-an-email" });
    await expect(field(page, "First name")).not.toHaveAttribute("aria-invalid", "true");
    await send(page).click();
    await expect(field(page, "Email address")).toBeFocused();
    await expect(field(page, "Email address")).toHaveAccessibleDescription("Enter a valid email address.");
    await expect(field(page, "First name")).toHaveValue(sample.first);
    await expect(field(page, "How can we help?")).toHaveValue(sample.message);
    expect(posts).toHaveLength(0);
    await expect(main(page).getByRole("heading", { name: "Message received" })).toHaveCount(0);
  });

  test("the guide is optional: closed on a phone, open on desktop, and the form works without it", async ({ page }) => {
    const posts = await open(page, { width: 390 });
    await expect(guideToggle(page)).toHaveAttribute("aria-expanded", "false");
    await expect(topic(page, "Getting started")).toBeHidden();
    await fill(page);
    await send(page).click();
    await expect(main(page).getByRole("heading", { name: "Message received" })).toBeVisible();
    expect(Object.keys(posts[0]).sort()).toEqual(["email", "first_name", "intake", "last_name", "message", "phone", "request_id", "subject"]);

    await page.goto("about:blank");
    await open(page, { width: 1440 });
    await expect(guideToggle(page)).toHaveAttribute("aria-expanded", "true");
    await expect(topic(page, "Getting started")).toBeVisible();
    await guideToggle(page).click();
    await expect(guideToggle(page)).toHaveAttribute("aria-expanded", "false");
    await expect(topic(page, "Getting started")).toBeHidden();
  });

  test("a topic suggests existing pages and never overwrites a typed subject", async ({ page }) => {
    const posts = await open(page);
    const subject = field(page, "Subject");
    await field(page, "How can we help?").fill(sample.message);

    await topic(page, "Pricing or availability").click();
    await expect(topic(page, "Pricing or availability")).toHaveAttribute("aria-pressed", "true");
    await expect(subject).toHaveValue("Pricing or availability question");
    await expect(main(page).getByRole("link", { name: "View pricing & availability" })).toHaveAttribute("href", "/pricing");
    await expect(main(page).getByRole("link", { name: "Read the related answer" })).toHaveAttribute("href", "/faq#how-does-pricing-work");

    await topic(page, "Vendor application").click();
    await expect(subject).toHaveValue("Vendor application question");
    await expect(main(page).getByRole("link", { name: "Vendor application", exact: true })).toHaveAttribute("href", "/vendors/apply");
    await expect(main(page).getByText("Application does not guarantee approval, exclusivity or jobs.")).toBeVisible();

    await topic(page, "Active vendor support").click();
    await expect(main(page).getByRole("link", { name: "Vendor account support" })).toHaveAttribute("href", "/vendor/support");
    await expect(main(page).getByRole("link", { name: "Read the related answer" })).toHaveCount(0);

    await topic(page, "Schedule or cancellation").click();
    await expect(main(page).getByText("Sending this message does not reschedule or cancel a service.")).toBeVisible();
    await expect(main(page).getByRole("link", { name: "Read the policy" })).toHaveAttribute("href", "/reschedule-policy");
    await expect(main(page).getByRole("link", { name: "Homeowner account support" })).toHaveAttribute("href", "/support");

    await main(page).getByRole("button", { name: "Clear topic" }).click();
    await expect(subject).toHaveValue("");
    await expect(main(page).getByRole("heading", { name: "Suggested next step" })).toHaveCount(0);

    await subject.fill("My own subject");
    await topic(page, "Getting started").click();
    await expect(subject).toHaveValue("My own subject");
    await subject.fill("");
    await topic(page, "Existing service").click();
    await expect(subject).toHaveValue("");
    await main(page).getByRole("button", { name: "Clear topic" }).click();
    await expect(subject).toHaveValue("");
    await expect(field(page, "How can we help?")).toHaveValue(sample.message);

    await topic(page, "Something else").click();
    await expect(main(page).getByRole("link", { name: "Read the related answer" })).toHaveCount(0);
    await main(page).getByRole("button", { name: "Continue to your message" }).click();
    await expect(field(page, "First name")).toBeFocused();

    // The topic is advice only: it is not part of what is sent.
    await fill(page);
    await send(page).click();
    await expect(main(page).getByRole("heading", { name: "Message received" })).toBeVisible();
    expect(JSON.stringify(posts[0])).not.toMatch(/something-else|Something else|topic|intent/);
  });

  test("the related answer opens on the Help Center", async ({ page }) => {
    await open(page);
    await topic(page, "Schedule or cancellation").click();
    await main(page).getByRole("link", { name: "Read the related answer" }).click();
    await expect(page).toHaveURL(/\/faq#can-i-reschedule-or-cancel-a-confirmed-service$/);
    await expect(page.locator("details#can-i-reschedule-or-cancel-a-confirmed-service")).toHaveAttribute("open", "");
  });

  test("account links use the existing guards, signed out", async ({ page }) => {
    await open(page);
    await topic(page, "Active vendor support").click();
    await main(page).getByRole("link", { name: "Vendor account support" }).click();
    await expect(page).toHaveURL(/\/login\/vendor\?redirect=%2Fvendor%2Fsupport$/);
    await page.goto("about:blank");
    await open(page);
    await topic(page, "Existing service").click();
    await main(page).getByRole("link", { name: "Homeowner account support" }).click();
    await expect(page).toHaveURL(/\/login\?redirect=%2Fsupport$/);
  });

  test("while sending, the form and guide are locked and a second click sends nothing more", async ({ page }) => {
    const posts = await open(page, { answers: [{ status: 201, body: { submitted: true }, delayMs: 1200 }] });
    await fill(page);
    await send(page).click();
    const sending = main(page).getByRole("button", { name: "Sending…" });
    await expect(sending).toBeDisabled();
    await expect(main(page).getByText("Saving your message…")).toBeVisible();
    await expect(field(page, "First name")).toBeDisabled();
    await expect(topic(page, "Getting started")).toBeDisabled();
    await sending.click({ force: true });
    await page.evaluate(() => (document.querySelector("main form") as HTMLFormElement).requestSubmit());
    await expect(main(page).getByRole("heading", { name: "Message received" })).toBeVisible();
    expect(posts).toHaveLength(1);
  });

  for (const [name, answer, heading, detail] of [
    ["400", { status: 400, body: { error: "Subject is too long." } }, "We couldn’t save your message.", "Subject is too long."],
    ["429", { status: 429, body: { error: "Please try again later." } }, "We couldn’t save your message.", "Please wait a moment and try again"],
    ["413", { status: 413, body: {} }, "We couldn’t save your message.", "Try again or"],
    // TRACE-219: the route's own 500 can follow a committed insert, so the page does not call it a refusal.
    ["500", { status: 500, body: { error: "We could not confirm whether your message was saved." } }, "We couldn’t confirm that your message was saved.", "If you send it again, we may receive it twice."],
    ["a dropped connection", { status: 0, abort: true }, "We couldn’t confirm that your message was saved.", "If you send it again, we may receive it twice."],
    ["502", { status: 502, body: {} }, "We couldn’t confirm that your message was saved.", "If you send it again, we may receive it twice."],
    ["a 201 that does not say submitted", { status: 201, body: {} }, "We couldn’t confirm that your message was saved.", "If you send it again, we may receive it twice."],
  ] as const) {
    test(`${name}: no confirmation, the draft stays, and nothing is retried automatically`, async ({ page }) => {
      const posts = await open(page, { answers: [answer, { status: 201, body: { submitted: true } }] });
      await fill(page);
      await send(page).click();
      const alert = main(page).getByRole("alert");
      await expect(alert).toBeFocused();
      await expect(alert).toContainText(heading);
      await expect(alert).toContainText(detail);
      await expect(alert).toContainText("Your information is still here.");
      await expect(main(page).getByRole("heading", { name: "Message received" })).toHaveCount(0);
      await expect(field(page, "First name")).toHaveValue(sample.first);
      await expect(field(page, "How can we help?")).toHaveValue(sample.message);
      await page.waitForTimeout(600);
      expect(posts).toHaveLength(1);
      await alert.getByRole("button", { name: "contact us by email or phone" }).click();
      await expect(main(page).getByRole("complementary", { name: "Reach our team" })).toBeFocused();
      // A deliberate retry is the visitor's own second click.
      await send(page).click();
      await expect(main(page).getByRole("heading", { name: "Message received" })).toBeVisible();
      expect(posts).toHaveLength(2);
    });
  }

  test("an unsent message: the page's own links ask first; Stay keeps everything", async ({ page }) => {
    await open(page);
    const nav = page.getByRole("navigation", { name: "Help and contact" });
    await fill(page);
    await nav.getByRole("link", { name: "Help Center" }).click();
    const dialog = page.getByRole("alertdialog", { name: "Leave without sending?" });
    await expect(dialog).toContainText("Your message has not been sent.");
    await expect(dialog.getByRole("button", { name: "Stay and keep my message" })).toBeFocused();
    expect(await dialog.evaluate((node) => getComputedStyle(node).fontFamily)).toContain("Geist");
    await new AxeBuilder({ page }).include("[role=alertdialog]").analyze().then((report) => expect(report.violations).toEqual([]));
    await dialog.getByRole("button", { name: "Stay and keep my message" }).click();
    await expect(dialog).toBeHidden();
    await expect(page).toHaveURL(/\/contact$/);
    await expect(field(page, "How can we help?")).toHaveValue(sample.message);

    await main(page).getByRole("link", { name: "Privacy policy" }).click();
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(page).toHaveURL(/\/contact$/);
    await expect(field(page, "First name")).toHaveValue(sample.first);

    await main(page).getByRole("link", { name: "Browse help instead" }).click();
    await dialog.getByRole("button", { name: "Leave this page" }).click();
    await expect(page).toHaveURL(/\/faq$/);
    await expect(page.getByRole("heading", { level: 1, name: "How can we help?" })).toBeVisible();
  });

  test("with nothing typed, or after a saved message, links go straight through", async ({ page }) => {
    await open(page);
    // A subject the guide suggested is not a draft.
    await topic(page, "Pricing or availability").click();
    await expect(field(page, "Subject")).toHaveValue("Pricing or availability question");
    await page.getByRole("navigation", { name: "Help and contact" }).getByRole("link", { name: "Help Center" }).click();
    await expect(page).toHaveURL(/\/faq$/);
    await page.goto("about:blank");
    await open(page);
    await fill(page);
    await send(page).click();
    await main(page).getByRole("link", { name: "Back to Help Center" }).click();
    await expect(page).toHaveURL(/\/faq$/);
    await expect(page.getByRole("alertdialog")).toHaveCount(0);
  });

  test("the browser's own prompt covers reload only while a message is unsent; shell links are not intercepted", async ({ page }) => {
    await open(page);
    const prompts: string[] = [];
    page.on("dialog", (dialog) => { prompts.push(dialog.type()); void dialog.accept(); });
    await page.reload();
    expect(prompts).toEqual([]);
    await fill(page);
    await page.reload();
    expect(prompts).toEqual(["beforeunload"]);
    // No restoration is promised or attempted after a reload.
    await expect(field(page, "First name")).toHaveValue("");

    await fill(page);
    await page.getByRole("contentinfo").getByRole("link", { name: "Privacy Policy", exact: true }).click();
    await expect(page).toHaveURL(/\/privacy$/);
    await expect(page.getByRole("alertdialog")).toHaveCount(0);
  });

  test("what is typed goes nowhere but the one submission", async ({ page }) => {
    const sent: string[] = [];
    page.on("request", (request) => { if (!(request.method() === "POST" && new URL(request.url()).pathname === "/api/contact-submissions")) sent.push(`${request.method()} ${request.url()} ${request.postData() ?? ""}`); });
    const messages: string[] = [];
    page.on("console", (message) => messages.push(message.text()));
    const posts = await open(page, { path: `/contact?request=${REQUEST_ID}`, answers: [{ status: 500, body: { error: "x" } }, { status: 201, body: { submitted: true } }] });
    await topic(page, "Existing service").click();
    await fill(page);
    await send(page).click();
    await expect(main(page).getByRole("alert")).toBeFocused();
    await send(page).click();
    await expect(main(page).getByRole("heading", { name: "Message received" })).toBeVisible();
    expect(posts).toHaveLength(2);
    const typed = [sample.first, sample.last, sample.email, sample.subject, sample.message];
    for (const text of typed) {
      expect(sent.join("\n"), text).not.toContain(text);
      expect(messages.join("\n"), text).not.toContain(text);
    }
    expect(messages.join("\n")).not.toContain(REQUEST_ID);
    expect(new URL(page.url()).search).toBe(`?request=${REQUEST_ID}`);
    const stored = await page.evaluate(() => JSON.stringify([{ ...localStorage }, { ...sessionStorage }, document.cookie]));
    for (const text of [...typed, REQUEST_ID]) expect(stored, text).not.toContain(text);
    // The form is blocked from session replay and the guide is left out of click analytics.
    await main(page).getByRole("button", { name: "Send another message" }).click();
    await expect(main(page).locator("form")).toHaveAttribute("data-private");
    expect(await topic(page, "Getting started").evaluate((node) => node.closest("[data-analytics-private]") !== null)).toBe(true);
  });

  test("the skip link reaches the page content", async ({ page }) => {
    await open(page);
    await page.keyboard.press("Tab");
    await page.keyboard.press("Enter");
    await expect(page.locator("#main-content")).toBeFocused();
  });
});
