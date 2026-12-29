// TRACE-156 (P2A), TRACE-206: the real /providers directory (Find a Pro, C+ composition) renders
// the approved provider card from published offers, once per provider, under one filter. Synthetic readbacks shaped like the current public reads; no Marketplace
// data, and no write of any kind.
//
// The normal fixtures follow the r0_public_providers contract
// (supabase/migrations/20261105001000_phase6_vendor_listing.sql): the `services` array it
// returns is derived from active catalog services that have a live, review-cleared, unarchived
// eligible offering — not the provider's declared services. A provider whose declared services
// have no such offering is still listable, and its derived array is simply empty. Responses that
// disagree with that contract are exercised separately, as explicitly defensive scenarios.
import { test, expect, type Locator, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { mkdirSync } from "node:fs";

const tags = ["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"];
const widths = [320, 390, 768, 1024, 1440];
const shots = "test-results/provider-directory-cards";

test.beforeAll(() => { mkdirSync(shots, { recursive: true }); });

test.beforeEach(async ({ page, baseURL }) => {
  // Origin-agnostic so the same spec runs on the CI lane and on an isolated local port:
  // nothing but the app under test is reachable, and later routes take precedence.
  const origin = new URL(baseURL!).origin;
  await page.route("**/*", (route) => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
});

const categories = [
  { id: "outdoor", name: "Outdoor Care", description: "Yards, drives and exteriors.", icon: "Leaf" },
  { id: "interior", name: "Interior & Repair", description: "Inside the home.", icon: "Wrench" },
];

const servicesCatalog = [
  { id: "svc-lawn", name: "Lawn Mowing", category_id: "outdoor" },
  { id: "svc-pressure", name: "Pressure Washing", category_id: "outdoor" },
  { id: "svc-pest", name: "Pest Control", category_id: "outdoor" },
  { id: "svc-remodel", name: "Kitchen Remodel", category_id: "interior" },
  { id: "svc-handy", name: "Handyman Repairs", category_id: "interior" },
];

const provider = (id: string, name: string, services: string[], extra: Record<string, unknown> = {}) => ({
  id, name, logo_url: null, bio: `${name} synthetic description`, location: "Cape Coral, FL",
  badges: [], services, years_experience: 6, special_offer: null, our_promise: null, verified_specialty: null,
  tagline: null, video_url: null, website: null, ...extra,
});

const GREEN = "00000000-0000-4000-8000-000000000a01";
const HARBOR = "00000000-0000-4000-8000-000000000a02";
const COAST = "00000000-0000-4000-8000-000000000a03";
const SPARSE = "00000000-0000-4000-8000-000000000a04";
const NOOFFER = "00000000-0000-4000-8000-000000000a05";
/** Readable as a contractor row, absent from the public listing: it must never get a card. */
const HIDDEN = "00000000-0000-4000-8000-000000000a06";

const LONG_NAME = "Northside Handyman & Home Maintenance Services of Southwest Florida";

const providers = [
  provider(GREEN, "Greenline Yard Care", ["svc-lawn", "svc-remodel"]),
  provider(HARBOR, "Harborline Remodeling", ["svc-remodel"], { location: "Fort Myers, FL" }),
  provider(COAST, "Coastal Surface Pros", ["svc-pressure"]),
  // A broken logo: the request is blocked, so the card must fall back to initials.
  provider(SPARSE, LONG_NAME, ["svc-handy"], { logo_url: "https://synthetic.invalid/logo.png", location: null }),
  // Listable (its declared services include an active catalog service and it has content), but
  // no live offering, so the contract returns an empty services array.
  provider(NOOFFER, "Riverbend Lawn Collective", []),
];

const pkg = (row: Record<string, unknown>) => ({
  description: null, deposit_amount: null, is_active: true, needs_review: false, sort_order: 0, included_scope: null, ...row,
});

const packages = [
  pkg({ id: "pkg-lawn", contractor_id: GREEN, service_id: "svc-lawn", name: "Standard Mow", pricing_mode: "fixed", default_frequency: "one-time", included_scope: ["Up to 1/4 acre"] }),
  pkg({ id: "pkg-lawn-plan", contractor_id: GREEN, service_id: "svc-lawn", name: "Mowing Plan", pricing_mode: "fixed", default_frequency: "monthly", sort_order: 1 }),
  pkg({ id: "pkg-green-remodel", contractor_id: GREEN, service_id: "svc-remodel", name: "Kitchen Refresh", pricing_mode: "custom_quote", default_frequency: "one-time", sort_order: 2 }),
  pkg({ id: "pkg-remodel", contractor_id: HARBOR, service_id: "svc-remodel", name: "Kitchen Renovation", pricing_mode: "custom_quote", default_frequency: "one-time" }),
  pkg({ id: "pkg-press", contractor_id: COAST, service_id: "svc-pressure", name: "Driveway & Walkway Wash", pricing_mode: "deposit_quote", default_frequency: "one-time", deposit_amount: 150 }),
  pkg({ id: "pkg-handy", contractor_id: SPARSE, service_id: "svc-handy", name: "Handyman Half-Day", pricing_mode: "fixed", default_frequency: "one-time" }),
  // Why NOOFFER publishes nothing: one package is under review and the other is withdrawn.
  // Neither may price a card, even though both rows arrive.
  pkg({ id: "pkg-under", contractor_id: NOOFFER, service_id: "svc-lawn", name: "Weekly Mow", pricing_mode: "fixed", default_frequency: "weekly", needs_review: true }),
  pkg({ id: "pkg-off", contractor_id: NOOFFER, service_id: "svc-lawn", name: "Retired Mow", pricing_mode: "fixed", default_frequency: "one-time", is_active: false }),
  // An unlisted provider's package: the listing, not this row, decides who appears.
  pkg({ id: "pkg-hidden", contractor_id: HIDDEN, service_id: "svc-lawn", name: "Hidden Mow", pricing_mode: "fixed", default_frequency: "one-time" }),
];

const tier = (row: Record<string, unknown>) => ({
  frequency: null, price_kind: null, price_max: null, includes: null, rule_question_key: null, rule_conditions: null, sort_order: 0, ...row,
});

const tiers = [
  tier({ id: "t-lawn", package_id: "pkg-lawn", name: "Standard", price: 60 }),
  // Two monthly levels: the card shows the starting price, not the top one.
  tier({ id: "t-plan-b", package_id: "pkg-lawn-plan", name: "Large yard", price: 50, frequency: "monthly", sort_order: 1 }),
  tier({ id: "t-plan-a", package_id: "pkg-lawn-plan", name: "Small yard", price: 30, frequency: "monthly" }),
  tier({ id: "t-remodel", package_id: "pkg-remodel", name: "Typical kitchen", price: 2500, price_kind: "starting_at" }),
  tier({ id: "t-handy", package_id: "pkg-handy", name: "Half day", price: 95 }),
  tier({ id: "t-under", package_id: "pkg-under", name: "Weekly", price: 25, frequency: "weekly" }),
  tier({ id: "t-off", package_id: "pkg-off", name: "Retired", price: 20 }),
  tier({ id: "t-hidden", package_id: "pkg-hidden", name: "Hidden", price: 5 }),
];

const addons = [
  // Required, so the published starting price is $60 + $15.
  { id: "ad-bag", package_id: "pkg-lawn", name: "Clipping removal", description: null, price: 15, price_kind: null, price_max: null, unit_label: null, min_quantity: 1, max_quantity: 1, is_required: true, frequencies: null, sort_order: 0 },
  { id: "ad-edge", package_id: "pkg-lawn", name: "Edging", description: null, price: 10, price_kind: null, price_max: null, unit_label: null, min_quantity: 1, max_quantity: 2, is_required: false, frequencies: null, sort_order: 1 },
];

type Failure = "tiers" | "addons" | "packages" | "listing" | "gallery" | null;
type Data = { providers?: unknown[]; packages?: unknown[]; catalog?: unknown[]; gallery?: unknown[]; width?: number; fail?: Failure; path?: string };

/**
 * A PostgREST-shaped page. `range()` travels as the `offset` and `limit` query parameters, and
 * the exact total comes back in `content-range`, which Supabase exposes to the browser.
 */
function windowOf(rows: unknown[], url: string) {
  const query = new URL(url).searchParams;
  const start = Number(query.get("offset") ?? 0);
  const limit = Number(query.get("limit") ?? rows.length);
  const body = rows.slice(start, start + limit);
  return {
    body,
    headers: {
      "content-range": `${start}-${start + Math.max(body.length - 1, 0)}/${rows.length}`,
      "access-control-expose-headers": "content-range",
      "access-control-allow-origin": "*",
    },
  };
}

const table = (page: Page, name: string, rows: unknown[], fails: boolean) => page.route(`**/rest/v1/${name}?*`, (route) => {
  if (fails) return route.fulfill({ status: 500, json: { message: "Synthetic failure" } });
  const { body, headers } = windowOf(rows, route.request().url());
  return route.fulfill({ status: 200, headers: { ...headers, "content-type": "application/json" }, body: JSON.stringify(body) });
});

async function open(page: Page, { width = 1440, fail = null as Failure, path = "/providers", ...data }: Data = {}) {
  const listed = data.providers ?? providers;
  const offered = data.packages ?? packages;
  // Later routes take precedence, so the two catch-alls come first: everything else the page
  // reads is empty.
  await page.route("**/rest/v1/**", (route) => route.fulfill({ json: [] }));
  await page.route("**/rpc/**", (route) => route.fulfill({ json: null }));
  await page.route("**/rest/v1/service_categories?*", (route) => route.fulfill({ json: categories }));
  await page.route("**/rest/v1/services_catalog?*", (route) => route.fulfill({ json: data.catalog ?? servicesCatalog }));
  // Service-linked photos (TRACE-206). Without rows the read is empty and every card keeps its logo.
  await table(page, "contractor_gallery", data.gallery ?? [], fail === "gallery");
  await table(page, "vendor_packages", offered, fail === "packages");
  await table(page, "package_tiers", tiers, fail === "tiers");
  await table(page, "package_addons", addons, fail === "addons");
  // The directory asks for the whole list; a profile asks for one provider.
  await page.route("**/rpc/r0_public_providers", async (route) => {
    const body = route.request().postData();
    const requested = body ? (JSON.parse(body) as { p_contractor?: string }).p_contractor : undefined;
    if (fail === "listing") return route.fulfill({ status: 500, json: { message: "Synthetic failure" } });
    if (!requested) return route.fulfill({ json: listed });
    return route.fulfill({ json: (listed as Array<{ id: string }>).find((row) => row.id === requested) ?? null });
  });
  await page.setViewportSize({ width, height: 900 });
  await page.goto(path);
  await expect(page.getByRole("heading", { level: 1, name: "Find the right pro for your home." })).toBeVisible();
  // The directory reads its offers in windows, so wait for the loading state to finish before
  // asserting anything about what it shows.
  await expect(page.locator(".animate-pulse")).toHaveCount(0, { timeout: 20_000 });
  await page.evaluate(() => document.fonts.ready);
}

const cards = (page: Page) => page.locator("[data-provider-card]");
const card = (page: Page, id: string) => page.locator(`[data-provider-card="${id}"]`);
const chip = (page: Page, name: string | RegExp) => page.locator("[data-directory-filters]").getByRole("button", { name });
const summary = (page: Page) => page.locator("[data-results-summary]");
const search = (page: Page) => page.getByRole("searchbox", { name: "Service or professional" });
const priceOf = (scope: Locator) => scope.locator("[data-card-price]");

async function expectNoOverflow(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
  const overflow = await page.locator("main, main section, main article, header").evaluateAll(
    (elements) => elements.filter((el) => el.scrollWidth > el.clientWidth + 1).map((el) => `${el.tagName}.${el.className}`.slice(0, 80)));
  expect(overflow).toEqual([]);
}

/** The whole rendered page, with nothing excused. */
const axe = async (page: Page) => (await new AxeBuilder({ page }).withTags(tags).analyze()).violations
  .flatMap((violation) => violation.nodes.map((node) => ({ id: violation.id, target: node.target.join(" ") })));

/**
 * The element's measured contrast ratio in its current state, compositing every background it
 * sits on — the tinted bands on this page are translucent, so the painted colour is what counts.
 */
const contrastOf = (locator: Locator) => locator.evaluate((element) => {
  // The browser composites the colours, so no colour syntax has to be parsed here: the tinted
  // bands arrive as oklab() with alpha, and a canvas paints them exactly as the page does.
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 1;
  const context = canvas.getContext("2d", { willReadFrequently: true })!;
  const paint = (colours: string[]) => {
    context.clearRect(0, 0, 1, 1);
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, 1, 1);
    for (const colour of colours) {
      context.fillStyle = colour;
      context.fillRect(0, 0, 1, 1);
    }
    const [red, green, blue] = context.getImageData(0, 0, 1, 1).data;
    return [red, green, blue];
  };
  const luminance = (rgb: number[]) => {
    const linear = (value: number) => (value / 255 <= 0.03928 ? value / 255 / 12.92 : (((value / 255) + 0.055) / 1.055) ** 2.4);
    return 0.2126 * linear(rgb[0]) + 0.7152 * linear(rgb[1]) + 0.0722 * linear(rgb[2]);
  };

  const painted: string[] = [];
  for (let node: Element | null = element; node; node = node.parentElement) {
    painted.unshift(getComputedStyle(node).backgroundColor);
  }
  const background = paint(painted);
  const foreground = paint([...painted, getComputedStyle(element).color]);
  const [light, dark] = [luminance(foreground), luminance(background)].sort((left, right) => right - left);
  return Math.round(((light + 0.05) / (dark + 0.05)) * 100) / 100;
});

/** No amount anywhere in the scope: a truthful unpriced card never reads as a cheaper one. */
const amounts = (scope: Locator) =>
  scope.evaluateAll((elements) => elements.flatMap((el) => [...(el.textContent ?? "").matchAll(/\$[\d,.]+/g)].map(([match]) => match)));

// ---------------------------------------------------------------------------------------------
// Rendering, accessibility and reflow
// ---------------------------------------------------------------------------------------------

for (const width of widths) {
  test(`directory ${width}px: approved composition and cards, axe and reflow`, async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await open(page, { width });

    // Five listed providers, five cards: a provider appears once however many services it lists.
    await expect(summary(page)).toHaveText("5 professionals");
    await expect(cards(page)).toHaveCount(5);
    // One scan, nothing excused: the cards are part of the page it covers.
    expect(await axe(page)).toEqual([]);
    await expectNoOverflow(page);
    expect(errors).toEqual([]);

    // One H1, then the sections in the approved order. No listed business here has a photo of
    // its own, so nobody qualifies for the spotlight and the section is absent.
    await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
    expect(await page.locator("main h2").allTextContents()).toEqual([
      "Explore by service", "Find a professional", "Get to know your pro.", "Booking is opening by invitation.",
    ]);
    await expect(page.locator("[data-provider-spotlight]")).toHaveCount(0);

    // Every card carries the approved 2:1 cover.
    for (const cover of await page.locator("[data-provider-card] [data-cover]").all()) {
      const box = (await cover.boundingBox())!;
      expect(Math.abs(box.width / box.height - 2)).toBeLessThan(0.05);
    }
    // A blocked logo falls back to initials, not a broken image.
    await expect(card(page, SPARSE).locator('[data-logo="initials"]')).toHaveText("NH");

    if ([320, 390, 1440].includes(width)) {
      await page.screenshot({ path: `${shots}/directory-${width}.png`, fullPage: true });
    }
  });
}

