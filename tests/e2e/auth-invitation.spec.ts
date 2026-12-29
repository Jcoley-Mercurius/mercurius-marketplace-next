// TRACE-220 (P3): the provider-invitation pages on the shared task shell. Presentation and
// headings are new. Opening the emailed link still spends nothing until Continue, acceptance
// is still an explicit press by the signed-in recipient, and the requests are unchanged.
// invitation-open.spec.ts and invitations.spec.ts keep the original behaviour checks.
import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { syntheticSession } from "../fixtures/browser-session";

const app = "http://127.0.0.1:3103";
const supabase = "http://127.0.0.1:55831";
const wcag = ["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"];
const WHITE = "rgb(255, 255, 255)";
const attempt = "d4000000-0000-4000-8000-000000000001";
const key = "A".repeat(20) + "b-_" + "9".repeat(20);
const openLink = `/invitation/open?invitation=${attempt}&key=${key}`;
const acceptLink = `/invitation?attempt=${attempt}`;
const widths = [1440, 1200, 768, 390, 320];

const h1 = (page: Page) => page.getByRole("heading", { level: 1 });
const main = (page: Page) => page.getByRole("main");

async function expectTaskSurface(page: Page) {
  expect(await page.locator("main").evaluate((element) => getComputedStyle(element.parentElement!).backgroundColor)).toBe(WHITE);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
  expect((await new AxeBuilder({ page }).withTags(wcag).analyze()).violations).toEqual([]);
  await expect(page.locator("figure, aside, main img")).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Mercurius", exact: true })).toHaveCount(1);
  await expect(h1(page)).toHaveCount(1);
  await expect(page.getByText("Provider account", { exact: true })).toBeVisible();
  const heights = await page.locator("main a[class*='min-h'], main button, header a").evaluateAll((elements) => elements.map((element) => Math.round(element.getBoundingClientRect().height)));
  expect(Math.min(...heights)).toBeGreaterThanOrEqual(44);
}

/** Records calls to the open endpoint and the acceptance function, and photo requests. */
async function watch(page: Page, reply: { open?: { status: number; json: unknown }; accept?: { status: number; json: unknown } } = {}) {
  const calls = { opens: [] as unknown[], accepts: [] as unknown[], photos: [] as string[], auth: [] as string[] };
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (/\/images\/|duotone/.test(url.pathname)) calls.photos.push(url.pathname);
    if (url.origin === supabase && url.pathname.startsWith("/auth/v1/") && request.method() !== "GET") calls.auth.push(url.pathname);
  });
  await page.route("**/api/invitations/open", (route) => {
    calls.opens.push(route.request().postDataJSON());
    return route.fulfill(reply.open ?? { status: 410, json: {} });
  });
  await page.route("**/functions/v1/vendor-invite", (route) => {
    calls.accepts.push(route.request().postDataJSON());
    return route.fulfill(reply.accept ?? { status: 200, json: { status: "accepted", activated: false } });
  });
  return calls;
}

test.beforeEach(async ({ page }) => {
  await page.route("**/*", (route) => {
    const origin = new URL(route.request().url()).origin;
    return [app, supabase].includes(origin) ? route.continue() : route.abort();
  });
});

