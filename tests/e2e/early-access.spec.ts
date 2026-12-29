import { test, expect, type Page, type Route } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { syntheticSession } from "../fixtures/browser-session";

// TRACE-103 (R0.3): public early-access form, result and account continuation. TRACE-210: the
// A+ presentation (photo shortcuts, in-form full catalog, selected summary, in-place result). Scripted
// route and Supabase responses only; the TRACE-102 route and database contracts are proven
// by tests/unit/early-access.test.ts, SQL 069 and scripts/r0-interest-concurrency.mjs.
const app = "http://127.0.0.1:3103";
const supabase = "http://127.0.0.1:55831";
const tags = ["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"];
const categories = [{ id: "outdoor", name: "Outdoor" }, { id: "indoor", name: "Indoor" }];
// The four shortcut ids with the catalog's own names, and two services that have no shortcut.
const services = [
  { id: "lawn-mowing", name: "Lawn Care", category_id: "outdoor" },
  { id: "pool-service", name: "Pool Service", category_id: "outdoor" },
  { id: "pest-control", name: "Pest Control", category_id: "outdoor" },
  { id: "house-cleaning", name: "House Cleaning", category_id: "indoor" },
  { id: "handyman", name: "Handyman", category_id: "indoor" },
  { id: "deep-cleaning", name: "Deep Cleaning", category_id: "indoor" },
];

type Reply = { status?: number; json?: unknown; abort?: boolean };
type Setup = {
  width?: number;
  theme?: string;
  query?: string;
  signedIn?: boolean;
  catalogFails?: (attempt: number) => boolean;
  /** Replaces the catalog services for this page. */
  catalog?: typeof services;
  /** Holds the catalog answer until the returned release() is called. */
  holdCatalog?: boolean;
  /** Fails every shortcut photo request. */
  photosFail?: boolean;
  join?: (body: Record<string, unknown>, count: number) => Reply;
  signUp?: () => Reply;
};

async function open(page: Page, setup: Setup = {}) {
  const joins: Record<string, unknown>[] = [];
  const signUps: Record<string, unknown>[] = [];
  let catalogReads = 0;
  let release = () => {};
  const held = setup.holdCatalog ? new Promise<void>((resolve) => { release = resolve; }) : null;
  if (setup.signedIn) await syntheticSession(page.context(), "homeowner");
  await page.setViewportSize({ width: setup.width ?? 390, height: 900 });
  await page.route("**/*", async (route: Route) => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.origin === app) {
      if (url.pathname === "/api/early-access") {
        const body = request.postDataJSON() as Record<string, unknown>;
        joins.push(body);
        const reply = setup.join?.(body, joins.length) ?? { status: 201, json: { outcome: "saved", kind: body.kind } };
        if (reply.abort) return route.abort("failed");
        return route.fulfill({ status: reply.status ?? 201, json: reply.json ?? {} });
      }
      if (setup.photosFail && url.pathname.startsWith("/images/services-page/")) return route.abort();
      return url.pathname.startsWith("/api/") ? route.abort() : route.continue();
    }
    if (url.origin !== supabase) return route.abort();
    if (url.pathname === "/rest/v1/service_categories") return route.fulfill({ json: categories });
    if (url.pathname === "/rest/v1/services_catalog") {
      catalogReads += 1;
      if (held) await held;
      if (setup.catalogFails?.(catalogReads)) return route.fulfill({ status: 500, json: { message: "Synthetic outage" } });
      return route.fulfill({ json: setup.catalog ?? services });
    }
    if (url.pathname === "/auth/v1/signup") {
      signUps.push(request.postDataJSON() as Record<string, unknown>);
      const reply = setup.signUp?.() ?? { status: 200, json: { id: "00000000-0000-4000-8000-0000000000e1", aud: "authenticated", role: "", email: "new@example.invalid", identities: [], user_metadata: {}, app_metadata: {}, created_at: new Date().toISOString() } };
      return route.fulfill({ status: reply.status ?? 200, json: reply.json });
    }
    return route.continue();
  });
  await page.addInitScript((theme) => localStorage.setItem("theme", theme), setup.theme ?? "light");
  await page.goto(`/early-access${setup.query ?? ""}`);
  await expect(page.getByRole("heading", { level: 2, name: "Join early access" })).toBeVisible();
  return { joins, signUps, catalogReads: () => catalogReads, release: () => release() };
}

const form = (page: Page) => page.getByRole("form", { name: "Join early access" });
const services_ = (page: Page) => page.getByRole("group", { name: "Services you’re interested in (required)" });
const submit = (page: Page) => form(page).getByRole("button", { name: "Join early access" });
/** The four photo shortcuts, the in-form full catalog, and the selected summary: three views of one list. */
const shortcuts = (page: Page) => services_(page).locator("[data-interest-shortcuts]");
const browse = (page: Page) => services_(page).getByRole("button", { name: "Browse all services" });
const all = (page: Page) => services_(page).getByRole("group", { name: "All services" });
const chosen = (page: Page) => services_(page).getByRole("list", { name: "Selected services" });
const count = (page: Page) => services_(page).locator("#ea-services-count");

