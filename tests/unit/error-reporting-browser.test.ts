import { addBreadcrumb, captureMessage, getClient, getGlobalScope, setExtra, setTag, setUser, startSpan } from "@sentry/browser";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { BROWSER_EVENT_PATHS, captureTransport, forbidNetwork, keyPaths, parseEnvelope, type CapturedRequest } from "../fixtures/sentry-envelope";
import { startBrowserErrorReporting } from "@/lib/observability/errorReporting/browser";

// TRACE-162 (Phase 7 O3a, DEC-2026-074): the browser client's actual outbound payload. The real
// @sentry/browser client is started with the production options and a synthetic transport; errors
// enter through the global handlers it installs, exactly as a browser's `onerror` and
// `onunhandledrejection` would deliver them. The page's URL, cookies, referrer and agent are
// planted through stubbed browser globals. No request leaves the process. A real-browser run of
// the same path is tests/error-reporting/sentry-browser.pw.ts.

const DSN = "https://0123456789abcdef0123456789abcdef@o1.ingest.us.sentry.io/2";
const RELEASE = "b".repeat(40);
const PLANTED = "PLANTED";
const ID = "6f1c2a9e-3b4d-4c5e-8f60-718293a4b5c6";
const AGENT = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/151.0.7012.88 Safari/537.36";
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
    addEventListener() {},
    removeEventListener() {},
  });
  startBrowserErrorReporting({ dsn: DSN, environment: "production", release: RELEASE }, captureTransport(sink));
});

afterAll(() => vi.unstubAllGlobals());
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
    expect(request.url).toBe("https://o1.ingest.us.sentry.io/api/2/envelope/?sentry_version=7&sentry_key=0123456789abcdef0123456789abcdef&sentry_client=sentry.javascript.browser%2F11.21.0");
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

  it("reduces script URLs to /_next paths and other scripts to <external>", async () => {
    const error = new SyntaxError("stack test");
    error.stack = [
      "SyntaxError: stack test",
      `    at render (https://mercuriusmarketplace.com/_next/static/chunks/app-1a2b.js?dpl=${PLANTED}:1:2345)`,
      `    at load (https://cdn.example.com/widget.js?key=${PLANTED}:3:4)`,
    ].join("\n");
    uncaught(error);
    const [{ envelope }] = await flushed();
    const frames = (envelope.items[0].payload as { exception: { values: Array<{ stacktrace: { frames: unknown[] } }> } }).exception.values[0].stacktrace.frames;
    expect(frames).toEqual([
      { filename: "<external>", function: "load", lineno: 3 },
      { filename: "/_next/static/chunks/app-1a2b.js", function: "render", lineno: 1 },
    ]);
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
