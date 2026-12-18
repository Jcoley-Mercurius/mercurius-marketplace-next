import { test, expect, type Page, type Request, type Route, type WebSocketRoute } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

import { syntheticSession } from "../fixtures/browser-session";

// Phase 7 C1 / TRACE-162 (scope-freeze proposal TV-2; notification contract NM-1 gap G2-04): synthetic
// browser acceptance for the homeowner notification bell and /notifications page, against the current
// UI. `notifications` is served from an in-memory store. It is stricter than the database: a read
// without a user_id filter would also return other accounts' rows, so only the client's own filter keeps
// them off the page; updates touch only the homeowner's own rows (the own-row UPDATE policy). The
// producers behind these rows are SQL 135. The launch renders light mode only (DEC-2026-026), so both
// widths are light.
//
// Phase 7 C2b (DEC-2026-076 row 6): the page shows controlled copy for each recognized event
// (src/lib/homeownerNotificationPresentation.ts) and never the stored title or body. Because stored text
// no longer renders, another account's row would show as an extra row, not as its "FOREIGN" title: the
// row counts are the isolation check.
const tags = ["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"];
const HOMEOWNER = "00000000-0000-4000-8000-000000000001";
const OTHER_HOMEOWNER = "00000000-0000-4000-8000-000000000097";
const VENDOR = "00000000-0000-4000-8000-000000000004";
const REQUEST = "00000000-0000-4000-8000-000000000010";
const cors = { "access-control-allow-origin": "http://127.0.0.1:3103", "access-control-expose-headers": "content-range", "access-control-allow-headers": "*", "access-control-allow-methods": "GET, HEAD, PATCH, OPTIONS" };

type Row = {
  id: string; user_id: string; type: string; severity: string; title: string; body: string | null;
  link: string | null; related_request_id: string | null; read_at: string | null; created_at: string;
};

const rowId = (n: number) => `00000000-0000-4000-9000-${String(n).padStart(12, "0")}`;
const at = (minutesAgo: number) => new Date(Date.now() - minutesAgo * 60_000).toISOString();
const row = (n: number, extra: Partial<Row> = {}): Row => ({
  id: rowId(n), user_id: HOMEOWNER, type: "job_status", severity: "info", title: "Your pro has started work",
  body: "Work on your Lawn Mowing job is now in progress.", link: "/dashboard", related_request_id: REQUEST,
  read_at: "2026-11-10T16:00:00.000000+00:00", created_at: at(n * 10), ...extra,
});
const unread = { read_at: null };

class Store {
  rows: Row[];
  requests: Array<{ method: string; url: URL; body: unknown }> = [];
  failGets: number[] = [];
  failPatches = 0;
  hold: Promise<void> | null = null;
  gets = 0;
  constructor(rows: Row[]) { this.rows = rows; }
  filter(url: URL, rows = this.rows) {
    const p = url.searchParams;
    const user = p.get("user_id");
    if (user) rows = rows.filter((r) => `eq.${r.user_id}` === user);
    const id = p.get("id");
    if (id?.startsWith("eq.")) rows = rows.filter((r) => r.id === id.slice(3));
    if (p.get("read_at") === "is.null") rows = rows.filter((r) => r.read_at === null);
    return [...rows].sort((a, b) => (a.created_at < b.created_at ? 1 : a.created_at > b.created_at ? -1 : a.id < b.id ? 1 : -1));
  }
  async handle(route: Route, request: Request) {
    const method = request.method();
    if (method === "OPTIONS") return route.fulfill({ status: 204, headers: cors });
    const url = new URL(request.url());
    const body = method === "PATCH" ? request.postDataJSON() : null;
    this.requests.push({ method, url, body });
    if (method === "GET") {
      this.gets += 1;
      if (this.hold) await this.hold;
      // 500, not 503: postgrest-js retries GET on 503/520, which would hide the failure.
      if (this.failGets.includes(this.gets)) return route.fulfill({ status: 500, headers: cors, json: { message: "Synthetic outage" } });
      const limit = Number(url.searchParams.get("limit") ?? 1000);
      return route.fulfill({ status: 200, headers: cors, json: this.filter(url).slice(0, limit) });
    }
    if (method === "PATCH") {
      if (this.failPatches > 0) {
        this.failPatches -= 1;
        return route.fulfill({ status: 500, headers: cors, json: { message: "Synthetic update outage" } });
      }
      // Like the own-row UPDATE policy: a homeowner can change only their own rows.
      const targets = this.filter(url, this.rows.filter((r) => r.user_id === HOMEOWNER));
      for (const target of targets) target.read_at = (body as { read_at: string }).read_at;
      return route.fulfill({ status: 204, headers: cors });
    }
    return route.fulfill({ status: 405, headers: cors, json: {} });
  }
  gets_() { return this.requests.filter((r) => r.method === "GET"); }
  patches() { return this.requests.filter((r) => r.method === "PATCH"); }
}