async function fill(page: Page, { email = "homeowner@example.invalid", zip = "33904", service = "Lawn Care" }: { email?: string; zip?: string; service?: string | null } = {}) {
  await page.getByLabel("Email address (required)").fill(email);
  await page.getByLabel("ZIP code (required)").fill(zip);
  if (service) await shortcuts(page).getByLabel(service).check();
}

async function expectAccessible(page: Page) {
  expect((await new AxeBuilder({ page }).withTags(tags).analyze()).violations).toEqual([]);
  expect(await page.locator("main, main form, main section").evaluateAll((elements) => elements.filter((el) => el.scrollWidth > el.clientWidth + 1).map((el) => el.outerHTML.slice(0, 160)))).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
}

test.describe("form composition and validation", () => {
  test("approved copy, labelled fields, catalog services and an unchecked marketing choice", async ({ page }) => {
    await open(page);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("A better way to care for your home starts here.");
    await expect(page.getByText("Lee County early access").first()).toBeVisible();
    await expect(page.getByText("Discover local professionals and explore the services your home needs. Booking opens by invitation.")).toBeVisible();
    await expect(page.getByText("Free to join · No account or payment required")).toBeVisible();
    await expect(page.getByText("Tell us a little about your home.")).toBeVisible();
    const next = page.getByRole("region", { name: "What happens next" });
    await expect(next.getByRole("heading", { level: 3 })).toHaveText(["Join early access", "Explore local services", "Invitations open in stages"]);
    await expect(next).toContainText("An invitation isn’t guaranteed.");
    await expect(next.getByRole("link", { name: "Browse services" })).toHaveAttribute("href", "/services");
    await expect(page.getByLabel("Email address (required)")).toHaveAttribute("type", "email");
    await expect(page.getByLabel("ZIP code (required)")).toHaveAccessibleDescription("Early access is for Lee County, Florida.");
    await expect(page.getByLabel("First name (optional)")).toBeVisible();
    // Shortcuts carry the live catalog's names; nothing is selected without inbound context.
    await expect(shortcuts(page).locator("label")).toHaveText(["Lawn Care", "Pool Service", "House Cleaning", "Handyman"]);
    await expect(services_(page).getByRole("checkbox", { checked: true })).toHaveCount(0);
    await expect(count(page)).toHaveText("No services selected");
    await expect(chosen(page)).toHaveCount(0);
    await expect(browse(page)).toHaveAttribute("aria-expanded", "false");
    await expect(page.getByLabel("I’m still exploring")).not.toBeChecked();
    await expect(page.getByLabel("Also send me Mercurius news, offers and product updates (optional)")).not.toBeChecked();
    await expect(page.getByText("Joining does not create a service request or guarantee an invitation.")).toBeVisible();
    // Nothing beyond the approved minimum is collected.
    await expect(form(page).locator("input:not([type=checkbox]):not([name=intake_signal])")).toHaveCount(3);
    await expect(page.getByLabel(/phone|address line|street/i)).toHaveCount(0);
  });

  test("an empty submission is summarized, linked to each field and sends nothing", async ({ page }) => {
    const { joins } = await open(page);
    await submit(page).click();
    const summary = page.getByRole("region", { name: "Please check your answers" });
    await expect(summary).toBeFocused();
    await expect(summary.getByRole("link")).toHaveText(["Enter a valid email address.", "Enter a five-digit ZIP code.", "Choose at least one service, or choose “I’m still exploring.”"]);
    await summary.getByRole("link", { name: /Choose at least one service/ }).click();
    await expect(services_(page)).toBeFocused();
    await expect(page.getByLabel("Email address (required)")).toHaveAttribute("aria-invalid", "true");
    await expect(page.getByLabel("Email address (required)")).toHaveAccessibleDescription("Enter a valid email address.");
    expect(joins).toHaveLength(0);
  });

  test("service context preselects catalog services; still exploring replaces them", async ({ page }) => {
    const { joins } = await open(page, { query: "?service=pool-service&service=not-in-catalog" });
    await expect(shortcuts(page).getByLabel("Pool Service")).toBeChecked();
    await expect(count(page)).toHaveText("1 service selected");
    await expect(chosen(page).getByRole("button")).toHaveText(["Remove Pool Service"]);
    await browse(page).click();
    await expect(all(page).locator("details").first()).toHaveAttribute("open", "");
    await expect(all(page).locator("summary", { hasText: "Outdoor" })).toContainText("1 selected");
    await expect(all(page).getByLabel("Pool Service")).toBeChecked();
    await page.getByLabel("I’m still exploring").check();
    await expect(shortcuts(page).getByLabel("Pool Service")).not.toBeChecked();
    await expect(all(page).getByLabel("Pool Service")).not.toBeChecked();
    await expect(all(page).locator("details").first()).toHaveAttribute("open", "");
    await expect(count(page)).toHaveText("No services selected");
    await expect(chosen(page)).toHaveCount(0);
    // Choosing a service clears "still exploring" again.
    await shortcuts(page).getByLabel("Handyman").check();
    await expect(page.getByLabel("I’m still exploring")).not.toBeChecked();
    await page.getByLabel("I’m still exploring").check();
    await fill(page, { service: null });
    await submit(page).click();
    await expect(page.getByRole("heading", { name: "You’re on the early-access list." })).toBeFocused();
    expect(joins[0]).toMatchObject({ service_ids: [], still_exploring: true });
  });

  test("a catalog failure is shown and retryable, and never replaced by a static list", async ({ page }) => {
    const opened = await open(page, { catalogFails: (attempt) => attempt === 1 });
    await expect(services_(page).getByRole("alert")).toContainText("Services couldn’t be loaded.");
    await expect(shortcuts(page)).toHaveCount(0);
    await expect(browse(page)).toHaveCount(0);
    await expect(services_(page).getByRole("checkbox")).toHaveCount(1);
    await expect(page.getByLabel("I’m still exploring")).toBeEnabled();
    await services_(page).getByRole("button", { name: "Try again" }).click();
    await expect(shortcuts(page).locator("label")).toHaveCount(4);
    await browse(page).click();
    await expect(all(page).locator("summary")).toHaveText(["Outdoor", "Indoor"]);
    expect(opened.catalogReads()).toBe(2);
  });

  test("a catalog failure still lets a visitor join as still exploring", async ({ page }) => {
    const { joins } = await open(page, { catalogFails: () => true, query: "?service=lawn-mowing" });
    await expect(services_(page).getByRole("alert")).toContainText("Services couldn’t be loaded.");
    await fill(page, { service: null });
    await page.getByLabel("I’m still exploring").check();
    await submit(page).click();
    await expect(page.getByRole("heading", { name: "You’re on the early-access list." })).toBeFocused();
    expect(joins[0]).toMatchObject({ service_ids: [], still_exploring: true });
  });
});

