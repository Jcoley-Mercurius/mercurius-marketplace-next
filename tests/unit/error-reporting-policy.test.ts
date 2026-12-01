import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import type { ErrorEvent } from "@sentry/core";
import { afterEach, describe, expect, it, vi } from "vitest";
import { FORMER_SAFE_FILE, FORMER_SAFE_FUNCTION, keyPaths, LONG_ID_DSN, tokenLike } from "../fixtures/sentry-envelope";
import { browserErrorReportingConfig, serverErrorReportingConfig } from "@/lib/observability/errorReporting/config";
import {
  allowlistEvent,
  APPROVED_EXCEPTION_TYPES,
  browserFrameLocation,
  browserFromUserAgent,
  CODE_DEFINED_MESSAGES,
  frameFiles,
  errorReportingConfig,
  MAX_EXCEPTIONS,
  MAX_FRAMES,
  NODE_INTERNAL,
  osFromUserAgent,
  routeTemplate,
  routeTemplateFromRoutePath,
  staticScriptPath,
  serverFrameLocation,
  UNLISTED_TYPE,
  UNMATCHED_ROUTE,
  UNRECOGNIZED_LOCATION,
  type FrameLocator,
} from "@/lib/observability/errorReporting/policy";
import { ROUTE_TEMPLATES } from "@/lib/observability/errorReporting/routeTemplates";

// TRACE-162 (Phase 7 O3a, DEC-2026-074): the error-report allowlist, configuration gate and
// route templates. The SDK payload tests are error-reporting-server/-browser.test.ts.

const DSN = "https://0123456789abcdef0123456789abcdef@o1.ingest.us.sentry.io/2";
const SHA = "c".repeat(40);
const PLANTED = "PLANTED";

afterEach(() => vi.unstubAllEnvs());