type Socket = { ws: WebSocketRoute | null; topic: string | null; config: Record<string, unknown>[] };
async function realtime(page: Page, mode: "live" | "unavailable"): Promise<Socket> {
  const socket: Socket = { ws: null, topic: null, config: [] };
  await page.routeWebSocket(/\/realtime\/v1\/websocket/, (ws) => {
    if (mode === "unavailable") { void ws.close({ code: 1011, reason: "Synthetic outage" }); return; }
    socket.ws = ws;
    ws.onMessage((message) => {
      const [joinRef, ref, topic, event, payload] = JSON.parse(String(message));
      if (event === "phx_join") {
        socket.topic = topic;
        socket.config = payload?.config?.postgres_changes ?? [];
        const changes = socket.config.map((c, i) => ({ ...c, id: i + 1 }));
        ws.send(JSON.stringify([joinRef, ref, topic, "phx_reply", { status: "ok", response: { postgres_changes: changes } }]));
      } else if (event === "heartbeat") {
        ws.send(JSON.stringify([null, ref, "phoenix", "phx_reply", { status: "ok", response: {} }]));
      } else if (ref) {
        ws.send(JSON.stringify([joinRef, ref, topic, "phx_reply", { status: "ok", response: {} }]));
      }
    });
  });
  return socket;
}
function push(socket: Socket, type: "INSERT" | "UPDATE" | "DELETE", record: Row) {
  socket.ws!.send(JSON.stringify([null, null, socket.topic, "postgres_changes", {
    data: {
      type, schema: "public", table: "notifications", commit_timestamp: new Date().toISOString(), columns: [],
      record: type === "DELETE" ? {} : record, old_record: type === "INSERT" ? undefined : { id: record.id }, errors: null,
    }, ids: [1],
  }]));
}

const allowLocal = (page: Page) => page.route("**/*", (route) => {
  const origin = new URL(route.request().url()).origin;
  return ["http://127.0.0.1:3103", "http://127.0.0.1:55831"].includes(origin) ? route.continue() : route.abort();
});

async function prepare(page: Page, store: Store, { width = 1440, live = "live" as "live" | "unavailable" } = {}) {
  await allowLocal(page);
  await page.route("**/rest/v1/notifications**", (route, request) => store.handle(route, request));
  const socket = await realtime(page, live);
  await syntheticSession(page.context(), "homeowner");
  await page.setViewportSize({ width, height: 900 });
  return socket;
}
async function openPage(page: Page, store: Store, options: { width?: number; live?: "live" | "unavailable" } = {}) {
  const socket = await prepare(page, store, options);
  await page.goto("/notifications");
  return socket;
}

const main = (page: Page) => page.locator("#main-content");
const heading = (page: Page) => page.getByRole("heading", { level: 1, name: "Notifications" });
const rows = (page: Page) => main(page).locator(".divide-y > button");
const rowFor = (page: Page, title: string) => rows(page).filter({ hasText: title });
const unreadDots = (page: Page) => rows(page).locator("span.rounded-full.bg-accent");
const summary = (page: Page) => heading(page).locator("xpath=following-sibling::p[1]");
const markAll = (page: Page) => page.getByRole("button", { name: "Mark all as read" });
// A row's request destination, /dashboard?job=<request>, is transient: once its live data loads, the
// dashboard opens that job and removes ?job= with history.replaceState (dashboard/page.tsx). Arm this
// before the click so the navigation is recorded however soon the dashboard consumes it; asserting the
// address afterwards races that load (CI run 46790351759).
const jobDestination = (page: Page) =>
  page.waitForURL((url) => url.pathname === "/dashboard" && url.search === `?job=${REQUEST}`);
