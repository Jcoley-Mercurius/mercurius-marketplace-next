import type { ErrorEvent, Exception, StackFrame } from "@sentry/core";
import { NEXT_STATIC_SCRIPT } from "./buildScripts";
import { ROUTE_TEMPLATES } from "./routeTemplates";

// TRACE-162 (Phase 7 O3a, DEC-2026-074): what an error report may contain.
//
// The approved data (O3 decision card §1) is: exception type; stack frames (file, function,
// line); release; environment; server or browser; route without the query string; HTTP method
// and status; the O1 request id; timestamp; browser and OS name with major version; and the
// exception message only when its text is fixed in Mercurius code.
//
// `allowlistEvent` builds a NEW event from those fields only. Nothing from the SDK's event is
// spread or copied wholesale, so a field the SDK adds in a later version is dropped by default.
// Of a stack frame, only a recognized file location and the line are sent (see `frame` below).
// The SDK still adds its own metadata after this hook (`sdk`, the envelope header); the unit tests
// pin that part of the outbound payload too.
//
// This module is pure: no SDK runtime import, no environment read, no I/O.

export type Runtime = "server" | "browser";

export type ErrorReportingConfig = Readonly<{
  dsn: string;
  environment: "production";
  release: string | undefined;
}>;

// A Sentry SaaS DSN: HTTPS, a 32-hex public key and nothing else before the host, the
// `o<organization id>.ingest[.us|.de].sentry.io` host with no port, and a path that is only the
// numeric project id. The ids are numeric but their length is not fixed (current Sentry ids are
// 16 digits or more), so no digit limit is applied. Anything else (another host, a port, a longer
// path, a query, a secret key, whitespace) leaves error reporting off.
const SENTRY_DSN = /^https:\/\/[0-9a-f]{32}@o\d+\.ingest(?:\.(?:us|de))?\.sentry\.io\/\d+$/;
const COMMIT_SHA = /^[0-9a-f]{40}$/;

/**
 * Error reporting is on only when a well-formed DSN is configured AND the deployment is Vercel
 * Production. Missing or malformed configuration, local runs, CI and any other environment all
 * return null: the SDK is then never loaded or initialized.
 */
export function errorReportingConfig(source: {
  dsn: string | undefined;
  vercelEnv: string | undefined;
  commitSha: string | undefined;
}): ErrorReportingConfig | null {
  if (source.vercelEnv !== "production") return null;
  if (typeof source.dsn !== "string" || !SENTRY_DSN.test(source.dsn)) return null;
  const release = typeof source.commitSha === "string" && COMMIT_SHA.test(source.commitSha) ? source.commitSha : undefined;
  return { dsn: source.dsn, environment: "production", release };
}

// Exception types that may be reported by name. Any other name (a library's custom class, or an
// `error.name` assigned at run time, which can hold any text) is reported as UNLISTED_TYPE.
export const APPROVED_EXCEPTION_TYPES: ReadonlySet<string> = new Set([
  // JavaScript built-ins
  "Error", "TypeError", "RangeError", "ReferenceError", "SyntaxError", "URIError", "EvalError", "AggregateError",
  // Browser DOMException names and loader failures
  "AbortError", "TimeoutError", "NetworkError", "SecurityError", "QuotaExceededError", "NotAllowedError",
  "NotFoundError", "InvalidStateError", "DataCloneError", "ChunkLoadError",
  // Set by the SDK for a promise rejected with a non-Error value
  "UnhandledRejection",
  // Mercurius classes that set their own name
  "EnvironmentConfigurationError", "PackageVersionError",
]);
export const UNLISTED_TYPE = "UnlistedError";