describe("configuration gate: dormant unless a valid DSN and Vercel Production", () => {
  it("is off without a DSN, outside Production, and for a malformed DSN", () => {
    expect(errorReportingConfig({ dsn: undefined, vercelEnv: "production", commitSha: SHA })).toBeNull();
    expect(errorReportingConfig({ dsn: "", vercelEnv: "production", commitSha: SHA })).toBeNull();
    for (const vercelEnv of [undefined, "", "preview", "development", "Production", "production "]) {
      expect(errorReportingConfig({ dsn: DSN, vercelEnv, commitSha: SHA })).toBeNull();
    }
    for (const dsn of [
      "http://0123456789abcdef0123456789abcdef@o1.ingest.us.sentry.io/2",
      "https://0123456789abcdef0123456789abcdef@o1.ingest.us.sentry.io.evil.example/2",
      "https://0123456789abcdef0123456789abcdef@example.com/2",
      "https://0123456789abcdef0123456789abcdef:secret@o1.ingest.us.sentry.io/2",
      "https://0123456789abcdef0123456789abcdef@o1.ingest.us.sentry.io/2/extra",
      `${DSN} `,
      "https://PUBLICKEY@o1.ingest.us.sentry.io/2",
      // Host: lookalikes, other domains, a port, a missing or non-numeric organization id.
      "https://0123456789abcdef0123456789abcdef@o4508123456789012.ingest.us.sentry.io.evil.example/4508123456789013",
      "https://0123456789abcdef0123456789abcdef@o4508123456789012.ingest.us.sentry.iox/4508123456789013",
      "https://0123456789abcdef0123456789abcdef@o4508123456789012.ingestXus.sentry.io/4508123456789013",
      "https://0123456789abcdef0123456789abcdef@o4508123456789012.ingest.eu.sentry.io/4508123456789013",
      "https://0123456789abcdef0123456789abcdef@evil.example/o4508123456789012.ingest.us.sentry.io/4508123456789013",
      "https://0123456789abcdef0123456789abcdef@evil.example@o4508123456789012.ingest.us.sentry.io/4508123456789013",
      "https://0123456789abcdef0123456789abcdef@o4508123456789012.ingest.us.sentry.io:443/4508123456789013",
      "https://0123456789abcdef0123456789abcdef@o.ingest.us.sentry.io/4508123456789013",
      "https://0123456789abcdef0123456789abcdef@oabc.ingest.us.sentry.io/4508123456789013",
      "https://0123456789abcdef0123456789abcdef@ingest.us.sentry.io/4508123456789013",
      "https://0123456789abcdef0123456789abcdef@O4508123456789012.INGEST.US.SENTRY.IO/4508123456789013",
      // Path and URL components: extra segments, no id, a non-numeric id, query, fragment, traversal.
      "https://0123456789abcdef0123456789abcdef@o4508123456789012.ingest.us.sentry.io/",
      "https://0123456789abcdef0123456789abcdef@o4508123456789012.ingest.us.sentry.io",
      "https://0123456789abcdef0123456789abcdef@o4508123456789012.ingest.us.sentry.io/api/4508123456789013",
      "https://0123456789abcdef0123456789abcdef@o4508123456789012.ingest.us.sentry.io//4508123456789013",
      "https://0123456789abcdef0123456789abcdef@o4508123456789012.ingest.us.sentry.io/4508123456789013/",
      "https://0123456789abcdef0123456789abcdef@o4508123456789012.ingest.us.sentry.io/project",
      "https://0123456789abcdef0123456789abcdef@o4508123456789012.ingest.us.sentry.io/4508123456789013?x=1",
      "https://0123456789abcdef0123456789abcdef@o4508123456789012.ingest.us.sentry.io/4508123456789013#x",
      "https://0123456789abcdef0123456789abcdef@o4508123456789012.ingest.us.sentry.io/../4508123456789013",
      // Key: secret, too short, too long, uppercase, missing.
      "https://0123456789abcdef0123456789abcdef:0123456789abcdef0123456789abcdef@o4508123456789012.ingest.us.sentry.io/4508123456789013",
      "https://0123456789abcdef0123456789abcde@o4508123456789012.ingest.us.sentry.io/4508123456789013",
      "https://0123456789abcdef0123456789abcdef0@o4508123456789012.ingest.us.sentry.io/4508123456789013",
      "https://0123456789ABCDEF0123456789ABCDEF@o4508123456789012.ingest.us.sentry.io/4508123456789013",
      "https://o4508123456789012.ingest.us.sentry.io/4508123456789013",
      // Scheme and whitespace.
      "http://0123456789abcdef0123456789abcdef@o4508123456789012.ingest.us.sentry.io/4508123456789013",
      `${LONG_ID_DSN}\n`,
      ` ${LONG_ID_DSN}`,
    ]) {
      expect(errorReportingConfig({ dsn, vercelEnv: "production", commitSha: SHA }), dsn).toBeNull();
    }
  });

  it("is on for a valid DSN in Production, with a release only for a commit SHA", () => {
    expect(errorReportingConfig({ dsn: DSN, vercelEnv: "production", commitSha: SHA })).toEqual({ dsn: DSN, environment: "production", release: SHA });
    expect(errorReportingConfig({ dsn: DSN, vercelEnv: "production", commitSha: "main" })?.release).toBeUndefined();
    expect(errorReportingConfig({ dsn: "https://0123456789abcdef0123456789abcdef@o12.ingest.sentry.io/345", vercelEnv: "production", commitSha: undefined })).not.toBeNull();
  });

  it("accepts organization and project ids of any length (F-1: no 12-digit limit)", () => {
    for (const dsn of [
      LONG_ID_DSN,
      "https://0123456789abcdef0123456789abcdef@o4508123456789012.ingest.de.sentry.io/4508123456789013",
      "https://0123456789abcdef0123456789abcdef@o4508123456789012.ingest.sentry.io/4508123456789013",
      `https://0123456789abcdef0123456789abcdef@o${"9".repeat(24)}.ingest.us.sentry.io/${"8".repeat(24)}`,
    ]) {
      expect(errorReportingConfig({ dsn, vercelEnv: "production", commitSha: SHA }), dsn).toEqual({ dsn, environment: "production", release: SHA });
    }
  });

  it("reads the browser and server variables, which are unset in local and CI runs", () => {
    vi.stubEnv("NEXT_PUBLIC_SENTRY_DSN", "");
    vi.stubEnv("NEXT_PUBLIC_VERCEL_ENV", "");
    vi.stubEnv("VERCEL_ENV", "");
    expect(browserErrorReportingConfig()).toBeNull();
    expect(serverErrorReportingConfig()).toBeNull();
    vi.stubEnv("NEXT_PUBLIC_SENTRY_DSN", DSN);
    expect(browserErrorReportingConfig()).toBeNull();
    expect(serverErrorReportingConfig()).toBeNull();
    vi.stubEnv("NEXT_PUBLIC_VERCEL_ENV", "production");
    expect(browserErrorReportingConfig()?.dsn).toBe(DSN);
    expect(serverErrorReportingConfig()).toBeNull();
    vi.stubEnv("VERCEL_ENV", "production");
    vi.stubEnv("VERCEL_GIT_COMMIT_SHA", SHA);
    expect(serverErrorReportingConfig()).toEqual({ dsn: DSN, environment: "production", release: SHA });
  });
});

