import { createTransport, type BaseTransportOptions, type Transport } from "@sentry/core";

// TRACE-162 (Phase 7 O3a): a synthetic Sentry transport for tests. It records the exact bytes the
// SDK hands to its transport (the serialized envelope that would be POSTed) and never opens a
// connection. Tests also replace global fetch with a function that fails the test if called.

// The complete serialized shape of an error event from each client, including the fields the SDK
// adds after the allowlist hook (`sdk.*` on the browser). A new field in any SDK version fails the
// tests that compare against these lists.
export const SERVER_EVENT_PATHS = [
  "environment", "event_id",
  "exception.values[].stacktrace.frames[].filename",
  "exception.values[].stacktrace.frames[].lineno", "exception.values[].type",
  "level", "platform", "release", "tags.http_method", "tags.route", "tags.runtime", "timestamp",
];
export const BROWSER_EVENT_PATHS = [
  "contexts.browser.name", "contexts.browser.version", "contexts.os.name", "environment", "event_id",
  "exception.values[].stacktrace.frames[].filename",
  "exception.values[].stacktrace.frames[].lineno", "exception.values[].type",
  "level", "platform", "release",
  "sdk.integrations[]", "sdk.name", "sdk.packages[].name", "sdk.packages[].version", "sdk.settings.infer_ip", "sdk.version",
  "tags.route", "tags.runtime", "timestamp",
];
// Optional members: a message only when code-defined; an OS version only where the agent has one.
export const OPTIONAL_EVENT_PATHS = ["exception.values[].value", "contexts.os.version"];

// Credential-shaped strings, each carrying a marker. Every one passes the character rules O3a first
// used for frame files and function names (FORMER_SAFE_FILE and FORMER_SAFE_FUNCTION, kept here
// only to show that), so they test recognition rather than spelling.
export function tokenLike(marker: string): string[] {
  return [
    `sk_live_${marker}4eC39HqLyjWDarjtT1zdp7dc`,
    `ghp_${marker}16C7e42F292c6912E7710c8a`,
    `eyJhbGciOiJIUzI1NiJ9.${marker}.c2lnbmF0dXJl`,
    `AKIA${marker}EXAMPLE7`,
  ];
}
export const FORMER_SAFE_FUNCTION = /^[\w$.<>[\]/ -]{1,160}$/;
export const FORMER_SAFE_FILE = /^[\w$.@()[\]/:-]{1,300}$/;

// Long numeric organization and project ids, as current Sentry DSNs have (no real project).
export const LONG_ID_DSN = "https://0123456789abcdef0123456789abcdef@o4508123456789012.ingest.us.sentry.io/4508123456789013";
export const LONG_ID_ENVELOPE_URL = "https://o4508123456789012.ingest.us.sentry.io/api/4508123456789013/envelope/?sentry_version=7&sentry_key=0123456789abcdef0123456789abcdef";

export type CapturedRequest = Readonly<{ url: string; headers: Record<string, string>; body: string }>;

export function captureTransport(sink: CapturedRequest[]) {
  return (options: BaseTransportOptions): Transport =>
    createTransport(options, async (request) => {
      const body = typeof request.body === "string" ? request.body : new TextDecoder().decode(request.body);
      sink.push({ url: options.url, headers: { ...(options.headers ?? {}) }, body });
      return { statusCode: 200 };
    });
}

export type ParsedEnvelope = Readonly<{
  header: Record<string, unknown>;
  items: Array<Readonly<{ header: Record<string, unknown>; payload: Record<string, unknown> }>>;
}>;

/** Parses a newline-delimited envelope whose items are all JSON (true for error events). */
export function parseEnvelope(body: string): ParsedEnvelope {
  const lines = body.split("\n").filter((line) => line.length > 0);
  const header = JSON.parse(lines[0]) as Record<string, unknown>;
  const items: ParsedEnvelope["items"] = [];
  for (let i = 1; i < lines.length; i += 2) {
    items.push({
      header: JSON.parse(lines[i]) as Record<string, unknown>,
      payload: JSON.parse(lines[i + 1]) as Record<string, unknown>,
    });
  }
  return { header, items };
}

/**
 * Every key path in a JSON value, with array positions written as `[]`, so a test can pin the
 * complete shape of a payload, including nested and SDK-added fields.
 */
export function keyPaths(value: unknown, prefix = ""): string[] {
  if (Array.isArray(value)) {
    const paths = value.flatMap((entry) => keyPaths(entry, `${prefix}[]`));
    return [...new Set(paths.length > 0 ? paths : [`${prefix}[]`])].sort();
  }
  if (value && typeof value === "object") {
    const paths = Object.entries(value).flatMap(([key, entry]) => {
      const path = prefix ? `${prefix}.${key}` : key;
      const nested = keyPaths(entry, path);
      return nested.length > 0 ? nested : [path];
    });
    return [...new Set(paths)].sort();
  }
  return prefix ? [prefix] : [];
}

export function forbidNetwork() {
  const calls: unknown[] = [];
  const fetchStub = (...args: unknown[]) => {
    calls.push(args);
    return Promise.reject(new Error("network access is not allowed in this test"));
  };
  return { calls, fetchStub };
}
