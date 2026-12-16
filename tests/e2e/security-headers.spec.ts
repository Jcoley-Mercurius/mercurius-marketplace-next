// TRACE-170 (Phase 8 S3a, inventory C-1): security headers on representative routes, and no
// report-only CSP violation while those routes render.
//
// The production build under test is made with CI's synthetic environment (Supabase stub at
// http://127.0.0.1:55831, PostHog off, no Sentry DSN), so the expected policy is computed for that
// environment. Nothing outside the app's origin and the stub is reachable; every other request is
// aborted after the browser's CSP check, so an unlisted origin still shows up as a violation.
import { test, expect, type Page } from "@playwright/test";
import { contentSecurityPolicy, PERMISSIONS_POLICY } from "../../src/lib/security/securityHeaders";
import { syntheticSession } from "../fixtures/browser-session";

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

type Violation = { directive: string; blocked: string; disposition: string; source: string };

async function watch(page: Page) {
  await page.route("**/*", route => [APP, STUB].includes(new URL(route.request().url()).origin) ? route.continue() : route.abort());
  await page.addInitScript(() => {
    const store: unknown[] = [];
    Object.defineProperty(window, "__cspViolations", { value: store });
    document.addEventListener("securitypolicyviolation", event => {
      store.push({ directive: event.effectiveDirective, blocked: event.blockedURI, disposition: event.disposition, source: event.sourceFile });
    });
  });
  const console: string[] = [];
  page.on("console", message => { if (/Content Security Policy/i.test(message.text())) console.push(message.text()); });
  return {
    violations: () => page.evaluate(() => (window as unknown as { __cspViolations: Violation[] }).__cspViolations),
    console,
  };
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
      const seen: Record<string, Violation[]> = {};
      for (const path of paths) {
        await render(page, path);
        const violations = await watcher.violations();
        if (violations.length) seen[path] = violations;
      }
      expect(seen).toEqual({});
      expect(watcher.console).toEqual([]);
    });
  }

  test("the watcher sees a report-only violation without anything being blocked", async ({ page }) => {
    const watcher = await watch(page);
    await render(page, "/");
    await page.evaluate(() => { const img = document.createElement("img"); img.src = "https://csp-probe.invalid/probe.png"; document.body.append(img); });
    await expect.poll(async () => (await watcher.violations()).length).toBe(1);
    expect(await watcher.violations()).toEqual([expect.objectContaining({ directive: "img-src", blocked: "https://csp-probe.invalid/probe.png", disposition: "report" })]);
  });
});