for (const width of widths) {
  test(`filter and invitation text meets AA by measurement at ${width}px, at rest, on hover, on focus and pressed`, async ({ page }) => {
    const measured: Record<string, number> = {};
    const violations: string[] = [];

    await open(page, { width });
    // Colours here transition, so a measurement taken the instant the state changes would read
    // an interpolated value. The states themselves are unchanged; only their animation is off.
    await page.addStyleTag({ content: "*, *::before, *::after { transition: none !important; animation: none !important; }" });
    const outdoor = chip(page, /^Outdoor Care/);
    const pairs = {
      "chip label": outdoor,
      "chip count": outdoor.locator("span[aria-hidden]"),
      "invitation paragraph": page.locator("main p", { hasText: "Join early access and we" }),
      "results summary": summary(page),
    };

    for (const [state, prepare] of [
      ["rest", async () => {}],
      ["hover", async () => { await outdoor.hover(); }],
      ["focus", async () => { await outdoor.focus(); }],
      ["pressed", async () => { await outdoor.click(); await expect(outdoor).toHaveAttribute("aria-pressed", "true"); }],
    ] as const) {
      await prepare();
      for (const [name, locator] of Object.entries(pairs)) {
        const ratio = await contrastOf(locator);
        measured[`${name} · ${state} · ${width}px`] = ratio;
        if (ratio < 4.5) violations.push(`${name} · ${state} · ${width}px = ${ratio}`);
      }
      if (state === "rest" || state === "pressed" || width === widths[0] || width === widths.at(-1)) {
        expect(await axe(page)).toEqual([]);
      }
    }

    console.log(`measured contrast ratios at ${width}px`, measured);
    expect(violations).toEqual([]);
  });
}