// The bell that is displayed at this width (the header renders a desktop and a mobile copy).
const bell = (page: Page) => page.locator("header a[href='/notifications']").locator("visible=true");

// The relative time under each row (NotificationItem) is 12 px text-muted-foreground/80: axe measures
// 3.16:1 on an unread row and 3.36:1 on a read row, below WCAG 2 AA 4.5:1. Characterization (defect D-1 in
// the C1 record, reported, not repaired): that one violation is separated and must be present wherever rows
// render; any other violation fails.
const TIMESTAMP = 'class="mt-2 block text-xs text-muted-foreground/80"';
async function accessible(page: Page, { scope = "#main-content", timestampContrast = false } = {}) {
  const { violations } = await new AxeBuilder({ page }).include(scope).withTags(tags).analyze();
  const known = violations.filter((v) => v.id === "color-contrast" && v.nodes.every((n) => n.html.includes(TIMESTAMP)));
  expect(violations.filter((v) => !known.includes(v))).toEqual([]);
  expect(known.length > 0).toBe(timestampContrast);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1)).toBe(true);
}

test.afterEach(async ({ page }) => page.unrouteAll({ behavior: "ignoreErrors" }));

// Rows shaped like the producers' (SQL 135), newest first: 3 unread. Another homeowner's rows and a
// vendor's are served to any unfiltered read.
// What each seeded row shows, newest first (C2b controlled copy).
const SHOWN = [
  ["Dispute update recorded", "Mercurius recorded an update to your dispute. Open your dashboard for its current status and any notes."],
  ["Service update recorded", "An update was recorded for one of your services. Open your dashboard for its current details and the reason given."],
  ["Support reply", "Mercurius replied to one of your support requests. Open Support to read it."],
  ["Price quote expired", "A price quote's approval window ended. This does not cancel the service. Open your dashboard for its current status."],
  ["Support update", "An update was recorded for one of your support requests. Open Support for current details."],
  ["Account update recorded", "An update was recorded for your account. Open your dashboard for current details."],
] as const;
// Stored text from the seeded rows; none of it may appear.
const STORED = ["Synthetic", "crew unavailable", "MS-000123", "Mercurius replied on", "Dispute updated", "24-hour approval window",
  "<img", "Legacy markup", "Job complete", "Your pro has started work", "Lawn Mowing"];

function seeded() {
  return new Store([
    row(1, { ...unread, type: "dispute", title: "Dispute updated", body: "Synthetic: asked the provider for photos" }),
    row(2, { ...unread, title: "Service update", body: "reschedule request: Synthetic: crew unavailable", link: "/notifications" }),
    row(3, { ...unread, type: "support", title: "Mercurius replied on MS-000123", body: "Synthetic gate access", link: "/support", related_request_id: null }),
    row(4, { severity: "warning", title: "Price quote expired", body: "The 24-hour approval window ended. Contact Mercurius for a new quote. This does not cancel the service." }),
    // A title no producer writes, under a known type: that type's generic copy.
    row(5, { type: "support", title: "<img src=x onerror=alert(1)>", body: "<b>Legacy markup</b>", link: "https://evil.example/phish", related_request_id: null }),
    row(6, { type: "legacy", title: "Job complete", body: null, link: null }),
    row(100, { user_id: OTHER_HOMEOWNER, ...unread, title: "FOREIGN other homeowner row" }),
    row(101, { user_id: VENDOR, ...unread, title: "FOREIGN vendor row", link: "/vendor/jobs" }),
  ]);
}

// ----- /notifications ------------------------------------------------------------------------------

