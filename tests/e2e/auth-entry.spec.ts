// TRACE-220 (P1): account-entry pages on the shared AuthenticationShell. Presentation is
// new; sign-in, registration, role routing and continuation are the behaviour that was
// already there, characterised here so a later slice cannot change it unnoticed.
import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const app = "http://127.0.0.1:3103";
const supabase = "http://127.0.0.1:55831";
const wcag = ["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"];
const WHITE = "rgb(255, 255, 255)";

const entries = [
  { path: "/login", audience: "homeowner", heading: "Welcome back." },
  { path: "/login/vendor", audience: "vendor", heading: "Vendor sign in." },
  { path: "/register", audience: "homeowner", heading: "Create your homeowner account." },
] as const;

const pools = {
  homeowner: ["home-neighborhood", "home-entryway", "home-lanai", "home-welcome", "home-landscape"],
  vendor: ["vendor-team", "vendor-handyman", "vendor-lawn", "vendor-professional", "vendor-partners"],
} as const;

function session(role: "admin" | "vendor" | "homeowner") {
  const id = `00000000-0000-4000-8000-00000000000${{ admin: "3", vendor: "4", homeowner: "1" }[role]}`;
  const expires = Math.floor(Date.now() / 1000) + 3600;
  const encoded = (value: unknown) => Buffer.from(JSON.stringify(value)).toString("base64url");
  const token = `${encoded({ alg: "HS256", typ: "JWT" })}.${encoded({ sub: id, aud: "authenticated", role: "authenticated", exp: expires, fixture: "mds-only", testRole: role })}.synthetic-signature`;
  return { access_token: token, refresh_token: "mds-fixture-only", token_type: "bearer", expires_at: expires, expires_in: 3600, user: { id, aud: "authenticated", role: "authenticated", email: `${role}@example.invalid`, app_metadata: {}, user_metadata: {}, created_at: new Date().toISOString() } };
}

/** Records every photo request the page makes. */
function watchPhotos(page: Page) {
  const requested: string[] = [];
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (url.pathname.startsWith("/images/") || url.pathname === "/hero-home-duotone.jpg") requested.push(url.pathname);
  });
  return requested;
}

test.beforeEach(async ({ page }) => {
  await page.route("**/*", (route) => {
    const origin = new URL(route.request().url()).origin;
    return [app, supabase].includes(origin) ? route.continue() : route.abort();
  });
});

for (const entry of entries) {
  for (const width of [1440, 1200, 768, 390, 320]) {
    test(`${entry.path} at ${width}px: white, accessible, no sideways scroll`, async ({ page }) => {
      const errors: string[] = [];
      page.on("console", (message) => { if (message.type() === "error") errors.push(message.text()); });
      page.on("pageerror", (error) => errors.push(error.message));
      await page.setViewportSize({ width, height: 900 });
      await page.goto(entry.path);
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(entry.heading);
      if (width >= 1024) await expect(page.locator("figure[data-entry-photo] img")).toBeVisible();
      await page.waitForLoadState("networkidle");

      expect(await page.locator("main").evaluate((main) => getComputedStyle(main.parentElement!).backgroundColor)).toBe(WHITE);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
      expect((await new AxeBuilder({ page }).withTags(wcag).analyze()).violations).toEqual([]);
      // The form is first in the document whatever the visual order.
      expect(await page.evaluate(() => {
        const form = document.querySelector("form")!;
        const panel = document.querySelector("aside")!;
        return Boolean(form.compareDocumentPosition(panel) & Node.DOCUMENT_POSITION_FOLLOWING);
      })).toBe(true);
      await expect(page.getByRole("link", { name: "Mercurius", exact: true })).toHaveCount(1);
      // No hydration mismatch. (The local server has no Vercel analytics script; that 404 is not ours.)
      expect(errors.filter((message) => /hydrat|did not match|Minified React error/i.test(message))).toEqual([]);
    });
  }
}