// ---------------------------------------------------------------------------------------------
// Published offers
// ---------------------------------------------------------------------------------------------

test("fixed, recurring and quoted offers stay distinct and keep their basis", async ({ page }) => {
  await open(page);

  const green = card(page, GREEN);
  await expect(green.getByRole("heading", { name: "Standard Mow" })).toBeVisible();
  await expect(green.getByText("Greenline Yard Care", { exact: true })).toBeVisible();
  await expect(green.getByText("Based in Cape Coral, FL")).toBeVisible();
  // $60 level plus the required $15 extra, with the published scope.
  await expect(priceOf(green)).toHaveAttribute("data-card-price", "fixed");
  await expect(priceOf(green)).toHaveText("$75 · Up to 1/4 acre");

  const coast = card(page, COAST);
  await expect(priceOf(coast)).toHaveAttribute("data-card-price", "quote");
  await expect(priceOf(coast)).toHaveText("Quote after walkthrough");
  // A deposit is not a job price, so it never appears on the card.
  await expect(coast.getByText("$150")).toHaveCount(0);

  const harbor = card(page, HARBOR);
  await expect(harbor.getByRole("heading", { name: "Kitchen Renovation" })).toBeVisible();
  await expect(priceOf(harbor)).toContainText("Quote after walkthrough");
  await expect(priceOf(harbor)).toContainText("From $2,500 estimate");
});

