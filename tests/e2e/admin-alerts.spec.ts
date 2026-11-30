// Phase 7 O2 (TRACE-162): synthetic browser evidence for /admin/alerts (DEC-2026-071, DEC-2026-072).
// The four O2 functions are served per test from synthetic values shaped like the database's output,
// and every call is recorded; any other origin is aborted, so nothing leaves the machine. Covers: no
// acknowledgement or check on load, refresh, filtering or paging; acknowledgement success, pending,
// unknown outcome then reload and a same-key retry, "no longer shown"; at-check webhook values; the
// webhook check result; non-recipient and unset-recipient states with no count, badge or check
// control; the sidebar badge for the recipient only; empty and error states; keyboard focus after
// acknowledgement; accessibility at 320 and 1440 px. The database contract is SQL 137.
import { test, expect, type Page, type Route } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

import { syntheticSession } from "../fixtures/browser-session";

const wcag = ["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"];
const T = "2026-11-29T15:00:00+00:00";
const REQUEST = "00000000-0000-4000-8000-0000000000c1";
const TICKET = "00000000-0000-4000-8000-0000000000d1";
const O2_FUNCTIONS = ["admin_operations_alert_status", "admin_operations_alerts", "admin_acknowledge_operations_alert", "admin_check_webhook_alerts"];

type Answer = { status?: number; json?: unknown; abort?: boolean; hold?: Promise<void> };
type Handler = (body: Record<string, unknown>, store: Store) => Answer | Promise<Answer>;
class Store {
  calls: { fn: string; body: Record<string, unknown> }[] = [];
  handlers: Record<string, Handler> = {};
  of(fn: string) { return this.calls.filter((c) => c.fn === fn); }
  writes() { return this.calls.filter((c) => ["admin_acknowledge_operations_alert", "admin_check_webhook_alerts"].includes(c.fn)); }
}

const sla = (id: number, extra: Record<string, unknown> = {}) => ({ id, rule: "T-5", source: "sla_observation", queue: "fulfillment", kind: "confirmation_overdue",
  subject_ref: REQUEST, subject_kind: null, request_id: REQUEST, due_at: "2026-11-29T12:00:00+00:00", generation: 1, created_at: T,
  expires_at: "2027-02-27T15:00:00+00:00", acknowledgement: null, at_check: null, ...extra });
const ticket = (id: number, extra: Record<string, unknown> = {}) => sla(id, { rule: "T-8", queue: "support", kind: "first_reply_overdue", subject_ref: TICKET,
  subject_kind: "dispute", request_id: null, ...extra });
const webhook = (id: number, extra: Record<string, unknown> = {}) => ({ id, rule: "WH-DEAD-LETTER", source: "webhook_check", queue: "finance", kind: "webhook_dead_letter",
  subject_ref: "evt_synthetic_dead", subject_kind: null, request_id: null, due_at: null, generation: 2, created_at: T, expires_at: "2027-02-27T15:00:00+00:00",
  acknowledgement: null, at_check: { event_type: "checkout_expired", status: "dead_letter", attempt_count: 5, received_at: "2026-11-29T14:00:00+00:00", checked_at: T }, ...extra });
const RECIPIENT = { recipient_configured: true, is_recipient: true, open_count: 3 };
const ack = (id: number, extra: Record<string, unknown> = {}) => ({ alert_id: id, state: "acknowledged", acknowledged_at: "2026-11-29T15:05:00+00:00", by_you: true,
  replayed: false, already_acknowledged: false, ...extra });

function defaults(store: Store) {
  let open = 3;
  store.handlers = {
    admin_operations_alert_status: () => ({ json: { ...RECIPIENT, open_count: open } }),
    admin_operations_alerts: (body) => ({ json: { checked_at: T, items: body.p_before_id ? [sla(1)] : [webhook(4), ticket(3), sla(2)], next_before_id: body.p_before_id ? null : 2 } }),
    admin_acknowledge_operations_alert: (body) => { open = Math.max(0, open - 1); return { json: ack(body.p_alert_id as number) }; },
    admin_check_webhook_alerts: () => ({ json: { evaluated_at: T, listed: 3, created: 1, already_alerted: 2, over_limit: 0, excluded: 1 } }),
  };
}

