// TRACE-219 (P2): password reset and set-password on the shared task shell. Presentation and
// wording are new; the reset request, the one-time link exchange and its clean-up, the
// password rule and the routing after a save are the behaviour that was already there.
import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { syntheticSession } from "../fixtures/browser-session";

const app = "http://127.0.0.1:3103";
const supabase = "http://127.0.0.1:55831";
const wcag = ["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"];
const WHITE = "rgb(255, 255, 255)";
const ATTEMPT = "d4000000-0000-4000-8000-000000000001";
const GOOD = "Synthetic-only-Password-42";

type Role = "admin" | "vendor" | "homeowner";

function session(role: Role, email = `${role}@example.invalid`) {
  const id = `00000000-0000-4000-8000-00000000000${{ admin: "3", vendor: "4", homeowner: "1" }[role]}`;
  const expires = Math.floor(Date.now() / 1000) + 3600;
  const encoded = (value: unknown) => Buffer.from(JSON.stringify(value)).toString("base64url");
  const token = `${encoded({ alg: "HS256", typ: "JWT" })}.${encoded({ sub: id, aud: "authenticated", role: "authenticated", exp: expires, fixture: "mds-only", testRole: role })}.synthetic-signature`;
  const user = { id, aud: "authenticated", role: "authenticated", email, app_metadata: {}, user_metadata: {}, identities: [], created_at: new Date().toISOString() };
  return { access_token: token, refresh_token: "mds-fixture-only", token_type: "bearer", expires_at: expires, expires_in: 3600, user };
}

/** Opens /set-password through a synthetic one-time link and waits for the form. */
async function openLink(page: Page, role: Role = "homeowner", query = "") {
  const linked = session(role);
  const updates: Record<string, unknown>[] = [];
  await page.route(`${supabase}/auth/v1/verify**`, (route) => route.fulfill({ json: linked }));
  await page.route(`${supabase}/auth/v1/user**`, (route) => {
    if (route.request().method() === "PUT") updates.push(route.request().postDataJSON());
    return route.fulfill({ json: linked.user });
  });
  await page.goto(`/set-password?token_hash=synthetic-hash&type=recovery${query}`);
  await expect(page.getByRole("heading", { level: 1, name: "Set your password." })).toBeVisible();
  return updates;
}

const newPassword = (page: Page) => page.getByLabel("New password", { exact: true });
const confirmPassword = (page: Page) => page.getByLabel("Confirm password", { exact: true });
const save = (page: Page) => page.getByRole("button", { name: "Set password & continue" });
const alerts = (page: Page) => page.locator("main").getByRole("alert");

async function expectTaskSurface(page: Page) {
  expect(await page.locator("main").evaluate((main) => getComputedStyle(main.parentElement!).backgroundColor)).toBe(WHITE);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
  expect((await new AxeBuilder({ page }).withTags(wcag).analyze()).violations).toEqual([]);
  // Secure-task views carry no photograph and no side panel.
  await expect(page.locator("figure, aside, main img")).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Mercurius", exact: true })).toHaveCount(1);
}

test.beforeEach(async ({ page }) => {
  await page.route("**/*", (route) => {
    const origin = new URL(route.request().url()).origin;
    return [app, supabase].includes(origin) ? route.continue() : route.abort();
  });
});

