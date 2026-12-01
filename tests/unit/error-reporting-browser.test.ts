import { addBreadcrumb, captureMessage, getClient, getGlobalScope, setExtra, setTag, setUser, startSpan } from "@sentry/browser";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import {
  BROWSER_EVENT_PATHS,
  captureTransport,
  forbidNetwork,
  keyPaths,
  LONG_ID_DSN,
  parseEnvelope,
  tokenLike,
  type CapturedRequest,
} from "../fixtures/sentry-envelope";
import { startBrowserErrorReporting } from "@/lib/observability/errorReporting/browser";
import { scriptPathDigest } from "@/lib/observability/errorReporting/buildScriptManifest";
import { UNRECOGNIZED_LOCATION } from "@/lib/observability/errorReporting/policy";

// TRACE-162 (Phase 7 O3a, DEC-2026-074): the browser client's actual outbound payload. The real
// @sentry/browser client is started with the production options and a synthetic transport; errors
// enter through the global handlers it installs, exactly as a browser's `onerror` and
// `onunhandledrejection` would deliver them. The page's URL, cookies, referrer and agent are
// planted through stubbed browser globals. No request leaves the process. A real-browser run of
// the same path is tests/error-reporting/sentry-browser.pw.ts.

// A DSN with long organization and project ids, as current Sentry projects have (F-1).
const DSN = LONG_ID_DSN;
const RELEASE = "b".repeat(40);
const PLANTED = "PLANTED";
const ID = "6f1c2a9e-3b4d-4c5e-8f60-718293a4b5c6";
const AGENT = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/151.0.7012.88 Safari/537.36";
const ORIGIN = "https://mercuriusmarketplace.com";
// Two of this build's scripts (their digests are the build-scripts list handed to the client), and
// the same path on another origin, which must still not be recognized.
const APP_CHUNK = `${ORIGIN}/_next/static/chunks/app-1a2b.js`;
const VENDOR_CHUNK = `${ORIGIN}/_next/static/chunks/vendor-9f8e.js`;
const FOREIGN_CHUNK = "https://cdn.example.com/_next/static/chunks/app-1a2b.js";
const TOKENS = tokenLike(PLANTED);
const BUILD_SCRIPTS = new Set(["/_next/static/chunks/app-1a2b.js", "/_next/static/chunks/vendor-9f8e.js"].map(scriptPathDigest));
// Token-named /_next/static/ scripts the page holds (an element and a resource timing entry) but the
// build never emitted: holding them recognizes nothing (F-2).
const PAGE_HELD = TOKENS.map((token) => `${ORIGIN}/_next/static/chunks/${token}.js`);
const sink: CapturedRequest[] = [];
const network = forbidNetwork();

beforeAll(() => {
  vi.stubGlobal("fetch", network.fetchStub);
  vi.stubGlobal("location", {
    pathname: `/providers/${ID}`,
    search: `?email=${PLANTED}-query@example.com`,
    hash: `#${PLANTED}-hash`,
    href: `https://mercuriusmarketplace.com/providers/${ID}?email=${PLANTED}-query@example.com#${PLANTED}-hash`,
    origin: "https://mercuriusmarketplace.com",
  });
  vi.stubGlobal("navigator", { userAgent: AGENT, language: `${PLANTED}-lang` });
  vi.stubGlobal("document", {
    cookie: `sb-access-token=${PLANTED}-cookie`,
    referrer: `https://mercuriusmarketplace.com/login?next=${PLANTED}-referrer`,
    title: `${PLANTED}-title`,
    visibilityState: "visible",
    scripts: [{ src: `${APP_CHUNK}?dpl=${PLANTED}-dpl` }, { src: "" }, ...PAGE_HELD.slice(0, 2).map((src) => ({ src }))],
    addEventListener() {},
    removeEventListener() {},
  });
  vi.spyOn(performance, "getEntriesByType").mockImplementation(((type: string) =>
    type === "resource" ? [{ name: VENDOR_CHUNK }, { name: FOREIGN_CHUNK }, ...PAGE_HELD.slice(2).map((name) => ({ name }))] : []) as typeof performance.getEntriesByType);
  startBrowserErrorReporting({ dsn: DSN, environment: "production", release: RELEASE }, captureTransport(sink), async () => BUILD_SCRIPTS);
});

afterAll(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});
beforeEach(() => { sink.length = 0; });
afterEach(() => { expect(network.calls).toHaveLength(0); });

function plantAmbientData() {
  setUser({ id: `${PLANTED}-user`, email: `${PLANTED}-user@example.com`, ip_address: "{{auto}}" });
  setTag("planted", `${PLANTED}-tag`);
  setExtra("planted", `${PLANTED}-extra`);
  addBreadcrumb({ message: `${PLANTED}-crumb`, category: "navigation", data: { to: `/x?${PLANTED}` } });
  getGlobalScope().setContext("planted", { value: `${PLANTED}-context` });
}

