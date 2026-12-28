// TRACE-170 (Phase 8 S3a, inventory C-1): security headers on representative routes, and no
// report-only CSP violation while those routes render.
// Phase 8 S3b: the same check across a Realtime socket (notifications, three portals)
// and across the Supabase Auth flows that leave the site and come back (password reset, provider
// invitation, sign-in with a requested destination). The watcher is tests/fixtures/csp-watcher.ts.
//
// The production build under test is made with CI's synthetic environment (Supabase stub at
// http://127.0.0.1:55831, PostHog off, no Sentry DSN), so the expected policy is computed for that
// environment. Nothing outside the app's origin and the stub is reachable; every other request is
// aborted after the browser's CSP check, so an unlisted origin still shows up as a violation.
import { test, expect, type Page } from "@playwright/test";
import { contentSecurityPolicy, PERMISSIONS_POLICY } from "../../src/lib/security/securityHeaders";
import { syntheticSession } from "../fixtures/browser-session";
import { expectOnlyAllowedCsp, watchCsp } from "../fixtures/csp-watcher";

const APP = "http://127.0.0.1:3103";
const STUB = "http://127.0.0.1:55831";

const EXPECTED: Record<string, string> = {
  "content-security-policy-report-only": contentSecurityPolicy({
    supabaseUrl: STUB,
    posthogEnabled: "0",
    posthogToken: undefined,
    posthogHost: undefined,
    sentryDsn: undefined,
    development: false,
  }),
  "x-content-type-options": "nosniff",
  "referrer-policy": "strict-origin-when-cross-origin",
  "x-frame-options": "DENY",
  "permissions-policy": PERMISSIONS_POLICY,
};

function expectSecurityHeaders(headers: Record<string, string>, label: string) {
  for (const [name, value] of Object.entries(EXPECTED)) expect(headers[name], `${label}: ${name}`).toBe(value);
  expect(headers["content-security-policy"], `${label}: no enforcing CSP`).toBeUndefined();
  expect(headers["x-powered-by"], `${label}: x-powered-by`).toBeUndefined();
}

// Public Marketplace pages, sign-in, the three portals (unauthenticated here), the Stripe-adjacent
// pages, an API route, a robots file, a public static file and an unknown path.
const ROUTES: [path: string, status: number][] = [
  ["/", 200],
  ["/services", 200],
  ["/providers", 200],
  ["/how-it-works", 200],
  ["/vendors/apply", 200],
  ["/login", 200],
  ["/login/vendor", 200],
  ["/register", 200],
  ["/forgot-password", 200],
  ["/dashboard", 200],
  ["/request", 200],
  ["/checkout/00000000-0000-4000-8000-000000000030", 200],
  ["/admin", 307],
  ["/admin/finance", 307],
  ["/vendor", 307],
  ["/vendor/jobs", 307],
  ["/api/health", 200],
  ["/robots.txt", 200],
  ["/mercurius-logo.png", 200],
  ["/no-such-page", 404],
];

test.describe("response headers", () => {
  for (const [path, status] of ROUTES) {
    test(`${path} answers ${status} with the security headers`, async ({ request }) => {
      const response = await request.get(path, { maxRedirects: 0 });
      expect(response.status()).toBe(status);
      expectSecurityHeaders(response.headers(), path);
    });
  }
});

/** Only the app and the Supabase stub are reachable; anything else is aborted after the CSP check. */
async function watch(page: Page) {
  await page.route("**/*", route => [APP, STUB].includes(new URL(route.request().url()).origin) ? route.continue() : route.abort());
  return watchCsp(page.context());
}

async function render(page: Page, path: string) {
  const response = await page.goto(path);
  expect(response, path).not.toBeNull();
  expectSecurityHeaders(response!.headers(), path);
  await expect(page.locator("h1").first(), path).toBeVisible({ timeout: 15_000 });
  // Let client reads, realtime subscriptions and lazy chunks start before reading the events.
  await page.waitForLoadState("networkidle").catch(() => undefined);
}

const PAGES: { role: "admin" | "vendor" | "homeowner" | null; paths: string[] }[] = [
  { role: null, paths: ["/", "/services", "/providers", "/how-it-works", "/vendors/apply", "/login", "/login/vendor", "/register", "/request"] },
  { role: "homeowner", paths: ["/dashboard?tab=invoices", "/checkout/00000000-0000-4000-8000-000000000030"] },
  { role: "vendor", paths: ["/vendor/jobs"] },
  { role: "admin", paths: ["/admin", "/admin/finance"] },
];