test.describe("reset request", () => {
  for (const [path, eyebrow, lead, back, signIn, placeholder] of [
    ["/forgot-password", "Homeowner account", "Enter the email you use for your account.", "Back to homeowner sign in", "/login", "you@example.com"],
    ["/forgot-password?for=vendor", "Vendor portal", "Enter the email you use for your vendor account.", "Back to vendor sign in", "/login/vendor", "you@yourbusiness.com"],
  ] as const) {
    for (const width of [1440, 1200, 768, 390, 320]) {
      test(`${path} at ${width}px: one white task column, accessible`, async ({ page }) => {
        const requested: string[] = [];
        page.on("request", (request) => { if (/\/images\/|duotone/.test(request.url())) requested.push(request.url()); });
        await page.setViewportSize({ width, height: 900 });
        await page.goto(path);
        await expect(page.getByRole("heading", { level: 1 })).toHaveText("Reset your password.");
        await expect(page.getByText(eyebrow, { exact: true })).toBeVisible();
        await expect(page.getByText(lead)).toBeVisible();
        await expect(page.getByLabel("Email address")).toHaveAttribute("placeholder", placeholder);
        await expect(page.getByLabel("Email address")).toHaveAttribute("autocomplete", "email");
        await expect(page.getByRole("link", { name: back })).toHaveAttribute("href", signIn);
        await page.waitForLoadState("networkidle");
        await expectTaskSurface(page);
        expect(requested).toEqual([]);
        expect((await page.locator("main > div").boundingBox())!.width).toBeLessThanOrEqual(448);
      });
    }

    test(`${path}: the result is the same for every address, does not repeat it, and returns to ${signIn}`, async ({ page }) => {
      const sent: unknown[] = [];
      await page.route(`${supabase}/auth/v1/recover**`, (route) => { sent.push(route.request().postDataJSON()); return route.fulfill({ json: {} }); });
      const answers: string[] = [];
      for (const address of ["known@example.invalid", "  unknown@example.invalid "]) {
        await page.goto(path);
        await page.getByLabel("Email address").fill(address);
        await page.getByRole("button", { name: "Send reset link" }).click();
        const heading = page.getByRole("heading", { level: 1, name: "Check your email." });
        await expect(heading).toBeFocused();
        await expect(page.getByText("Account access", { exact: true })).toBeVisible();
        await expect(page.getByText("If your reset request is eligible, look for an email with instructions.", { exact: false })).toBeVisible();
        await expect(page.getByText("example.invalid", { exact: false })).toHaveCount(0);
        await expect(page.getByRole("link", { name: "Back to sign in" })).toHaveAttribute("href", signIn);
        await expect(page.getByRole("button", { name: /resend|send/i })).toHaveCount(0);
        answers.push(await page.locator("main").innerText());
      }
      expect(answers[1]).toBe(answers[0]);
      // The address is trimmed, as before, and the request is unchanged.
      expect(sent).toEqual([expect.objectContaining({ email: "known@example.invalid" }), expect.objectContaining({ email: "unknown@example.invalid" })]);
      await expectTaskSurface(page);
    });
  }

  test("a refused request shows one generic message in the form and nothing from the provider", async ({ page }) => {
    await page.route(`${supabase}/auth/v1/recover**`, (route) => route.fulfill({ status: 429, json: { code: 429, error_code: "over_email_send_rate_limit", msg: "For security purposes, you can only request this after 42 seconds." } }));
    await page.goto("/forgot-password");
    await page.getByLabel("Email address").fill("person@example.invalid");
    await page.getByRole("button", { name: "Send reset link" }).click();
    await expect(alerts(page)).toHaveText("We couldn’t send your request. Please wait a few minutes and try again.");
    await expect(page.getByText("42 seconds", { exact: false })).toHaveCount(0);
    await expect(page.getByLabel("Email address")).toHaveValue("person@example.invalid");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Reset your password.");
    expect((await new AxeBuilder({ page }).withTags(wcag).analyze()).violations).toEqual([]);
  });

  test("the button shows the pending state and the request is sent once", async ({ page }) => {
    let release: () => void = () => undefined;
    const held = new Promise<void>((resolve) => { release = resolve; });
    let calls = 0;
    await page.route(`${supabase}/auth/v1/recover**`, async (route) => { calls += 1; await held; await route.fulfill({ json: {} }); });
    await page.goto("/forgot-password?for=vendor");
    await page.getByLabel("Email address").fill("vendor@example.invalid");
    await page.getByRole("button", { name: "Send reset link" }).click();
    const pending = page.getByRole("button", { name: "Sending…" });
    await expect(pending).toBeDisabled();
    await expect(pending).toHaveAttribute("aria-busy", "true");
    release();
    await expect(page.getByRole("heading", { level: 1, name: "Check your email." })).toBeVisible();
    expect(calls).toBe(1);
  });

  test("an unknown audience value is the homeowner page", async ({ page }) => {
    await page.goto("/forgot-password?for=admin");
    await expect(page.getByText("Homeowner account", { exact: true })).toBeVisible();
    await expect(page.getByRole("link", { name: "Back to homeowner sign in" })).toHaveAttribute("href", "/login");
  });
});