async function open(page: Page, configure: (store: Store) => void = () => undefined, options: { width?: number; path?: string } = {}) {
  const store = new Store();
  defaults(store);
  configure(store);
  await page.route(/\/rest\/v1\/rpc\/admin_(operations_alert|acknowledge_operations_alert|check_webhook_alerts)/, async (route: Route) => {
    const fn = new URL(route.request().url()).pathname.split("/").pop() as string;
    const body = (route.request().postDataJSON() ?? {}) as Record<string, unknown>;
    store.calls.push({ fn, body });
    const answer = await store.handlers[fn](body, store);
    if (answer.hold) await answer.hold;
    if (answer.abort) return route.abort("failed");
    return route.fulfill({ status: answer.status ?? 200, json: answer.json });
  });
  await syntheticSession(page.context(), "admin");
  await page.addInitScript(() => localStorage.setItem("theme", "light"));
  await page.setViewportSize({ width: options.width ?? 1440, height: 900 });
  await page.goto(options.path ?? "/admin/alerts");
  return store;
}

const list = (page: Page) => page.getByRole("list", { name: "Alert list", exact: true });
const rows = (page: Page) => list(page).getByTestId("alert-row");
const ready = async (page: Page) => {
  await expect(page.getByRole("heading", { level: 1, name: "Alerts" })).toBeVisible();
  await expect(list(page)).toBeVisible();
};
async function accessible(page: Page) {
  expect((await new AxeBuilder({ page }).withTags(wcag).analyze()).violations).toEqual([]);
  expect(await page.locator("main").evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
}
const nav = (page: Page) => page.getByRole("navigation", { name: "admin navigation" });

test.beforeEach(async ({ page }) => {
  await page.route("**/*", (route) => ["http://127.0.0.1:3103", "http://127.0.0.1:55831"].includes(new URL(route.request().url()).origin) ? route.continue() : route.abort());
});

for (const width of [1440, 320]) {
  test(`the recipient's list: content, at-check values, and no write on load, refresh, filter or paging (${width}px)`, async ({ page }) => {
    test.slow();
    const store = await open(page, undefined, { width });
    await ready(page);
    await expect(page.getByTestId("open-count")).toHaveText("3 open alerts");
    const facts = page.getByRole("region", { name: "How alerts work" });
    await expect(facts).toContainText("Alerts are addressed to the project owner only.");
    await expect(facts).toContainText("It doesn’t resolve anything");
    await expect(facts).toContainText("hidden and can’t be acknowledged (logical expiry), but it is not deleted");
    await expect(facts).toContainText("it can only alert again after its observation is purged and a later scan records the item again");
    await expect(facts).toContainText("nothing checks automatically");
    await expect(rows(page)).toHaveCount(3);
    const dead = rows(page).nth(0);
    await expect(dead).toContainText("Webhook dead letter");
    await expect(dead).toContainText("Stripe event evt_synthetic_dead");
    await expect(dead).toContainText("Alerted again after an earlier alert for the same item expired (alert 2).");
    const atCheck = dead.getByTestId("at-check");
    await expect(atCheck).toContainText("At check time");
    await expect(atCheck).toContainText("Event type: checkout_expired");
    await expect(atCheck).toContainText("Status: Dead letter");
    await expect(atCheck).toContainText("Attempts: 5");
    await expect(atCheck).toContainText("Values are as at the check, not current.");
    await expect(dead.getByRole("link", { name: "Open Finance reconciliation (money authority required)" })).toHaveAttribute("href", "/admin/finance");
    await expect(rows(page).nth(1)).toContainText("Dispute " + TICKET);
    await expect(rows(page).nth(1).getByRole("link", { name: "Open Support tickets" })).toHaveAttribute("href", "/admin/tickets");
    await expect(rows(page).nth(2).getByRole("link", { name: "Open the service request" })).toHaveAttribute("href", `/admin/requests?request=${REQUEST}`);
    await expect(rows(page).nth(2)).toContainText("(then hidden, not deleted)");
    await expect(rows(page).nth(2).getByTestId("at-check")).toHaveCount(0);
    await expect(page.getByText("No webhook check has been run on this page. Opening or refreshing it never runs one.")).toBeVisible();
    await accessible(page);

    await page.getByRole("button", { name: "Refresh" }).click();
    await expect.poll(() => store.of("admin_operations_alerts").length).toBe(2);
    await page.getByRole("combobox", { name: "Show" }).selectOption("all");
    await expect.poll(() => store.of("admin_operations_alerts").at(-1)?.body).toEqual({ p_state: "all", p_before_id: null, p_limit: 50 });
    await page.getByRole("button", { name: "Load older alerts" }).click();
    await expect(rows(page)).toHaveCount(4);
    await expect(page.getByText("You’ve reached the oldest alert still shown.")).toBeVisible();
    await page.reload();
    await ready(page);
    expect(store.writes()).toEqual([]);
  });
}

test("acknowledgement: pending, success, keyboard focus, badge update", async ({ page }) => {
  let release!: () => void;
  const held = new Promise<void>((resolve) => { release = resolve; });
  const store = await open(page, (s) => {
    const base = s.handlers.admin_acknowledge_operations_alert;
    s.handlers.admin_acknowledge_operations_alert = async (body, st) => ({ ...(await base(body, st)), hold: held });
  });
  await ready(page);
  await expect(nav(page).getByRole("link", { name: "Alerts (3 open)" })).toBeVisible();
  const row = rows(page).nth(2);
  await row.getByRole("button", { name: "Acknowledge" }).focus();
  await page.keyboard.press("Enter");
  await expect(row.getByRole("button", { name: "Acknowledging…" })).toBeDisabled();
  release();
  const status = row.getByTestId("ack-status");
  await expect(status).toHaveText("Acknowledged. The item itself is unchanged and stays in its queue.");
  await expect(status).toBeFocused();
  await expect(row).toContainText("Acknowledged by you");
  await expect(row.getByRole("button", { name: /Acknowledg/ })).toHaveCount(0);
  await expect(page.getByTestId("open-count")).toHaveText("2 open alerts");
  await expect(nav(page).getByRole("link", { name: "Alerts (2 open)" })).toBeVisible();
  expect(store.of("admin_acknowledge_operations_alert").map((c) => c.body.p_alert_id)).toEqual([2]);
  await accessible(page);
});

test("unknown outcome: never failed or acknowledged; reload, then a retry reuses the alert's key", async ({ page }) => {
  let attempt = 0;
  const store = await open(page, (s) => {
    s.handlers.admin_acknowledge_operations_alert = (body) => (++attempt === 1 ? { abort: true } : { json: ack(body.p_alert_id as number, { replayed: true }) });
  });
  await ready(page);
  const row = rows(page).nth(1);
  await row.getByRole("button", { name: "Acknowledge" }).click();
  const status = row.getByTestId("ack-status");
  await expect(status).toContainText("We couldn’t confirm the acknowledgement");
  await expect(status).toContainText("It may have been recorded.");
  await expect(status).toBeFocused();
  await expect(row).toContainText("Open");
  await status.getByRole("button", { name: "Reload alerts" }).click();
  await expect.poll(() => store.of("admin_operations_alerts").length).toBe(2);
  await row.getByRole("button", { name: "Try acknowledging again" }).click();
  await expect(status).toHaveText("Your earlier acknowledgement was recorded. Nothing new was recorded.");
  const keys = store.of("admin_acknowledge_operations_alert").map((c) => c.body);
  expect(keys).toHaveLength(2);
  expect(keys[0].p_ack_key).toBe(keys[1].p_ack_key);
  expect(keys[0].p_alert_id).toBe(3);
  // Another alert gets its own key.
  await rows(page).nth(2).getByRole("button", { name: "Acknowledge" }).click();
  await expect.poll(() => store.of("admin_acknowledge_operations_alert").length).toBe(3);
  expect(store.of("admin_acknowledge_operations_alert")[2].body.p_ack_key).not.toBe(keys[0].p_ack_key);
});

test("a retry of an alert that expired meanwhile: no longer shown, nothing recorded", async ({ page }) => {
  let attempt = 0;
  await open(page, (s) => {
    s.handlers.admin_acknowledge_operations_alert = () => (++attempt === 1 ? { status: 504, json: { message: "Gateway timeout" } }
      : { status: 404, json: { code: "P0002", message: "No such alert is shown" } });
  });
  await ready(page);
  const row = rows(page).nth(0);
  await row.getByRole("button", { name: "Acknowledge" }).click();
  await expect(row.getByTestId("ack-status")).toContainText("We couldn’t confirm the acknowledgement");
  await row.getByRole("button", { name: "Try acknowledging again" }).click();
  const status = row.getByTestId("ack-status");
  await expect(status).toContainText("This alert is no longer shown (it expired or doesn’t exist), so this retry recorded nothing.");
  await expect(status).toContainText("Your earlier attempt may still have been recorded before then.");
  await expect(status).not.toContainText("Nothing was recorded");
  await expect(status).toBeFocused();
  await expect(row.getByRole("button", { name: /Acknowledg/ })).toHaveCount(0);
});

test("an alert that is no longer shown on the first attempt: nothing was recorded", async ({ page }) => {
  await open(page, (s) => { s.handlers.admin_acknowledge_operations_alert = () => ({ status: 404, json: { code: "P0002", message: "No such alert is shown" } }); });
  await ready(page);
  const row = rows(page).nth(0);
  await row.getByRole("button", { name: "Acknowledge" }).click();
  await expect(row.getByTestId("ack-status")).toHaveText("This alert is no longer shown (it expired or doesn’t exist). Nothing was recorded. Reload to see the current list.");
});

// The server's open count, as a test-controlled number, behind the status read.
function serverCount(store: Store, start = 3) {
  const server = { open: start, failStatus: false, holdNext: null as Promise<void> | null };
  store.handlers.admin_operations_alert_status = () => {
    if (server.failStatus) return { status: 500, json: { message: "Synthetic outage" } };
    const hold = server.holdNext ?? undefined;
    server.holdNext = null;
    return { json: { ...RECIPIENT, open_count: server.open }, hold };   // the count as at the read, even if answered later
  };
  return server;
}

test("a committed acknowledgement whose answer was lost: the replayed retry shows the server's count", async ({ page }) => {
  let server!: ReturnType<typeof serverCount>;
  let attempt = 0;
  await open(page, (s) => {
    server = serverCount(s);
    s.handlers.admin_acknowledge_operations_alert = (body) => {
      if (++attempt === 1) { server.open -= 1; return { abort: true }; }       // committed; the answer is lost
      return { json: ack(body.p_alert_id as number, { replayed: true }) };
    };
  });
  await ready(page);
  await expect(page.getByTestId("open-count")).toHaveText("3 open alerts");
  const row = rows(page).nth(1);
  await row.getByRole("button", { name: "Acknowledge" }).click();
  await expect(row.getByTestId("ack-status")).toContainText("We couldn’t confirm the acknowledgement");
  await expect(page.getByTestId("open-count")).toHaveText("3 open alerts");        // unknown: nothing is assumed
  await row.getByRole("button", { name: "Try acknowledging again" }).focus();
  await page.keyboard.press("Enter");
  const status = row.getByTestId("ack-status");
  await expect(status).toHaveText("Your earlier acknowledgement was recorded. Nothing new was recorded.");
  await expect(page.getByTestId("open-count")).toHaveText("2 open alerts");
  await expect(nav(page).getByRole("link", { name: "Alerts (2 open)" })).toBeVisible();
  await expect(status).toBeFocused();                                               // the count read moved nothing
  await expect(row).toContainText("Acknowledged by you");
  await expect(page.getByTestId("open-count-stale")).toHaveCount(0);
  await accessible(page);
});

test("an alert another tab acknowledged: the row says so and the count is the server's", async ({ page }) => {
  let server!: ReturnType<typeof serverCount>;
  await open(page, (s) => {
    server = serverCount(s);
    s.handlers.admin_acknowledge_operations_alert = (body) => ({ json: ack(body.p_alert_id as number, { by_you: false, already_acknowledged: true }) });
  });
  await ready(page);
  server.open = 2;                                                                  // the other tab's acknowledgement
  const row = rows(page).nth(0);
  await row.getByRole("button", { name: "Acknowledge" }).click();
  await expect(row.getByTestId("ack-status")).toHaveText("This alert was already acknowledged. Nothing new was recorded.");
  await expect(row).toContainText("Acknowledged by another account");
  await expect(page.getByTestId("open-count")).toHaveText("2 open alerts");
  await expect(row.getByTestId("ack-status")).toBeFocused();
});

test("a status read issued before the acknowledgement and answered after it never replaces the newer count", async ({ page }) => {
  let server!: ReturnType<typeof serverCount>;
  await open(page, (s) => {
    server = serverCount(s);
    s.handlers.admin_acknowledge_operations_alert = (body) => { server.open -= 1; return { json: ack(body.p_alert_id as number) }; };
  });
  await ready(page);
  let release!: () => void;
  server.holdNext = new Promise<void>((resolve) => { release = resolve; });
  await page.getByRole("button", { name: "Refresh" }).click();                     // reads 3, held
  const row = rows(page).nth(2);
  await row.getByRole("button", { name: "Acknowledge" }).click();
  await expect(row.getByTestId("ack-status")).toHaveText("Acknowledged. The item itself is unchanged and stays in its queue.");
  await expect(page.getByTestId("open-count")).toHaveText("2 open alerts");
  const late = page.waitForResponse((response) => response.url().includes("/rpc/admin_operations_alert_status"));
  release();
  expect(await (await late).json()).toMatchObject({ open_count: 3 });              // the older read answered last
  await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  await expect(page.getByTestId("open-count")).toHaveText("2 open alerts");
});

test("a failed count read after an acknowledgement: the outcome and focus stay, and the count is marked out of date", async ({ page }) => {
  let server!: ReturnType<typeof serverCount>;
  await open(page, (s) => {
    server = serverCount(s);
    s.handlers.admin_acknowledge_operations_alert = (body) => { server.open -= 1; server.failStatus = true; return { json: ack(body.p_alert_id as number) }; };
  });
  await ready(page);
  const row = rows(page).nth(2);
  await row.getByRole("button", { name: "Acknowledge" }).click();
  const status = row.getByTestId("ack-status");
  await expect(status).toHaveText("Acknowledged. The item itself is unchanged and stays in its queue.");
  await expect(page.getByTestId("open-count-stale")).toHaveText("The count couldn’t be read again after the acknowledgement, so it may be out of date. Refresh to update it.");
  await expect(page.getByTestId("open-count")).toHaveText("3 open alerts");
  await expect(status).toBeFocused();
  await expect(rows(page)).toHaveCount(3);
  await accessible(page);
  server.failStatus = false;
  await page.getByRole("button", { name: "Refresh" }).click();
  await expect(page.getByTestId("open-count")).toHaveText("2 open alerts");
  await expect(page.getByTestId("open-count-stale")).toHaveCount(0);
});

test("the webhook check runs only when pressed, shows its counts and reloads the list", async ({ page }) => {
  const store = await open(page);
  await ready(page);
  expect(store.of("admin_check_webhook_alerts")).toHaveLength(0);
  await page.getByRole("button", { name: "Check webhook failures" }).click();
  const status = page.getByTestId("check-status");
  await expect(status).toContainText("Webhook check complete");
  await expect(status).toContainText("3 failing events found, 1 new alert, 2 already alerted, 1 reviewed exclusion not alerted.");
  await expect(status).toBeFocused();
  expect(store.of("admin_check_webhook_alerts").map((c) => c.body)).toEqual([{ p_limit: 200 }]);
  await expect.poll(() => store.of("admin_operations_alerts").length).toBe(2);
  await expect(status).toContainText("The list below was reloaded after the check.");
  await expect(status).toBeFocused();
  await accessible(page);
});

test("a webhook check with a lost answer is not called failed; the list is the record once it is reloaded", async ({ page }) => {
  let release!: () => void;
  const held = new Promise<void>((resolve) => { release = resolve; });
  const store = await open(page, (s) => { s.handlers.admin_check_webhook_alerts = () => ({ abort: true }); });
  await ready(page);
  const base = store.handlers.admin_operations_alerts;
  store.handlers.admin_operations_alerts = async (body, st) => ({ ...(await base(body, st)), hold: held });
  await page.getByRole("button", { name: "Check webhook failures" }).click();
  const status = page.getByTestId("check-status");
  await expect(status).toContainText("We couldn’t confirm the webhook check");
  await expect(status).toContainText("never duplicates an alert");
  await expect(status).toContainText("Reloading the list to see what was recorded…");
  await expect(status).not.toContainText("was reloaded");
  release();
  await expect(status).toContainText("The list below was reloaded after the check; it is the record.");
  await expect(status).toBeFocused();
});

test("a webhook check whose list reload fails never says the list was reloaded", async ({ page }) => {
  const store = await open(page, (s) => { s.handlers.admin_check_webhook_alerts = () => ({ abort: true }); });
  await ready(page);
  store.handlers.admin_operations_alerts = () => ({ status: 500, json: { message: "Synthetic outage" } });
  await page.getByRole("button", { name: "Check webhook failures" }).click();
  const status = page.getByTestId("check-status");
  await expect(status).toContainText("The list couldn’t be reloaded after the check, so what the check recorded isn’t shown. Try loading it again.");
  await expect(status).not.toContainText("was reloaded");
  await expect(page.getByRole("heading", { name: "Alerts couldn’t be loaded" })).toBeVisible();
  await accessible(page);
  store.handlers.admin_operations_alerts = () => ({ json: { checked_at: T, items: [webhook(4)], next_before_id: null } });
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(status).toContainText("The list below was reloaded after the check; it is the record.");
});

for (const width of [1440, 320]) {
  test(`another admin: no content, count, badge or check control, and no list call (${width}px)`, async ({ page }) => {
    const store = await open(page, (s) => { s.handlers.admin_operations_alert_status = () => ({ json: { recipient_configured: true, is_recipient: false } }); }, { width });
    await expect(page.getByRole("heading", { name: "Alerts are addressed to the project owner" })).toBeVisible();
    await expect(page.getByText("alert content, counts and the webhook check aren’t available here")).toBeVisible();
    await expect(page.getByRole("button", { name: "Check webhook failures" })).toHaveCount(0);
    await expect(page.getByTestId("open-count")).toHaveCount(0);
    await expect(page.getByTestId("alerts-badge")).toHaveCount(0);
    expect(store.of("admin_operations_alerts")).toHaveLength(0);
    expect(store.writes()).toEqual([]);
    await accessible(page);
  });
}

test("no recipient set: a message for every admin, nothing else", async ({ page }) => {
  const store = await open(page, (s) => { s.handlers.admin_operations_alert_status = () => ({ json: { recipient_configured: false, is_recipient: false } }); });
  await expect(page.getByRole("heading", { name: "No alert recipient is set" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Check webhook failures" })).toHaveCount(0);
  expect(store.of("admin_operations_alerts")).toHaveLength(0);
  await accessible(page);
});

test("a status answer with a count for a non-recipient is unreadable, not shown", async ({ page }) => {
  await open(page, (s) => { s.handlers.admin_operations_alert_status = () => ({ json: { recipient_configured: true, is_recipient: false, open_count: 4 } }); });
  await expect(page.getByRole("heading", { name: "The alert status couldn’t be loaded" })).toBeVisible();
  await expect(page.getByTestId("alerts-badge")).toHaveCount(0);
});

test("empty, list error with retry, and status error with retry", async ({ page }) => {
  let lists = 0;
  const store = await open(page, (s) => {
    s.handlers.admin_operations_alerts = () => (++lists === 1 ? { status: 500, json: { message: "Synthetic outage" } } : { json: { checked_at: T, items: [], next_before_id: null } });
  });
  await expect(page.getByRole("heading", { name: "Alerts couldn’t be loaded" })).toBeVisible();
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByRole("heading", { name: "No open alerts" })).toBeVisible();
  await accessible(page);

  // Every status read fails (the page's and the sidebar's) until Try again is pressed.
  let failing = true;
  store.handlers.admin_operations_alert_status = () => (failing ? { abort: true } : { json: RECIPIENT });
  await page.reload();
  await expect(page.getByRole("heading", { name: "The alert status couldn’t be loaded" })).toBeVisible();
  await expect(page.getByTestId("alerts-badge")).toHaveCount(0);
  failing = false;
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByTestId("open-count")).toHaveText("3 open alerts");
});

test("the sidebar entry: count for the recipient only, current page marked, on other admin pages too", async ({ page }) => {
  await open(page, undefined, { path: "/admin/sla-observations" });
  await expect(nav(page).getByRole("link", { name: "Alerts (3 open)" })).toHaveAttribute("href", "/admin/alerts");
  await nav(page).getByRole("link", { name: "Alerts (3 open)" }).click();
  await expect(nav(page).getByRole("link", { name: /^Alerts/ })).toHaveAttribute("aria-current", "page");
  await ready(page);
});

test("a homeowner is sent home by the server proxy and never calls an O2 function", async ({ page }) => {
  const calls: string[] = [];
  await page.route(/\/rest\/v1\/rpc\//, (route) => {
    const fn = new URL(route.request().url()).pathname.split("/").pop() as string;
    calls.push(fn);
    return route.fallback();
  });
  await syntheticSession(page.context(), "homeowner");
  await page.goto("/admin/alerts");
  await expect(page).toHaveURL("http://127.0.0.1:3103/");
  await expect(page.getByRole("heading", { level: 1, name: "Alerts" })).toHaveCount(0);
  await page.waitForTimeout(500);
  expect(calls.filter((fn) => O2_FUNCTIONS.includes(fn))).toEqual([]);
});