test.describe("photo-led service selection (TRACE-210)", () => {
  test("a shortcut appears only for an active catalog service, under the catalog's name", async ({ page }) => {
    await open(page, { catalog: [
      { id: "lawn-mowing", name: "Lawn Care (renamed in catalog)", category_id: "outdoor" },
      { id: "deep-cleaning", name: "Deep Cleaning", category_id: "indoor" },
    ] });
    await expect(shortcuts(page).locator("label")).toHaveText(["Lawn Care (renamed in catalog)"]);
    await expect(services_(page).getByText(/Pool Service|House Cleaning|Handyman/)).toHaveCount(0);
  });

  test("with no shortcut in the catalog the full list is open, and an empty catalog says so", async ({ page }) => {
    await open(page, { catalog: [{ id: "deep-cleaning", name: "Deep Cleaning", category_id: "indoor" }] });
    await expect(shortcuts(page)).toHaveCount(0);
    await expect(browse(page)).toHaveAttribute("aria-expanded", "true");
    await expect(all(page).locator("summary")).toHaveText(["Indoor"]);
    await page.unrouteAll({ behavior: "ignoreErrors" });
    await open(page, { catalog: [] });
    await expect(services_(page).getByRole("status").filter({ hasText: "No services are listed right now." })).toBeVisible();
    await expect(browse(page)).toHaveCount(0);
    await expect(services_(page).getByRole("checkbox")).toHaveCount(1);
  });

  test("the full catalog opens inside the form, without navigating away or losing typed answers", async ({ page }) => {
    await open(page);
    await page.getByLabel("Email address (required)").fill("homeowner@example.invalid");
    await browse(page).click();
    await expect(browse(page)).toHaveAttribute("aria-expanded", "true");
    await expect(page).toHaveURL(/\/early-access$/);
    await expect(all(page).locator("summary")).toHaveText(["Outdoor", "Indoor"]);
    await all(page).locator("summary", { hasText: "Outdoor" }).click();
    // Every active service is reachable, including those without a photo.
    await expect(all(page).locator("details").first().locator("label")).toHaveText(["Lawn Care", "Pool Service", "Pest Control"]);
    await expect(page.getByLabel("Email address (required)")).toHaveValue("homeowner@example.invalid");
    await browse(page).click();
    await expect(all(page)).toHaveCount(0);
  });

  test("shortcuts, full list and summary are one selection, kept through search, clearing and collapsing", async ({ page }) => {
    const { joins } = await open(page);
    await shortcuts(page).getByLabel("Lawn Care").check();
    await browse(page).click();
    await expect(all(page).getByLabel("Lawn Care")).toBeChecked();
    await all(page).getByLabel("Pest Control").check();
    await expect(count(page)).toHaveText("2 services selected");
    await expect(chosen(page).getByRole("button")).toHaveText(["Remove Lawn Care", "Remove Pest Control"]);

    const search = all(page).getByLabel("Search services");
    await search.fill("deep");
    await expect(all(page).locator("[data-interest-category]")).toHaveCount(1);
    await expect(all(page).locator("label:has(input[type=checkbox])")).toHaveText(["Deep Cleaning"]);
    await all(page).getByLabel("Deep Cleaning").check();
    await expect(count(page)).toHaveText("3 services selected");

    // Enter in the search box does not submit the form.
    await search.press("Enter");
    expect(joins).toHaveLength(0);
    await expect(page.getByRole("region", { name: "Please check your answers" })).toHaveCount(0);

    await search.fill("no such service");
    await expect(all(page).getByRole("status")).toHaveText("No services match your search. Your selections are unchanged.");
    await expect(all(page).locator("[data-interest-category]")).toHaveCount(0);
    await expect(count(page)).toHaveText("3 services selected");
    await all(page).getByRole("button", { name: "Clear search" }).click();
    await expect(search).toBeFocused();
    await expect(search).toHaveValue("");
    await expect(all(page).getByLabel("Pest Control")).toBeChecked();

    // Collapsing a category hides its rows, not its selection.
    await all(page).locator("summary", { hasText: "Outdoor" }).click();
    await expect(all(page).getByLabel("Pest Control")).toBeHidden();
    await expect(all(page).locator("summary", { hasText: "Outdoor" })).toContainText("2 selected");
    await browse(page).click();
    await expect(chosen(page).getByRole("button")).toHaveText(["Remove Lawn Care", "Remove Pest Control", "Remove Deep Cleaning"]);

    // Removing from the summary updates every view and keeps focus in the picker.
    await chosen(page).getByRole("button", { name: "Remove Lawn Care" }).click();
    await expect(browse(page)).toBeFocused();
    await expect(shortcuts(page).getByLabel("Lawn Care")).not.toBeChecked();
    await expect(count(page)).toHaveText("2 services selected");

    await fill(page, { service: null });
    await submit(page).click();
    await expect(page.getByRole("heading", { name: "You’re on the early-access list." })).toBeFocused();
    expect(joins[0]).toMatchObject({ service_ids: ["pest-control", "deep-cleaning"], still_exploring: false });
  });

  test("inbound services outside the shortcuts are visibly selected; unknown, duplicate and malformed values are ignored", async ({ page }) => {
    const { joins } = await open(page, { query: "?service=pest-control,deep-cleaning&service=pest-control&service=not-in-catalog&service=%3Cscript%3E&service=" });
    await expect(count(page)).toHaveText("2 services selected");
    await expect(chosen(page).getByRole("button")).toHaveText(["Remove Pest Control", "Remove Deep Cleaning"]);
    await expect(shortcuts(page).getByRole("checkbox", { checked: true })).toHaveCount(0);
    // No shortcut can show them, so the full list starts open on their categories.
    await expect(browse(page)).toHaveAttribute("aria-expanded", "true");
    await expect(all(page).getByRole("checkbox", { checked: true })).toHaveCount(2);
    await expect(all(page).getByLabel("Pest Control")).toBeVisible();
    await expect(all(page).getByLabel("Deep Cleaning")).toBeVisible();
    // Removing one does not close the list under the visitor.
    await chosen(page).getByRole("button", { name: "Remove Deep Cleaning" }).click();
    await expect(browse(page)).toHaveAttribute("aria-expanded", "true");
    await all(page).getByLabel("Deep Cleaning").check();
    await fill(page, { service: null });
    await submit(page).click();
    await expect(page.getByRole("heading", { name: "You’re on the early-access list." })).toBeFocused();
    expect(joins[0]).toMatchObject({ service_ids: ["pest-control", "deep-cleaning"], still_exploring: false });
  });

  test("a choice made before the catalog arrives is not overwritten by the inbound service", async ({ page }) => {
    const opened = await open(page, { query: "?service=lawn-mowing", holdCatalog: true });
    await expect(services_(page).getByRole("status").filter({ hasText: "Loading services…" })).toBeVisible();
    await page.getByLabel("I’m still exploring").check();
    opened.release();
    await expect(shortcuts(page).locator("label")).toHaveCount(4);
    await expect(page.getByLabel("I’m still exploring")).toBeChecked();
    await expect(shortcuts(page).getByLabel("Lawn Care")).not.toBeChecked();
    await expect(count(page)).toHaveText("No services selected");
  });

  test("a manual change after preselection stands", async ({ page }) => {
    await open(page, { query: "?service=lawn-mowing" });
    await expect(shortcuts(page).getByLabel("Lawn Care")).toBeChecked();
    // A shortcut shows this one, so the full list stays closed.
    await expect(browse(page)).toHaveAttribute("aria-expanded", "false");
    await shortcuts(page).getByLabel("Lawn Care").uncheck();
    await shortcuts(page).getByLabel("Handyman").check();
    await page.getByLabel("Email address (required)").fill("homeowner@example.invalid");
    await expect(chosen(page).getByRole("button")).toHaveText(["Remove Handyman"]);
  });

  test("a photo that fails to load is replaced by an icon and never blocks joining", async ({ page }) => {
    const { joins } = await open(page, { photosFail: true });
    await expect(shortcuts(page).locator("label")).toHaveText(["Lawn Care", "Pool Service", "House Cleaning", "Handyman"]);
    await expect(shortcuts(page).locator("[data-shortcut-photo] svg")).toHaveCount(4);
    await expect(shortcuts(page).locator("img")).toHaveCount(0);
    await fill(page);
    await submit(page).click();
    await expect(page.getByRole("heading", { name: "You’re on the early-access list." })).toBeFocused();
    expect(joins[0]).toMatchObject({ service_ids: ["lawn-mowing"] });
  });

  test("shortcut photos are decorative, reserved in size and named by their label", async ({ page }) => {
    await open(page, { width: 1440 });
    await expect(shortcuts(page).locator("img")).toHaveCount(4);
    expect(await shortcuts(page).locator("img").evaluateAll((images) => images.map((image) => image.getAttribute("alt")))).toEqual(["", "", "", ""]);
    await expect(shortcuts(page).getByRole("checkbox")).toHaveCount(4);
    for (const name of ["Lawn Care", "Pool Service", "House Cleaning", "Handyman"]) await expect(shortcuts(page).getByRole("checkbox", { name, exact: true })).toBeVisible();
  });
});