test.describe("report-only policy while pages render", () => {
  for (const { role, paths } of PAGES) {
    test(`${role ?? "visitor"}: ${paths.join(", ")} report no violation`, async ({ page }) => {
      test.setTimeout(30_000 + paths.length * 15_000);
      if (role) await syntheticSession(page.context(), role);
      if (role === "homeowner") {
        // As money.spec.ts: the synthetic invoice's request is admitted for checkout.
        await page.route("**/rest/v1/rpc/r0_my_trial_access", route => route.fulfill({
          json: { homeowner: true, cells: [{ zip_code: "33904", service_id: "synthetic-pool-service", service_name: "Synthetic Pool Service", state: "active", changed_at: "2026-09-29T12:00:00Z" }] },
        }));
      }
      const watcher = await watch(page);
      for (const path of paths) await render(page, path);
      await expectOnlyAllowedCsp(watcher);
    });
  }

  test("the watcher sees a report-only violation without anything being blocked", async ({ page }) => {
    const watcher = await watch(page);
    await render(page, "/");
    await page.evaluate(() => { const img = document.createElement("img"); img.src = "https://csp-probe.invalid/probe.png"; document.body.append(img); });
    await expect.poll(() => watcher.violations.length).toBe(1);
    expect(watcher.violations).toEqual([expect.objectContaining({ directive: "img-src", blocked: "https://csp-probe.invalid/probe.png", disposition: "report", page: "/" })]);
    // Chromium's wording changes between versions ("[Report Only] Refused to …" or "… The policy is report-only …").
    expect(watcher.console).toEqual([expect.stringMatching(/report[- ]only/i)]);
  });
});

// ---------------------------------------------------------------------------------------------
// S3b: Realtime. The notification pages and the header bell open a Supabase Realtime socket
// (ws:// here, wss:// in production). The socket is real, not routed: Playwright's routeWebSocket
// replaces WebSocket inside the page, so a routed socket never reaches the browser's CSP check.
// The local stub has no Realtime endpoint, so the join fails; the CSP check happens when the
// socket is created, which is what is tested. In Chromium an http(s): source also matches ws(s):
// on the same host and port (CSP3), so connect-src's explicit ws:// entry is not what admits it.
// ---------------------------------------------------------------------------------------------

const REALTIME: { role: "homeowner" | "vendor" | "admin"; path: string }[] = [
  { role: "homeowner", path: "/notifications" },
  { role: "vendor", path: "/vendor/notifications" },
  { role: "admin", path: "/admin/notifications" },
];

test.describe("report-only policy with a Realtime socket", () => {
  for (const { role, path } of REALTIME) {
    test(`${role}: ${path} opens its Realtime socket to the Supabase origin and reports no violation`, async ({ page }) => {
      await syntheticSession(page.context(), role);
      const watcher = await watch(page);
      const sockets: string[] = [];
      page.on("websocket", (socket) => sockets.push(socket.url()));
      await render(page, path);
      await expect.poll(() => sockets.some((url) => url.startsWith(`${STUB.replace(/^http/, "ws")}/realtime/v1/websocket?`)), { timeout: 15_000 }).toBe(true);
      await expectOnlyAllowedCsp(watcher);
    });
  }
});

// ---------------------------------------------------------------------------------------------
// S3b: Supabase Auth flows that leave the site and return to it. The Auth answers are synthetic
// and served here; what is checked is the return path through the app's own pages.
// ---------------------------------------------------------------------------------------------

const HOMEOWNER = "00000000-0000-4000-8000-000000000001";
const ATTEMPT = "d4000000-0000-4000-8000-000000000001";
const INVITATION_KEY = "A".repeat(20) + "b-_" + "9".repeat(20);

/** A session the portal stub accepts (the same token shape as tests/fixtures/browser-session.ts). */
function authSession(sub: string, role: "homeowner" | "vendor", email: string) {
  const expires = Math.floor(Date.now() / 1000) + 3600;
  const encoded = (value: unknown) => Buffer.from(JSON.stringify(value)).toString("base64url");
  const token = `${encoded({ alg: "HS256", typ: "JWT" })}.${encoded({ sub, aud: "authenticated", role: "authenticated", exp: expires, fixture: "mds-only", testRole: role })}.synthetic-signature`;
  const user = { id: sub, aud: "authenticated", role: "authenticated", email, app_metadata: {}, user_metadata: {}, identities: [], created_at: new Date().toISOString() };
  return { access_token: token, refresh_token: "csp-fixture-only", token_type: "bearer", expires_at: expires, expires_in: 3600, user };
}

async function setPassword(page: Page) {
  await page.getByLabel("New password", { exact: true }).fill("Synthetic-only-Password-42");
  await page.getByLabel("Confirm password", { exact: true }).fill("Synthetic-only-Password-42");
  await page.getByRole("button", { name: "Set password & continue" }).click();
}

async function settled(page: Page) {
  await page.waitForLoadState("networkidle").catch(() => undefined);
}