for (const width of [320, 1440]) {
  test(`notifications page ${width}px: own rows only, controlled copy only, unread summary, keyboard order and accessibility`, async ({ page }) => {
    test.slow(); // several axe passes
    const store = seeded();
    await openPage(page, store, { width });
    await expect(heading(page)).toBeVisible();
    await expect(rows(page)).toHaveCount(6);
    await expect(summary(page)).toHaveText("3 unread updates");
    await expect(unreadDots(page)).toHaveCount(3);
    await expect(main(page)).not.toContainText("FOREIGN");

    // The page asks for its own rows, newest first, up to 100.
    const read = store.gets_()[0].url.searchParams;
    expect(read.get("user_id")).toBe(`eq.${HOMEOWNER}`);
    expect(read.get("order")).toBe("created_at.desc");
    expect(read.get("limit")).toBe("100");
    expect(read.get("select")).toBe("id,type,severity,title,body,link,related_request_id,read_at,created_at");

    // C2b: each row shows its event's controlled title and description; no stored title or body appears,
    // as text or as markup.
    for (const [i, [title, description]] of SHOWN.entries()) {
      await expect(rows(page).nth(i)).toContainText(title);
      await expect(rows(page).nth(i)).toContainText(description);
    }
    for (const stored of STORED) await expect(main(page)).not.toContainText(stored);
    await expect(main(page).locator("img[src='x'], b")).toHaveCount(0);
    // A row without a body or a known type shows the generic copy, never "null".
    await expect(rows(page).nth(5)).not.toContainText("null");

    // Keyboard: the mark-all control, then each row in order, is reachable with Tab and shows a focus ring.
    await markAll(page).focus();
    await expect(markAll(page)).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(rows(page).nth(0)).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(rows(page).nth(1)).toBeFocused();
    expect(await rows(page).nth(1).evaluate((el) => getComputedStyle(el).boxShadow)).not.toBe("none");

    // Characterization (reported, not repaired): unread is shown visually only. The row's accessible name
    // carries no "unread" text, so a screen-reader user cannot tell read from unread rows.
    const unreadName = await rows(page).nth(0).evaluate((el) => el.textContent ?? "");
    expect(unreadName.toLowerCase()).not.toContain("unread");

    await accessible(page, { timestampContrast: true });
  });
}

test("loading: the page announces loading while the read is pending, then shows the rows", async ({ page }) => {
  test.slow(); // an axe pass
  const store = seeded();
  let release!: () => void;
  store.hold = new Promise((resolve) => { release = resolve; });
  await openPage(page, store, { width: 320 });
  await expect(heading(page)).toBeVisible();
  await expect(main(page).getByText("Loading notifications", { exact: true })).toBeAttached();
  await expect(rows(page)).toHaveCount(0);
  await expect(markAll(page)).toHaveCount(0);
  await accessible(page);
  release();
  await expect(rows(page)).toHaveCount(6);
  await expect(main(page).getByText("Loading notifications", { exact: true })).toHaveCount(0);
});

test("empty: no rows, no mark-all control, the empty-state text and accessibility", async ({ page }) => {
  test.slow(); // an axe pass
  // Only other accounts' rows exist; none may count or show.
  const store = new Store([row(100, { user_id: OTHER_HOMEOWNER, ...unread, title: "FOREIGN other homeowner row" })]);
  await openPage(page, store, { width: 320 });
  await expect(main(page).getByText("No notifications yet", { exact: true })).toBeVisible();
  await expect(main(page)).toContainText("We’ll let you know here when a request, quote, schedule, or active service needs your attention.");
  await expect(summary(page)).toHaveText("Service and booking updates will appear here.");
  await expect(markAll(page)).toHaveCount(0);
  await expect(main(page)).not.toContainText("FOREIGN");
  await accessible(page);
});

test("error and retry: a failed read says so with the error, and Try again by keyboard recovers", async ({ page }) => {
  test.slow(); // an axe pass
  const store = seeded();
  store.failGets = [1];
  await openPage(page, store, { width: 1440 });
  await expect(main(page).getByRole("heading", { level: 2, name: "Notifications could not be loaded" })).toBeVisible();
  await expect(main(page)).toContainText("Synthetic outage");
  await expect(rows(page)).toHaveCount(0);
  await expect(markAll(page)).toHaveCount(0);
  await expect(summary(page)).toHaveText("Service and booking updates will appear here.");
  await accessible(page);

  const retry = main(page).getByRole("button", { name: "Try again" });
  await retry.focus();
  await page.keyboard.press("Enter");
  await expect(rows(page)).toHaveCount(6);
  await expect(summary(page)).toHaveText("3 unread updates");
  expect(store.gets).toBe(2);
});

