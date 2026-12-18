import { createHash } from "node:crypto";
import { readdirSync } from "node:fs";
import { join } from "node:path";
import { expect, test, type BrowserContext, type Page, type Route } from "@playwright/test";
import { BROWSER_EVENT_PATHS, OPTIONAL_EVENT_PATHS, keyPaths, parseEnvelope, tokenLike } from "../fixtures/sentry-envelope";
import { expectOnlyAllowedCsp, watchCsp, type CspAllowance, type CspWatcher } from "../fixtures/csp-watcher";
import { contentSecurityPolicy } from "../../src/lib/security/securityHeaders";

// TRACE-162 (Phase 7 O3a, DEC-2026-074): real Chromium, a production build of the real page and
// the real browser SDK, switched on with a synthetic DSN (playwright.error-reporting.config.ts).
// Every request to the Sentry host is intercepted and answered here; every other external request
// is refused, and Chromium resolves no external host, so nothing leaves the machine.
//
// What it proves: the bytes the browser would POST carry only the approved fields, with personal
// data planted in the URL, cookies, storage, form fields, console and error messages; and a stack
// frame's file is reported only when it is one of this build's own scripts, never because the page
// holds a script element or resource timing entry with that name. What the browser itself adds to
// the connection (its user agent, an origin-only referrer, the source IP of the connection) is
// network metadata outside the SDK; it is recorded here, not scrubbed.

const PLANTED = "PLANTED";
const TOKENS = tokenLike(PLANTED);
const ORIGIN = "http://127.0.0.1:3105";
const LOCATION_MARKERS = ["<anonymous>", "native", "<unrecognized>"];

// TRACE-170 (Phase 8 S3b, evidence E-4): every test also watches the report-only Content Security
// Policy of this production build, which names the synthetic DSN's ingest origin. Two tests run
// code through eval on purpose; the policy has no 'unsafe-eval' outside `next dev`, so each of them
// declares that report, and must see it: the lane's own control that the watcher is live.
let csp: CspWatcher;
test.beforeEach(async ({ context }) => { csp = await watchCsp(context); });
test.afterEach(async ({ page }) => {
  await page.waitForLoadState("networkidle").catch(() => undefined);
  await expectOnlyAllowedCsp(csp);
});
const EVAL: CspAllowance = {
  directive: "script-src", blocked: "eval", console: /'unsafe-eval'/,
  why: "the test evaluates a string on purpose; production builds do not allow eval",
};

type Captured = { url: string; headers: Record<string, string>; body: string };
type Frame = { filename?: string; lineno?: number };
type Event = Record<string, unknown> & { exception: { values: Array<{ type: string; value?: string; stacktrace?: { frames?: Frame[] } }> } };

/** The public path of every .js file the production build wrote, read from disk. */
function builtScripts(): Set<string> {
  const paths = new Set<string>();
  const walk = (directory: string, prefix: string) => {
    for (const entry of readdirSync(directory, { withFileTypes: true })) {
      if (entry.isDirectory()) walk(join(directory, entry.name), `${prefix}${entry.name}/`);
      else if (entry.name.endsWith(".js")) paths.add(`/_next/static/${prefix}${entry.name}`);
    }
  };
  walk(join(process.cwd(), ".next", "static"), "");
  return paths;
}

/**
 * Routes every request: this origin passes through (except paths `hold` names, which never get a
 * response, and paths `serve` names, which get the given script), the Sentry host is captured and
 * answered, and everything else is refused.
 */
async function intercept(context: BrowserContext, options: { hold?: string[]; serve?: Record<string, string> } = {}) {
  const sentry: Captured[] = [];
  const refused: string[] = [];
  const held: Route[] = [];
  await context.route("**/*", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.origin === ORIGIN) {
      if (options.hold?.includes(url.pathname)) return void held.push(route);
      const script = options.serve?.[url.pathname];
      if (script !== undefined) return route.fulfill({ status: 200, contentType: "text/javascript", body: script });
      return route.continue();
    }
    if (url.hostname.endsWith(".ingest.us.sentry.io")) {
      sentry.push({ url: url.href, headers: await request.allHeaders(), body: request.postData() ?? "" });
      return route.fulfill({ status: 200, contentType: "application/json", body: "{}" });
    }
    refused.push(`${request.url()} ${request.postData() ?? ""}`);
    return route.abort();
  });
  return { sentry, refused, held };
}

async function reportingStarted(page: Page) {
  await page.waitForFunction(() => (window.onerror as unknown as { __SENTRY_INSTRUMENTED__?: boolean } | null)?.__SENTRY_INSTRUMENTED__ === true);
}