test("a category filter shows its providers once and never answers with another category's offer", async ({ page }) => {
  await open(page);
  // Greenline publishes in both categories. Under All services it leads with its first offer.
  await expect(priceOf(card(page, GREEN))).toHaveText("$75 · Up to 1/4 acre");
  await expect(card(page, GREEN).getByRole("link")).toHaveAttribute("href", `/providers/${GREEN}`);

  await chip(page, /^Interior & Repair/).click();
  await expect(page).toHaveURL(/\/providers\?category=interior$/);
  await expect(chip(page, /^Interior & Repair/)).toHaveAttribute("aria-pressed", "true");
  await expect(chip(page, "All services")).toHaveAttribute("aria-pressed", "false");
  await expect(summary(page)).toHaveText("3 professionals for Interior & Repair");
  await expect(cards(page)).toHaveCount(3);
  const interior = card(page, GREEN);
  await expect(interior.getByRole("heading", { name: "Kitchen Refresh" })).toBeVisible();
  await expect(priceOf(interior)).toHaveText("Quote after walkthrough");
  expect(await amounts(interior)).toEqual([]);
  // The card opens the profile on the service it leads with, and carries the filter for the return.
  await expect(interior.getByRole("link")).toHaveAttribute("href", `/providers/${GREEN}?service=svc-remodel&category=interior`);
  expect(await axe(page)).toEqual([]);

  // A reload keeps the filter; Back steps to All services without leaving the directory.
  await page.reload();
  await expect(cards(page)).toHaveCount(3);
  await expect(chip(page, /^Interior & Repair/)).toHaveAttribute("aria-pressed", "true");
  await chip(page, /^Outdoor Care/).click();
  await expect(cards(page)).toHaveCount(2);
  await page.goBack();
  await expect(page).toHaveURL(/\/providers\?category=interior$/);
  await expect(cards(page)).toHaveCount(3);
  await chip(page, "All services").click();
  await expect(page).toHaveURL(/\/providers$/);
  await expect(cards(page)).toHaveCount(5);
});

test("a listed provider with no published offering keeps a truthful card under All services", async ({ page }) => {
  await open(page);
  // The contract returns no services for this provider: one package is under review, the other
  // withdrawn. It is listed, so it keeps its card.
  const none = card(page, NOOFFER);
  await expect(none).toHaveCount(1);
  await expect(none.getByRole("heading", { name: "Riverbend Lawn Collective" })).toBeVisible();
  await expect(priceOf(none)).toHaveAttribute("data-card-unpriced", "no_offer");
  await expect(priceOf(none)).toContainText("No published price yet");
  await expect(page.getByText("Weekly Mow")).toHaveCount(0);
  await expect(page.getByText("Retired Mow")).toHaveCount(0);
  expect(await amounts(none)).toEqual([]);
  // It lists no service, so no category claims it.
  await chip(page, /^Outdoor Care/).click();
  await expect(card(page, NOOFFER)).toHaveCount(0);
});

test("an unlisted provider's package never becomes a card", async ({ page }) => {
  await open(page);
  await expect(card(page, HIDDEN)).toHaveCount(0);
  await expect(page.getByText("Hidden Mow")).toHaveCount(0);
  await expect(card(page, SPARSE).getByRole("heading", { name: "Handyman Half-Day" })).toBeVisible();
});

test("defensive: a stale services entry in a category with no offering shows no price", async ({ page }) => {
  // A response that disagrees with the r0_public_providers contract — a stale services array
  // naming a service with no live offering. The card must stay truthful rather than borrow the
  // provider's price from another category.
  await open(page, { providers: [provider(HARBOR, "Harborline Remodeling", ["svc-remodel", "svc-lawn"], { location: "Fort Myers, FL" })] });
  await expect(priceOf(card(page, HARBOR))).toContainText("From $2,500 estimate");
  await chip(page, /^Outdoor Care/).click();
  const outdoor = card(page, HARBOR);
  await expect(outdoor.getByRole("heading", { name: "Harborline Remodeling" })).toBeVisible();
  await expect(priceOf(outdoor)).toHaveAttribute("data-card-unpriced", "no_offer");
  expect(await amounts(outdoor)).toEqual([]);
  expect(await axe(page)).toEqual([]);
});

for (const fail of ["tiers", "addons", "packages"] as const) {
  test(`a failed ${fail} read is reported, never a lower price`, async ({ page }) => {
    await open(page, { fail });
    // Every listed provider is still represented, and no amount is shown anywhere.
    await expect(cards(page)).toHaveCount(5);
    await expect(summary(page)).toHaveText("5 professionals");
    for (const slot of await page.locator("[data-card-price]").all()) {
      await expect(slot).toHaveAttribute("data-card-unpriced", "unavailable");
      await expect(slot).toContainText("Pricing unavailable right now");
    }
    expect(await amounts(cards(page))).toEqual([]);
    // The three failures render the same unpriced page, so one of them carries the scan.
    if (fail === "tiers") expect(await axe(page)).toEqual([]);
    if (fail === "tiers") await page.screenshot({ path: `${shots}/directory-offer-read-failed.png`, fullPage: true });
  });
}

// ---------------------------------------------------------------------------------------------
// Photos (TRACE-206)
// ---------------------------------------------------------------------------------------------

/** A same-origin stand-in for a provider's own photo, so the image request is not blocked. */
const photoRow = (id: string, contractor: string, serviceId: string) => ({
  id, contractor_id: contractor, image_url: "/images/services/lawn-mowing-wide-480.webp", caption: "Synthetic work example", sort_order: 0,
  contractor_gallery_services: [{ service_id: serviceId }],
});

test("a card leads only with the provider's photo linked to the service it shows", async ({ page }) => {
  await open(page, { gallery: [photoRow("g-lawn", GREEN, "svc-lawn"), photoRow("g-other", HARBOR, "svc-lawn")] });
  // Greenline's card shows Lawn Mowing and has a photo linked to it.
  const cover = card(page, GREEN).locator("[data-cover]");
  await expect(cover).toHaveAttribute("data-cover", "photo");
  await expect(cover.locator("img").first()).toHaveAttribute("loading", "lazy");
  await expect(cover.getByAltText("Synthetic work example")).toBeVisible();
  // Harborline's only photo is linked to a service its card does not show: the logo stays.
  await expect(card(page, HARBOR).locator("[data-cover]")).toHaveAttribute("data-cover", "logo");
  // Under the other category the same provider's card shows another service, so no photo.
  await chip(page, /^Interior & Repair/).click();
  await expect(card(page, GREEN).locator("[data-cover]")).toHaveAttribute("data-cover", "logo");
});