test("mark read: opening an unread row by keyboard marks only that row, once, and goes to its destination", async ({ page }) => {
  const store = seeded();
  await openPage(page, store, { width: 1440 });
  await expect(rows(page)).toHaveCount(6);

  await rowFor(page, "Dispute update recorded").focus();
  const destination = jobDestination(page);
  await page.keyboard.press("Enter");
  await destination;
  expect(store.patches()).toHaveLength(1);
  const [patch] = store.patches();
  expect(patch.url.searchParams.get("id")).toBe(`eq.${rowId(1)}`);
  expect(patch.url.searchParams.get("user_id")).toBe(`eq.${HOMEOWNER}`);
  expect(patch.url.searchParams.get("read_at")).toBe("is.null");
  expect(Object.keys(patch.body as object)).toEqual(["read_at"]);
  expect(store.rows.filter((r) => r.read_at === null).map((r) => r.id)).toEqual([rowId(2), rowId(3), rowId(100), rowId(101)]);
});

test("mark read: links are kept only when local; unsafe links fall back to the dashboard", async ({ page }) => {
  const store = seeded();
  await openPage(page, store, { width: 320 });
  await rowFor(page, "Support reply").click();
  await expect(page).toHaveURL("/support");

  await page.goto("/notifications");
  await rowFor(page, "Support update").click();
  await expect(page).toHaveURL("/dashboard");
  // Characterization: opening an already-read row still sends one update, which matches no unread row.
  expect(store.patches().map((p) => p.url.searchParams.get("id"))).toEqual([`eq.${rowId(3)}`, `eq.${rowId(5)}`]);
});

test("C2b destination: a row whose stored link is the list itself opens its service instead", async ({ page }) => {
  const store = seeded();
  await openPage(page, store, { width: 1440 });
  await expect(rows(page)).toHaveCount(6);
  // Row 2 is stored with link "/notifications" and a request: it opens that job on the dashboard.
  const destination = jobDestination(page);
  await rowFor(page, "Service update recorded").click();
  await destination;
});

test("mark read failure: the error is reported, the list is read again, and the row still opens", async ({ page }) => {
  const store = seeded();
  store.failPatches = 1;
  await openPage(page, store, { width: 1440 });
  await expect(rows(page)).toHaveCount(6);
  const readsBefore = store.gets;
  const destination = jobDestination(page);
  await rowFor(page, "Dispute update recorded").click();
  await expect(page.getByText("Notification could not be marked as read")).toBeVisible();
  await expect(page.getByText("Synthetic update outage")).toBeVisible();
  // Characterization: the page re-reads, then navigates to the row's destination anyway.
  await expect.poll(() => store.gets).toBeGreaterThan(readsBefore);
  await destination;
  expect(store.rows.find((r) => r.id === rowId(1))!.read_at).toBeNull();
});

test("mark all: one update scoped to the homeowner's unread rows; the summary and dots clear", async ({ page }) => {
  test.slow(); // an axe pass
  const store = seeded();
  await openPage(page, store, { width: 320 });
  await expect(summary(page)).toHaveText("3 unread updates");
  await markAll(page).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByText("All notifications marked as read")).toBeVisible();
  await expect(summary(page)).toHaveText("Service and booking updates will appear here.");
  await expect(unreadDots(page)).toHaveCount(0);
  await expect(markAll(page)).toHaveCount(0);

  expect(store.patches()).toHaveLength(1);
  const params = store.patches()[0].url.searchParams;
  expect(params.get("user_id")).toBe(`eq.${HOMEOWNER}`);
  expect(params.get("read_at")).toBe("is.null");
  // Characterization: the update is not limited to the displayed rows; it marks every unread row of the
  // homeowner's, including any beyond the 100 the page shows.
  expect(params.get("id")).toBeNull();
  expect(store.rows.filter((r) => r.read_at === null).map((r) => r.id)).toEqual([rowId(100), rowId(101)]);
  // Characterization (reported, not repaired): the control disappears while focused, and focus falls
  // back to the document body.
  expect(await page.evaluate(() => document.activeElement === document.body)).toBe(true);
  await accessible(page, { timestampContrast: true });
});