function appRoutes(dir: string, root = dir): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) return appRoutes(full, root);
    if (!/^(page|route)\.(tsx?|jsx?)$/.test(name)) return [];
    const route = `/${relative(root, dir)}`.replace(/\\/g, "/").replace(/\/\([^/)]*\)/g, "").replace(/\/$/, "");
    return [route === "" ? "/" : route];
  });
}

describe("route templates", () => {
  it("lists exactly the App Router pages and route handlers", () => {
    const actual = [...new Set(appRoutes(join(process.cwd(), "src/app")))].sort();
    expect([...ROUTE_TEMPLATES].sort()).toEqual(actual);
    expect(ROUTE_TEMPLATES).toContain("/api/health");
  });

  it("maps a concrete path to its template and drops the query and fragment", () => {
    expect(routeTemplate("/providers/6f1c2a9e-3b4d-4c5e-8f60-718293a4b5c6?email=a@b.c#x")).toBe("/providers/[id]");
    expect(routeTemplate("/checkout/123?session=abc")).toBe("/checkout/[snapshotId]");
    expect(routeTemplate("/set-password?code=abc&token_hash=def")).toBe("/set-password");
    expect(routeTemplate("/api/early-access/unsubscribe?token=abc")).toBe("/api/early-access/unsubscribe");
    expect(routeTemplate("/faq/")).toBe("/faq");
    expect(routeTemplate("/")).toBe("/");
    expect(routeTemplate("/api/health")).toBe("/api/health");
  });

  it("returns unmatched for anything that is not a known route", () => {
    for (const path of ["/nope", "/providers/a/b", "/providers//", "//evil.example/x", "https://x.example/faq", "faq", "", undefined, 7]) {
      expect(routeTemplate(path)).toBe(UNMATCHED_ROUTE);
    }
  });

  it("maps a Next.js route file path, used only when the request path does not match", () => {
    expect(routeTemplateFromRoutePath("/app/api/health/route")).toBe("/api/health");
    expect(routeTemplateFromRoutePath("/(homeowner)/account/page")).toBe("/account");
    expect(routeTemplateFromRoutePath("/admin/vendors/[id]/page")).toBe("/admin/vendors/[id]");
    expect(routeTemplateFromRoutePath("/page")).toBe("/");
    expect(routeTemplateFromRoutePath("/src/app/faq/page")).toBe("/faq");
    expect(routeTemplateFromRoutePath("/unknown/page")).toBe(UNMATCHED_ROUTE);
    expect(routeTemplateFromRoutePath(undefined)).toBe(UNMATCHED_ROUTE);
  });
});

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    return statSync(full).isDirectory() ? sourceFiles(full) : /\.(ts|tsx)$/.test(name) ? [full] : [];
  });
}