test.describe("opening the emailed link", () => {
  for (const [name, path, heading, lead] of [
    ["application", openLink, "Set up your provider account.", "Continue to choose a password. Then you can accept your invitation and continue onboarding with Mercurius."],
    ["existing provider", `${openLink}&kind=existing_provider`, "Confirm access to your business profile.", "Managing your business profile is separate from compliance review."],
  ] as const) {
    for (const width of widths) {
      test(`${name} landing at ${width}px: loading the page sends nothing`, async ({ page }) => {
        const calls = await watch(page);
        await page.setViewportSize({ width, height: 900 });
        await page.goto(path);
        await expect(h1(page)).toHaveText(heading);
        await expect(page.getByText(lead, { exact: false })).toBeVisible();
        await expect(page.getByText("This link works until your invitation expires.")).toBeVisible();
        await expect(page.getByRole("button", { name: "Continue", exact: true })).toBeEnabled();
        await expect(main(page).getByRole("link", { name: "Contact Mercurius" })).toHaveAttribute("href", "/contact");
        await page.waitForLoadState("networkidle");
        await expectTaskSurface(page);
        // A mail scanner that only loads the page spends nothing and signs nobody in.
        expect(calls.opens).toEqual([]);
        expect(calls.accepts).toEqual([]);
        expect(calls.auth).toEqual([]);
        expect(calls.photos).toEqual([]);
        await expect(page.locator('meta[name="referrer"]')).toHaveAttribute("content", "no-referrer");
        await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
      });
    }
  }

  test("Continue sends the link's values once, shows the pending state, and nothing is accepted", async ({ page }) => {
    let release: () => void = () => undefined;
    const held = new Promise<void>((resolve) => { release = resolve; });
    const calls = await watch(page);
    await page.route("**/api/invitations/open", async (route) => {
      calls.opens.push(route.request().postDataJSON());
      await held;
      await route.fulfill({ status: 503, json: { error: "We couldn't open your invitation just now. Please try again in a few minutes." } });
    });
    await page.goto(openLink);
    await page.getByRole("button", { name: "Continue", exact: true }).click();
    const pending = page.getByRole("button", { name: "Opening your invitation…" });
    await expect(pending).toBeDisabled();
    await expect(pending).toHaveAttribute("aria-busy", "true");
    release();
    await expect(main(page).getByRole("alert")).toHaveText("We couldn't open your invitation just now. Please try again in a few minutes.");
    await expect(page.getByRole("button", { name: "Continue", exact: true })).toBeEnabled();
    expect(calls.opens).toEqual([{ invitation: attempt, key }]);
    expect(calls.accepts).toEqual([]);
    expect((await new AxeBuilder({ page }).withTags(wcag).analyze()).violations).toEqual([]);
  });

  for (const [name, path, press] of [
    ["a link the server refuses", openLink, true],
    ["a link with no key", `/invitation/open?invitation=${attempt}`, false],
    ["a link with a malformed attempt", `/invitation/open?invitation=not-an-id&key=${key}`, false],
    ["a link with an unknown kind", `${openLink}&kind=admin`, false],
  ] as const) {
    test(`${name}: one unavailable state with a contact path`, async ({ page }) => {
      const calls = await watch(page, { open: { status: 410, json: { error: "This invitation link is no longer valid. It may have expired or already been used to accept the invitation." } } });
      await page.goto(path);
      if (press) await page.getByRole("button", { name: "Continue", exact: true }).click();
      await expect(h1(page)).toHaveText("This invitation link is unavailable.");
      if (press) await expect(h1(page)).toBeFocused();
      await expect(main(page).getByRole("alert")).toHaveText("The link may be incomplete, expired or already used. Contact Mercurius for help with the invitation.");
      await expect(main(page).getByRole("link", { name: "Contact Mercurius" })).toHaveAttribute("href", "/contact");
      await expect(page.getByRole("link", { name: "hello@mercuriusmarketplace.com" })).toHaveAttribute("href", "mailto:hello@mercuriusmarketplace.com");
      await expect(page.getByRole("link", { name: "239-339-3895" })).toHaveAttribute("href", "tel:+12393393895");
      await expect(page.getByRole("button", { name: "Continue", exact: true })).toHaveCount(0);
      // The same words whether the link was incomplete or refused.
      await expect(page.getByText("no longer valid", { exact: false })).toHaveCount(0);
      expect(calls.opens).toHaveLength(press ? 1 : 0);
      await expectTaskSurface(page);
    });
  }
});