test.describe("entry photography", () => {
  for (const entry of entries) {
    test(`${entry.path}: desktop requests exactly one photo from the ${entry.audience} pool and keeps it`, async ({ page }) => {
      const requested = watchPhotos(page);
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.goto(entry.path);
      const figure = page.locator("figure[data-entry-photo]");
      await expect(figure.locator("img")).toBeVisible();
      await page.waitForLoadState("networkidle");
      const chosen = await figure.getAttribute("data-entry-photo");
      expect(pools[entry.audience]).toContain(chosen);
      expect(requested).toHaveLength(1);
      await expect(figure.locator("img")).toHaveAttribute("alt", "");
      await expect(figure).toContainText("Representative imagery");
      const box = (await figure.locator("div").first().boundingBox())!;
      expect(Math.abs(box.width / box.height - 507 / 330)).toBeLessThan(0.01);

      // Typing and a refused submission re-render the page; the photo does not change.
      await page.route(`${supabase}/auth/v1/token?grant_type=password`, (route) => route.fulfill({ status: 400, json: { code: 400, error_code: "invalid_credentials", msg: "Invalid login credentials" } }));
      await page.route(`${supabase}/auth/v1/signup**`, (route) => route.fulfill({ status: 500, json: { code: 500, msg: "Synthetic outage" } }));
      for (const field of await page.locator("form input").all()) await field.fill((await field.getAttribute("type")) === "email" ? "person@example.invalid" : "synthetic-entry");
      await page.locator("form button[type=submit]").click();
      await expect(page.locator("main").getByRole("alert")).toBeVisible();
      await expect(figure).toHaveAttribute("data-entry-photo", chosen!);
      expect(requested).toHaveLength(1);
    });

    test(`${entry.path}: a phone requests no photo`, async ({ page }) => {
      const requested = watchPhotos(page);
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto(entry.path);
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(entry.heading);
      await page.waitForLoadState("networkidle");
      expect(requested).toEqual([]);
      await expect(page.locator("figure[data-entry-photo] img")).toHaveCount(0);
      await expect(page.locator("aside")).toBeHidden();
    });
  }

  for (const audience of ["homeowner", "vendor"] as const) {
    test(`all five ${audience} photos are reachable and load`, async ({ page }) => {
      await page.setViewportSize({ width: 1440, height: 900 });
      const seen: string[] = [];
      for (let index = 0; index < 5; index += 1) {
        // Pin the page's one random draw so each photo of the pool is shown in turn.
        await page.addInitScript((value) => { Math.random = () => value; }, (index + 0.5) / 5);
        await page.goto(audience === "vendor" ? "/login/vendor" : "/login");
        const image = page.locator("figure[data-entry-photo] img");
        await expect(image).toBeVisible();
        await expect.poll(() => image.evaluate((element: HTMLImageElement) => element.complete && element.naturalWidth > 0)).toBe(true);
        seen.push((await page.locator("figure[data-entry-photo]").getAttribute("data-entry-photo"))!);
      }
      expect(seen).toEqual([...pools[audience]]);
    });
  }

  test("a photo that fails to load leaves a white frame and a working form", async ({ page }) => {
    await page.route("**/images/**", (route) => route.abort());
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/login");
    const figure = page.locator("figure[data-entry-photo]");
    await expect(figure).toHaveAttribute("data-entry-photo", "none");
    await expect(figure.locator("img")).toHaveCount(0);
    await expect(figure).not.toContainText("Representative imagery");
    expect((await figure.locator("div").first().boundingBox())!.height).toBeGreaterThan(200);
    await page.getByLabel("Email address").fill("homeowner@example.invalid");
    await expect(page.getByLabel("Email address")).toHaveValue("homeowner@example.invalid");
    await expect(page.getByRole("button", { name: "Sign in" })).toBeEnabled();
  });

  test("the registration result is a single column with no photo", async ({ page }) => {
    await page.route(`${supabase}/auth/v1/signup**`, (route) => route.fulfill({ json: { id: "00000000-0000-4000-8000-000000000009", email: "new@example.invalid" } }));
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/register");
    await page.getByLabel("First name").fill("Synthetic");
    await page.getByLabel("Last name").fill("Homeowner");
    await page.getByLabel("Email address").fill("new@example.invalid");
    await page.getByLabel("Password", { exact: true }).fill("synthetic-password");
    await page.getByRole("button", { name: "Create homeowner account" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Check your email." })).toBeFocused();
    await expect(page.locator("figure[data-entry-photo]")).toHaveCount(0);
    await expect(page.locator("aside")).toHaveCount(0);
    await expect(page.getByText("Your account isn’t active until the email is verified.")).toBeVisible();
    expect((await new AxeBuilder({ page }).withTags(wcag).analyze()).violations).toEqual([]);
  });
});

test.describe("sign-in feedback and routing", () => {
  async function signIn(page: Page, path: string, role: "admin" | "vendor" | "homeowner") {
    await page.route(`${supabase}/auth/v1/token?grant_type=password`, (route) => route.fulfill({ json: session(role) }));
    await page.goto(path);
    await page.getByLabel("Email address").fill(`${role}@example.invalid`);
    await page.getByLabel("Password", { exact: true }).fill("Synthetic-only-Password-42");
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
  }

  for (const path of ["/login", "/login/vendor"]) {
    test(`${path}: a refused sign-in shows one generic message and nothing from the provider`, async ({ page }) => {
      const answers: string[] = [];
      for (const provider of ["Invalid login credentials", "Email not confirmed"]) {
        await page.unroute(`${supabase}/auth/v1/token?grant_type=password`).catch(() => undefined);
        await page.route(`${supabase}/auth/v1/token?grant_type=password`, (route) => route.fulfill({ status: 400, json: { code: 400, error_code: "invalid_credentials", msg: provider } }));
        await page.goto(path);
        await page.getByLabel("Email address").fill("person@example.invalid");
        await page.getByLabel("Password", { exact: true }).fill("not-the-password");
        await page.getByRole("button", { name: "Sign in", exact: true }).click();
        const alert = page.locator("main").getByRole("alert");
        await expect(alert).toHaveText("Unable to sign in. Check your email and password and try again.");
        await expect(page.getByText(provider)).toHaveCount(0);
        answers.push(await page.locator("main").innerText());
        await expect(page).toHaveURL(`${app}${path}`);
        await expect(page.getByLabel("Email address")).toHaveValue("person@example.invalid");
      }
      // An unverified address and a wrong password are indistinguishable.
      expect(answers[1]).toBe(answers[0]);
    });
  }

  test("the button shows the pending state and cannot be pressed twice", async ({ page }) => {
    let release: () => void = () => undefined;
    const held = new Promise<void>((resolve) => { release = resolve; });
    let calls = 0;
    await page.route(`${supabase}/auth/v1/token?grant_type=password`, async (route) => {
      calls += 1;
      await held;
      await route.fulfill({ status: 400, json: { code: 400, error_code: "invalid_credentials", msg: "Invalid login credentials" } });
    });
    await page.goto("/login/vendor");
    await page.getByLabel("Email address").fill("vendor@example.invalid");
    await page.getByLabel("Password", { exact: true }).fill("Synthetic-only-Password-42");
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    const pending = page.getByRole("button", { name: "Signing in…" });
    await expect(pending).toBeDisabled();
    await expect(pending).toHaveAttribute("aria-busy", "true");
    release();
    await expect(page.locator("main").getByRole("alert")).toBeVisible();
    expect(calls).toBe(1);
  });

  test("a homeowner lands on the dashboard, and a destination they may not open is dropped", async ({ page }) => {
    await signIn(page, "/login?redirect=%2Fadmin%2Fvendors", "homeowner");
    await page.waitForURL((url) => url.pathname === "/dashboard");
  });

  test("an external or sign-in destination is never followed", async ({ page }) => {
    await signIn(page, "/login?redirect=https%3A%2F%2Fexample.invalid%2Fphish", "homeowner");
    await page.waitForURL((url) => url.pathname === "/dashboard");
    expect(new URL(page.url()).origin).toBe(app);
  });

  test("a vendor signing in on the homeowner page still reaches the vendor portal", async ({ page }) => {
    await signIn(page, "/login", "vendor");
    await page.waitForURL((url) => url.pathname === "/vendor");
  });

  test("an account without the vendor role is told so on the vendor page and sent to its own portal", async ({ page }) => {
    await signIn(page, "/login/vendor", "homeowner");
    await expect(page.getByText("This account does not have vendor access")).toBeVisible();
    await page.waitForURL((url) => url.pathname === "/dashboard");
  });

  test("vendor page: when roles cannot be read the session is ended and a message stays in the form", async ({ page }) => {
    let signedOut = 0;
    await page.route(`${supabase}/rest/v1/user_roles**`, (route) => route.fulfill({ status: 500, json: { message: "synthetic outage" } }));
    await page.route(`${supabase}/auth/v1/logout**`, (route) => { signedOut += 1; return route.fulfill({ status: 204, body: "" }); });
    await signIn(page, "/login/vendor", "vendor");
    await expect(page.locator("main").getByRole("alert")).toHaveText("We couldn’t verify vendor access. Please try again or contact Mercurius support.");
    await expect(page).toHaveURL(`${app}/login/vendor`);
    expect(signedOut).toBe(1);
    await expect(page.getByText("synthetic outage")).toHaveCount(0);
  });

  test("homeowner page: when roles cannot be read the message stays in the form", async ({ page }) => {
    await page.route(`${supabase}/rest/v1/user_roles**`, (route) => route.fulfill({ status: 500, json: { message: "synthetic outage" } }));
    await signIn(page, "/login", "homeowner");
    await expect(page.locator("main").getByRole("alert")).toHaveText("We couldn’t finish signing you in. Please try again.");
    await expect(page.getByText("synthetic outage")).toHaveCount(0);
  });
});

test.describe("entry links and form behaviour", () => {
  test("each page offers only its existing alternatives", async ({ page }) => {
    await page.goto("/login");
    await expect(page.getByRole("link", { name: "Forgot password?" })).toHaveAttribute("href", "/forgot-password");
    await expect(page.getByRole("link", { name: "Create an account" })).toHaveAttribute("href", "/register");
    await expect(page.getByRole("link", { name: "Vendor sign in" })).toHaveAttribute("href", "/login/vendor");
    await expect(page.getByRole("link", { name: "Back to home" })).toHaveAttribute("href", "/");

    await page.goto("/login/vendor");
    await expect(page.getByRole("link", { name: "Forgot password?" })).toHaveAttribute("href", "/forgot-password?for=vendor");
    await expect(page.getByRole("link", { name: "Apply to become a vendor" })).toHaveAttribute("href", "/vendors/apply");
    await expect(page.getByRole("link", { name: "Homeowner sign in" })).toHaveAttribute("href", "/login");
    await expect(page.getByRole("link", { name: /register|create an account/i })).toHaveCount(0);
    await expect(page.getByRole("link", { name: /admin/i })).toHaveCount(0);

    await page.goto("/register");
    await expect(page.getByRole("link", { name: "Terms of Service" })).toHaveAttribute("href", "/terms");
    await expect(page.getByRole("link", { name: "Privacy Policy" })).toHaveAttribute("href", "/privacy");
    await expect(page.getByRole("link", { name: "Sign in", exact: true })).toHaveAttribute("href", "/login");
    await expect(page.getByRole("link", { name: "Join early access without one" })).toHaveAttribute("href", "/early-access");
    await expect(page.getByText("Creating an account doesn’t book a service or guarantee an invitation.")).toBeVisible();
  });

  test("only the request intake is carried between sign-in and registration", async ({ page }) => {
    await page.goto("/login?redirect=%2Frequest");
    await expect(page.getByRole("link", { name: "Create an account" })).toHaveAttribute("href", "/register?redirect=%2Frequest");
    await page.goto("/register?redirect=%2Frequest");
    await expect(page.getByRole("link", { name: "Sign in", exact: true })).toHaveAttribute("href", "/login?redirect=%2Frequest");
    await page.goto("/login?redirect=%2Fdashboard");
    await expect(page.getByRole("link", { name: "Create an account" })).toHaveAttribute("href", "/register");
  });

  test("a short registration password is named beside its field, and nothing is sent", async ({ page }) => {
    let calls = 0;
    await page.route(`${supabase}/auth/v1/signup**`, (route) => { calls += 1; return route.fulfill({ json: {} }); });
    await page.goto("/register");
    await page.getByLabel("First name").fill("Synthetic");
    await page.getByLabel("Last name").fill("Homeowner");
    await page.getByLabel("Email address").fill("new@example.invalid");
    const password = page.getByLabel("Password", { exact: true });
    await password.fill("short");
    await page.getByRole("button", { name: "Create homeowner account" }).click();
    await expect(page.locator("main").getByRole("alert")).toHaveText("Check the highlighted field.");
    await expect(password).toHaveAttribute("aria-invalid", "true");
    await expect(password).toHaveAccessibleDescription("Use at least 8 characters.");
    expect(calls).toBe(0);
    expect((await new AxeBuilder({ page }).withTags(wcag).analyze()).violations).toEqual([]);
    await password.fill("long-enough-password");
    await expect(password).not.toHaveAttribute("aria-invalid", "true");
    // Nothing is highlighted any more, so the message that points at it goes too.
    await expect(page.locator("main").getByRole("alert")).toHaveCount(0);
  });

  test("password fields take a paste, declare their autofill purpose and can be shown", async ({ page }) => {
    for (const [path, purpose] of [["/login", "current-password"], ["/login/vendor", "current-password"], ["/register", "new-password"]] as const) {
      await page.goto(path);
      const password = page.getByLabel("Password", { exact: true });
      await expect(password).toHaveAttribute("autocomplete", purpose);
      await expect(page.getByLabel("Email address")).toHaveAttribute("autocomplete", "email");
      await password.focus();
      await page.evaluate(() => {
        const data = new DataTransfer();
        data.setData("text/plain", "Pasted-Synthetic-42");
        return document.activeElement!.dispatchEvent(new ClipboardEvent("paste", { clipboardData: data, bubbles: true, cancelable: true }));
      }).then((notPrevented) => expect(notPrevented).toBe(true));
      const toggle = page.getByRole("button", { name: "Show password" });
      await expect(toggle).toHaveAttribute("aria-pressed", "false");
      await toggle.click();
      await expect(password).toHaveAttribute("type", "text");
      await expect(page.getByRole("button", { name: "Hide password" })).toHaveAttribute("aria-pressed", "true");
    }
  });

  test("keyboard order follows the form, and every control is at least 44px tall", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/login");
    await page.getByLabel("Email address").focus();
    const order: string[] = [];
    for (let step = 0; step < 6; step += 1) {
      await page.keyboard.press("Tab");
      order.push(await page.evaluate(() => (document.activeElement as HTMLElement).innerText.trim() || document.activeElement!.getAttribute("aria-label") || document.activeElement!.id));
    }
    expect(order).toEqual(["Forgot password?", "password", "Show password", "Sign in", "Create an account", "Vendor sign in"]);
    const heights = await page.locator("main a, main button, main input, header a").evaluateAll((elements) => elements.map((element) => Math.round(element.getBoundingClientRect().height)));
    expect(Math.min(...heights)).toBeGreaterThanOrEqual(44);
  });

  test("a short screen scrolls to the action instead of clipping it", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 420 });
    await page.goto("/register");
    const submit = page.getByRole("button", { name: "Create homeowner account" });
    expect(await page.evaluate(() => document.documentElement.scrollHeight > window.innerHeight)).toBe(true);
    await submit.scrollIntoViewIfNeeded();
    await expect(submit).toBeInViewport();
    expect(await page.evaluate(() => [...document.querySelectorAll("main *, header")].some((element) => ["fixed", "sticky"].includes(getComputedStyle(element).position)))).toBe(false);
  });

  test("at 200% zoom on a 1280px screen the page reflows to one column", async ({ page }) => {
    // 200% zoom of 1280 CSS px is a 640 px layout viewport.
    await page.setViewportSize({ width: 640, height: 400 });
    await page.goto("/register");
    await expect(page.locator("aside")).toBeHidden();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
  });
});