describe("approved exception types and code-defined messages", () => {
  it("lists only messages that are string literals elsewhere in Mercurius code", () => {
    const policyFile = join(process.cwd(), "src/lib/observability/errorReporting/policy.ts");
    const source = sourceFiles(join(process.cwd(), "src")).filter((file) => file !== policyFile).map((file) => readFileSync(file, "utf8")).join("\n");
    for (const message of CODE_DEFINED_MESSAGES) {
      expect(source.includes(`"${message}"`), message).toBe(true);
      expect(message).not.toMatch(/\$\{|@|\d{3,}/);
    }
  });

  it("names types from a fixed list", () => {
    expect(APPROVED_EXCEPTION_TYPES.has("TypeError")).toBe(true);
    expect(APPROVED_EXCEPTION_TYPES.has(UNLISTED_TYPE)).toBe(false);
  });
});

describe("browser and OS reduced to a name and major version", () => {
  it.each([
    ["Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/151.0.7012.88 Safari/537.36", { name: "Chrome", version: "151" }, { name: "Windows" }],
    ["Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/151.0.0.0 Safari/537.36 Edg/151.0.3405.52", { name: "Edge", version: "151" }, { name: "Windows" }],
    ["Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.6 Mobile/15E148 Safari/604.1", { name: "Safari", version: "18" }, { name: "iOS", version: "18" }],
    ["Mozilla/5.0 (Macintosh; Intel Mac OS X 10.15; rv:146.0) Gecko/20100101 Firefox/146.0", { name: "Firefox", version: "146" }, { name: "macOS" }],
    ["Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/151.0.0.0 Mobile Safari/537.36", { name: "Chrome", version: "151" }, { name: "Android", version: "15" }],
    ["Mozilla/5.0 (Linux; Android 14; SM-S921U) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/28.0 Chrome/130.0.0.0 Mobile Safari/537.36", { name: "Samsung Internet", version: "28" }, { name: "Android", version: "14" }],
    [`custom-agent ${PLANTED}/9`, { name: "Other" }, { name: "Other" }],
  ])("%s", (agent, browser, os) => {
    expect(browserFromUserAgent(agent)).toEqual(browser);
    expect(osFromUserAgent(agent)).toEqual(os);
  });
});

const ORIGIN = "https://mercuriusmarketplace.com";
const LOADED = `${ORIGIN}/_next/static/chunks/app-1a2b.js`;
// The candidate paths already matched against the build-scripts list (browser.ts does the matching).
const PAGE = { origin: ORIGIN, buildScripts: new Set(["/_next/static/chunks/app-1a2b.js"]) };
const ROOT = "/var/task";
const EXISTING = new Set([`${ROOT}/.next/server/chunks/ssr/app-page.js`, `${ROOT}/node_modules/next/dist/server/app-render.js`]);
const CODE = { root: ROOT, isFile: (path: string) => EXISTING.has(path) };
const TOKENS = tokenLike(PLANTED);

describe("stack frame locations: recognized code only (F-2)", () => {
  it("plants credential-shaped strings that the former character rules allowed", () => {
    for (const token of TOKENS) {
      expect(FORMER_SAFE_FUNCTION.test(token), token).toBe(true);
      expect(FORMER_SAFE_FILE.test(`/var/task/.next/server/chunks/${token}.js`), token).toBe(true);
    }
  });

  it("browser: keeps the /_next/static path of one of this build's scripts on the page's origin", () => {
    expect(browserFrameLocation(`${LOADED}?dpl=${PLANTED}#${PLANTED}`, PAGE)).toBe("/_next/static/chunks/app-1a2b.js");
    expect(browserFrameLocation("<anonymous>", PAGE)).toBe("<anonymous>");
    expect(browserFrameLocation("native", PAGE)).toBe("native");
    expect(staticScriptPath(`${LOADED}?dpl=1#x`, ORIGIN)).toBe("/_next/static/chunks/app-1a2b.js");
    expect(staticScriptPath("blob:https://mercuriusmarketplace.com/1", ORIGIN)).toBeUndefined();
    expect(staticScriptPath(`${ORIGIN}/providers/x`, ORIGIN)).toBeUndefined();
    expect(staticScriptPath(LOADED, undefined)).toBeUndefined();
  });

  it("browser: everything else is unrecognized, however it is spelled", () => {
    for (const token of TOKENS) {
      for (const file of [
        `${ORIGIN}/_next/static/chunks/${token}.js`, // well-formed, but not one of the build's scripts
        `https://cdn.example.com/_next/static/chunks/app-1a2b.js?k=${token}`, // a build path, other origin
        `${ORIGIN}/providers/${token}`, // an inline script reports the page URL
        `${ORIGIN}/_next/image/${token}.js`, // outside /_next/static
        token, // a //# sourceURL= name
        `${token}.js`,
        `webpack://_N_E/${token}.js`,
        `file:///Users/${token}/project/app.js`,
        `blob:${ORIGIN}/${token}`,
        `data:text/javascript;base64,${token}`,
        `chrome-extension://${token}/content.js`,
        `<data:text/javascript,${token}>`,
      ]) {
        expect(browserFrameLocation(file, PAGE), file).toBe(UNRECOGNIZED_LOCATION);
      }
    }
    // A page with no origin, or no build-scripts list (failed, slow or malformed), recognizes nothing.
    expect(browserFrameLocation(LOADED, { origin: undefined, buildScripts: PAGE.buildScripts })).toBe(UNRECOGNIZED_LOCATION);
    expect(browserFrameLocation(LOADED, { origin: ORIGIN, buildScripts: new Set() })).toBe(UNRECOGNIZED_LOCATION);
    // Only /_next/static/ scripts can be recognized, even if a list named another path.
    expect(browserFrameLocation(`${ORIGIN}/providers/x`, { origin: ORIGIN, buildScripts: new Set(["/providers/x"]) })).toBe(UNRECOGNIZED_LOCATION);
  });

  it("browser: lists every distinct raw frame file of an event for the build-scripts check", () => {
    const event = {
      exception: {
        values: [
          { stacktrace: { frames: [{ filename: LOADED }, { abs_path: `${ORIGIN}/x.js` }, { filename: "" }, {}] } },
          { stacktrace: { frames: [{ filename: LOADED }] } },
          {},
        ],
      },
    } as ErrorEvent;
    expect(frameFiles(event)).toEqual([LOADED, `${ORIGIN}/x.js`]);
    expect(frameFiles({ type: undefined } as ErrorEvent)).toEqual([]);
  });

  it("server: keeps an existing build-output or dependency file, relative to the root", () => {
    expect(serverFrameLocation(`${ROOT}/.next/server/chunks/ssr/app-page.js`, CODE)).toBe(".next/server/chunks/ssr/app-page.js");
    expect(serverFrameLocation(`${ROOT}/node_modules/next/dist/server/app-render.js`, CODE)).toBe("node_modules/next/dist/server/app-render.js");
    expect(serverFrameLocation(`file://${ROOT}/.next/server/chunks/ssr/app-page.js`, CODE)).toBe(".next/server/chunks/ssr/app-page.js");
    expect(serverFrameLocation("node:internal/process/task_queues", CODE)).toBe(NODE_INTERNAL);
    expect(serverFrameLocation(`node:${PLANTED}`, CODE)).toBe(NODE_INTERNAL);
    expect(serverFrameLocation("<anonymous>", CODE)).toBe("<anonymous>");
  });

  it("server: everything else is unrecognized, however it is spelled", () => {
    for (const token of TOKENS) {
      for (const file of [
        `${ROOT}/.next/server/chunks/${token}.js`, // well-formed, does not exist
        `${ROOT}/node_modules/${token}/index.js`,
        `${ROOT}/src/app/${token}.ts`, // outside the build output and dependencies
        `${ROOT}/.next/server/../../../home/${token}.js`,
        `${ROOT}/.next/server/./chunks/ssr/app-page.js?${token}`,
        `/home/${token}/project/.next/server/chunks/ssr/app-page.js`, // another root
        `file:///home/${token}/project/app.js`,
        `file://${ROOT}/.next/server/chunks/%E0%A4%A.js${token}`,
        token, // a //# sourceURL= or vm script name
        `${token}.js`,
        `<data:text/javascript;base64,${token}>`,
        `index ${token}`,
      ]) {
        expect(serverFrameLocation(file, CODE), file).toBe(UNRECOGNIZED_LOCATION);
      }
    }
    expect(serverFrameLocation(`${ROOT}/.next/server/../server/chunks/ssr/app-page.js`, { root: ROOT, isFile: () => true })).toBe(UNRECOGNIZED_LOCATION);
    expect(serverFrameLocation(`${ROOT}/.next/server/chunks/ssr/app-page.js`, { root: "", isFile: () => true })).toBe(UNRECOGNIZED_LOCATION);
  });
});

const browserLocate: FrameLocator = (file) => browserFrameLocation(file, PAGE);
const serverLocate: FrameLocator = (file) => serverFrameLocation(file, CODE);

// Every field a Sentry error event can carry, each holding a planted value.
function plantedEvent(): ErrorEvent {
  const frame = (n: number) => ({
    filename: n === 2 ? `https://mercuriusmarketplace.com/_next/static/chunks/${TOKENS[0]}.js` : `${LOADED}?q=${PLANTED}`, abs_path: `${PLANTED}-abs`, function: TOKENS[n % TOKENS.length],
    module: `${PLANTED}-module`, lineno: n + 1, colno: 9, context_line: `${PLANTED}-line`, pre_context: [`${PLANTED}-pre`],
    post_context: [`${PLANTED}-post`], in_app: true, vars: { email: `${PLANTED}@example.com` }, debug_id: `${PLANTED}-debug`,
    module_metadata: { planted: PLANTED }, instruction_addr: PLANTED, platform: PLANTED,
  });
  return {
    type: undefined, event_id: "0123456789abcdef0123456789abcdef", timestamp: 1_796_000_000, start_timestamp: 1, platform: PLANTED, level: "fatal",
    logger: PLANTED, server_name: `${PLANTED}-host`, release: "d".repeat(40), dist: PLANTED, environment: "production",
    message: `${PLANTED}-message`, logentry: { message: PLANTED, params: [PLANTED] }, transaction: `${PLANTED}-transaction`,
    fingerprint: [PLANTED], modules: { planted: PLANTED }, extra: { planted: PLANTED }, tags: { planted: PLANTED, route: `${PLANTED}-route` },
    user: { id: PLANTED, email: `${PLANTED}@example.com`, ip_address: "203.0.113.77", username: PLANTED, geo: { city: PLANTED } },
    request: { url: `https://mercuriusmarketplace.com/x?${PLANTED}`, method: "POST", data: PLANTED, query_string: PLANTED, cookies: { a: PLANTED }, headers: { cookie: PLANTED, "user-agent": PLANTED }, env: { REMOTE_ADDR: "203.0.113.77" } },
    breadcrumbs: [{ message: PLANTED, category: "console", data: { url: PLANTED } }],
    contexts: { trace: { trace_id: "a".repeat(32), span_id: "b".repeat(16), data: { planted: PLANTED } }, app: { app_name: PLANTED }, device: { model: PLANTED }, os: { name: PLANTED, kernel_version: PLANTED }, culture: { timezone: PLANTED }, response: { status_code: 500, headers: { "set-cookie": PLANTED } }, cloud_resource: { "cloud.region": PLANTED }, state: { state: { value: PLANTED } } },
    debug_meta: { images: [{ type: "sourcemap", code_file: PLANTED, debug_id: PLANTED }] },
    sdk: { name: PLANTED, version: PLANTED, integrations: [PLANTED], packages: [{ name: PLANTED, version: PLANTED }] },
    sdkProcessingMetadata: { normalizedRequest: { headers: { cookie: PLANTED } } },
    spans: [{ span_id: PLANTED } as never], measurements: { planted: { value: 1 } },
    exception: {
      values: [
        { type: "TypeError", value: `inner ${PLANTED}@example.com`, module: PLANTED, thread_id: PLANTED, mechanism: { type: "onerror", handled: false, data: { planted: PLANTED } }, stacktrace: { frames: [frame(1), frame(2)], frames_omitted: [1, 2] as never } },
        { type: `${PLANTED}Error`, value: "Unexpected intake limit result", stacktrace: { frames: [frame(3)] } },
      ],
    },
    threads: { values: [{ id: PLANTED }] } as never,
  } as ErrorEvent;
}

describe("allowlistEvent", () => {
  it("rebuilds the event from the approved fields only", () => {
    const out = allowlistEvent(plantedEvent(), { runtime: "browser", route: "/providers/[id]", method: "GET", userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/151.0.0.0 Safari/537.36", locate: browserLocate });
    expect(JSON.stringify(out)).not.toContain(PLANTED);
    expect(JSON.stringify(out)).not.toContain("203.0.113.77");
    expect(keyPaths(JSON.parse(JSON.stringify(out)))).toEqual([
      "contexts.browser.name", "contexts.browser.version", "contexts.os.name", "environment", "event_id",
      "exception.values[].stacktrace.frames[].filename",
      "exception.values[].stacktrace.frames[].lineno", "exception.values[].type", "exception.values[].value",
      "level", "platform", "release", "tags.http_method", "tags.route", "tags.runtime", "timestamp",
    ]);
    expect(out?.exception?.values).toEqual([
      { type: "TypeError", stacktrace: { frames: [{ filename: "/_next/static/chunks/app-1a2b.js", lineno: 2 }, { filename: UNRECOGNIZED_LOCATION, lineno: 3 }] } },
      { type: UNLISTED_TYPE, value: "Unexpected intake limit result", stacktrace: { frames: [{ filename: "/_next/static/chunks/app-1a2b.js", lineno: 4 }] } },
    ]);
    expect(out?.level).toBe("error");
    expect(out?.platform).toBe("javascript");
  });

  it("drops messages, transactions and other non-exception events", () => {
    expect(allowlistEvent({ type: undefined, message: PLANTED } as ErrorEvent, { runtime: "server", route: "/", locate: serverLocate })).toBeNull();
    expect(allowlistEvent({ type: undefined, exception: { values: [] } } as ErrorEvent, { runtime: "server", route: "/", locate: serverLocate })).toBeNull();
  });

  it("keeps no unknown route, method, environment or release", () => {
    const out = allowlistEvent({ type: undefined, environment: "preview", release: `${PLANTED}`, exception: { values: [{ type: "Error" }] } } as ErrorEvent, { runtime: "server", route: `/providers/${PLANTED}`, method: `${PLANTED}`, locate: serverLocate });
    expect(out?.tags).toEqual({ runtime: "server", route: UNMATCHED_ROUTE });
    expect(out?.environment).toBeUndefined();
    expect(out?.release).toBeUndefined();
    expect(out?.contexts).toBeUndefined();
  });

  it("caps the cause chain and the frames", () => {
    const frames = Array.from({ length: MAX_FRAMES + 20 }, (_, i) => ({ filename: "/var/task/a.js", function: "f", lineno: i + 1 }));
    const values = Array.from({ length: MAX_EXCEPTIONS + 3 }, () => ({ type: "Error", stacktrace: { frames } }));
    const out = allowlistEvent({ type: undefined, exception: { values } } as ErrorEvent, { runtime: "server", route: "/", locate: serverLocate });
    expect(out?.exception?.values).toHaveLength(MAX_EXCEPTIONS);
    expect(out?.exception?.values?.[0].stacktrace?.frames).toHaveLength(MAX_FRAMES);
    expect(out?.exception?.values?.[0].stacktrace?.frames?.at(-1)?.lineno).toBe(MAX_FRAMES + 20);
  });
});