test("mark all failure: the error is reported, the list is read again and stays unread", async ({ page }) => {
  const store = seeded();
  store.failPatches = 1;
  await openPage(page, store, { width: 1440 });
  await expect(summary(page)).toHaveText("3 unread updates");
  const readsBefore = store.gets;
  await markAll(page).click();
  await expect(page.getByText("Notifications could not be updated")).toBeVisible();
  await expect(page.getByText("Synthetic update outage")).toBeVisible();
  await expect.poll(() => store.gets).toBeGreaterThan(readsBefore);
  await expect(summary(page)).toHaveText("3 unread updates");
  await expect(unreadDots(page)).toHaveCount(3);
  await expect(markAll(page)).toBeVisible();
  await expect(page.getByText("All notifications marked as read")).toHaveCount(0);
});

test("live updates: the subscription names the homeowner; insert, update and delete apply in place", async ({ page }) => {
  const store = seeded();
  const socket = await openPage(page, store, { width: 1440 });
  await expect(rows(page)).toHaveCount(6);
  await expect.poll(() => socket.topic).toBe(`realtime:homeowner-notifications:${HOMEOWNER}:page`);
  expect(socket.config).toEqual([{ event: "*", schema: "public", table: "notifications", filter: `user_id=eq.${HOMEOWNER}` }]);
  await expect(main(page).getByText("Live notification updates are temporarily unavailable", { exact: false })).toHaveCount(0);

  push(socket, "INSERT", row(0, { ...unread, title: "Stop request closed", body: "Future visits were not stopped. Synthetic", created_at: at(0) }));
  await expect(rows(page).first()).toContainText("Stop request closed");
  await expect(rows(page).first()).toContainText("Mercurius closed your request to stop future visits without stopping them.");
  await expect(rows(page).first()).not.toContainText("Synthetic");
  await expect(summary(page)).toHaveText("4 unread updates");

  push(socket, "UPDATE", { ...store.rows[0], read_at: new Date().toISOString() });
  await expect(summary(page)).toHaveText("3 unread updates");

  push(socket, "DELETE", store.rows[1]);
  await expect(rowFor(page, "Service update recorded")).toHaveCount(0);
  await expect(summary(page)).toHaveText("2 unread updates");
  await expect(rows(page)).toHaveCount(6);
});

test("live updates unavailable: the page says so, keeps the loaded rows, and accessibility holds", async ({ page }) => {
  test.slow(); // an axe pass
  const store = seeded();
  await openPage(page, store, { width: 320, live: "unavailable" });
  await expect(rows(page)).toHaveCount(6);
  const notice = main(page).getByText("Live notification updates are temporarily unavailable. Refresh to check for new updates.", { exact: true });
  await expect(notice).toBeVisible();
  // Characterization (reported, not repaired): the notice is not a live region (no status or alert role),
  // and there is no in-page refresh control; the text asks the homeowner to refresh the browser.
  expect(await notice.evaluate((el) => el.closest("[role=status],[role=alert],[aria-live]"))).toBeNull();
  await expect(main(page).getByRole("button", { name: /refresh/i })).toHaveCount(0);
  await accessible(page, { timestampContrast: true });
});

test("route guard: a signed-out visitor is sent to sign in and reads no notifications", async ({ page }) => {
  const store = seeded();
  await allowLocal(page);
  await page.route("**/rest/v1/notifications**", (route, request) => store.handle(route, request));
  await page.goto("/notifications");
  await expect(page).toHaveURL(/\/login\?redirect=%2Fnotifications/);
  expect(store.requests.filter((r) => r.method !== "OPTIONS")).toHaveLength(0);
});

// ----- The header bell -----------------------------------------------------------------------------

for (const width of [320, 1440]) {
  test(`bell ${width}px: one bell per width, exact unread label, loading, keyboard to /notifications and accessibility`, async ({ page }) => {
    test.slow();
    const store = seeded();
    let release!: () => void;
    store.hold = new Promise((resolve) => { release = resolve; });
    await prepare(page, store, { width });
    await page.goto("/faq");
    await expect(bell(page)).toHaveCount(1);
    // Loading: a spinner and the plain label, no count.
    await expect(bell(page)).toHaveAccessibleName("Notifications");
    await expect(bell(page).locator(".animate-spin")).toHaveCount(1);
    release();
    await expect(bell(page)).toHaveAccessibleName("3 unread notifications");
    await expect(bell(page)).toHaveText("3");
    const read = store.gets_()[0].url.searchParams;
    expect(read.get("user_id")).toBe(`eq.${HOMEOWNER}`);
    expect(read.get("limit")).toBe("20");
    await accessible(page, { scope: "header" });

    await bell(page).focus();
    await expect(bell(page)).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL("/notifications");
    await expect(heading(page)).toBeVisible();
  });
}

