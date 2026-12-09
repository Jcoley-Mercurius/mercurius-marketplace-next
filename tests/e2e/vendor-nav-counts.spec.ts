// TRACE-168 slice 2: sidebar counts and notification day grouping. Every row is a mocked
// readback; nothing here is a real provider, homeowner, offer, message or notice. The counts come
// from the reads the destination pages already make under the vendor's own access.
import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

import { syntheticSession } from "../fixtures/browser-session";

const tags = ["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"];
const contractor = "00000000-0000-4000-8000-000000000002";
const vendorUser = "00000000-0000-4000-8000-000000000004";
const homeowner = "00000000-0000-4000-8000-000000000001";
const hours = (n: number) => new Date(Date.now() + n * 3_600_000).toISOString();
const jobId = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

const job = (n: number, service: string, status: string, extra: Record<string, unknown> = {}) => ({
  id: jobId(n), customer_id: homeowner, contractor_id: contractor,
  service_type: service, description: "Synthetic scope.", status, address: "123 Synthetic Test Lane", city: "Cape Coral", state: "FL", zip_code: "33904",
  preferred_date: null, preferred_time: null, created_at: hours(-30), updated_at: hours(-2), assigned_at: hours(-30), match_expires_at: hours(4),
  pricing_mode: "fixed", quote_only: false, payment_status: null, total_amount: 180, quote_revision: 0, quote_status: null, quote_expires_at: null,
  quote_amount: null, pricing_inputs: null, matching_status: "matched", package_question_answers: {}, scheduled_start_at: null,
  service_catalog_id: null, frequency: null, recurrence_parent_id: null, ...extra,
});
const notice = (n: number, hoursAgo: number, read: boolean) => ({
  id: `00000000-0000-4000-9000-${String(n).padStart(12, "0")}`, user_id: vendorUser, type: "job_status", severity: "info", title: "Synthetic",
  body: "Synthetic notice body.", link: "/vendor/jobs", related_request_id: null, read_at: read ? hours(-hoursAgo) : null, created_at: hours(-hoursAgo),
});
const message = (n: number, request: number, sender: string, hoursAgo: number, read = false) => ({
  id: `00000000-0000-4000-a000-${String(n).padStart(12, "0")}`, service_request_id: jobId(request), sender_id: sender, sender_role: sender === vendorUser ? "vendor" : "homeowner",
  content: "Synthetic message.", created_at: hours(-hoursAgo), read_at: read ? hours(-hoursAgo) : null,
});

type World = { jobs: ReturnType<typeof job>[]; notices: ReturnType<typeof notice>[]; messages: ReturnType<typeof message>[]; fail?: Set<"notices" | "jobs" | "messages"> };

const cors = { "access-control-allow-origin": "http://127.0.0.1:3103", "access-control-expose-headers": "content-range", "access-control-allow-headers": "*", "access-control-allow-methods": "GET, HEAD, PATCH, POST, OPTIONS" };

