import type { ErrorEvent, Exception, StackFrame } from "@sentry/core";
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

// A Sentry SaaS DSN: 32-hex public key, numeric organization and project ids. Anything else
// (another host, a path, a secret key, whitespace) leaves error reporting off.
const SENTRY_DSN = /^https:\/\/[0-9a-f]{32}@o\d{1,12}\.ingest(?:\.(?:us|de))?\.sentry\.io\/\d{1,12}$/;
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

const SAFE_FUNCTION = /^[\w$.<>[\]/ -]{1,160}$/;
const SAFE_FILE = /^[\w$.@()[\]/:-]{1,300}$/;
const NEXT_ASSET = /^\/_next\/[\w$.@()[\]/-]{1,280}$/;
export const EXTERNAL_SCRIPT = "<external>";

/**
 * A stack frame's file: a browser script URL becomes its `/_next/...` path (origin, query and
 * fragment removed); any other URL becomes EXTERNAL_SCRIPT. A server path keeps its file path
 * without query or fragment. Anything with other characters is dropped.
 */
export function frameFile(file: unknown): string | undefined {
  if (typeof file !== "string" || file === "") return undefined;
  if (file === "<anonymous>" || file === "native") return file;
  const url = /^[a-z][a-z0-9+.-]*:\/\/[^/?#]*(\/[^?#]*)?/i.exec(file);
  if (url && !file.startsWith("file://")) {
    const path = url[1] ?? "";
    return NEXT_ASSET.test(path) ? path : EXTERNAL_SCRIPT;
  }
  const local = file.replace(/^file:\/\//, "").split(/[?#]/, 1)[0];
  return SAFE_FILE.test(local) ? local : undefined;
}

function frame(input: StackFrame): StackFrame {
  const out: StackFrame = {};
  const filename = frameFile(input.filename ?? input.abs_path);
  if (filename) out.filename = filename;
  if (typeof input.function === "string" && SAFE_FUNCTION.test(input.function)) out.function = input.function;
  if (Number.isInteger(input.lineno) && (input.lineno as number) > 0) out.lineno = input.lineno;
  return out;
}

function exception(input: Exception): Exception {
  const type = typeof input.type === "string" && APPROVED_EXCEPTION_TYPES.has(input.type) ? input.type : UNLISTED_TYPE;
  const out: Exception = { type };
  if (typeof input.value === "string" && CODE_DEFINED_MESSAGES.has(input.value)) out.value = input.value;
  const frames = Array.isArray(input.stacktrace?.frames) ? input.stacktrace.frames.slice(-MAX_FRAMES).map(frame) : [];
  if (frames.length > 0) out.stacktrace = { frames };
  return out;
}

export type ReportFacts = Readonly<{
  runtime: Runtime;
  route: string;
  method?: string;
  userAgent?: string;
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
    exception: { values: values.slice(-MAX_EXCEPTIONS).map(exception) },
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