test("a failed photo read costs only the photos", async ({ page }) => {
  await open(page, { fail: "gallery", gallery: [photoRow("g-lawn", GREEN, "svc-lawn")] });
  await expect(cards(page)).toHaveCount(5);
  await expect(page.locator('[data-cover="photo"]')).toHaveCount(0);
  await expect(priceOf(card(page, GREEN))).toHaveText("$75 · Up to 1/4 acre");
});

// ---------------------------------------------------------------------------------------------
// States
// ---------------------------------------------------------------------------------------------

test("a failed listing read is unavailable, not empty, and states no count", async ({ page }) => {
  await open(page, { fail: "listing" });
  await expect(page.locator('[data-directory-state="unavailable"]')).toContainText("Live provider availability is temporarily unavailable");
  await expect(summary(page)).toHaveCount(0);
  await expect(cards(page)).toHaveCount(0);
  await expect(page.locator("[data-directory-filters]")).toHaveCount(0);
  await expect(page.locator('[data-directory-state="unavailable"]').getByRole("link", { name: "Join early access" })).toHaveAttribute("href", "/early-access");
  expect(await axe(page)).toEqual([]);
});

test("no listed provider is the growing-network state, not a failure", async ({ page }) => {
  await open(page, { providers: [] });
  await expect(page.locator('[data-directory-state="empty"]')).toContainText("Our provider network is growing");
  await expect(summary(page)).toHaveCount(0);
  await expect(page.locator('[data-directory-state="unavailable"]')).toHaveCount(0);
  expect(await axe(page)).toEqual([]);
});

test("while the listing loads the page states no count", async ({ page }) => {
  let release = () => {};
  const held = new Promise<void>((resolve) => { release = resolve; });
  await page.route("**/rest/v1/**", (route) => route.fulfill({ json: [] }));
  await page.route("**/rpc/**", async (route) => { await held; await route.fulfill({ json: [] }); });
  await page.goto("/providers");
  await expect(page.getByRole("status").filter({ hasText: "Checking local availability" })).toBeVisible();
  await expect(summary(page)).toHaveCount(0);
  await expect(page.locator("main")).not.toContainText(/\d+ professionals?/);
  release();
  await expect(page.locator('[data-directory-state="empty"]')).toBeVisible();
});

// ---------------------------------------------------------------------------------------------
// Discovery, search and return
// ---------------------------------------------------------------------------------------------

const exploreCatalog = [
  ...servicesCatalog,
  { id: "pool-service", name: "Pool Service", category_id: "outdoor" },
  { id: "handyman", name: "Handyman", category_id: "interior" },
];
const POOL = "00000000-0000-4000-8000-000000000a07";
const explorePackages = [...packages, pkg({ id: "pkg-pool", contractor_id: POOL, service_id: "pool-service", name: "Weekly Pool Care", pricing_mode: "custom_quote", default_frequency: "one-time" })];
const exploreProviders = [...providers, provider(POOL, "Palm Pool Care", ["pool-service", "svc-lawn"])];

test("service tiles exist only for active catalog services and filter to the exact service", async ({ page }) => {
  // The fixture catalog holds none of the pictured services, so no tile is offered.
  await open(page);
  await expect(page.locator("[data-explore-service]")).toHaveCount(0);
  await expect(page.locator("main").getByRole("link", { name: "All services" }).first()).toHaveAttribute("href", "/services");

  await open(page, { catalog: exploreCatalog, providers: exploreProviders, packages: explorePackages });
  await expect(page.locator("[data-explore-service]")).toHaveCount(2);
  const pool = page.locator('[data-explore-service="pool-service"]');
  await expect(pool).toHaveAccessibleName(/^Pool Service ?: show professionals$/);
  await pool.click();
  await expect(page).toHaveURL(/\/providers\?service=pool-service$/);
  await expect(pool).toHaveAttribute("aria-current", "true");
  await expect(page.getByRole("heading", { level: 2, name: "Find a professional" })).toBeFocused();
  await expect(summary(page)).toHaveText("1 professional for Pool Service");
  await expect(cards(page)).toHaveCount(1);
  // The card answers with that service's offer, not the provider's lead offer elsewhere.
  await expect(card(page, POOL).getByRole("heading", { name: "Weekly Pool Care" })).toBeVisible();
  await expect(card(page, POOL).getByRole("link")).toHaveAttribute("href", `/providers/${POOL}?service=pool-service&from_service=pool-service`);
  expect(await axe(page)).toEqual([]);

  // A pictured service nobody is listed for says so and offers the existing early-access link.
  await page.locator('[data-explore-service="handyman"]').click();
  const none = page.locator('[data-directory-state="no-matches"]');
  await expect(none).toContainText("No professionals are listed for Handyman yet.");
  await expect(summary(page)).toHaveText("0 professionals for Handyman");
  await expect(none.getByRole("link", { name: "Join early access" })).toHaveAttribute("href", "/early-access?service=handyman");
  expect(await axe(page)).toEqual([]);
  await none.getByRole("button", { name: "Clear search and filters" }).click();
  await expect(page).toHaveURL(/\/providers$/);
  await expect(cards(page)).toHaveCount(6);
});

test("typing before the listing has loaded keeps the filter the address asked for", async ({ page }) => {
  let release = () => {};
  const held = new Promise<void>((resolve) => { release = resolve; });
  await page.route("**/rest/v1/**", (route) => route.fulfill({ json: [] }));
  await page.route("**/rest/v1/service_categories?*", (route) => route.fulfill({ json: categories }));
  await page.route("**/rest/v1/services_catalog?*", (route) => route.fulfill({ json: servicesCatalog }));
  await page.route("**/rpc/r0_public_providers", async (route) => { await held; await route.fulfill({ json: providers }); });
  // The held listing request is the sign that the page has hydrated and is still loading.
  const listing = page.waitForRequest("**/rpc/r0_public_providers");
  await page.goto("/providers?category=interior");
  await listing;
  await expect(page.getByRole("status").filter({ hasText: "Checking local availability" })).toBeVisible();
  await search(page).fill("Harbor");
  await expect(page).toHaveURL(/\/providers\?q=Harbor&category=interior$/);
  release();
  await expect(chip(page, /^Interior & Repair/)).toHaveAttribute("aria-pressed", "true");
  await expect(summary(page)).toHaveText("1 professional for Interior & Repair matching “Harbor”");
});