test.describe("accepting the invitation", () => {
  test("signed out: asked to sign in on the vendor page with the invitation carried", async ({ page }) => {
    const calls = await watch(page);
    for (const [path, carried] of [[acceptLink, acceptLink], [`${acceptLink}&kind=existing_provider`, `${acceptLink}&kind=existing_provider`]] as const) {
      await page.goto(path);
      await expect(h1(page)).toHaveText("Sign in to continue.");
      await expect(page.getByText("Sign in with the email address that received this invitation.")).toBeVisible();
      await expect(page.getByRole("link", { name: "Continue to sign in" })).toHaveAttribute("href", `/login/vendor?redirect=${encodeURIComponent(carried)}`);
      await expect(page.getByRole("button", { name: "Accept invitation" })).toHaveCount(0);
    }
    await expectTaskSurface(page);
    expect(calls.accepts).toEqual([]);
  });

  for (const [name, path, heading, lead, body, receipt] of [
    ["application", acceptLink, "Accept your provider invitation.", "it does not approve your application or activate your provider account.",
      { action: "accept", attempt_id: attempt }, "Provider access and activation still require a separate onboarding review."],
    ["existing provider", `${acceptLink}&kind=existing_provider`, "Confirm your business access.", "it does not approve your business, list it publicly or make it eligible for work.",
      { action: "accept", source: "existing_provider", attempt_id: attempt }, "Profile setup is separate from compliance approval and does not list your business or make it eligible for work."],
  ] as const) {
    for (const width of widths) {
      test(`${name} at ${width}px: nothing is accepted until the button is pressed`, async ({ page }) => {
        await syntheticSession(page.context(), "vendor");
        const calls = await watch(page);
        await page.setViewportSize({ width, height: 900 });
        await page.goto(path);
        await expect(h1(page)).toHaveText(heading);
        await expect(page.getByText(lead, { exact: false })).toBeVisible();
        await page.waitForLoadState("networkidle");
        await expectTaskSurface(page);
        expect(calls.accepts).toEqual([]);

        await page.getByRole("button", { name: "Accept invitation" }).click();
        await expect(h1(page)).toHaveText("Invitation accepted.");
        await expect(h1(page)).toBeFocused();
        await expect(page.getByText("Your acceptance has been recorded.", { exact: false })).toBeVisible();
        await expect(page.getByText(receipt, { exact: false })).toBeVisible();
        await expect(page.getByRole("link", { name: "Return to Mercurius" })).toHaveAttribute("href", "/");
        // The receipt promises nothing about activation, listing or the vendor portal.
        await expect(main(page).getByText(/activated|you are approved|now listed|go to (the|your) (vendor )?portal/i)).toHaveCount(0);
        await expect(page.getByRole("button", { name: "Accept invitation" })).toHaveCount(0);
        expect(calls.accepts).toEqual([body]);
        await expectTaskSurface(page);
      });
    }
  }

  test("the button shows the pending state and the acceptance is sent once", async ({ page }) => {
    await syntheticSession(page.context(), "vendor");
    let release: () => void = () => undefined;
    const held = new Promise<void>((resolve) => { release = resolve; });
    let sent = 0;
    await page.route("**/functions/v1/vendor-invite", async (route) => { sent += 1; await held; await route.fulfill({ json: { status: "accepted", activated: false } }); });
    await page.goto(acceptLink);
    await page.getByRole("button", { name: "Accept invitation" }).click();
    const pending = page.getByRole("button", { name: "Recording acceptance…" });
    await expect(pending).toBeDisabled();
    await expect(pending).toHaveAttribute("aria-busy", "true");
    release();
    await expect(h1(page)).toHaveText("Invitation accepted.");
    expect(sent).toBe(1);
  });

  for (const [name, path, reply, words] of [
    ["the wrong account (application)", acceptLink, { status: 403, json: { error: "synthetic recipient mismatch" } }, "Check that you signed in with the invited email address."],
    ["the wrong account (existing provider)", `${acceptLink}&kind=existing_provider`, { status: 403, json: { error: "synthetic recipient mismatch" } }, "Check that you signed in with the email address that received this invitation."],
    ["an answer that is not an acceptance", acceptLink, { status: 200, json: { status: "expired" } }, "Check that you signed in with the invited email address."],
  ] as const) {
    test(`${name}: one refusal state, nothing from the server, and a way to try again`, async ({ page }) => {
      await syntheticSession(page.context(), "homeowner");
      const calls = await watch(page, { accept: reply });
      await page.goto(path);
      await page.getByRole("button", { name: "Accept invitation" }).click();
      await expect(h1(page)).toHaveText("We couldn’t confirm this invitation.");
      await expect(h1(page)).toBeFocused();
      await expect(main(page).getByRole("alert")).toContainText(words);
      await expect(page.getByText(/synthetic recipient mismatch|expired"/)).toHaveCount(0);
      // It does not say which account was invited or which one is signed in.
      await expect(main(page).getByText("example.invalid", { exact: false })).toHaveCount(0);
      await expect(main(page).getByRole("link", { name: "Contact Mercurius" })).toHaveAttribute("href", "/contact");
      await expect(page.getByRole("heading", { name: "Invitation accepted." })).toHaveCount(0);
      await expectTaskSurface(page);

      await page.getByRole("button", { name: "Try again" }).click();
      await expect(page.getByRole("button", { name: "Accept invitation" })).toBeEnabled();
      // The pressed button is gone, so focus moves to the step it brought back.
      await expect(h1(page)).toBeFocused();
      await expect(h1(page)).not.toHaveText("We couldn’t confirm this invitation.");
      await expect(main(page).getByRole("alert")).toHaveCount(0);
      await page.getByRole("button", { name: "Accept invitation" }).click();
      await expect(h1(page)).toHaveText("We couldn’t confirm this invitation.");
      expect(calls.accepts).toHaveLength(2);
    });
  }

  test("an attempt that is not an id is unavailable, signed in or not", async ({ page }) => {
    const calls = await watch(page);
    for (const signedIn of [false, true]) {
      if (signedIn) await syntheticSession(page.context(), "vendor");
      await page.goto("/invitation?attempt=not-an-id");
      await expect(h1(page)).toHaveText("This invitation link is unavailable.");
      await expect(main(page).getByRole("link", { name: "Contact Mercurius" })).toHaveAttribute("href", "/contact");
      await expect(page.getByRole("button", { name: "Accept invitation" })).toHaveCount(0);
      await expect(page.getByRole("link", { name: "Continue to sign in" })).toHaveCount(0);
    }
    await expectTaskSurface(page);
    expect(calls.accepts).toEqual([]);
  });

  test("keyboard: the action is reached and pressed without a pointer", async ({ page }) => {
    await syntheticSession(page.context(), "vendor");
    const calls = await watch(page);
    await page.goto(acceptLink);
    const accept = page.getByRole("button", { name: "Accept invitation" });
    await expect(accept).toBeVisible();
    await page.getByRole("link", { name: "Back to home" }).focus();
    await page.keyboard.press("Tab");
    await expect(accept).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(h1(page)).toHaveText("Invitation accepted.");
    expect(calls.accepts).toHaveLength(1);
  });
});