test("bell: no unread is the plain label; many unread show 9+; the count covers only the newest 20 rows", async ({ page }) => {
  const none = new Store([row(1), row(2), row(100, { user_id: OTHER_HOMEOWNER, ...unread })]);
  await prepare(page, none, { width: 1440 });
  await page.goto("/faq");
  await expect(bell(page)).toHaveAccessibleName("Notifications");
  await expect(bell(page)).toHaveText("");

  await page.unrouteAll({ behavior: "ignoreErrors" });
  const many = new Store(Array.from({ length: 25 }, (_, i) => row(i + 1, unread)));
  await prepare(page, many, { width: 1440 });
  await page.goto("/faq");
  await expect(bell(page)).toHaveText("9+");
  // Characterization (reported, not repaired): 25 unread rows are labelled "20 unread notifications",
  // because the bell counts only the newest 20 it reads.
  await expect(bell(page)).toHaveAccessibleName("20 unread notifications");
});

test("bell: a failed read or unavailable live updates label it unavailable", async ({ page }) => {
  const failing = seeded();
  failing.failGets = [1];
  await prepare(page, failing, { width: 320 });
  await page.goto("/faq");
  await expect(bell(page)).toHaveAccessibleName("Notifications unavailable");
  await expect(bell(page)).toHaveText("");

  await page.unrouteAll({ behavior: "ignoreErrors" });
  const offline = seeded();
  await prepare(page, offline, { width: 320, live: "unavailable" });
  await page.goto("/faq");
  await expect(bell(page)).toHaveAccessibleName("Notifications unavailable");
  // Characterization (reported, not repaired): the badge still shows the loaded count while the label
  // says unavailable.
  await expect(bell(page)).toHaveText("3");
});

test("bell: a live insert raises the count; the subscription names the homeowner", async ({ page }) => {
  const store = seeded();
  const socket = await prepare(page, store, { width: 1440 });
  await page.goto("/faq");
  await expect(bell(page)).toHaveAccessibleName("3 unread notifications");
  await expect.poll(() => socket.topic).toBe(`realtime:homeowner-notifications:${HOMEOWNER}:header`);
  expect(socket.config).toEqual([{ event: "*", schema: "public", table: "notifications", filter: `user_id=eq.${HOMEOWNER}` }]);
  push(socket, "INSERT", row(0, { ...unread, title: "Exception accepted", created_at: at(0) }));
  await expect(bell(page)).toHaveAccessibleName("4 unread notifications");
});

test("bell: only homeowners see it", async ({ page }) => {
  const store = seeded();
  await allowLocal(page);
  await page.route("**/rest/v1/notifications**", (route, request) => store.handle(route, request));
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/faq");
  await expect(page.locator("header a[href='/notifications']")).toHaveCount(0);
  await syntheticSession(page.context(), "vendor");
  await page.goto("/faq");
  await expect(page.getByRole("banner")).toBeVisible();
  await expect(page.locator("header a[href='/notifications']")).toHaveCount(0);
  expect(store.requests.filter((r) => r.method === "GET")).toHaveLength(0);
});

// Phase 7 C2a (TRACE-162, A-1/A-2): the acknowledgement open_support_ticket writes (SQL 138). Since C2b
// the page shows its controlled copy, not the stored body.
const ACK_BODY = "Your support request has been saved. You can view its status and any replies in Support.";
const ACK_SHOWN = "Your support request was saved. Open Support to see its status and any replies.";
for (const width of [320, 1440]) {
  test(`support acknowledgement ${width}px: its controlled copy shows, and it opens Support`, async ({ page }) => {
    const store = new Store([
      row(1, { ...unread, type: "support", title: "Support request received", body: ACK_BODY, link: "/support", related_request_id: null }),
      row(100, { user_id: OTHER_HOMEOWNER, ...unread, type: "support", title: "FOREIGN Support request received", body: ACK_BODY, link: "/support", related_request_id: null }),
    ]);
    await openPage(page, store, { width });
    await expect(rows(page)).toHaveCount(1);
    await expect(rowFor(page, "Support request received")).toContainText(ACK_SHOWN);
    await expect(main(page)).not.toContainText(ACK_BODY);
    await expect(main(page)).not.toContainText("FOREIGN");
    await accessible(page, { timestampContrast: true });
    await rowFor(page, "Support request received").click();
    await expect(page).toHaveURL("/support");
  });
}