test.describe("set password: link check", () => {
  test("checking shows a calm status, then the form; the one-time values leave the address bar", async ({ page }) => {
    let release: () => void = () => undefined;
    const held = new Promise<void>((resolve) => { release = resolve; });
    const linked = session("homeowner");
    const verified: unknown[] = [];
    await page.route(`${supabase}/auth/v1/verify**`, async (route) => { verified.push(route.request().postDataJSON()); await held; await route.fulfill({ json: linked }); });
    await page.route(`${supabase}/auth/v1/user**`, (route) => route.fulfill({ json: linked.user }));
    await page.goto("/set-password?token_hash=synthetic-hash&type=recovery");
    await expect(page.getByRole("heading", { level: 1, name: "Checking your secure link." })).toBeVisible();
    await expect(page.getByText("Please wait while we check your link.")).toBeVisible();
    await expect(newPassword(page)).toHaveCount(0);
    await expectTaskSurface(page);
    release();
    await expect(page.getByRole("heading", { level: 1, name: "Set your password." })).toBeFocused();
    await expect(page).toHaveURL(`${app}/set-password`);
    expect(verified).toEqual([expect.objectContaining({ token_hash: "synthetic-hash", type: "recovery" })]);
    await expect(page.getByText("This sets the password for homeowner@example.invalid", { exact: false })).toBeVisible();
  });

  for (const [name, path, reset, signIn] of [
    ["no link at all", "/set-password", "/forgot-password", "/login"],
    ["an error returned by the provider", "/set-password#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired", "/forgot-password", "/login"],
    ["an expired provider-invitation link", `/set-password?invitation=${ATTEMPT}&error=access_denied&error_description=Synthetic+provider+detail`, "/forgot-password?for=vendor", "/login/vendor"],
  ] as const) {
    test(`${name}: one plain explanation, a new-link action and a way back`, async ({ page }) => {
      await page.goto(path);
      const heading = page.getByRole("heading", { level: 1, name: "This link is no longer valid." });
      await expect(heading).toBeFocused();
      await expect(page.getByText("The link may have expired or already been used. Request a new secure link to continue.")).toBeVisible();
      await expect(page.getByRole("link", { name: "Request a new reset link" })).toHaveAttribute("href", reset);
      await expect(page.getByRole("link", { name: "Back to sign in" })).toHaveAttribute("href", signIn);
      // Nothing the provider said is repeated, and the error values leave the address bar.
      await expect(page.getByText(/invalid or has expired|Synthetic provider detail|access_denied|otp_expired/)).toHaveCount(0);
      expect(page.url()).not.toMatch(/error|otp_expired/);
      await expect(newPassword(page)).toHaveCount(0);
      await expectTaskSurface(page);
    });
  }

  test("a refused link never falls back to the account already signed in", async ({ page }) => {
    await syntheticSession(page.context(), "admin");
    let updates = 0;
    await page.route(`${supabase}/auth/v1/verify**`, (route) => route.fulfill({ status: 403, json: { code: 403, error_code: "otp_expired", msg: "Email link is invalid or has expired" } }));
    await page.route(`${supabase}/auth/v1/user**`, async (route) => { if (route.request().method() === "PUT") updates += 1; await route.fallback(); });
    await page.goto("/set-password?token_hash=synthetic-hash&type=recovery");
    await expect(page.getByRole("heading", { level: 1, name: "This link is no longer valid." })).toBeVisible();
    await expect(newPassword(page)).toHaveCount(0);
    await expect(page.getByText("admin@example.invalid")).toHaveCount(0);
    expect(updates).toBe(0);
  });
});

