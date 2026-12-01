import { getGlobalScope, getIsolationScope } from "@sentry/core";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SERVER_EVENT_PATHS, captureTransport, forbidNetwork, keyPaths, parseEnvelope, type CapturedRequest } from "../fixtures/sentry-envelope";
import {
  reportServerRequestError,
  startServerErrorReporting,
  stopServerErrorReporting,
} from "@/lib/observability/errorReporting/server";
import type { ErrorReportingConfig } from "@/lib/observability/errorReporting/policy";

// TRACE-162 (Phase 7 O3a, DEC-2026-074): the server client's actual outbound payload, read from
// the serialized envelope handed to a synthetic transport. No request leaves the process: global
// fetch is replaced and every test asserts it was never called.

const DSN = "https://0123456789abcdef0123456789abcdef@o1.ingest.us.sentry.io/2";
const RELEASE = "a".repeat(40);
const CONFIG: ErrorReportingConfig = { dsn: DSN, environment: "production", release: RELEASE };
const PLANTED = "PLANTED";
const IP = "203.0.113.77";
const ID = "6f1c2a9e-3b4d-4c5e-8f60-718293a4b5c6";

let sink: CapturedRequest[];
let network: ReturnType<typeof forbidNetwork>;

beforeEach(() => {
  sink = [];
  network = forbidNetwork();
  vi.stubGlobal("fetch", network.fetchStub);
});

afterEach(() => {
  expect(network.calls).toHaveLength(0);
  stopServerErrorReporting();
  vi.unstubAllGlobals();
});

function plantedError() {
  const cause = new TypeError(`cause for ${PLANTED}-cause@example.com`);
  Object.assign(cause, { token: `${PLANTED}-cause-token` });
  const error = new Error(`Lookup failed for ${PLANTED}-owner@example.com from ${IP}`, { cause });
  Object.assign(error, {
    digest: `${PLANTED}-digest`,
    email: `${PLANTED}-prop@example.com`,
    headers: { cookie: `${PLANTED}-cookie` },
    response: { body: `${PLANTED}-response-body` },
  });
  return error;
}

function plantAmbientData() {
  // Data other code could put on the SDK's shared scopes; none of it may be sent.
  getGlobalScope().setUser({ id: `${PLANTED}-user`, email: `${PLANTED}-user@example.com`, ip_address: IP });
  getGlobalScope().setTag("planted", `${PLANTED}-tag`);
  getGlobalScope().setExtra("planted", `${PLANTED}-extra`);
  getGlobalScope().setContext("planted", { value: `${PLANTED}-context` });
  getIsolationScope().addBreadcrumb({ message: `${PLANTED}-breadcrumb`, category: "console" });
  getIsolationScope().setUser({ email: `${PLANTED}-isolation@example.com` });
}

const REQUEST = {
  path: `/admin/vendors/${ID}?email=${PLANTED}-query@example.com&token=${PLANTED}-query-token`,
  method: "post",
  headers: {
    cookie: `${PLANTED}-cookie-header`,
    authorization: `Bearer ${PLANTED}-auth`,
    "x-forwarded-for": IP,
    referer: `https://mercuriusmarketplace.com/login?next=${PLANTED}-referer`,
    "user-agent": `Mozilla/5.0 ${PLANTED}-agent`,
  },
};
const CONTEXT = { routerKind: "App Router", routePath: "/admin/vendors/[id]/page", routeType: "render" };

async function report(error: unknown, request: object = REQUEST, context: object = CONTEXT) {
  startServerErrorReporting(CONFIG, captureTransport(sink));
  await reportServerRequestError(error, request, context);
}

function onlyEvent() {
  expect(sink).toHaveLength(1);
  const envelope = parseEnvelope(sink[0].body);
  expect(envelope.items.map((item) => item.header)).toEqual([{ type: "event" }]);
  return { envelope, event: envelope.items[0].payload as Record<string, unknown> & { exception: { values: Array<Record<string, unknown>> } } };
}

function expectNothingPlanted() {
  for (const request of sink) {
    for (const text of [request.body, request.url, JSON.stringify(request.headers)]) {
      expect(text).not.toContain(PLANTED);
      expect(text).not.toContain(IP);
      expect(text).not.toContain(ID);
      expect(text).not.toContain("@example.com");
    }
  }
}