// Phase 7 M2 (TRACE-162, DEC-2026-078): N-REQ-04, written by private.record_matching_run when a request
// enters "consent needed" or "exhausted" (SQL 142 F). The stored rows are exactly what the producer
// writes; the page shows the controlled copy and opens the request on the dashboard.
const CONSENT_BODY = "Your preferred provider can't take this request. Open it on your dashboard to allow another eligible provider or cancel it.";
const EXHAUSTED_BODY = "No eligible provider accepted this request. Open it on your dashboard for its status.";
const MATCHING_SHOWN = [
  ["Provider choice requested", "Your preferred provider couldn't take one of your requests. Open your dashboard to see whether your choice is still needed."],
  ["Request not available yet", "No eligible provider accepted one of your requests, so it is not available yet in your area. Open your dashboard for its current status."],
] as const;
for (const width of [320, 1440]) {
  test(`matching notices ${width}px: consent needed and not available yet show controlled copy and open the request`, async ({ page }) => {
    const store = new Store([
      row(1, { ...unread, severity: "warning", title: "Provider choice needed", body: CONSENT_BODY }),
      row(2, { ...unread, title: "Not available yet in your area", body: EXHAUSTED_BODY }),
      row(100, { user_id: OTHER_HOMEOWNER, ...unread, title: "Not available yet in your area", body: EXHAUSTED_BODY }),
    ]);
    await openPage(page, store, { width });
    await expect(rows(page)).toHaveCount(2);
    for (const [index, [title, description]] of MATCHING_SHOWN.entries()) {
      await expect(rows(page).nth(index)).toContainText(title);
      await expect(rows(page).nth(index)).toContainText(description);
    }
    for (const stored of [CONSENT_BODY, EXHAUSTED_BODY, "Provider choice needed"]) await expect(main(page)).not.toContainText(stored);
    await expect(summary(page)).toHaveText("2 unread updates");
    await accessible(page, { timestampContrast: true });

    const destination = jobDestination(page);
    await rowFor(page, "Request not available yet").click();
    await destination;
    expect(store.patches().map((p) => p.url.searchParams.get("id"))).toEqual([`eq.${rowId(2)}`]);
  });
}

// TRACE-178 (DEC-2026-090): written once by private.plan_ready_notify when every service still in a
// plan has confirmed terms (SQL 149). The stored row is exactly what the producer writes; the page
// shows the controlled copy and opens the plan's request on the dashboard.
const PLAN_READY_BODY = "Every provider in your plan has confirmed. Open your dashboard to review your plan.";
const PLAN_READY_SHOWN = "Every provider in one of your plans has confirmed. Open your dashboard to review the plan and see what it needs from you.";
for (const width of [320, 1440]) {
  test(`plan ready notice ${width}px: shows controlled copy and opens the plan's request`, async ({ page }) => {
    const store = new Store([
      row(1, { ...unread, title: "Your plan is ready", body: PLAN_READY_BODY }),
      row(100, { user_id: OTHER_HOMEOWNER, ...unread, title: "Your plan is ready", body: PLAN_READY_BODY }),
    ]);
    await openPage(page, store, { width });
    await expect(rows(page)).toHaveCount(1);
    await expect(rows(page).first()).toContainText("Your plan is ready to review");
    await expect(rows(page).first()).toContainText(PLAN_READY_SHOWN);
    await expect(main(page)).not.toContainText(PLAN_READY_BODY);
    await expect(summary(page)).toHaveText("1 unread update");
    await accessible(page, { timestampContrast: true });

    const destination = jobDestination(page);
    await rowFor(page, "Your plan is ready to review").click();
    await destination;
    expect(store.patches().map((p) => p.url.searchParams.get("id"))).toEqual([`eq.${rowId(1)}`]);
  });
}
