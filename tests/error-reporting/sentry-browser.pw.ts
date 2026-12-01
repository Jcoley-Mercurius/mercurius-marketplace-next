import { expect, test } from "@playwright/test";
import { BROWSER_EVENT_PATHS, OPTIONAL_EVENT_PATHS, keyPaths, parseEnvelope, tokenLike } from "../fixtures/sentry-envelope";

// TRACE-162 (Phase 7 O3a, DEC-2026-074): real Chromium, the real page and the real browser SDK,
// switched on with a synthetic DSN (playwright.error-reporting.config.ts). Every request to the
// Sentry host is intercepted and answered here; every other external request is refused, and
// Chromium resolves no external host, so nothing leaves the machine.
//
// What it proves: the bytes the browser would POST carry only the approved fields, with personal
// data planted in the URL, cookies, storage, form fields, console and error messages. What the
// browser itself adds to the connection (its user agent, an origin-only referrer, the source IP
// of the connection) is network metadata outside the SDK; it is recorded here, not scrubbed.

const PLANTED = "PLANTED";
const TOKENS = tokenLike(PLANTED);
const ORIGIN = "http://127.0.0.1:3105";
const LOCATION_MARKERS = ["<anonymous>", "native", "<unrecognized>"];

type Captured = { url: string; headers: Record<string, string>; body: string };

test("a browser error reaches the Sentry transport with only the approved fields", async ({ page, context }) => {
  const sentry: Captured[] = [];
  const refused: string[] = [];
  await context.route("**/*", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.origin === ORIGIN) return route.continue();
    if (url.hostname.endsWith(".ingest.us.sentry.io")) {
      sentry.push({ url: url.href, headers: await request.allHeaders(), body: request.postData() ?? "" });
      return route.fulfill({ status: 200, contentType: "application/json", body: "{}" });
    }
    refused.push(`${request.url()} ${request.postData() ?? ""}`);
    return route.abort();
  });

  await context.addCookies([{ name: "planted-session", value: `${PLANTED}-cookie`, url: ORIGIN }]);
  await page.goto(`/contact?email=${PLANTED}-query%40example.com&token=${PLANTED}-token#${PLANTED}-hash`);
  await page.waitForFunction(() => (window.onerror as unknown as { __SENTRY_INSTRUMENTED__?: boolean } | null)?.__SENTRY_INSTRUMENTED__ === true);

  // Personal data in places an SDK default could read.
  await page.evaluate((planted) => {
    localStorage.setItem("planted", `${planted}-storage`);
    console.log(`${planted}-console@example.com`);
  }, PLANTED);
  for (const field of ["firstName", "lastName", "email", "phone", "subject"]) {
    await page.locator(`#${field}`).fill(field === "email" ? `${PLANTED}-form@example.com` : `${PLANTED}-${field}`);
  }
  await page.locator('textarea[name="message"]').fill(`${PLANTED}-message-body`);

  // An uncaught error with a cause, and an unhandled rejection, from page code.
  await page.evaluate((planted) => {
    setTimeout(() => {
      throw new TypeError(`${planted}-uncaught ${document.cookie}`, { cause: new RangeError(`${planted}-cause ${location.search}`) });
    }, 0);
    void Promise.reject(new Error(`${planted}-rejection ${localStorage.getItem("planted")}`));
  }, PLANTED);

  // F-2: credential-shaped names in a computed function name, and in an eval'd function whose
  // `//# sourceURL=` claims a well-formed chunk path on this origin that the page never loaded.
  await page.evaluate((tokens) => {
    setTimeout(() => {
      const computed = { [tokens[2]]: () => { throw new Error("computed name"); } };
      computed[tokens[2]]();
    }, 0);
    setTimeout(() => {
      (0, eval)(`(function ${tokens[0]}() { throw new Error("sourceURL"); })()\n//# sourceURL=${location.origin}/_next/static/chunks/${tokens[1]}.js`);
    }, 0);
  }, TOKENS);

  await expect.poll(() => sentry.length, { timeout: 15_000 }).toBeGreaterThanOrEqual(4);
  const loaded = await page.evaluate(() =>
    [...Array.from(document.scripts, (script) => script.src), ...performance.getEntriesByType("resource").map((entry) => entry.name)]
      .filter((url) => url.startsWith(location.origin))
      .map((url) => new URL(url).pathname),
  );

  const allowed = new Set([...BROWSER_EVENT_PATHS, ...OPTIONAL_EVENT_PATHS]);
  const types: string[][] = [];
  for (const request of sentry) {
    for (const text of [request.body, request.url]) {
      expect(text).not.toContain(PLANTED);
      expect(text).not.toContain("example.com");
      expect(text).not.toContain("token=");
      for (const token of TOKENS) expect(text).not.toContain(token);
    }
    const envelope = parseEnvelope(request.body);
    expect(envelope.items.map((item) => item.header)).toEqual([{ type: "event" }]);
    expect(keyPaths(envelope.header)).toEqual(["event_id", "sdk.name", "sdk.version", "sent_at"]);
    const event = envelope.items[0].payload as Record<string, unknown> & { exception: { values: Array<{ type: string; value?: string; stacktrace?: { frames?: Array<{ filename?: string; lineno?: number }> } }> } };
    for (const path of keyPaths(event)) expect(allowed.has(path), path).toBe(true);
    for (const path of BROWSER_EVENT_PATHS.filter((p) => !p.includes("frames") && p !== "sdk.integrations[]")) expect(keyPaths(event)).toContain(path);
    expect(event.tags).toEqual({ runtime: "browser", route: "/contact" });
    expect(event.contexts).toEqual({ browser: { name: "Chrome", version: "151" }, os: { name: "Linux" } });
    expect(event.release).toBe("f".repeat(40));
    expect(event.environment).toBe("production");
    expect((event.sdk as { settings: unknown }).settings).toEqual({ infer_ip: "never" });
    for (const value of event.exception.values) {
      expect(value.value).toBeUndefined();
      for (const frame of value.stacktrace?.frames ?? []) {
        expect(Object.keys(frame).every((key) => key === "filename" || key === "lineno")).toBe(true);
        // No file (the SDK found none), a fixed marker, or a /_next/static/ script this page loaded.
        const file = frame.filename;
        expect(file === undefined || LOCATION_MARKERS.includes(file) || (file.startsWith("/_next/static/") && loaded.includes(file)), String(file)).toBe(true);
      }
    }
    types.push(event.exception.values.map((value) => value.type));

    // Network metadata the browser adds to the connection itself, outside the SDK's control.
    expect(request.headers.cookie).toBeUndefined();
    if (request.headers.referer !== undefined) expect(request.headers.referer).toBe(`${ORIGIN}/`);
    expect(request.headers["user-agent"]).toContain("Chrome/151");
  }
  expect(types).toContainEqual(["RangeError", "TypeError"]);
  expect(types).toContainEqual(["Error"]);
  expect(types.filter((list) => list.length === 1 && list[0] === "Error").length).toBeGreaterThanOrEqual(3);

  for (const entry of refused) expect(entry).not.toContain(PLANTED);

  // Reporting runs without analytics consent, so it must leave no identifier on the device.
  const storage = await page.evaluate(() => [...Object.keys(localStorage), ...Object.keys(sessionStorage)]);
  expect(storage.filter((key) => /sentry/i.test(key))).toEqual([]);
  expect((await context.cookies()).filter((cookie) => /sentry/i.test(cookie.name))).toEqual([]);
});