test("a filter nobody is listed in still shows as the pressed filter, and removing it keeps focus", async ({ page }) => {
  await open(page, { path: "/providers?category=outdoor", providers: [provider(HARBOR, "Harborline Remodeling", ["svc-remodel"])] });
  const pressed = chip(page, /^Outdoor Care/);
  await expect(pressed).toHaveAttribute("aria-pressed", "true");
  await expect(chip(page, "All services")).toHaveAttribute("aria-pressed", "false");
  await pressed.click();
  await expect(page).toHaveURL(/\/providers$/);
  await expect(page.getByRole("heading", { level: 2, name: "Find a professional" })).toBeFocused();
});

test("an address naming an unknown or malformed filter shows All services", async ({ page }) => {
  for (const path of ["/providers?service=not-in-catalog", "/providers?category=%2F%2Fevil", "/providers?category=more-active-providers"]) {
    await open(page, { path });
    await expect(chip(page, "All services")).toHaveAttribute("aria-pressed", "true");
    await expect(cards(page)).toHaveCount(5);
    // The address is tidied to match what is shown.
    await expect(page).toHaveURL(/\/providers$/);
  }
});

test("search filters providers, services and cities and survives a visit to a profile", async ({ page }) => {
  await open(page);
  // One search field, and no ZIP field: directory ZIP matching is a separate, unshipped slice.
  await expect(page.getByRole("searchbox")).toHaveCount(1);
  await expect(page.getByLabel(/zip/i)).toHaveCount(0);

  await search(page).fill("Harborline");
  await expect(cards(page)).toHaveCount(1);
  await expect(page).toHaveURL(/\?q=Harborline$/);
  await expect(summary(page)).toHaveText("1 professional matching “Harborline”");

  // A city still matches, and so does a catalog service name.
  await search(page).fill("Fort Myers");
  await expect(cards(page)).toHaveCount(1);
  await search(page).fill("Lawn Mowing");
  await expect(cards(page)).toHaveCount(1);
  await search(page).fill("Harborline");

  // Find pros leads to the results, without adding a history entry or a second search field.
  await page.getByRole("button", { name: "Find pros" }).click();
  await expect(page.getByRole("heading", { level: 2, name: "Find a professional" })).toBeFocused();

  await card(page, HARBOR).getByRole("link", { name: /^View profile/ }).click();
  // The profile is a heavier route; give its own reads room on a loaded machine.
  await expect(page.getByRole("heading", { level: 1, name: "Harborline Remodeling" })).toBeVisible({ timeout: 15_000 });
  await page.goBack();
  // The directory-side state comes back from the address, not from memory, and the opened card's
  // link takes focus; the return marker is then removed.
  await expect(search(page)).toHaveValue("Harborline");
  await expect(cards(page)).toHaveCount(1);
  await expect(card(page, HARBOR).getByRole("link")).toBeFocused();
  await expect(page).toHaveURL(/\/providers\?q=Harborline$/);

  await search(page).fill("nothing matches this");
  await expect(page.locator('[data-directory-state="no-matches"]')).toContainText("No professionals match your search.");
  await page.locator('[data-directory-state="no-matches"]').getByRole("button", { name: "Clear search and filters" }).click();
  await expect(cards(page)).toHaveCount(5);
  // The button removed itself; focus goes to the results, not to the top of the page.
  await expect(page.getByRole("heading", { level: 2, name: "Find a professional" })).toBeFocused();
  await expect(page).toHaveURL(/\/providers$/);
});