test.describe("set password: form", () => {
  for (const width of [1440, 1200, 768, 390, 320]) {
    test(`form at ${width}px: one white task column, accessible`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await openLink(page);
      await expectTaskSurface(page);
      const heights = await page.locator("main a, main button, main input, header a").evaluateAll((elements) => elements.map((element) => Math.round(element.getBoundingClientRect().height)));
      expect(Math.min(...heights)).toBeGreaterThanOrEqual(44);
    });
  }

  test("fields declare a new password, take a paste, and each can be shown on its own", async ({ page }) => {
    await openLink(page);
    for (const field of [newPassword(page), confirmPassword(page)]) {
      await expect(field).toHaveAttribute("autocomplete", "new-password");
      await expect(field).toHaveAttribute("type", "password");
      await field.focus();
      expect(await page.evaluate(() => {
        const data = new DataTransfer();
        data.setData("text/plain", "Pasted-Synthetic-42");
        return document.activeElement!.dispatchEvent(new ClipboardEvent("paste", { clipboardData: data, bubbles: true, cancelable: true }));
      })).toBe(true);
    }
    await expect(newPassword(page)).toHaveAccessibleDescription("Use at least 8 characters.");
    await page.getByRole("button", { name: "Show new password" }).click();
    await expect(newPassword(page)).toHaveAttribute("type", "text");
    await expect(confirmPassword(page)).toHaveAttribute("type", "password");
    await page.getByRole("button", { name: "Show confirm password" }).click();
    await expect(confirmPassword(page)).toHaveAttribute("type", "text");
    await expect(page.getByRole("button", { name: "Hide confirm password" })).toHaveAttribute("aria-pressed", "true");
  });

  test("a short password is named beside its field; nothing is sent", async ({ page }) => {
    const updates = await openLink(page);
    await newPassword(page).fill("short");
    await confirmPassword(page).fill("short");
    await save(page).click();
    await expect(alerts(page)).toHaveText("Use at least 8 characters.");
    await expect(newPassword(page)).toHaveAttribute("aria-invalid", "true");
    await expect(newPassword(page)).toBeFocused();
    await expect(newPassword(page)).toHaveAccessibleDescription("Use at least 8 characters.");
    expect(updates).toEqual([]);
    expect((await new AxeBuilder({ page }).withTags(wcag).analyze()).violations).toEqual([]);
  });

  test("a mismatch is named beside the confirmation; both entries are kept; nothing is sent", async ({ page }) => {
    const updates = await openLink(page);
    await newPassword(page).fill(GOOD);
    await confirmPassword(page).fill("Synthetic-only-Password-4");
    await save(page).click();
    await expect(alerts(page)).toHaveText("Passwords do not match.");
    await expect(confirmPassword(page)).toHaveAttribute("aria-invalid", "true");
    await expect(confirmPassword(page)).toBeFocused();
    await expect(confirmPassword(page)).toHaveAccessibleDescription("Passwords do not match.");
    await expect(newPassword(page)).not.toHaveAttribute("aria-invalid", "true");
    await expect(newPassword(page)).toHaveValue(GOOD);
    expect(updates).toEqual([]);
    expect((await new AxeBuilder({ page }).withTags(wcag).analyze()).violations).toEqual([]);
    await confirmPassword(page).fill(GOOD);
    await expect(alerts(page)).toHaveCount(0);
    await expect(confirmPassword(page)).not.toHaveAttribute("aria-invalid", "true");
  });

  for (const [code, provider, shown] of [
    ["same_password", "New password should be different from the old password.", "Choose a password you haven’t used for this account."],
    ["weak_password", "Password is known to be weak and easy to guess.", "Choose a stronger password, then try again."],
    ["unexpected_failure", "Synthetic database detail", "We couldn’t set your password. Please try again, or request a new link."],
  ] as const) {
    test(`a refused save (${code}) shows Mercurius wording in the form and keeps the person on the page`, async ({ page }) => {
      await openLink(page);
      await page.route(`${supabase}/auth/v1/user**`, (route) => route.request().method() === "PUT"
        ? route.fulfill({ status: 422, json: { code, error_code: code, msg: provider } })
        : route.fallback());
      await newPassword(page).fill(GOOD);
      await confirmPassword(page).fill(GOOD);
      await save(page).click();
      await expect(alerts(page)).toHaveText(shown);
      await expect(page.getByText(provider)).toHaveCount(0);
      await expect(page).toHaveURL(`${app}/set-password`);
      await expect(save(page)).toBeEnabled();
    });
  }

  test("the button shows the pending state and the save is sent once", async ({ page }) => {
    const linked = session("homeowner");
    let release: () => void = () => undefined;
    const held = new Promise<void>((resolve) => { release = resolve; });
    let puts = 0;
    await openLink(page);
    await page.route(`${supabase}/auth/v1/user**`, async (route) => {
      if (route.request().method() !== "PUT") return route.fallback();
      puts += 1;
      await held;
      await route.fulfill({ json: linked.user });
    });
    await newPassword(page).fill(GOOD);
    await confirmPassword(page).fill(GOOD);
    await save(page).click();
    const pending = page.getByRole("button", { name: "Saving…" });
    await expect(pending).toBeDisabled();
    await expect(pending).toHaveAttribute("aria-busy", "true");
    await expect(newPassword(page)).toBeDisabled();
    release();
    await expect(page.getByRole("heading", { level: 1, name: "Password updated." })).toBeVisible();
    expect(puts).toBe(1);
  });
});

