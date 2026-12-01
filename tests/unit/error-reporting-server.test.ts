import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { runInThisContext } from "node:vm";
import { getGlobalScope, getIsolationScope } from "@sentry/core";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import {
  captureTransport,
  forbidNetwork,
  keyPaths,
  LONG_ID_DSN,
  LONG_ID_ENVELOPE_URL,
  parseEnvelope,
  SERVER_EVENT_PATHS,
  tokenLike,
  type CapturedRequest,
} from "../fixtures/sentry-envelope";
import {
  reportServerRequestError,
  startServerErrorReporting,
  stopServerErrorReporting,
} from "@/lib/observability/errorReporting/server";
import { NODE_INTERNAL, UNRECOGNIZED_LOCATION, type ErrorReportingConfig } from "@/lib/observability/errorReporting/policy";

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

async function report(error: unknown, request: object = REQUEST, context: object = CONTEXT, root?: string) {
  startServerErrorReporting(CONFIG, captureTransport(sink), root);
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

describe("server client: configuration with long Sentry ids (F-1)", () => {
  it("initializes with a long-id DSN and posts to that project's envelope endpoint", async () => {
    startServerErrorReporting({ dsn: LONG_ID_DSN, environment: "production", release: RELEASE }, captureTransport(sink));
    await reportServerRequestError(new Error("Unexpected intake limit result"), { path: "/api/early-access", method: "POST" }, {});
    expect(sink).toHaveLength(1);
    expect(sink[0].url).toBe(LONG_ID_ENVELOPE_URL);
    expect(keyPaths(parseEnvelope(sink[0].body).items[0].payload)).toEqual([...SERVER_EVENT_PATHS, "exception.values[].value"].sort());
  });
});

// F-2: stack strings. A synthetic deployment root holds one build-output file and one dependency
// file; every other location in these stacks is either absent from disk or outside the root.
describe("server stack frames: recognized code locations only (F-2)", () => {
  const TOKENS = tokenLike(PLANTED);
  let root: string;
  const files = [".next/server/chunks/ssr/app-page.js", "node_modules/next/dist/server/app-render.js"];

  beforeAll(() => {
    root = mkdtempSync(join(tmpdir(), "o3a-frames-"));
    for (const file of files) {
      mkdirSync(dirname(join(root, file)), { recursive: true });
      writeFileSync(join(root, file), "// synthetic build file\n");
    }
  });
  afterAll(() => rmSync(root, { recursive: true, force: true }));

  function withStack(error: Error, lines: string[]) {
    error.stack = [`${error.name}: ${error.message}`, ...lines].join("\n");
    return error;
  }

  function sentFrames() {
    const { event } = onlyEvent();
    return (event.exception.values as Array<{ type: string; stacktrace?: { frames: Array<Record<string, unknown>> } }>).map((value) => value.stacktrace?.frames ?? []);
  }

  function expectNoTokens() {
    expectNothingPlanted();
    for (const request of sink) for (const token of TOKENS) expect(request.body).not.toContain(token);
  }

  it("keeps existing build and dependency files as relative paths and line numbers, never function names", async () => {
    const error = withStack(new Error("x"), [
      `    at ${TOKENS[0]} (${root}/.next/server/chunks/ssr/app-page.js:12:34)`,
      `    at Object.handler [as ${TOKENS[1]}] (${root}/node_modules/next/dist/server/app-render.js:7:8)`,
      `    at process.processTicksAndRejections (node:internal/process/task_queues:105:5)`,
      `    at async ${TOKENS[2]} (file://${root}/.next/server/chunks/ssr/app-page.js:40:1)`,
    ]);
    await report(error, REQUEST, CONTEXT, root);
    expectNoTokens();
    expect(sentFrames()).toEqual([[
      { filename: ".next/server/chunks/ssr/app-page.js", lineno: 40 },
      { filename: NODE_INTERNAL, lineno: 105 },
      { filename: "node_modules/next/dist/server/app-render.js", lineno: 7 },
      { filename: ".next/server/chunks/ssr/app-page.js", lineno: 12 },
    ]]);
  });

  it("drops planted filenames, file URLs and sourceURL-style names, including in nested causes", async () => {
    const planted = (token: string) => [
      `    at load (${root}/.next/server/chunks/${token}.js:1:2)`,
      `    at load (${root}/node_modules/${token}/index.js:3:4)`,
      `    at load (file:///home/${token}/project/src/app/page.tsx:5:6)`,
      `    at load (${token}:7:8)`,
      `    at load (${token}.js:9:10)`,
      `    at load (${root}/.next/server/../../${token}.js:11:12)`,
      `    at async Promise.all (index ${token})`,
      `    at load (data:text/javascript;base64,${token}:1:1)`,
    ];
    const cause = withStack(new RangeError("inner"), planted(TOKENS[3]));
    const error = withStack(new TypeError("outer", { cause }), planted(TOKENS[0]));
    await report(error, REQUEST, CONTEXT, root);
    expectNoTokens();
    const frames = sentFrames();
    expect(frames).toHaveLength(2);
    for (const list of frames) {
      expect(list.length).toBeGreaterThan(0);
      for (const frame of list) {
        expect(Object.keys(frame).every((key) => key === "filename" || key === "lineno")).toBe(true);
        expect(frame.filename).toBe(UNRECOGNIZED_LOCATION);
      }
    }
  });

  it("drops real computed, renamed and sourceURL function and file names from thrown errors", async () => {
    // Computed keys and sourceURL names may be any string; an eval'd function name must be an identifier.
    const [sourceName, renamed, computedName, scriptName] = TOKENS;
    const computed = { [computedName]: () => { throw new Error("computed"); } };
    const caught = (fn: () => void) => { try { fn(); } catch (error) { return error as Error; } throw new Error("did not throw"); };

    const fromComputed = caught(() => computed[computedName]());
    const fromRenamed = caught(() => {
      const fn = () => { throw new Error("renamed"); };
      Object.defineProperty(fn, "name", { value: renamed });
      fn();
    });
    // eval with a sourceURL comment, and a vm script with a planted file name.
    const fromSourceUrl = caught(() => (0, eval)(`(function ${sourceName}() { throw new Error("sourceURL"); })()\n//# sourceURL=${computedName}.js`));
    const fromVm = caught(() => runInThisContext(`(() => { throw new Error("vm"); })()`, { filename: `/var/task/.next/server/${scriptName}.js` }));
    for (const error of [fromComputed, fromRenamed, fromSourceUrl, fromVm]) {
      expect(error.stack).toMatch(/PLANTED/);
      sink.length = 0;
      await report(new Error("wrapper", { cause: error }), REQUEST, CONTEXT, root);
      expectNoTokens();
    }
  });

  it("recognizes the real dependency frames of an error thrown here, relative to the root", async () => {
    sink.length = 0;
    await report(new Error("real stack"), REQUEST, CONTEXT, process.cwd());
    const filenames = sentFrames().flat().map((frame) => frame.filename as string);
    expect(filenames.some((file) => file.startsWith("node_modules/"))).toBe(true);
    for (const file of filenames) {
      expect(file.startsWith("/") || file.includes(process.cwd())).toBe(false);
      expect([UNRECOGNIZED_LOCATION, NODE_INTERNAL, "<anonymous>", "native"].includes(file) || /^(?:node_modules|\.next\/server)\//.test(file), file).toBe(true);
    }
  });
});
