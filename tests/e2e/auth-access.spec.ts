// TRACE-220 (P4): the homeowner dashboard's status region and the portals' access-check
// screens. Presentation only: the role checks, redirects, admission readback, wording of the
// governed status lines and every action are the existing ones. early-access-account.spec.ts
// keeps the behaviour checks for the status region.
import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { syntheticSession } from "../fixtures/browser-session";

const app = "http://127.0.0.1:3103";
const supabase = "http://127.0.0.1:55831";
const wcag = ["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"];
const WHITE = "rgb(255, 255, 255)";
const cell = (state: string) => ({ zip_code: "33904", service_id: "lawn-mowing", service_name: "Lawn Mowing", state, changed_at: "2026-09-29T12:00:00Z" });

type Setup = { hold?: boolean; rolesFail?: () => boolean; noRole?: boolean; trial?: unknown; trialFails?: boolean; noHistory?: boolean };

async function open(page: Page, role: "homeowner" | "vendor" | "admin", path: string, setup: Setup = {}, width = 1200) {
  const calls = { roles: 0, writes: [] as string[] };
  await syntheticSession(page.context(), role);
  await page.setViewportSize({ width, height: 900 });
  await page.route("**/*", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.origin === app) return route.continue();
    if (url.origin !== supabase) return route.abort();
    const p = url.pathname;
    const roleRead = p === "/rest/v1/user_roles" || p === "/rest/v1/rpc/has_role";
    if (roleRead) calls.roles += 1;
    else if (request.method() !== "GET" && !p.startsWith("/rest/v1/rpc/r0_my_") && !p.startsWith("/auth/v1/")) calls.writes.push(p);
    if (roleRead && setup.hold) return; // never answered
    if (p === "/rest/v1/user_roles" && setup.rolesFail?.()) return route.fulfill({ status: 500, json: { message: "synthetic role lookup detail" } });
    if (p === "/rest/v1/user_roles" && setup.noRole) return route.fulfill({ json: [] });
    if (p === "/rest/v1/rpc/has_role" && setup.noRole) return route.fulfill({ json: false });
    if (p === "/rest/v1/rpc/r0_my_trial_access") return setup.trialFails ? route.fulfill({ status: 500, json: { message: "Synthetic outage" } }) : route.fulfill({ json: setup.trial ?? { homeowner: true, cells: [] } });
    if (p === "/rest/v1/rpc/r0_my_interest") return route.fulfill({ json: { verified: true, interests: [], marketing_opted_in: false } });
    if (setup.noHistory && request.method() === "GET" && ["/rest/v1/service_requests", "/rest/v1/invoices"].includes(p)) return route.fulfill({ json: [] });
    return route.continue();
  });
  await page.goto(path, { waitUntil: setup.hold ? "domcontentloaded" : "load" });
  return calls;
}

const h1 = (page: Page) => page.getByRole("heading", { level: 1 });
const axe = async (page: Page) => expect((await new AxeBuilder({ page }).withTags(wcag).analyze()).violations).toEqual([]);
const fits = async (page: Page) => expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);

async function expectTaskSurface(page: Page) {
  expect(await page.locator("main").evaluate((element) => getComputedStyle(element.parentElement!).backgroundColor)).toBe(WHITE);
  await expect(page.getByText("Account access", { exact: true })).toBeVisible();
  await expect(page.locator("figure, aside, main img")).toHaveCount(0);
  await expect(page.getByRole("navigation")).toHaveCount(0);
  await fits(page);
  await axe(page);
}