test.describe("A+ composition (TRACE-210)", () => {
  test("light theme surfaces are pure white, and signed-in style pages keep the site surfaces", async ({ page }) => {
    await open(page, { width: 1440 });
    const white = "rgb(255, 255, 255)";
    expect(await page.locator("main").evaluate((el) => getComputedStyle(el).backgroundColor)).toBe(white);
    expect(await page.locator("#early-access-form-heading").evaluate((el) => getComputedStyle(el.parentElement!).backgroundColor)).toBe(white);
    // TRACE-213: every page with the public header is now white (owner-approved 2026-12-26), so
    // the contrast case is a page without it.
    await page.goto("/homeowners");
    expect(await page.locator("body").evaluate((el) => getComputedStyle(el).backgroundColor)).toBe(white);
    await page.goto("/login");
    expect(await page.locator("body").evaluate((el) => getComputedStyle(el).backgroundColor)).not.toBe(white);
  });

  test("the form's fields come before the photograph in the DOM at every width, and beside it from 1024px", async ({ page }) => {
    for (const width of [390, 768, 1024, 1440]) {
      await page.unrouteAll({ behavior: "ignoreErrors" });
      await open(page, { width });
      const order = await page.evaluate(() => {
        const email = document.getElementById("ea-email")!;
        const photo = document.querySelector("[data-early-access-photo]")!;
        const heading = document.getElementById("early-access-heading")!;
        return {
          headingFirst: Boolean(heading.compareDocumentPosition(email) & Node.DOCUMENT_POSITION_FOLLOWING),
          photoAfterForm: Boolean(email.compareDocumentPosition(photo) & Node.DOCUMENT_POSITION_FOLLOWING),
          emailTop: email.getBoundingClientRect().top, photoTop: photo.getBoundingClientRect().top,
          emailLeft: email.getBoundingClientRect().left, photoRight: photo.getBoundingClientRect().right,
        };
      });
      expect(order.headingFirst, `${width}`).toBe(true);
      expect(order.photoAfterForm, `${width}`).toBe(true);
      if (width >= 1024) expect(order.photoRight, `${width}`).toBeLessThan(order.emailLeft);
      else expect(order.photoTop, `${width}`).toBeGreaterThan(order.emailTop);
    }
  });

  test("the photograph reserves its box, has descriptive alt text and is captioned as representative", async ({ page }) => {
    await open(page, { width: 1440 });
    const photo = page.locator("[data-early-access-photo] img");
    await expect(photo).toHaveAttribute("alt", /couple .* white single-story home/);
    await expect(page.getByText("Representative image", { exact: true })).toBeVisible();
    expect(await photo.evaluate((image: HTMLImageElement) => image.complete && image.naturalWidth > 0)).toBe(true);
  });
});