test("the profile's own return link restores the filter and the opened card", async ({ page }) => {
  await open(page, { path: "/providers?category=interior" });
  await card(page, HARBOR).getByRole("link", { name: /^View profile/ }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Harborline Remodeling" })).toBeVisible({ timeout: 15_000 });
  await page.locator(`a[href="/providers?category=interior&provider=${HARBOR}"]`).first().click();
  await expect(chip(page, /^Interior & Repair/)).toHaveAttribute("aria-pressed", "true");
  await expect(cards(page)).toHaveCount(3);
  await expect(card(page, HARBOR).getByRole("link")).toBeFocused();
  await expect(page).toHaveURL(/\/providers\?category=interior$/);
});

test("a long network shows twelve cards at a time and can return to a later one", async ({ page }) => {
  const many = Array.from({ length: 14 }, (_, index) =>
    provider(`00000000-0000-4000-8000-000000000c${String(index).padStart(2, "0")}`, `Synthetic Provider ${String(index + 1).padStart(2, "0")}`, ["svc-lawn"]));
  await open(page, { providers: many, packages: [] });
  await expect(summary(page)).toHaveText("14 professionals");
  await expect(cards(page)).toHaveCount(12);
  await expect(page.getByText("Showing 12 of 14")).toBeVisible();
  await page.getByRole("button", { name: "Show more professionals" }).click();
  await expect(cards(page)).toHaveCount(14);
  await expect(cards(page).nth(12).getByRole("link")).toBeFocused();
  await expect(page.getByRole("button", { name: "Show more professionals" })).toHaveCount(0);

  // A profile's return to the fourteenth provider reveals far enough to reach its card.
  const last = (many[13] as { id: string }).id;
  await open(page, { providers: many, packages: [], path: `/providers?provider=${last}` });
  await expect(card(page, last).getByRole("link")).toBeFocused();
  await expect(cards(page)).toHaveCount(14);
});

test("every card's link is reachable, named and tall enough to tap", async ({ page }) => {
  await open(page, { width: 390 });
  const links = page.locator("[data-provider-card] a");
  await expect(links).toHaveCount(5);
  for (const link of await links.all()) {
    expect((await link.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    await link.focus();
    await expect(link).toBeFocused();
  }
  // Filters, the search action and the tiles are touch targets too.
  for (const control of await page.locator("[data-directory-filters] button, form[role=search] button, form[role=search] input").all()) {
    expect((await control.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  }
  // The accessible name says which provider and offer the link opens.
  await expect(card(page, GREEN).getByRole("link")).toHaveAccessibleName(/^View profile ?: Greenline Yard Care, Standard Mow$/);
  await expect(card(page, NOOFFER).getByRole("link")).toHaveAccessibleName(/^View profile ?: Riverbend Lawn Collective$/);
});

// ---------------------------------------------------------------------------------------------
// Page, links and the spotlight prototype (TRACE-206)
// ---------------------------------------------------------------------------------------------

test("the page has its own title, real destinations and the existing early-access action", async ({ page }) => {
  await open(page);
  await expect(page).toHaveTitle("Find a Pro | Mercurius Marketplace");
  await expect(page.locator('meta[name="description"]')).toHaveAttribute("content", /Booking is opening by invitation\./);
  // One canonical address, whatever the filter or search.
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", "https://www.mercuriusmarketplace.com/providers");
  await page.goto("/providers?service=svc-lawn&q=green");
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", "https://www.mercuriusmarketplace.com/providers");
  await expect(page.locator("[data-provider-card]")).toHaveCount(1);
  const main = page.locator("main");
  await expect(main.getByRole("link", { name: "How Mercurius works" })).toHaveAttribute("href", "/how-it-works");
  const closing = main.locator("section", { has: page.getByRole("heading", { name: "Booking is opening by invitation." }) });
  // The address names a service here, so the early-access link carries it (TRACE-212).
  await expect(closing.getByRole("link", { name: "Join early access" })).toHaveAttribute("href", "/early-access?service=svc-lawn");
  await expect(main).not.toContainText(/Book now/i);
  // Generated images are captioned, and never sit on a provider's card.
  await expect(main.getByText("Representative image", { exact: true })).toHaveCount(3);
  await expect(page.locator('[data-provider-card] img[src*="/images/find-a-pro/"]')).toHaveCount(0);
});

test("keyboard order runs search, tiles, filters, then cards", async ({ page }) => {
  await open(page, { catalog: exploreCatalog });
  await search(page).focus();
  const order: string[] = [];
  for (let step = 0; step < 9; step += 1) {
    await page.keyboard.press("Tab");
    order.push(await page.evaluate(() => (document.activeElement?.textContent ?? "").replace(/\s+/g, " ").trim().slice(0, 24)));
  }
  expect(order.slice(0, 6)).toEqual(["Find pros", "All services", "Pool Service: show profe", "Handyman: show professio", "All services", "Outdoor Care(2), 2 profe"]);
  expect(order.at(-1)).toMatch(/^View profile/);
});

test("the gated review copy of the spotlight uses a made-up business", async ({ page }) => {
  await page.goto("/mds/find-a-pro-spotlight");
  await expect(page.getByRole("heading", { level: 2, name: "Discover local businesses" })).toBeVisible();
  await expect(page.getByText("Example spotlight")).toBeVisible();
  await expect(page.getByText("The business is made up.", { exact: false })).toBeVisible();
  await expect(page.locator("[data-spotlight-note]")).toContainText("Not a ranking");
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
  expect(await axe(page)).toEqual([]);
});

test("page sections, fields and provider cards sit on pure white (founder direction, MDS 3.4)", async ({ page }) => {
  await open(page);
  const colours = await page.evaluate(() => {
    const white = (element: Element) => getComputedStyle(element).backgroundColor;
    return [
      ...[...document.querySelectorAll("main section")].map(white),
      white(document.querySelector("#find-a-pro-search")!),
      ...[...document.querySelectorAll("[data-provider-card]")].map(white),
    ];
  });
  expect(colours.length).toBeGreaterThan(8);
  // Transparent is allowed only because the wrapper behind it is itself white.
  expect(await page.locator('[data-public-surface="white"]').evaluate((element) => getComputedStyle(element).backgroundColor)).toBe("rgb(255, 255, 255)");
  for (const colour of colours) expect(["rgb(255, 255, 255)", "rgba(0, 0, 0, 0)"]).toContain(colour);
  expect(colours.filter((colour) => colour === "rgb(255, 255, 255)").length).toBeGreaterThan(8);
});

// ---------------------------------------------------------------------------------------------
// Discover local businesses (TRACE-208): the owner-approved daily alphabetical rotation
// ---------------------------------------------------------------------------------------------

test("the spotlight shows one qualifying listed business a day, in alphabetical turn, and says how", async ({ page }) => {
  // Three businesses have a photo linked to a service they list. Sparse-bio Northside does not
  // qualify once its introduction is blank; Coastline has no photo at all.
  const listed = providers.map((item) => ((item as { id: string }).id === SPARSE ? { ...(item as object), bio: "  " } : item));
  const gallery = [photoRow("g-green", GREEN, "svc-lawn"), photoRow("g-harbor", HARBOR, "svc-remodel"), photoRow("g-sparse", SPARSE, "svc-handy"),
    // A photo linked to a service the business does not list does not qualify it.
    photoRow("g-coast", COAST, "svc-handy")];
  const names: string[] = [];
  for (const day of ["2026-03-10", "2026-03-11", "2026-03-12"]) {
    await page.clock.setFixedTime(new Date(`${day}T16:00:00Z`));
    await open(page, { providers: listed, gallery });
    const spotlight = page.locator("[data-provider-spotlight]");
    await expect(spotlight).toHaveCount(1);
    names.push((await spotlight.getByRole("heading", { level: 3 }).textContent()) ?? "");
  }
  // Two candidates, alphabetical, taking turns; never the blank-introduction or wrong-photo business.
  expect(new Set(names)).toEqual(new Set(["Greenline Yard Care", "Harborline Remodeling"]));
  expect(names[0]).toBe(names[2]);
  expect(names[0]).not.toBe(names[1]);

  expect(await page.locator("main h2").allTextContents()).toEqual([
    "Explore by service", "Discover local businesses", "Find a professional", "Get to know your pro.", "Booking is opening by invitation.",
  ]);
  const spotlight = page.locator("[data-provider-spotlight]");
  await expect(page.locator("[data-spotlight-note]")).toHaveText("Listed businesses with an introduction and a photo of their work take turns here, one a day, in alphabetical order. Not a ranking, a recommendation or a paid placement.");
  const id = (await spotlight.getAttribute("data-provider-spotlight"))!;
  await expect(spotlight.getByRole("link", { name: /^View profile/ })).toHaveAttribute("href", `/providers/${id}`);
  await expect(spotlight.locator('[data-cover="photo"]')).toHaveCount(1);
  // TRACE-222: the logo sits beside the name once; the photo carries no second logo or initials.
  await expect(spotlight.locator('[data-cover="photo"] [data-logo]')).toHaveCount(0);
  await expect(spotlight.locator("[data-logo]")).toHaveCount(1);
  await expect(spotlight).not.toContainText(/rated|review|featured|sponsored|verified|book now/i);
  // The business keeps its ordinary card, and a search or filter does not change the spotlight.
  await expect(card(page, id)).toHaveCount(1);
  await search(page).fill("zzz no match");
  await expect(cards(page)).toHaveCount(0);
  await expect(spotlight).toHaveAttribute("data-provider-spotlight", id);
  await search(page).fill("");
  expect(await axe(page)).toEqual([]);
  for (const width of [320, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await expectNoOverflow(page);
  }
  await page.screenshot({ path: `${shots}/directory-spotlight-1440.png`, fullPage: true });
});

test("the spotlight is absent when photos cannot be read or nobody qualifies", async ({ page }) => {
  await open(page, { fail: "gallery", gallery: [photoRow("g-green", GREEN, "svc-lawn")] });
  await expect(page.locator("[data-provider-spotlight]")).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Discover local businesses" })).toHaveCount(0);
  await expect(cards(page)).toHaveCount(5);
});

// ---------------------------------------------------------------------------------------------
// Early access links carry the service in the address (TRACE-212)
// ---------------------------------------------------------------------------------------------

test("the page's early access links carry the service named in the address", async ({ page }) => {
  const closing = page.locator('section[aria-labelledby="find-a-pro-closing-title"]').getByRole("link", { name: "Join early access" });
  await open(page, { path: "/providers?service=svc-lawn" });
  await expect(closing).toHaveAttribute("href", "/early-access?service=svc-lawn");
  // Back to all services: the plain link.
  await chip(page, "All services").click();
  await expect(closing).toHaveAttribute("href", "/early-access");
  // An id the catalog does not hold is tidied out of the address, and the link with it.
  await open(page, { path: "/providers?service=not-a-service" });
  await expect(page).toHaveURL(/\/providers$/);
  await expect(closing).toHaveAttribute("href", "/early-access");
  // When the listing cannot be read, the requested service still travels with the visitor.
  await open(page, { fail: "listing", path: "/providers?service=svc-lawn" });
  await expect(page.locator('[data-directory-state="unavailable"]').getByRole("link", { name: "Join early access" })).toHaveAttribute("href", "/early-access?service=svc-lawn");
});

test("while the listing loads, the placeholders fill two whole rows", async ({ page }) => {
  for (const [width, count] of [[1280, 6], [1920, 8]] as const) {
    await page.setViewportSize({ width, height: 900 });
    await page.route("**/rpc/r0_public_providers", () => undefined);
    await page.goto("/providers");
    await expect(page.locator("[data-directory-placeholder]:visible")).toHaveCount(count);
    await page.unrouteAll({ behavior: "ignoreErrors" });
  }
});

// TRACE-222: from 1440 px the page grows with the window, as the home page does (TRACE-221).
for (const [width, content, columns] of [[1280, 1216, 3], [1439, 1216, 3], [1440, 1324, 4], [1920, 1606, 4], [2560, 1600, 4]] as const) {
  test(`at ${width}px the content is ${content}px wide in ${columns} card columns, on the header's edges`, async ({ page }) => {
    await open(page, { width });
    const found = await page.evaluate(() => {
      const box = (node: Element | null) => node!.getBoundingClientRect();
      const list = box(document.querySelector("[data-provider-card]")!.closest("ul"));
      return {
        logo: Math.round(box(document.querySelector("[data-public-header] a")).left), heading: Math.round(box(document.querySelector("h1")).left),
        left: Math.round(list.left), width: Math.round(list.width), columns: getComputedStyle(document.querySelector("[data-provider-card]")!.closest("ul")!).gridTemplateColumns.split(" ").length,
        sideways: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      };
    });
    expect(found.sideways).toBe(0);
    expect(Math.abs(found.width - content)).toBeLessThanOrEqual(2);
    expect(found.left).toBe(found.heading);
    expect(found.logo).toBe(found.heading);
    expect(found.columns).toBe(columns);
    // The spotlight photo keeps a photo's shape: never a strip shallower than about 2.2:1 beside the text.
    const gallery = [photoRow("g-green", GREEN, "svc-lawn")];
    await page.unrouteAll({ behavior: "ignoreErrors" });
    await open(page, { width, gallery });
    const cover = await page.locator('[data-provider-spotlight] [data-cover="photo"]').boundingBox();
    expect(cover!.width / cover!.height).toBeLessThanOrEqual(2.2);
  });
}

test("at 1920px every page photo is served a file at least as wide as it is shown", async ({ page }) => {
  await open(page, { width: 1920 });
  await page.evaluate(async () => {
    for (let y = 0; y < document.body.scrollHeight; y += 600) { window.scrollTo(0, y); await new Promise((done) => setTimeout(done, 80)); }
    await Promise.all([...document.querySelectorAll("img")].map((image) => image.decode().catch(() => undefined)));
  });
  const large = () => [...document.querySelectorAll<HTMLImageElement>("main img")].filter((image) => image.offsetParent && image.getBoundingClientRect().width > 100 && image.naturalWidth > 0);
  // The hero, the "Get to know your pro" photo and the closing photo at least: an image that never loaded cannot pass unseen.
  expect(await page.evaluate(`(${large})().length`)).toBeGreaterThanOrEqual(3);
  const short = await page.evaluate(() => [...document.querySelectorAll<HTMLImageElement>("main img")]
    .filter((image) => image.offsetParent && image.getBoundingClientRect().width > 100 && image.naturalWidth > 0)
    .filter((image) => image.naturalWidth < Math.floor(image.getBoundingClientRect().width))
    .map((image) => `${image.currentSrc.split("/").pop()} ${image.naturalWidth} shown at ${Math.round(image.getBoundingClientRect().width)}`));
  expect(short).toEqual([]);
});
