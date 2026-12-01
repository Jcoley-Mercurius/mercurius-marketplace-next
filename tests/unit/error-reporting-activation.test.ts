import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LONG_ID_DSN } from "../fixtures/sentry-envelope";

// TRACE-162 (Phase 7 O3a, DEC-2026-074): both instrumentation entry points leave error reporting
// dormant, without even loading the SDK module, unless a valid DSN and Vercel Production are set.

const DSN = "https://0123456789abcdef0123456789abcdef@o1.ingest.us.sentry.io/2";
const server = { startServerErrorReporting: vi.fn(), reportServerRequestError: vi.fn() };
const browser = { startBrowserErrorReporting: vi.fn() };
const serverModuleLoaded = vi.fn();
const browserModuleLoaded = vi.fn();

vi.mock("@/lib/observability/errorReporting/server", () => {
  serverModuleLoaded();
  return server;
});
vi.mock("@/lib/observability/errorReporting/browser", () => {
  browserModuleLoaded();
  return browser;
});
vi.mock("@/lib/analytics/client", () => ({ installAnalytics: vi.fn(), stopAnalyticsReplay: vi.fn() }));

beforeEach(() => {
  vi.resetModules();
  vi.clearAllMocks();
  for (const name of ["NEXT_PUBLIC_SENTRY_DSN", "NEXT_PUBLIC_VERCEL_ENV", "VERCEL_ENV", "VERCEL_GIT_COMMIT_SHA", "NEXT_PUBLIC_VERCEL_GIT_COMMIT_SHA"]) vi.stubEnv(name, "");
  vi.stubEnv("NEXT_RUNTIME", "nodejs");
});
afterEach(() => vi.unstubAllEnvs());

const REQUEST = { path: "/faq", method: "GET", headers: {} };
const CONTEXT = { routerKind: "App Router", routePath: "/faq/page", routeType: "render", renderSource: "server-rendering", revalidateReason: undefined, renderType: "dynamic" } as const;

describe("server instrumentation", () => {
  it.each([
    ["no configuration", {}],
    ["a DSN outside Production", { NEXT_PUBLIC_SENTRY_DSN: DSN, VERCEL_ENV: "preview" }],
    ["Production without a DSN", { VERCEL_ENV: "production" }],
    ["a malformed DSN in Production", { NEXT_PUBLIC_SENTRY_DSN: "https://example.com/1", VERCEL_ENV: "production" }],
  ])("stays dormant with %s", async (_label, env: Record<string, string>) => {
    for (const [name, value] of Object.entries(env)) vi.stubEnv(name, value);
    const instrumentation = await import("@/instrumentation");
    await instrumentation.register();
    await instrumentation.onRequestError(new Error("x"), REQUEST, CONTEXT);
    expect(serverModuleLoaded).not.toHaveBeenCalled();
  });

  it("stays dormant in the Edge runtime even when configured", async () => {
    vi.stubEnv("NEXT_RUNTIME", "edge");
    vi.stubEnv("NEXT_PUBLIC_SENTRY_DSN", DSN);
    vi.stubEnv("VERCEL_ENV", "production");
    const instrumentation = await import("@/instrumentation");
    await instrumentation.register();
    await instrumentation.onRequestError(new Error("x"), REQUEST, CONTEXT);
    expect(serverModuleLoaded).not.toHaveBeenCalled();
  });

  it("starts and reports only with a valid DSN in Vercel Production", async () => {
    vi.stubEnv("NEXT_PUBLIC_SENTRY_DSN", DSN);
    vi.stubEnv("VERCEL_ENV", "production");
    vi.stubEnv("VERCEL_GIT_COMMIT_SHA", "e".repeat(40));
    const instrumentation = await import("@/instrumentation");
    await instrumentation.register();
    expect(server.startServerErrorReporting).toHaveBeenCalledWith({ dsn: DSN, environment: "production", release: "e".repeat(40) });
    const error = new Error("x");
    await instrumentation.onRequestError(error, REQUEST, CONTEXT);
    expect(server.reportServerRequestError).toHaveBeenCalledWith(error, REQUEST, CONTEXT);
  });

  it("starts with a DSN whose organization and project ids are longer than 12 digits (F-1)", async () => {
    vi.stubEnv("NEXT_PUBLIC_SENTRY_DSN", LONG_ID_DSN);
    vi.stubEnv("VERCEL_ENV", "production");
    const instrumentation = await import("@/instrumentation");
    await instrumentation.register();
    expect(server.startServerErrorReporting).toHaveBeenCalledWith({ dsn: LONG_ID_DSN, environment: "production", release: undefined });
  });
});

describe("client instrumentation", () => {
  it("never loads the browser SDK module without configuration", async () => {
    vi.stubEnv("NEXT_PUBLIC_SENTRY_DSN", DSN);
    vi.stubEnv("NEXT_PUBLIC_VERCEL_ENV", "preview");
    await import("@/instrumentation-client");
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(browserModuleLoaded).not.toHaveBeenCalled();
    expect(browser.startBrowserErrorReporting).not.toHaveBeenCalled();
  });

  it("starts browser reporting with a valid DSN in Vercel Production", async () => {
    vi.stubEnv("NEXT_PUBLIC_SENTRY_DSN", DSN);
    vi.stubEnv("NEXT_PUBLIC_VERCEL_ENV", "production");
    await import("@/instrumentation-client");
    await vi.waitFor(() => expect(browser.startBrowserErrorReporting).toHaveBeenCalledWith({ dsn: DSN, environment: "production", release: undefined }));
  });

  it("starts browser reporting with a long-id DSN (F-1)", async () => {
    vi.stubEnv("NEXT_PUBLIC_SENTRY_DSN", LONG_ID_DSN);
    vi.stubEnv("NEXT_PUBLIC_VERCEL_ENV", "production");
    await import("@/instrumentation-client");
    await vi.waitFor(() => expect(browser.startBrowserErrorReporting).toHaveBeenCalledWith({ dsn: LONG_ID_DSN, environment: "production", release: undefined }));
  });
});