async function vendor(page: Page, world: World) {
  await page.route("**/*", route => {
    const origin = new URL(route.request().url()).origin;
    return ["http://127.0.0.1:3103", "http://127.0.0.1:55831"].includes(origin) ? route.continue() : route.abort();
  });
  const failed = (key: "notices" | "jobs" | "messages") => world.fail?.has(key);
  await page.route("**/rest/v1/service_requests?*", route => {
    // 500, not 503: the client retries reads on 503.
    if (failed("jobs")) return route.fulfill({ status: 500, json: { message: "Synthetic outage" } });
    const id = new URL(route.request().url()).searchParams.get("id");
    return route.fulfill({ json: id?.startsWith("eq.") ? world.jobs.filter(item => item.id === id.slice(3)) : world.jobs });
  });
  await page.route("**/rest/v1/job_offer_terms?*", route => route.fulfill({ json: [] }));
  await page.route("**/rest/v1/rpc/vendor_decline_job", route => {
    const index = world.jobs.findIndex(item => item.id === route.request().postDataJSON()._job_id);
    if (index >= 0) world.jobs.splice(index, 1);
    return route.fulfill({ json: null });
  });
  await page.route("**/rest/v1/messages?*", route => {
    const method = route.request().method();
    if (method === "OPTIONS") return route.fulfill({ status: 204, headers: cors });
    if (method === "POST") {
      const body = route.request().postDataJSON() as { service_request_id: string; content: string };
      const sent = { ...message(900 + world.messages.length, 0, vendorUser, 0), service_request_id: body.service_request_id, content: body.content };
      world.messages.push(sent);
      return route.fulfill({ status: 201, headers: cors, json: sent });
    }
    if (failed("messages")) return route.fulfill({ status: 500, headers: cors, json: { message: "Synthetic outage" } });
    const request = new URL(route.request().url()).searchParams.get("service_request_id");
    const rows = request?.startsWith("eq.") ? world.messages.filter(item => item.service_request_id === request.slice(3)) : world.messages;
    return route.fulfill({ status: 200, headers: cors, json: [...rows].sort((a, b) => a.created_at.localeCompare(b.created_at)) });
  });
  await page.route("**/rest/v1/notifications**", route => {
    const method = route.request().method();
    if (method === "OPTIONS") return route.fulfill({ status: 204, headers: cors });
    if (failed("notices")) return route.fulfill({ status: 500, headers: cors, json: { message: "Synthetic outage" } });
    const params = new URL(route.request().url()).searchParams;
    const id = params.get("id");
    const ids = id?.startsWith("in.(") ? id.slice(4, -1).split(",").map(value => value.replace(/^"|"$/g, "")) : id?.startsWith("eq.") ? [id.slice(3)] : null;
    let selected = world.notices.filter(item => !ids || ids.includes(item.id));
    if (params.get("read_at") === "is.null") selected = selected.filter(item => !item.read_at);
    if (method === "HEAD") return route.fulfill({ status: 200, headers: { ...cors, "content-range": `*/${selected.length}` } });
    if (method === "PATCH") {
      for (const item of selected) item.read_at = (route.request().postDataJSON() as { read_at: string }).read_at;
      return route.fulfill({ status: 200, headers: cors, json: selected.map(item => ({ id: item.id, read_at: item.read_at })) });
    }
    return route.fulfill({ status: 200, headers: cors, json: [...selected].sort((a, b) => b.created_at.localeCompare(a.created_at)) });
  });
  await syntheticSession(page.context(), "vendor");
  await page.addInitScript(() => localStorage.setItem("theme", "light"));
}
test.afterEach(async ({ page }) => page.unrouteAll({ behavior: "ignoreErrors" }));

const world = (): World => ({
  jobs: [
    job(31, "Synthetic Offer One", "matched", { matching_status: "offered" }),
    job(32, "Synthetic Offer Two", "matched", { matching_status: "offered" }),
    job(33, "Synthetic Late Offer", "matched", { matching_status: "offered", match_expires_at: hours(-1) }),
    job(34, "Synthetic Active One", "in_progress"),
    job(35, "Synthetic Active Two", "scheduled"),
  ],
  notices: [notice(1, 1, false), notice(2, 2, false), notice(3, 3, false), notice(4, 26, true), notice(5, 24 * 9, true)],
  messages: [
    message(1, 34, homeowner, 5), message(2, 34, homeowner, 4), // one conversation, two unread messages
    message(3, 35, homeowner, 6), message(4, 35, vendorUser, 5), // the vendor answered last
  ],
});

const nav = (page: Page) => page.getByRole("navigation", { name: "vendor navigation" });
const badge = (page: Page, key: string) => nav(page).getByTestId(`nav-count-${key}`);
const link = (page: Page, name: string) => nav(page).getByRole("link", { name, exact: true });

async function accessible(page: Page) {
  expect((await new AxeBuilder({ page }).withTags(tags).analyze()).violations).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
}