/** Checks one captured request against the approved shape; returns its event. */
function approvedEvent(request: Captured, route: string): Event {
  for (const text of [request.body, request.url]) {
    expect(text).not.toContain(PLANTED);
    expect(text).not.toContain("example.com");
    expect(text).not.toContain("token=");
    for (const token of TOKENS) expect(text).not.toContain(token);
  }
  const envelope = parseEnvelope(request.body);
  expect(envelope.items.map((item) => item.header)).toEqual([{ type: "event" }]);
  expect(keyPaths(envelope.header)).toEqual(["event_id", "sdk.name", "sdk.version", "sent_at"]);
  const event = envelope.items[0].payload as Event;
  const allowed = new Set([...BROWSER_EVENT_PATHS, ...OPTIONAL_EVENT_PATHS]);
  for (const path of keyPaths(event)) expect(allowed.has(path), path).toBe(true);
  for (const path of BROWSER_EVENT_PATHS.filter((p) => !p.includes("frames") && p !== "sdk.integrations[]")) expect(keyPaths(event)).toContain(path);
  expect(event.tags).toEqual({ runtime: "browser", route });
  expect(event.contexts).toEqual({ browser: { name: "Chrome", version: "151" }, os: { name: "Linux" } });
  expect(event.release).toBe("f".repeat(40));
  expect(event.environment).toBe("production");
  expect((event.sdk as { settings: unknown }).settings).toEqual({ infer_ip: "never" });

  // Network metadata the browser adds to the connection itself, outside the SDK's control.
  expect(request.headers.cookie).toBeUndefined();
  if (request.headers.referer !== undefined) expect(request.headers.referer).toBe(`${ORIGIN}/`);
  expect(request.headers["user-agent"]).toContain("Chrome/151");
  return event;
}

/** Every frame is a file and a line only; its file is absent, a fixed marker, or a built script. */
function framesOf(event: Event, built: ReadonlySet<string>): Frame[] {
  const frames = event.exception.values.flatMap((value) => value.stacktrace?.frames ?? []);
  for (const frame of frames) {
    expect(Object.keys(frame).every((key) => key === "filename" || key === "lineno")).toBe(true);
    const file = frame.filename;
    expect(file === undefined || LOCATION_MARKERS.includes(file) || built.has(file), String(file)).toBe(true);
  }
  return frames;
}

test("the build-scripts list is the digest of every script the build wrote", async ({ request }) => {
  const built = builtScripts();
  expect(built.size).toBeGreaterThan(10);
  const response = await request.get("/api/error-reporting/build-scripts");
  expect(response.status()).toBe(200);
  const document = (await response.json()) as { version: number; sha256: string[] };
  const digest = (path: string) => createHash("sha256").update(path, "utf8").digest("hex");
  expect(document.version).toBe(1);
  expect(new Set(document.sha256)).toEqual(new Set([...built].map(digest)));
  expect(JSON.stringify(document)).not.toContain("/_next/");
});

test("the report-only policy names the ingest origin of this build's DSN, and pages report no violation", async ({ page, context, request }) => {
  const response = await request.get("/faq");
  expect(response.headers()["content-security-policy-report-only"]).toBe(contentSecurityPolicy({
    supabaseUrl: "http://127.0.0.1:55833", posthogEnabled: "0", posthogToken: undefined, posthogHost: undefined,
    sentryDsn: "https://0123456789abcdef0123456789abcdef@o1.ingest.us.sentry.io/2", development: false,
  }));
  expect(response.headers()["content-security-policy-report-only"]).toContain("https://o1.ingest.us.sentry.io");
  const { sentry } = await intercept(context);
  for (const path of ["/", "/faq", "/contact", "/login", "/services", "/providers"]) {
    await page.goto(path);
    await reportingStarted(page);
    await page.waitForLoadState("networkidle").catch(() => undefined);
  }
  // A real report from page code, so the ingest origin is contacted under the policy.
  await page.evaluate(() => { setTimeout(() => { throw new Error("csp lane"); }, 0); });
  await expect.poll(() => sentry.length, { timeout: 15_000 }).toBeGreaterThanOrEqual(1);
});