describe("server error report: the outbound envelope", () => {
  it("carries only the approved fields, with SDK and envelope metadata pinned", async () => {
    plantAmbientData();
    await report(plantedError());
    const { envelope, event } = onlyEvent();

    expectNothingPlanted();
    expect(sink[0].url).toBe("https://o1.ingest.us.sentry.io/api/2/envelope/?sentry_version=7&sentry_key=0123456789abcdef0123456789abcdef");
    expect(sink[0].headers).toEqual({});
    expect(keyPaths(envelope.header)).toEqual(["event_id", "sent_at"]);
    expect(keyPaths(event)).toEqual(SERVER_EVENT_PATHS);

    expect(event.platform).toBe("node");
    expect(event.level).toBe("error");
    expect(event.environment).toBe("production");
    expect(event.release).toBe(RELEASE);
    expect(event.tags).toEqual({ runtime: "server", route: "/admin/vendors/[id]", http_method: "POST" });
    // The cause chain is followed, nested errors scrubbed the same way: types only, no messages.
    expect(event.exception.values.map((value) => [value.type, value.value])).toEqual([["TypeError", undefined], ["Error", undefined]]);
  });

  it("sends a message only when its whole text is code-defined", async () => {
    await report(new Error("Unexpected intake limit result"), { path: "/api/early-access", method: "POST" });
    const { event } = onlyEvent();
    expect(event.exception.values.at(-1)).toMatchObject({ type: "Error", value: "Unexpected intake limit result" });
    expect(event.tags).toEqual({ runtime: "server", route: "/api/early-access", http_method: "POST" });
  });

  it("replaces an unlisted exception type and drops values thrown as non-errors", async () => {
    const renamed = new Error("x");
    renamed.name = `${PLANTED}-name@example.com`;
    await report(renamed);
    expect(onlyEvent().event.exception.values.at(-1)?.type).toBe("UnlistedError");
    expectNothingPlanted();

    sink.length = 0;
    await report({ email: `${PLANTED}@example.com`, nested: { token: PLANTED } });
    await report(`thrown string ${PLANTED}@example.com`);
    expect(sink.length).toBeGreaterThan(0);
    expectNothingPlanted();
    for (const request of sink) expect(keyPaths(parseEnvelope(request.body).items[0].payload).every((path) => SERVER_EVENT_PATHS.includes(path))).toBe(true);
  });

  it("scrubs every nested error of an AggregateError the same way", async () => {
    const nested = [new TypeError(`${PLANTED}-a@example.com`), new RangeError(`${PLANTED}-b`)];
    await report(new AggregateError(nested, `${PLANTED}-aggregate`));
    expectNothingPlanted();
    expect(keyPaths(onlyEvent().event).every((path) => SERVER_EVENT_PATHS.includes(path))).toBe(true);
  });

  it("uses the route file template when the request path is not a known route", async () => {
    await report(new Error("boom"), { path: `/nope/${ID}?q=${PLANTED}`, method: "GET" }, { routePath: "/app/api/health/route" });
    expect(onlyEvent().event.tags).toEqual({ runtime: "server", route: "/api/health", http_method: "GET" });
    sink.length = 0;
    await report(new Error("boom 2"), { path: `/nope?q=${PLANTED}`, method: PLANTED }, { routePath: `/${PLANTED}/page` });
    expect(onlyEvent().event.tags).toEqual({ runtime: "server", route: "unmatched" });
    expectNothingPlanted();
  });
});

describe("server client: unapproved telemetry is off", () => {
  it("installs only linked errors and de-duplication, with tracing, breadcrumbs and client reports off", () => {
    const client = startServerErrorReporting(CONFIG, captureTransport(sink));
    const options = client.getOptions();
    expect(options.integrations.map((integration) => integration.name).sort()).toEqual(["Dedupe", "LinkedErrors"]);
    expect(options.tracesSampleRate).toBeUndefined();
    expect(options.tracesSampler).toBeUndefined();
    expect(options.sendClientReports).toBe(false);
    expect(options.maxBreadcrumbs).toBe(0);
    expect(options.traceLifecycle).toBe("static");
    expect(options.dataCollection).toMatchObject({ userInfo: false, cookies: false, httpHeaders: false, httpBodies: [], urlQueryParams: false, stackFrameVariables: false, frameContextLines: 0 });
  });

  it("sends nothing for a captured message or a dropped event", async () => {
    const client = startServerErrorReporting(CONFIG, captureTransport(sink));
    client.captureMessage(`message ${PLANTED}`);
    client.recordDroppedEvent("before_send", "error");
    await client.flush(1000);
    expect(sink).toHaveLength(0);
  });

  it("is dormant until started, and a failing transport never throws into the caller", async () => {
    await reportServerRequestError(new Error("not started"), REQUEST, CONTEXT);
    expect(sink).toHaveLength(0);
    startServerErrorReporting(CONFIG, () => ({ send: () => Promise.reject(new Error("down")), flush: () => Promise.resolve(true) }));
    await expect(reportServerRequestError(new Error("transport down"), REQUEST, CONTEXT)).resolves.toBeUndefined();
  });
});