test("desktop: each badge is its destination's count, and the link names stay the same", async ({ page }) => {
  await vendor(page, world());
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/vendor");
  await expect(badge(page, "offers")).toHaveText("2");
  await expect(badge(page, "notices")).toHaveText("3");
  await expect(badge(page, "messages")).toHaveText("1");
  // The name is unchanged; the count is the description.
  await expect(link(page, "Jobs & Requests")).toHaveAccessibleDescription("2 offers awaiting your response");
  await expect(link(page, "Notifications")).toHaveAccessibleDescription("3 unread notices");
  await expect(link(page, "Messages")).toHaveAccessibleDescription("1 conversation with a new message");
  await expect(link(page, "Earnings & Payouts")).toHaveAccessibleDescription("");
  await accessible(page);
  await page.screenshot({ path: "test-results/trace168-sidebar-counts-1440.png" });

  // Offers: the Jobs & Requests tab lists three records, two of which can still be answered.
  await link(page, "Jobs & Requests").click();
  await expect(page.getByRole("tab", { name: /^Offers/ })).toContainText("3");
  await expect(page.getByRole("button", { name: "Accept offer" }).and(page.locator(":enabled"))).toHaveCount(2);
  // Declining one moves the badge without leaving the page.
  await page.getByRole("button", { name: "Decline" }).and(page.locator(":enabled")).first().click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Decline offer" }).click();
  await expect(page.getByText("Offer declined")).toBeVisible();
  await expect(badge(page, "offers")).toHaveText("1");

  // Notices: the header's unread count is the badge; reading them clears it.
  await link(page, "Notifications").click();
  await expect(page.locator("header").getByRole("status")).toContainText("3 unread notices");
  await page.getByRole("button", { name: "Mark visible as read" }).click();
  await expect(badge(page, "notices")).toHaveCount(0);
  await expect(link(page, "Notifications")).toHaveAccessibleDescription("");

  // Messages: one conversation shows the new-message state; answering it clears the badge.
  await link(page, "Messages").click();
  await page.getByRole("button", { name: /Synthetic Active One/ }).click();
  await page.getByPlaceholder(/message/i).fill("Synthetic reply.");
  await page.getByRole("button", { name: /send/i }).click();
  await expect(badge(page, "messages")).toHaveCount(0);
});

test("phone: the badges are in the menu", async ({ page }) => {
  await vendor(page, world());
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/vendor");
  await page.getByRole("button", { name: "Open vendor menu" }).click();
  await expect(badge(page, "offers")).toHaveText("2");
  await expect(badge(page, "notices")).toHaveText("3");
  await expect(badge(page, "messages")).toHaveText("1");
  await accessible(page);
  await page.screenshot({ path: "test-results/trace168-sidebar-counts-390.png" });
});

test("a count that can't be read shows nothing, and the others still show", async ({ page }) => {
  await vendor(page, { ...world(), fail: new Set(["notices", "messages"]) });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/vendor/earnings");
  await expect(badge(page, "offers")).toHaveText("2");
  await expect(badge(page, "notices")).toHaveCount(0);
  await expect(badge(page, "messages")).toHaveCount(0);
});

test("nothing to count shows no badge", async ({ page }) => {
  await vendor(page, { jobs: [job(40, "Synthetic Closed", "completed")], notices: [notice(1, 2, true)], messages: [] });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/vendor/earnings");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(nav(page).locator("[data-testid^=nav-count-]")).toHaveCount(0);
});

for (const size of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
  test(`${size.width}px: notices are grouped by day, newest first`, async ({ page }) => {
    await vendor(page, world());
    await page.setViewportSize(size);
    await page.goto("/vendor/notifications");
    const headings = page.locator("#main-content").getByRole("heading", { level: 3 });
    // Three in the last three hours, one 26 hours ago, one nine days ago. The first two labels
    // depend on the time of day in Eastern time, so only the shape is fixed here; the unit test
    // pins the labels.
    await expect(headings.first()).toHaveText(/^(Today|Yesterday)$/);
    const labels = await headings.allTextContents();
    expect(labels.length).toBeGreaterThanOrEqual(3);
    expect(new Set(labels).size).toBe(labels.length);
    expect(labels[labels.length - 1]).toMatch(/^[A-Z][a-z]+ \d{1,2}, \d{4}$|^[A-Z][a-z]+day, [A-Z][a-z]+ \d{1,2}$/);
    // Every notice is still listed once, each list named for its day.
    await expect(page.getByRole("list", { name: /^Notices, / }).locator(":scope > li > button")).toHaveCount(5);
    await expect(page.getByRole("list", { name: `Notices, ${labels[0]}` })).toBeVisible();
    await accessible(page);
    await page.screenshot({ path: `test-results/trace168-notice-days-${size.width}.png` });
  });
}