async function flushed() {
  await getClient()!.flush(1000);
  return sink.map((request) => ({ request, envelope: parseEnvelope(request.body) }));
}

function uncaught(error: unknown, message = `Uncaught ${PLANTED}-message`) {
  const onerror = globalThis.onerror as OnErrorEventHandlerNonNull;
  onerror(message, `https://mercuriusmarketplace.com/_next/static/chunks/app.js?dpl=${PLANTED}`, 1, 2, error as Error);
}

function rejected(reason: unknown) {
  const handler = globalThis.onunhandledrejection as ((event: unknown) => void);
  handler({ reason });
}

function expectNothingPlanted(requests: Array<{ request: CapturedRequest }>) {
  for (const { request } of requests) {
    for (const text of [request.body, request.url, JSON.stringify(request.headers)]) {
      expect(text).not.toContain(PLANTED);
      expect(text).not.toContain(ID);
      expect(text).not.toContain("@example.com");
      expect(text).not.toContain("{{auto}}");
    }
  }
}

describe("browser error report: the outbound envelope", () => {
  it("carries only the approved fields for an uncaught error with a cause", async () => {
    plantAmbientData();
    const cause = new RangeError(`inner ${PLANTED}-cause@example.com`);
    const error = new TypeError(`outer ${PLANTED}-message ${document.cookie}`, { cause });
    Object.assign(error, { config: { headers: { cookie: PLANTED } } });
    uncaught(error);
    const requests = await flushed();

    expect(requests).toHaveLength(1);
    expectNothingPlanted(requests);
    const [{ request, envelope }] = requests;
    // The long-id DSN reached SDK initialization: the envelope goes to that project (F-1).
    expect(request.url).toBe("https://o4508123456789012.ingest.us.sentry.io/api/4508123456789013/envelope/?sentry_version=7&sentry_key=0123456789abcdef0123456789abcdef&sentry_client=sentry.javascript.browser%2F11.21.0");
    expect(request.headers).toEqual({});
    expect(keyPaths(envelope.header)).toEqual(["event_id", "sdk.name", "sdk.version", "sent_at"]);
    expect(envelope.items.map((item) => item.header)).toEqual([{ type: "event" }]);

    const event = envelope.items[0].payload as Record<string, unknown> & { exception: { values: Array<Record<string, unknown>> } };
    expect(keyPaths(event)).toEqual(BROWSER_EVENT_PATHS);
    expect(event.platform).toBe("javascript");
    expect(event.release).toBe(RELEASE);
    expect(event.environment).toBe("production");
    expect(event.tags).toEqual({ runtime: "browser", route: "/providers/[id]" });
    expect(event.contexts).toEqual({ browser: { name: "Chrome", version: "151" }, os: { name: "Windows" } });
    // The SDK tells Sentry not to infer an IP address from the connection.
    expect(event.sdk).toEqual({
      name: "sentry.javascript.browser", version: "11.21.0", integrations: [],
      packages: [{ name: "npm:@sentry/browser", version: "11.21.0" }], settings: { infer_ip: "never" },
    });
    expect(event.exception.values.map((value) => [value.type, value.value])).toEqual([["RangeError", undefined], ["TypeError", undefined]]);
  });

  it("keeps the /_next/static path of this build's scripts, and no function names", async () => {
    const error = new SyntaxError("stack test");
    error.stack = [
      "SyntaxError: stack test",
      `    at ${TOKENS[0]} (${APP_CHUNK}?dpl=${PLANTED}:1:2345)`,
      `    at Object.render [as ${TOKENS[1]}] (${VENDOR_CHUNK}:3:99)`,
      `    at load (${FOREIGN_CHUNK}?key=${PLANTED}:3:4)`,
    ].join("\n");
    uncaught(error);
    const requests = await flushed();
    expectNothingPlanted(requests);
    const frames = (requests[0].envelope.items[0].payload as { exception: { values: Array<{ stacktrace: { frames: unknown[] } }> } }).exception.values[0].stacktrace.frames;
    expect(frames).toEqual([
      { filename: UNRECOGNIZED_LOCATION, lineno: 3 },
      { filename: "/_next/static/chunks/vendor-9f8e.js", lineno: 3 },
      { filename: "/_next/static/chunks/app-1a2b.js", lineno: 1 },
    ]);
  });

  it("drops planted filenames, file URLs and sourceURL-style frames, including in nested causes (F-2)", async () => {
    const planted = (token: string) => [
      `    at ${token} (${ORIGIN}/_next/static/chunks/${token}.js:1:1)`, // held by the page, not in the build
      `    at Object.a [as ${token}] (${ORIGIN}/providers/${ID}:10:5)`, // inline script: the page URL
      `    at load (${ORIGIN}/_next/image/${token}.js:2:2)`,
      `    at load (${token}.js:3:3)`, // a //# sourceURL= name
      `    at load (webpack://_N_E/${token}.js:4:4)`,
      `    at load (file:///Users/${token}/project/app.js:5:5)`,
      `    at load (blob:${ORIGIN}/${token}:6:6)`,
      `    at load (chrome-extension://${token}/content.js:7:7)`,
      `    at eval (eval at run (${ORIGIN}/_next/static/chunks/${token}.js:8:8), <anonymous>:1:1)`,
    ];
    const cause = new RangeError("inner");
    cause.stack = ["RangeError: inner", ...planted(TOKENS[2])].join("\n");
    const error = new TypeError("outer", { cause });
    error.stack = ["TypeError: outer", ...planted(TOKENS[3])].join("\n");
    uncaught(error);
    rejected(Object.assign(new Error("rejected"), { stack: ["Error: rejected", ...planted(TOKENS[0])].join("\n") }));
    const requests = await flushed();
    expect(requests).toHaveLength(2);
    expectNothingPlanted(requests);
    for (const { request } of requests) for (const token of TOKENS) expect(request.body).not.toContain(token);
    for (const { envelope } of requests) {
      const values = (envelope.items[0].payload as { exception: { values: Array<{ stacktrace?: { frames: Array<Record<string, unknown>> } }> } }).exception.values;
      for (const value of values) {
        expect(value.stacktrace?.frames.length).toBeGreaterThan(0);
        for (const frame of value.stacktrace?.frames ?? []) {
          expect(Object.keys(frame).every((key) => key === "filename" || key === "lineno")).toBe(true);
          expect(["<anonymous>", UNRECOGNIZED_LOCATION]).toContain(frame.filename);
        }
      }
    }
  });

  it("drops real computed, renamed and sourceURL names from errors thrown here", async () => {
    const [sourceName, renamed, computedName] = TOKENS;
    const caught = (fn: () => void) => { try { fn(); } catch (error) { return error as Error; } throw new Error("did not throw"); };
    const computed = { [computedName]: () => { throw new Error("computed"); } };
    const errors = [
      caught(() => computed[computedName]()),
      caught(() => {
        const fn = () => { throw new Error("renamed"); };
        Object.defineProperty(fn, "name", { value: renamed });
        fn();
      }),
      caught(() => (0, eval)(`(function ${sourceName}() { throw new Error("sourceURL"); })()\n//# sourceURL=${ORIGIN}/_next/static/chunks/${computedName}.js`)),
    ];
    for (const error of errors) {
      expect(error.stack).toMatch(/PLANTED/);
      uncaught(new Error("wrapper", { cause: error }));
    }
    const requests = await flushed();
    expect(requests).toHaveLength(errors.length);
    expectNothingPlanted(requests);
  });

  it("reports a rejection with a non-error value by type only", async () => {
    rejected(`${PLANTED}-reason@example.com`);
    rejected({ email: `${PLANTED}-object@example.com` });
    const requests = await flushed();
    expect(requests.length).toBeGreaterThan(0);
    expectNothingPlanted(requests);
    for (const { envelope } of requests) {
      expect(envelope.items.map((item) => item.header.type)).toEqual(["event"]);
      for (const path of keyPaths(envelope.items[0].payload)) expect(BROWSER_EVENT_PATHS).toContain(path);
    }
    const types = requests.map(({ envelope }) => (envelope.items[0].payload as { exception: { values: Array<{ type: string }> } }).exception.values.at(-1)?.type);
    expect(types).toContain("UnhandledRejection");
  });

  it("keeps a code-defined message and drops every other message", async () => {
    rejected(new Error("Unexpected early-access outcome"));
    uncaught(new Error(`Lookup ${PLANTED} failed`));
    const requests = await flushed();
    const values = requests.map(({ envelope }) => (envelope.items[0].payload as { exception: { values: Array<{ value?: string }> } }).exception.values.at(-1)?.value);
    expect(values).toEqual(["Unexpected early-access outcome", undefined]);
    expectNothingPlanted(requests);
  });
});

describe("browser client: unapproved telemetry is off", () => {
  it("installs only the global handlers, linked errors and de-duplication", () => {
    const options = getClient()!.getOptions();
    expect(options.integrations.map((integration) => integration.name).sort()).toEqual(["Dedupe", "GlobalHandlers", "LinkedErrors"]);
    expect(options.tracesSampleRate).toBeUndefined();
    expect(options.tracesSampler).toBeUndefined();
    expect(options.sendClientReports).toBe(false);
    expect(options.maxBreadcrumbs).toBe(0);
    expect(options.dataCollection).toMatchObject({ userInfo: false, cookies: false, httpHeaders: false, httpBodies: [], urlQueryParams: false, stackFrameVariables: false, frameContextLines: 0 });
  });

  it("sends no message, span, transaction, session, breadcrumb or client report", async () => {
    captureMessage(`message ${PLANTED}`);
    startSpan({ name: `${PLANTED}-span`, forceTransaction: true }, () => undefined);
    addBreadcrumb({ message: `${PLANTED}-crumb` });
    getClient()!.recordDroppedEvent("before_send", "error");
    expect(await flushed()).toEqual([]);
  });
});