test.describe("set password: after the save", () => {
  async function saveGood(page: Page) {
    await newPassword(page).fill(GOOD);
    await confirmPassword(page).fill(GOOD);
    await save(page).click();
  }

  test("the saved state is announced, says only what happened, and shows no toast", async ({ page }) => {
    const updates = await openLink(page);
    await saveGood(page);
    const heading = page.getByRole("heading", { level: 1, name: "Password updated." });
    await expect(heading).toBeFocused();
    await expect(page.getByText("Your password has been updated. Continuing to the next step.")).toBeVisible();
    await expect(page.locator("[data-sonner-toast]")).toHaveCount(0);
    await expect(page.locator("main").getByRole("link")).toHaveCount(0);
    expect(updates).toEqual([expect.objectContaining({ password: GOOD, data: { password_set_by_user: true } })]);
    await page.waitForURL((url) => url.pathname === "/dashboard");
  });

  for (const [role, destination] of [["homeowner", "/dashboard"], ["vendor", "/vendor"], ["admin", "/admin"]] as const) {
    test(`a ${role} continues to ${destination}`, async ({ page }) => {
      await openLink(page, role);
      await saveGood(page);
      await page.waitForURL((url) => url.pathname === destination);
    });
  }

  test("a destination the role may not open, or one outside the site, is dropped", async ({ page }) => {
    await openLink(page, "homeowner", "&redirect=%2Fadmin%2Fvendors");
    await saveGood(page);
    await page.waitForURL((url) => url.pathname === "/dashboard");
    await page.context().clearCookies();
    await page.evaluate(() => localStorage.clear());
    await openLink(page, "homeowner", "&redirect=https%3A%2F%2Fexample.invalid%2Fphish");
    await saveGood(page);
    await page.waitForURL((url) => url.pathname === "/dashboard");
    expect(new URL(page.url()).origin).toBe(app);
  });

  test("a provider invitation continues to its acceptance page, and nothing is accepted on the way", async ({ page }) => {
    let acceptances = 0;
    await page.route(`${supabase}/functions/v1/vendor-invite`, (route) => { acceptances += 1; return route.fulfill({ json: { status: "accepted", activated: false } }); });
    await openLink(page, "vendor", `&invitation=${ATTEMPT}&kind=existing_provider`);
    await saveGood(page);
    await expect(page).toHaveURL(`${app}/invitation?attempt=${ATTEMPT}&kind=existing_provider`, { timeout: 15_000 });
    expect(acceptances).toBe(0);
  });

  test("an invitation value that is not an attempt id is ignored", async ({ page }) => {
    await openLink(page, "vendor", "&invitation=not-an-id");
    await saveGood(page);
    await page.waitForURL((url) => url.pathname === "/vendor");
  });
});

test("a signed-in account with no link changes its own password", async ({ page }) => {
  await syntheticSession(page.context(), "homeowner");
  await page.goto("/set-password");
  await expect(page.getByRole("heading", { level: 1, name: "Set your password." })).toBeVisible();
  await expect(page.getByText("This sets the password for homeowner@example.invalid", { exact: false })).toBeVisible();
});

test("a short screen scrolls to the action instead of clipping it", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 420 });
  await openLink(page);
  await save(page).scrollIntoViewIfNeeded();
  await expect(save(page)).toBeInViewport();
  expect(await page.evaluate(() => [...document.querySelectorAll("main *, header")].some((element) => ["fixed", "sticky"].includes(getComputedStyle(element).position)))).toBe(false);
});