test("a browser error reaches the Sentry transport with only the approved fields", async ({ page, context }) => {
  csp.allowed.push(EVAL);
  const built = builtScripts();
  const { sentry, refused } = await intercept(context);

  await context.addCookies([{ name: "planted-session", value: `${PLANTED}-cookie`, url: ORIGIN }]);
  await page.goto(`/contact?email=${PLANTED}-query%40example.com&token=${PLANTED}-token#${PLANTED}-hash`);
  await reportingStarted(page);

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

  // F-2: a credential-shaped computed function name, and an eval'd function whose
  // `//# sourceURL=` claims a well-formed chunk path on this origin that the build never wrote.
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
  const types: string[][] = [];
  for (const request of sentry) {
    const event = approvedEvent(request, "/contact");
    for (const value of event.exception.values) expect(value.value).toBeUndefined();
    framesOf(event, built);
    types.push(event.exception.values.map((value) => value.type));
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

test("a frame's file is reported only for the build's own scripts, never for a script the page merely holds", async ({ page, context }) => {
  csp.allowed.push(EVAL);
  const built = builtScripts();
  // Token-named /_next/static/ paths on this origin, none of which the build wrote:
  // - failed: requested and answered 404 by the server;
  // - pending: requested, and never answered;
  // - inert: a script element inserted through innerHTML, which is never requested or run;
  // - served: answered 200 with a script that runs and defines a function that throws.
  const [failed, pending, inert, served] = TOKENS.map((token) => `/_next/static/chunks/${token}.js`);
  for (const path of [failed, pending, inert, served]) expect(built.has(path)).toBe(false);
  const { sentry, refused, held } = await intercept(context, {
    hold: [pending],
    serve: { [served]: "globalThis.__plantedServed = function () { throw new Error(\"served\"); };" },
  });

  await page.goto("/contact");
  await reportingStarted(page);

  await page.evaluate(async (paths) => {
    const add = (src: string) => {
      const script = document.createElement("script");
      script.src = src;
      document.head.appendChild(script);
      return script;
    };
    const settled = (script: HTMLScriptElement, expected: "load" | "error") =>
      new Promise<void>((resolve, reject) => {
        script.addEventListener("load", () => (expected === "load" ? resolve() : reject(new Error("unexpected load"))));
        script.addEventListener("error", () => (expected === "error" ? resolve() : reject(new Error("unexpected error"))));
      });
    await settled(add(paths.failed), "error");
    add(paths.pending);
    const holder = document.createElement("div");
    holder.innerHTML = `<script src="${paths.inert}"></script>`;
    document.body.appendChild(holder);
    await settled(add(paths.served), "load");
  }, { failed, pending, inert, served });
  await expect.poll(() => held.length).toBe(1);

  // Each of those paths is held by the page: the former mechanism would have recognized them.
  const pageHeld = await page.evaluate(() => ({
    scripts: Array.from(document.scripts, (script) => (script.src ? new URL(script.src).pathname : "")),
    timing: performance.getEntriesByType("resource").map((entry) => new URL(entry.name).pathname),
  }));
  for (const path of [failed, pending, inert, served]) expect(pageHeld.scripts).toContain(path);
  for (const path of [failed, served]) expect(pageHeld.timing).toContain(path);

  // Errors whose frames carry those names: each name reused in a `//# sourceURL=`, and a real call
  // into the served script.
  await page.evaluate((paths) => {
    for (const path of paths) {
      setTimeout(() => {
        (0, eval)(`(function () { throw new Error("sourceURL"); })()\n//# sourceURL=${location.origin}${path}`);
      }, 0);
    }
    setTimeout(() => (globalThis as unknown as { __plantedServed: () => void }).__plantedServed(), 0);
  }, [failed, pending, inert, served]);

  // Positive control: an error raised inside the application's own bundled code. React's event
  // dispatcher (in a /_next/static/ chunk) reads the event target; a throwing getter makes it fail
  // there, so the stack runs through the build's scripts.
  await page.evaluate(() => {
    const event = new MouseEvent("click", { bubbles: true });
    Object.defineProperty(event, "target", { get() { throw new Error("from application code"); } });
    document.querySelector("#firstName")!.dispatchEvent(event);
  });

  await expect.poll(() => sentry.length, { timeout: 15_000 }).toBeGreaterThanOrEqual(6);
  const recognized: string[] = [];
  for (const request of sentry) {
    const event = approvedEvent(request, "/contact");
    for (const frame of framesOf(event, built)) {
      if (frame.filename?.startsWith("/_next/static/")) recognized.push(frame.filename);
    }
  }
  // The application's own chunks are still named, and every named file is one the build wrote.
  expect(recognized.length).toBeGreaterThan(0);
  for (const file of recognized) expect(built.has(file)).toBe(true);
  for (const entry of refused) expect(entry).not.toContain(PLANTED);

  for (const route of held) await route.abort();
});