test.describe("portal access check", () => {
  for (const [role, path] of [["homeowner", "/dashboard"], ["vendor", "/vendor"], ["admin", "/admin"]] as const) {
    for (const width of [1200, 390, 320]) {
      test(`${role} portal at ${width}px: checking state while the role check is unanswered`, async ({ page }) => {
        await open(page, role, path, { hold: true }, width);
        await expect(h1(page)).toHaveText("Checking your account access.");
        await expect(page.getByText("Please wait while we verify your access.")).toBeVisible();
        await expect(page.getByRole("status")).toContainText("Checking your account access.");
        // Nothing of the portal is shown before the check answers.
        await expect(page.getByText(/Homeowner Portal|Vendor Portal|Mercurius Admin/)).toHaveCount(0);
        await expectTaskSurface(page);
      });
    }
  }

  test("homeowner: a failed role lookup shows one state without the lookup's text, and can be retried", async ({ page }) => {
    let fail = true;
    const calls = await open(page, "homeowner", "/dashboard", { rolesFail: () => fail, noHistory: true });
    await expect(h1(page)).toHaveText("We couldn’t verify your access.");
    await expect(page.getByText("We can’t confirm the account’s access right now. Try again, or contact Mercurius.")).toBeVisible();
    await expect(page.getByText("synthetic role lookup detail")).toHaveCount(0);
    await expect(page.getByRole("link", { name: "Contact Mercurius" })).toHaveAttribute("href", "/contact");
    await expect(page.getByText("Homeowner Portal")).toHaveCount(0);
    await expectTaskSurface(page);
    const before = calls.roles;
    fail = false;
    await page.getByRole("button", { name: "Try again" }).click();
    await expect(page.locator("header").getByText("Homeowner Portal")).toBeVisible();
    await expect(h1(page)).toHaveText(/Welcome/);
    expect(calls.roles).toBeGreaterThan(before);
  });

  // The layout's own screen is what a signed-in account of that portal sees when the role
  // check then answers no; a different account is redirected by the route guard first.
  for (const [name, path, heading, sentence, links] of [
    ["homeowner", "/dashboard", "Homeowner access required", "This account does not currently have a homeowner role.", [["Return to main site", "/"]]],
    ["vendor", "/vendor", "Vendor access required", "This account is not linked to an approved vendor profile.", [["Apply as a Vendor", "/vendors/apply"], ["Homeowner Dashboard", "/dashboard"]]],
    ["admin", "/admin", "Admin access required", "This account does not have permission to use the Mercurius back office.", [["Return to Dashboard", "/dashboard"]]],
  ] as const) {
    test(`${name} portal: an account without the role keeps the existing words and actions`, async ({ page }) => {
      const calls = await open(page, name, path, { noRole: true }, 390);
      await expect(h1(page)).toHaveText(heading);
      await expect(page.getByText(sentence)).toBeVisible();
      for (const [label, href] of links) await expect(page.getByRole("main").getByRole("link", { name: label })).toHaveAttribute("href", href);
      await expect(page.getByText(/Homeowner Portal|Vendor Portal|Mercurius Admin/)).toHaveCount(0);
      await expectTaskSurface(page);
      expect(calls.writes).toEqual([]);
    });
  }

  test("signed out: the portals still send the visitor to sign in with the same destinations", async ({ page }) => {
    await page.goto("/dashboard?tab=invoices");
    await page.waitForURL((url) => url.pathname === "/login");
    expect(new URL(page.url()).searchParams.get("redirect")).toBe("/dashboard?tab=invoices");
    await page.goto("/admin/finance?view=open");
    await page.waitForURL((url) => url.pathname === "/login");
    expect(new URL(page.url()).searchParams.get("redirect")).toBe("/admin/finance?view=open");
    await page.goto("/vendor/jobs");
    await page.waitForURL((url) => url.pathname === "/login/vendor");
    expect(new URL(page.url()).searchParams.get("redirect")).toBe("/vendor/jobs");
  });
});