test.describe("submission results", () => {
  test("a confirmed save sends the minimal payload, focuses the result and offers an optional account", async ({ page }) => {
    const { joins } = await open(page);
    await fill(page);
    await submit(page).click();
    const heading = page.getByRole("heading", { name: "You’re on the early-access list." });
    await expect(heading).toBeFocused();
    expect(Object.keys(joins[0]).sort()).toEqual(["email", "first_name", "intake", "kind", "marketing_opt_in", "service_ids", "still_exploring", "zip_code"]);
    expect(joins[0]).toMatchObject({ kind: "early_access", email: "homeowner@example.invalid", first_name: null, zip_code: "33904", service_ids: ["lawn-mowing"], still_exploring: false, marketing_opt_in: false, intake: { trap: "" } });
    await expect(page.getByText("We’ll invite homeowners in stages when services are ready in their area. Joining did not book a service.")).toBeVisible();
    await expect(page.getByRole("status").filter({ hasText: "Your early-access interest was saved." })).toHaveCount(1);
    await expect(page.getByRole("link", { name: "Create my account" })).toHaveAttribute("href", "/register?from=early-access");
    await expect(page.getByRole("link", { name: "Continue exploring" })).toHaveAttribute("href", "/services");
    // TRACE-210: the result replaces the form in place and carries the page's only next steps.
    const result = page.locator("[data-early-access-result=early_access]");
    await expect(form(page)).toHaveCount(0);
    await expect(result.getByRole("heading", { level: 3 })).toHaveText(["What happens next", "Optional: create an account"]);
    await expect(result).toContainText("Explore services");
    await expect(result).toContainText("Wait for a possible invitation");
    await expect(result).toContainText("An invitation isn’t guaranteed.");
    await expect(result).toContainText("You don’t need an account to stay on the list, and creating one doesn’t move you up or guarantee an invitation.");
    await expect(page.getByText("What happens next", { exact: true })).toHaveCount(1);
    await expect(page.getByRole("region", { name: "What happens next" })).toHaveCount(0);
    await expect(page.locator("[data-early-access-photo] img")).toHaveAttribute("alt", /couple .* white single-story home/);
    await expect(page.locator("[data-early-access-photo]")).toHaveCount(1);
    // The joined address is never shown back, and there is no claim of email delivery, queue position or reward.
    await expect(page.locator("main")).not.toContainText("example.invalid");
    await expect(page.locator("main")).not.toContainText(/email (was )?sent|we(’|')ve emailed|position|place in line|credit/i);
    expect(await page.evaluate(() => sessionStorage.getItem("mercurius.earlyAccess.email"))).toBe("homeowner@example.invalid");
    expect(page.url()).not.toContain("example.invalid");
  });

  test("the marketing choice is independent and sent only when chosen", async ({ page }) => {
    const { joins } = await open(page);
    await fill(page);
    await page.getByLabel("First name (optional)").fill("  Sam ");
    await page.getByLabel("Also send me Mercurius news, offers and product updates (optional)").check();
    await submit(page).click();
    await expect(page.getByRole("heading", { name: "You’re on the early-access list." })).toBeVisible();
    expect(joins[0]).toMatchObject({ marketing_opt_in: true, first_name: "Sam" });
  });

  test("an out-of-area ZIP is explained, saves nothing, and expansion is a separate explicit choice", async ({ page }) => {
    const { joins } = await open(page, {
      join: (body) => body.kind === "early_access"
        ? { status: 409, json: { outcome: "boundary", kind: "early_access", error: "outside" } }
        : { status: 201, json: { outcome: "saved", kind: "expansion" } },
    });
    await fill(page, { zip: "10001" });
    await submit(page).click();
    const alert = page.getByRole("alert").filter({ hasText: "That ZIP code is outside Lee County" });
    await expect(alert).toBeFocused();
    await expect(alert).toContainText("10001 isn’t eligible for early access or a booking invitation");
    await expect(alert).toContainText("Nothing has been saved yet.");
    await expect(page.getByLabel("ZIP code (required)")).toHaveAttribute("aria-invalid", "true");
    await expectAccessible(page);
    await alert.getByRole("button", { name: "Save interest for my area" }).click();
    await expect(page.getByRole("heading", { name: "We’ve saved your interest in your area." })).toBeFocused();
    await expect(page.getByText("This doesn’t make you eligible for an early-access invitation, and it didn’t book a service.")).toBeVisible();
    await expect(page.getByRole("link", { name: "Create my account" })).toHaveCount(0);
    // The expansion answer keeps its own shorter result: no account step and no next steps.
    await expect(page.locator("[data-early-access-result=expansion]").getByRole("heading", { level: 3 })).toHaveCount(0);
    await expect(page.getByText("What happens next", { exact: true })).toHaveCount(0);
    await expect(page.getByRole("link", { name: "Continue exploring" })).toHaveAttribute("href", "/services");
    expect(joins.map((body) => body.kind)).toEqual(["early_access", "expansion"]);
    expect({ ...joins[1], kind: "early_access", intake: null }).toEqual({ ...joins[0], intake: null });
  });

  test("changing the ZIP after a boundary answer clears it", async ({ page }) => {
    await open(page, { join: () => ({ status: 409, json: { outcome: "boundary", kind: "early_access" } }) });
    await fill(page, { zip: "10001" });
    await submit(page).click();
    await page.getByRole("button", { name: "Change ZIP code" }).click();
    await expect(page.getByLabel("ZIP code (required)")).toBeFocused();
    await expect(page.getByLabel("ZIP code (required)")).not.toHaveAttribute("aria-invalid", "true");
  });

  test("a refusal keeps typed answers and gives a contact path", async ({ page }) => {
    await open(page, { join: () => ({ status: 429, json: { error: "Please try again later." } }) });
    await fill(page);
    await submit(page).click();
    const alert = page.getByRole("alert").filter({ hasText: "We couldn’t accept this right now" });
    await expect(alert).toBeFocused();
    await expect(alert.getByRole("link", { name: "Contact us" })).toHaveAttribute("href", "/contact");
    await expect(page.getByLabel("Email address (required)")).toHaveValue("homeowner@example.invalid");
    await expect(shortcuts(page).getByLabel("Lawn Care")).toBeChecked();
    await expect(count(page)).toHaveText("1 service selected");
  });

  test("while a submission is in flight the form is busy and a second submit sends nothing", async ({ page }) => {
    let release = () => {};
    const held = new Promise<void>((resolve) => { release = resolve; });
    const { joins } = await open(page);
    await page.route("**/api/early-access", async (route) => { joins.push(route.request().postDataJSON()); await held; await route.fulfill({ status: 201, json: { outcome: "saved", kind: "early_access" } }); });
    await fill(page);
    await submit(page).click();
    await expect(form(page)).toHaveAttribute("aria-busy", "true");
    await expect(form(page).getByRole("button", { name: "Saving…" })).toBeDisabled();
    await expect(shortcuts(page).getByLabel("Lawn Care")).toBeDisabled();
    await form(page).evaluate((el: HTMLFormElement) => el.requestSubmit());
    expect(joins).toHaveLength(1);
    release();
    await expect(page.getByRole("heading", { name: "You’re on the early-access list." })).toBeFocused();
    expect(joins).toHaveLength(1);
  });

  test("a storage failure is never shown as success", async ({ page }) => {
    await open(page, { join: () => ({ status: 500, json: { error: "Your interest could not be saved. Please try again." } }) });
    await fill(page);
    await submit(page).click();
    await expect(page.getByRole("alert").filter({ hasText: "Your interest was not saved" })).toBeFocused();
    await expect(page.getByRole("heading", { name: /on the early-access list/ })).toHaveCount(0);
    await expect(page.getByLabel("ZIP code (required)")).toHaveValue("33904");
  });

  test("an unconfirmed submission is checked by resending the same payload", async ({ page }) => {
    const { joins } = await open(page, { join: (_body, count) => count === 1 ? { abort: true } : { status: 201, json: { outcome: "saved", kind: "early_access" } } });
    await fill(page);
    await submit(page).click();
    const alert = page.getByRole("alert").filter({ hasText: "We couldn’t confirm your submission" });
    await expect(alert).toBeFocused();
    await expect(alert).toContainText("the same email is never added twice");
    await alert.getByRole("button", { name: "Check submission" }).click();
    await expect(page.getByRole("heading", { name: "You’re on the early-access list." })).toBeFocused();
    expect(joins).toHaveLength(2);
    expect({ ...joins[1], intake: null }).toEqual({ ...joins[0], intake: null });
  });

  test("keyboard only: shortcuts, the full catalog, search, removal and submit, in visual order", async ({ page }) => {
    const { joins } = await open(page);
    // The shortcuts arrive with the catalog; tabbing before then would skip past them.
    await expect(shortcuts(page).getByLabel("Lawn Care")).toBeVisible();
    await page.getByLabel("Email address (required)").focus();
    await page.keyboard.type("homeowner@example.invalid");
    await page.keyboard.press("Tab");
    await expect(page.getByLabel("ZIP code (required)")).toBeFocused();
    await page.keyboard.type("33904");
    await page.keyboard.press("Tab");
    await expect(shortcuts(page).getByLabel("Lawn Care")).toBeFocused();
    await page.keyboard.press("Space");
    for (const name of ["Pool Service", "House Cleaning", "Handyman"]) {
      await page.keyboard.press("Tab");
      await expect(shortcuts(page).getByLabel(name)).toBeFocused();
    }
    await page.keyboard.press("Tab");
    await expect(browse(page)).toBeFocused();
    await page.keyboard.press("Enter");
    await page.keyboard.press("Tab");
    await expect(all(page).getByLabel("Search services")).toBeFocused();
    await page.keyboard.type("pest");
    await page.keyboard.press("Tab");
    await expect(all(page).getByRole("button", { name: "Clear search" })).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(all(page).getByLabel("Pest Control")).toBeFocused();
    await page.keyboard.press("Space");
    await page.keyboard.press("Tab");
    await expect(page.getByLabel("I’m still exploring")).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(chosen(page).getByRole("button", { name: "Remove Lawn Care" })).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(browse(page)).toBeFocused();
    await submit(page).focus();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("heading", { name: "You’re on the early-access list." })).toBeFocused();
    expect(joins[0]).toMatchObject({ service_ids: ["pest-control"], still_exploring: false });
  });

  test("a signed-in visitor is pointed to the dashboard as well", async ({ page }) => {
    await open(page, { signedIn: true });
    await expect(page.getByRole("link", { name: "your dashboard" })).toHaveAttribute("href", "/dashboard");
  });
});

test.describe("optional account continuation", () => {
  test("the joined email is prefilled in the same tab only, and new and existing addresses get one neutral answer", async ({ page }) => {
    const answers: string[] = [];
    for (const existing of [false, true]) {
      await page.unrouteAll({ behavior: "ignoreErrors" });
      await open(page, existing ? { signUp: () => ({ status: 422, json: { code: "user_already_exists", error_code: "user_already_exists", msg: "User already registered" } }) } : {});
      await fill(page);
      await submit(page).click();
      await page.getByRole("link", { name: "Create my account" }).click();
      await expect(page).toHaveURL(/\/register\?from=early-access$/);
      await expect(page.getByLabel("Email")).toHaveValue("homeowner@example.invalid");
      await expect(page.getByText("Creating an account doesn’t book a service or guarantee an invitation.")).toBeVisible();
      await page.getByLabel("First Name").fill("Synthetic");
      await page.getByLabel("Last Name").fill("Homeowner");
      await page.getByLabel("Password", { exact: true }).fill("synthetic-password");
      await page.getByRole("button", { name: "Create Homeowner Account" }).click();
      const heading = page.getByRole("heading", { name: "Check your email" });
      await expect(heading).toBeFocused();
      answers.push(await page.locator("section[aria-labelledby=register-sent-heading]").innerText());
      await expect(page.getByRole("link", { name: "Go to sign in" })).toHaveAttribute("href", "/login");
      expect(await page.evaluate(() => sessionStorage.getItem("mercurius.earlyAccess.email"))).toBeNull();
    }
    expect(answers[1]).toBe(answers[0]);
    expect(answers[0]).toContain("If this email address can be used for a new account");
  });

  test("other sign-up errors still show, and public registration does not prefill", async ({ page }) => {
    await open(page, { signUp: () => ({ status: 422, json: { code: "weak_password", error_code: "weak_password", msg: "Password is too weak" } }) });
    await page.evaluate(() => sessionStorage.setItem("mercurius.earlyAccess.email", "homeowner@example.invalid"));
    await page.goto("/register");
    await expect(page.getByLabel("Email")).toHaveValue("");
    await page.getByLabel("First Name").fill("Synthetic");
    await page.getByLabel("Last Name").fill("Homeowner");
    await page.getByLabel("Email").fill("new@example.invalid");
    await page.getByLabel("Password", { exact: true }).fill("synthetic-password");
    await page.getByRole("button", { name: "Create Homeowner Account" }).click();
    // TRACE-220: the reason shows in the form in Mercurius wording, not the provider's.
    await expect(page.locator("main").getByRole("alert")).toHaveText("Choose a stronger password, then try again.");
    await expect(page.getByText("Password is too weak")).toHaveCount(0);
    await expect(page.getByRole("heading", { name: "Check your email" })).toHaveCount(0);
  });
});

test.describe("truthful public entry points", () => {
  for (const path of ["/", "/homeowners", "/services", "/pricing", "/providers", "/how-it-works", "/faq"]) {
    test(`${path}: booking entry points lead to early access, not the request form`, async ({ page }) => {
      await page.route("**/*", (route) => [app, supabase].includes(new URL(route.request().url()).origin) ? route.continue() : route.abort());
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.goto(path);
      await expect(page.getByRole("banner").getByRole("link", { name: "Join early access" })).toHaveAttribute("href", "/early-access");
      await expect(page.locator('a[href^="/request"]')).toHaveCount(0);
      await expect(page.getByRole("link", { name: /^(Request service|Request a Service|Start a Request|Start My Request|Book)/i })).toHaveCount(0);
    });
  }
});

test.describe("accessibility matrix", () => {
  for (const theme of ["light", "dark"]) {
    for (const width of [320, 390, 768, 1024, 1440]) {
      test(`form ${theme} ${width}px: axe and reflow`, async ({ page }) => {
        await open(page, { theme, width, query: "?service=lawn-mowing,pest-control" });
        await expect(shortcuts(page).getByLabel("Lawn Care")).toBeChecked();
        await expectAccessible(page);
        // Pest Control has no shortcut, so the full catalog is already open on its category;
        // then a search with and without results.
        await expect(all(page).getByLabel("Pest Control")).toBeChecked();
        await all(page).getByLabel("Search services").fill("clean");
        await expectAccessible(page);
        await all(page).getByLabel("Search services").fill("no such service");
        await expectAccessible(page);
      });
    }
    test(`catalog failure ${theme} 320px: axe and reflow`, async ({ page }) => {
      await open(page, { theme, width: 320, catalogFails: () => true });
      await expect(services_(page).getByRole("alert")).toBeVisible();
      await expectAccessible(page);
    });
    test(`result ${theme} 320px: axe and reflow`, async ({ page }) => {
      await open(page, { theme, width: 320 });
      await fill(page);
      await submit(page).click();
      await expect(page.getByRole("heading", { name: "You’re on the early-access list." })).toBeFocused();
      await expectAccessible(page);
    });
    test(`errors ${theme} 320px: axe and reflow`, async ({ page }) => {
      await open(page, { theme, width: 320 });
      await submit(page).click();
      await expect(page.getByRole("region", { name: "Please check your answers" })).toBeFocused();
      await expectAccessible(page);
    });
  }

  test("200% zoom (1280px window) keeps the form and result usable without horizontal scrolling", async ({ page }) => {
    // A 1280px window at 200% zoom lays out at 640 CSS pixels.
    await open(page, { width: 640 });
    await expectAccessible(page);
    await fill(page);
    await submit(page).click();
    await expect(page.getByRole("heading", { name: "You’re on the early-access list." })).toBeVisible();
    await expectAccessible(page);
  });

  test("targets are at least 44px", async ({ page }) => {
    await open(page, { width: 320, query: "?service=lawn-mowing" });
    await browse(page).click();
    await all(page).getByLabel("Search services").fill("c");
    const small = () => page.locator("main").locator("button, a, summary, input:not([type=checkbox]):not([name=intake_signal]), label:has(input[type=checkbox])").evaluateAll((elements) =>
      elements.filter((el) => { const box = el.getBoundingClientRect(); return box.width > 0 && box.height < 44; }).map((el) => el.outerHTML.slice(0, 120)));
    expect(await small()).toEqual([]);
    await fill(page, { service: null });
    await submit(page).click();
    await expect(page.getByRole("heading", { name: "You’re on the early-access list." })).toBeFocused();
    expect(await small()).toEqual([]);
  });

  test("the entry does not shift as the catalog and photographs arrive", async ({ page }) => {
    await page.addInitScript(() => {
      (window as unknown as { __cls: number }).__cls = 0;
      new PerformanceObserver((list) => { for (const entry of list.getEntries() as (PerformanceEntry & { value: number; hadRecentInput: boolean })[]) if (!entry.hadRecentInput) (window as unknown as { __cls: number }).__cls += entry.value; }).observe({ type: "layout-shift", buffered: true });
    });
    await open(page, { width: 1440 });
    await expect(shortcuts(page).locator("label")).toHaveCount(4);
    await page.waitForTimeout(500);
    // The form panel grows once when the catalog arrives (below the first fields); the page around it must not jump.
    expect(await page.evaluate(() => (window as unknown as { __cls: number }).__cls)).toBeLessThan(0.1);
  });
});