test.describe("report-only policy across Auth returns", () => {
  test("password reset: request a link, return with its token hash, set the password and land in the portal", async ({ page }) => {
    test.setTimeout(60_000);
    const watcher = await watch(page);
    const session = authSession(HOMEOWNER, "homeowner", "homeowner@example.invalid");
    const recovered: unknown[] = [];
    const verified: unknown[] = [];
    await page.route(`${STUB}/auth/v1/recover**`, (route) => { recovered.push(route.request().postDataJSON()); return route.fulfill({ json: {} }); });
    await page.route(`${STUB}/auth/v1/verify**`, (route) => { verified.push(route.request().postDataJSON()); return route.fulfill({ json: session }); });
    await page.route(`${STUB}/auth/v1/user**`, (route) => route.fulfill({ json: session.user }));

    await render(page, "/forgot-password");
    await page.getByLabel("Email address", { exact: true }).fill("homeowner@example.invalid");
    await page.getByRole("button", { name: "Send reset link" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Check your email" })).toBeVisible();
    expect(recovered).toEqual([expect.objectContaining({ email: "homeowner@example.invalid" })]);

    // The reviewed recovery email (supabase/templates/password-recovery.html) links to
    // /set-password?token_hash=…&type=recovery on the site itself.
    await render(page, "/set-password?token_hash=synthetic-recovery-hash&type=recovery");
    await expect(page.getByText("This sets the password for", { exact: false })).toBeVisible();
    expect(verified).toEqual([expect.objectContaining({ token_hash: "synthetic-recovery-hash", type: "recovery" })]);
    await expect(page).not.toHaveURL(/token_hash/);
    await setPassword(page);
    await page.waitForURL((url) => url.pathname !== "/set-password", { timeout: 15_000 });
    await settled(page);
    await expectOnlyAllowedCsp(watcher);
  });

  test("provider invitation: open the emailed link, continue, verify, set the password and return to acceptance", async ({ page }) => {
    test.setTimeout(60_000);
    const watcher = await watch(page);
    const session = authSession("d4000000-0000-4000-8000-0000000000aa", "vendor", "invited.provider@example.invalid");
    let acceptances = 0;
    await page.route("**/api/invitations/open", (route) => route.fulfill({
      json: { redirect: `/set-password?invitation=${ATTEMPT}&kind=existing_provider&token_hash=synthetic-hash&type=magiclink` },
    }));
    await page.route(`${STUB}/auth/v1/verify**`, (route) => route.fulfill({ json: session }));
    await page.route(`${STUB}/auth/v1/user**`, (route) => route.fulfill({ json: session.user }));
    await page.route(`${STUB}/functions/v1/vendor-invite`, (route) => { acceptances++; return route.fulfill({ json: { status: "accepted", activated: false } }); });

    await render(page, `/invitation/open?invitation=${ATTEMPT}&key=${INVITATION_KEY}&kind=existing_provider`);
    await page.getByRole("button", { name: "Continue" }).click();
    await page.waitForURL((url) => url.pathname === "/set-password");
    await expect(page.getByText("This sets the password for invited.provider@example.invalid", { exact: false })).toBeVisible();
    await setPassword(page);
    await expect(page).toHaveURL(`/invitation?attempt=${ATTEMPT}&kind=existing_provider`, { timeout: 15_000 });
    await expect(page.getByRole("heading", { name: "Confirm access to your business profile" })).toBeVisible();
    await settled(page);
    expect(acceptances).toBe(0);
    await expectOnlyAllowedCsp(watcher);
  });

  test("an expired link returns to an explanation and a new-link path", async ({ page }) => {
    const watcher = await watch(page);
    await render(page, `/set-password?invitation=${ATTEMPT}#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired`);
    await expect(page.getByRole("heading", { level: 1, name: "This link is no longer valid." })).toBeVisible();
    // TRACE-219: the auth provider's own description is not repeated on the page.
    await expect(page.getByText("invalid or has expired", { exact: false })).toHaveCount(0);
    await expect(page.getByRole("link", { name: "Request a new reset link" })).toHaveAttribute("href", "/forgot-password?for=vendor");
    await settled(page);
    await expectOnlyAllowedCsp(watcher);
  });

  test("sign-in returns to the requested page", async ({ page }) => {
    const watcher = await watch(page);
    const session = authSession(HOMEOWNER, "homeowner", "homeowner@example.invalid");
    await page.route(`${STUB}/auth/v1/token?grant_type=password`, (route) => route.fulfill({ json: session }));
    await render(page, "/login?redirect=%2Fnotifications");
    await page.getByLabel("Email address", { exact: true }).fill("homeowner@example.invalid");
    await page.getByLabel("Password", { exact: true }).fill("Synthetic-only-Password-42");
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await page.waitForURL((url) => url.pathname === "/notifications", { timeout: 15_000 });
    await expect(page.getByRole("heading", { level: 1, name: "Notifications" })).toBeVisible();
    await settled(page);
    await expectOnlyAllowedCsp(watcher);
  });
});