// Messages whose whole text is a string literal in Mercurius code, so they can carry no customer,
// request or provider data. Only an exact match is sent; every other message is dropped and the
// type and stack remain. tests/unit/error-reporting-policy.test.ts checks each entry is a literal
// in src/. Add an entry only for a message written in code, never one built from a value.
export const CODE_DEFINED_MESSAGES: ReadonlySet<string> = new Set([
  "useAuth must be used within AuthProvider",
  "Unexpected early-access outcome",
  "Unexpected early-access management outcome",
  "Unexpected unsubscribe outcome",
  "Unexpected intake limit result",
  "Retention step was not prepared.",
  "Retention step was not confirmed.",
  "The offers service returned an unexpected response.",
]);

export const UNMATCHED_ROUTE = "unmatched";
const ROUTE_SET: ReadonlySet<string> = new Set(ROUTE_TEMPLATES);
const TEMPLATE_PARTS = ROUTE_TEMPLATES.map((template) => ({ template, parts: template.split("/").slice(1) }));
const HTTP_METHODS: ReadonlySet<string> = new Set(["GET", "HEAD", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"]);

export const MAX_EXCEPTIONS = 5;
export const MAX_FRAMES = 50;

/**
 * The route template a request path belongs to, or "unmatched". The query string and fragment are
 * discarded first; dynamic segments match any single non-empty segment. The concrete path (which
 * can hold an id) is never returned.
 */
export function routeTemplate(path: unknown): string {
  if (typeof path !== "string" || !path.startsWith("/") || path.startsWith("//")) return UNMATCHED_ROUTE;
  const pathname = path.split(/[?#]/, 1)[0];
  const trimmed = pathname.length > 1 && pathname.endsWith("/") ? pathname.slice(0, -1) : pathname;
  if (ROUTE_SET.has(trimmed)) return trimmed;
  const segments = trimmed.split("/").slice(1);
  for (const { template, parts } of TEMPLATE_PARTS) {
    if (parts.length !== segments.length) continue;
    if (parts.every((part, i) => (part.startsWith("[") ? segments[i] !== "" : part === segments[i]))) return template;
  }
  return UNMATCHED_ROUTE;
}

/**
 * A Next.js `onRequestError` route file path (for example `/(homeowner)/account/page` or
 * `/app/api/health/route`) as a route template, or "unmatched". Used only when the request path
 * does not match.
 */
export function routeTemplateFromRoutePath(routePath: unknown): string {
  if (typeof routePath !== "string") return UNMATCHED_ROUTE;
  const stripped = routePath
    .replace(/^\/?(?:src\/)?app(?=\/)/, "")
    .replace(/\/(?:page|route)$/, "")
    .replace(/\/\([^/)]*\)/g, "");
  const candidate = stripped === "" ? "/" : stripped;
  return ROUTE_SET.has(candidate) ? candidate : UNMATCHED_ROUTE;
}

type NameVersion = { name: string; version?: string };
const MAJOR = /^\d{1,4}$/;
const major = (value: string | undefined) => (value && MAJOR.test(value) ? value : undefined);

/** Browser name and major version only. Unknown browsers are "Other" with no version. */
export function browserFromUserAgent(userAgent: unknown): NameVersion {
  if (typeof userAgent !== "string") return { name: "Other" };
  const rules: Array<[string, RegExp]> = [
    ["Edge", /\bEdg(?:e|A|iOS)?\/(\d+)/],
    ["Opera", /\bOPR\/(\d+)/],
    ["Samsung Internet", /\bSamsungBrowser\/(\d+)/],
    ["Firefox", /\b(?:Firefox|FxiOS)\/(\d+)/],
    ["Chrome", /\b(?:Chrome|CriOS)\/(\d+)/],
    ["Safari", /\bVersion\/(\d+)[\d.]*(?: Mobile\/\w+)? Safari\//],
  ];
  for (const [name, pattern] of rules) {
    const match = pattern.exec(userAgent);
    if (match) return { name, version: major(match[1]) };
  }
  return { name: "Other" };
}

/**
 * Operating system name and, where the user agent carries a meaningful one, the major version.
 * Windows and macOS versions are frozen in modern user agents, so none is sent for them.
 */
export function osFromUserAgent(userAgent: unknown): NameVersion {
  if (typeof userAgent !== "string") return { name: "Other" };
  const ios = /\b(?:iPhone|iPad|iPod)\b.*?\bOS (\d+)_/.exec(userAgent);
  if (ios) return { name: "iOS", version: major(ios[1]) };
  const android = /\bAndroid (\d+)/.exec(userAgent);
  if (android) return { name: "Android", version: major(android[1]) };
  if (/\bWindows\b/.test(userAgent)) return { name: "Windows" };
  if (/\bCrOS\b/.test(userAgent)) return { name: "ChromeOS" };
  if (/\bMac OS X\b/.test(userAgent)) return { name: "macOS" };
  if (/\bLinux\b/.test(userAgent)) return { name: "Linux" };
  return { name: "Other" };
}

// Stack frame locations. Characters alone cannot show that a file name or a function name is safe:
// a computed or renamed function, a `[as key]` call alias, a `//# sourceURL=` comment, a `file://`
// path or a page URL can each carry any text the character rules allow. So a frame's file is sent
// only when it is a recognized code location, proved by something other than its spelling:
//
// - Browser: a script under `/_next/static/` on the page's own origin whose path is one of the
//   JavaScript files this build emitted (buildScripts.ts), sent as its path. What the page holds
//   (`document.scripts`, resource timing entries) is not evidence: those list failed, pending and
//   never-executed scripts, and a `//# sourceURL=` comment can claim any path.
// - Server: a file that exists under the deployment's `.next/server/` (the build output) or
//   `node_modules/` (installed dependencies), sent as its path relative to the deployment root.
// - The runtime's own markers `<anonymous>` and `native`, and Node.js internals as `node:internal`.
//
// Anything else becomes UNRECOGNIZED_LOCATION. Function names have no such proof available in
// either runtime, so they are never sent; a frame is its recognized file and its line number.
export const UNRECOGNIZED_LOCATION = "<unrecognized>";
export const NODE_INTERNAL = "node:internal";
const RUNTIME_MARKERS: ReadonlySet<string> = new Set(["<anonymous>", "native"]);
const SERVER_CODE_DIRECTORY = /^(?:\.next\/server|node_modules)\//;

/** Maps a raw stack frame file to a recognized code location or UNRECOGNIZED_LOCATION. */
export type FrameLocator = (file: string) => string;

/**
 * The `/_next/static/...js` path of an http(s) URL on the given origin (query and fragment
 * dropped), or undefined. This only selects a candidate to check against the build's scripts;
 * it recognizes nothing by itself.
 */
export function staticScriptPath(file: unknown, origin: string | undefined): string | undefined {
  if (typeof file !== "string" || !origin) return undefined;
  try {
    const url = new URL(file);
    if (url.protocol !== "https:" && url.protocol !== "http:") return undefined;
    return url.origin === origin && NEXT_STATIC_SCRIPT.test(url.pathname) ? url.pathname : undefined;
  } catch {
    return undefined;
  }
}

/** The page's origin and the candidate paths already found among this build's scripts. */
export type BrowserPage = Readonly<{ origin: string | undefined; buildScripts: ReadonlySet<string> }>;

/** A browser frame's file: the `/_next/static/...` path of one of this build's scripts, or a marker. */
export function browserFrameLocation(file: string, page: BrowserPage): string {
  if (RUNTIME_MARKERS.has(file)) return file;
  const path = staticScriptPath(file, page.origin);
  return path !== undefined && page.buildScripts.has(path) ? path : UNRECOGNIZED_LOCATION;
}

/** Every distinct raw frame file in an event, for checking against the build's scripts. */
export function frameFiles(event: ErrorEvent): string[] {
  const files = new Set<string>();
  for (const value of event.exception?.values ?? []) {
    for (const input of value.stacktrace?.frames ?? []) {
      const file = input.filename ?? input.abs_path;
      if (typeof file === "string" && file !== "") files.add(file);
    }
  }
  return [...files];
}

export type ServerCode = Readonly<{ root: string; isFile: (absolutePath: string) => boolean }>;

/** A server frame's file: a build-output or dependency file that exists, relative to the root. */
export function serverFrameLocation(file: string, code: ServerCode): string {
  if (RUNTIME_MARKERS.has(file)) return file;
  if (file.startsWith("node:")) return NODE_INTERNAL;
  let path = file;
  if (path.startsWith("file://")) {
    try {
      path = decodeURIComponent(new URL(path).pathname);
    } catch {
      return UNRECOGNIZED_LOCATION;
    }
  }
  const prefix = code.root.endsWith("/") ? code.root : `${code.root}/`;
  if (code.root === "" || !path.startsWith(prefix)) return UNRECOGNIZED_LOCATION;
  const relative = path.slice(prefix.length);
  if (!SERVER_CODE_DIRECTORY.test(relative)) return UNRECOGNIZED_LOCATION;
  if (relative.split("/").some((segment) => segment === "" || segment === "." || segment === "..")) return UNRECOGNIZED_LOCATION;
  return code.isFile(prefix + relative) ? relative : UNRECOGNIZED_LOCATION;
}

function frame(input: StackFrame, locate: FrameLocator): StackFrame {
  const out: StackFrame = {};
  const file = input.filename ?? input.abs_path;
  if (typeof file === "string" && file !== "") out.filename = locate(file);
  if (Number.isInteger(input.lineno) && (input.lineno as number) > 0) out.lineno = input.lineno;
  return out;
}

function exception(input: Exception, locate: FrameLocator): Exception {
  const type = typeof input.type === "string" && APPROVED_EXCEPTION_TYPES.has(input.type) ? input.type : UNLISTED_TYPE;
  const out: Exception = { type };
  if (typeof input.value === "string" && CODE_DEFINED_MESSAGES.has(input.value)) out.value = input.value;
  const frames = Array.isArray(input.stacktrace?.frames) ? input.stacktrace.frames.slice(-MAX_FRAMES).map((f) => frame(f, locate)) : [];
  if (frames.length > 0) out.stacktrace = { frames };
  return out;
}

export type ReportFacts = Readonly<{
  runtime: Runtime;
  route: string;
  method?: string;
  userAgent?: string;
  /** Recognizes this runtime's code locations (browserFrameLocation or serverFrameLocation). */
  locate: FrameLocator;
}>;

const EVENT_ID = /^[0-9a-f]{32}$/;

/**
 * Rebuilds an outgoing error event from the approved fields only. Returns null (the event is not
 * sent) for anything that is not an exception event, such as a captured message.
 */
export function allowlistEvent(event: ErrorEvent, facts: ReportFacts): ErrorEvent | null {
  const values = event.exception?.values;
  if (!Array.isArray(values) || values.length === 0) return null;
  const out: ErrorEvent = {
    type: undefined,
    platform: facts.runtime === "browser" ? "javascript" : "node",
    level: "error",
    exception: { values: values.slice(-MAX_EXCEPTIONS).map((value) => exception(value, facts.locate)) },
    tags: {
      runtime: facts.runtime,
      route: ROUTE_SET.has(facts.route) ? facts.route : UNMATCHED_ROUTE,
      ...(facts.method && HTTP_METHODS.has(facts.method) ? { http_method: facts.method } : {}),
    },
  };
  if (typeof event.event_id === "string" && EVENT_ID.test(event.event_id)) out.event_id = event.event_id;
  if (typeof event.timestamp === "number" && Number.isFinite(event.timestamp)) out.timestamp = event.timestamp;
  if (event.environment === "production") out.environment = "production";
  if (typeof event.release === "string" && COMMIT_SHA.test(event.release)) out.release = event.release;
  if (facts.runtime === "browser") {
    out.contexts = { browser: browserFromUserAgent(facts.userAgent), os: osFromUserAgent(facts.userAgent) };
  }
  return out;
}