test.describe("homeowner dashboard status region", () => {
  for (const width of [1440, 1200, 768, 390, 320]) {
    test(`waiting at ${width}px: one region inside the portal, existing words, no new action`, async ({ page }) => {
      await open(page, "homeowner", "/dashboard", { noHistory: true }, width);
      const region = page.getByRole("region", { name: /^Welcome, / });
      await expect(region.getByRole("heading", { level: 1 })).toHaveText(/^Welcome, /);
      await expect(region.getByText("Homeowner account", { exact: true })).toBeVisible();
      await expect(region.getByText("Early access · Waiting for an invitation")).toBeVisible();
      await expect(region.getByText("Booking is opening in stages across Lee County.")).toBeVisible();
      // A status, not a destination: the region adds no link or button of its own.
      await expect(region.getByRole("link")).toHaveCount(0);
      await expect(region.getByRole("button")).toHaveCount(0);
      // The portal around it is unchanged.
      await expect(page.locator("header").getByText("Homeowner Portal")).toBeVisible();
      await expect(page.getByRole("link", { name: "Profile settings" })).toHaveAttribute("href", "/account");
      await expect(page.locator('a[href^="/request"]')).toHaveCount(0);
      // The region sits on the portal's own card surface, like the cards beside it.
      const card = await page.locator('[data-slot="card"]').first().evaluate((element) => getComputedStyle(element).backgroundColor);
      expect(await region.evaluate((element) => getComputedStyle(element).backgroundColor)).toBe(card);
      await fits(page);
      await axe(page);
    });
  }

  test("ended and unavailable invitations keep their status lines and contact path", async ({ page }) => {
    await open(page, "homeowner", "/dashboard", { noHistory: true, trial: { homeowner: true, cells: [cell("revoked")] } }, 390);
    const region = page.getByRole("region", { name: /^Welcome, / });
    await expect(region.getByText("Early access · Invitation ended")).toBeVisible();
    await expect(region.getByText("Your invitation to book has ended, so new requests are closed for this account.")).toBeVisible();
    await expect(page.getByRole("main").getByRole("link", { name: "Contact us" })).toHaveAttribute("href", "/contact");
    await expect(page.locator('a[href^="/request"]')).toHaveCount(0);
    await axe(page);
  });

  for (const width of [1200, 390]) {
    test(`invited at ${width}px: scope and the existing request action only`, async ({ page }) => {
      await open(page, "homeowner", "/dashboard", { trial: { homeowner: true, cells: [cell("active")] } }, width);
      const region = page.getByRole("region", { name: "Invited to book" });
      await expect(region.getByText("Your invitation covers Lawn Mowing in 33904.")).toBeVisible();
      await expect(region.getByRole("link")).toHaveCount(1);
      await expect(region.getByRole("link", { name: "Request a service" })).toHaveAttribute("href", "/request");
      await expect(h1(page)).toHaveText(/^Welcome back, /);
      await fits(page);
      await axe(page);
    });

    test(`closed with history at ${width}px: notice, history kept, no request action`, async ({ page }) => {
      await open(page, "homeowner", "/dashboard", { trial: { homeowner: true, cells: [cell("revoked")] } }, width);
      const region = page.getByRole("region", { name: "New bookings are closed for your account" });
      await expect(region.getByText(/Your invitation to book has ended, so new requests and payments are closed/)).toBeVisible();
      await expect(region.getByRole("link", { name: "Contact support" })).toHaveAttribute("href", "/contact");
      await expect(page.getByRole("button", { name: "Open Synthetic Lawn Service details" })).toBeVisible();
      await expect(page.locator('a[href^="/request"]')).toHaveCount(0);
      await fits(page);
      await axe(page);
    });
  }

  test("a failed booking-access check is announced, keeps records and offers the existing retry", async ({ page }) => {
    await open(page, "homeowner", "/dashboard", { trialFails: true }, 390);
    const alert = page.getByRole("main").getByRole("alert").filter({ hasText: "We couldn’t check your booking access" });
    await expect(alert).toContainText("Requesting service is unavailable until we can. Your existing records aren’t affected.");
    await expect(alert.getByRole("button", { name: "Try again" })).toBeVisible();
    await expect(page.locator('a[href^="/request"]')).toHaveCount(0);
    await axe(page);
  });
});
