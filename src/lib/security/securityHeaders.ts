// TRACE-170 (Phase 8 S3a, inventory C-1): browser security headers for every route.
//
// Imported by next.config.ts, so this module must stay self-contained: relative imports only,
// no "@/" aliases, no server-only or client-only code, no environment reads of its own.
//
// What it sets:
// - Content-Security-Policy-Report-Only: reported, never enforced. The browser reports a
//   violation in the console and as a `securitypolicyviolation` event; nothing is blocked.
//   No report endpoint is configured (S3 packet §6, Q-S3-3).
// - X-Content-Type-Options, Referrer-Policy, X-Frame-Options and Permissions-Policy, enforced.
//   Each is chosen so current repository behaviour does not change (S3 packet §5).
//
// Not set here, on purpose (S3 packet §5.2): an enforcing CSP, Strict-Transport-Security,
// cross-origin isolation headers, nonces or hashes, and a reporting endpoint.

export type SecurityHeader = Readonly<{ key: string; value: string }>;

export type SecurityHeaderSource = Readonly<{
  /** NEXT_PUBLIC_SUPABASE_URL as inlined into the browser bundle at build time. */
  supabaseUrl: string | undefined;
  /** NEXT_PUBLIC_POSTHOG_ENABLED, NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN, NEXT_PUBLIC_POSTHOG_HOST. */
  posthogEnabled: string | undefined;
  posthogToken: string | undefined;
  posthogHost: string | undefined;
  /** NEXT_PUBLIC_SENTRY_DSN. Error reporting is dormant until a DSN is configured. */
  sentryDsn: string | undefined;
  /** True only for `next dev`, where React needs eval for its debugging aids. */
  development: boolean;
}>;

/** Embeds rendered by src/components/provider-profile/ProfileBusinessFacts.tsx. */
export const VIDEO_EMBED_ORIGINS = ["https://www.youtube.com", "https://player.vimeo.com"] as const;

function origin(value: string | undefined, schemes: readonly string[]): string | null {
  if (typeof value !== "string" || value.trim() !== value || value === "") return null;
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return null;
  }
  if (!schemes.includes(url.protocol) || url.username || url.password) return null;
  return url.origin;
}

/** The Supabase API origin, and its realtime (WebSocket) twin on the same host. */
export function supabaseOrigins(supabaseUrl: string | undefined): string[] {
  const http = origin(supabaseUrl, ["https:", "http:"]);
  if (!http) return [];
  return [http, http.replace(/^http/, "ws")];
}

/**
 * PostHog origins, only when src/lib/analytics/client.ts `analyticsConfigured()` would be true.
 * posthog-js 1.453 sends events to the API host and fetches remote config and lazy scripts
 * (for example the replay recorder) from an assets host: `<region>-assets.i.posthog.com` for
 * the US and EU clouds, otherwise the API host itself.
 */
export function posthogOrigins(source: Pick<SecurityHeaderSource, "posthogEnabled" | "posthogToken" | "posthogHost">) {
  if (source.posthogEnabled !== "1" || !source.posthogToken) return { api: null, assets: null };
  const api = origin(source.posthogHost, ["https:"]);
  if (!api) return { api: null, assets: null };
  const cloud = /^https:\/\/(us|eu)\.i\.posthog\.com$/.exec(api);
  return { api, assets: cloud ? `https://${cloud[1]}-assets.i.posthog.com` : api };
}

// The same host shape that src/lib/observability/errorReporting/policy.ts accepts in a DSN.
const SENTRY_INGEST_HOST = /^o\d+\.ingest(?:\.(?:us|de))?\.sentry\.io$/;

/** The Sentry ingest origin for a well-formed DSN; nothing while error reporting is dormant. */
export function sentryOrigin(dsn: string | undefined): string | null {
  // A DSN carries its public key as URL userinfo, so it is parsed here rather than by origin().
  if (typeof dsn !== "string" || dsn.trim() !== dsn || dsn === "") return null;
  let url: URL;
  try {
    url = new URL(dsn);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" || url.port !== "" || !SENTRY_INGEST_HOST.test(url.hostname)) return null;
  return url.origin;
}

function unique(values: readonly (string | null)[]): string[] {
  return [...new Set(values.filter((value): value is string => value !== null))];
}

/** The report-only policy's directives, in a stable order. */
export function contentSecurityPolicyDirectives(source: SecurityHeaderSource): [string, string[]][] {
  const supabase = supabaseOrigins(source.supabaseUrl);
  const posthog = posthogOrigins(source);
  const sentry = sentryOrigin(source.sentryDsn);
  return [
    ["default-src", ["'self'"]],
    // Next.js inlines its flight data and next-themes its pre-hydration script, so scripts
    // need 'unsafe-inline' until nonces or hashes are decided (Q-S3-1).
    ["script-src", unique(["'self'", "'unsafe-inline'", source.development ? "'unsafe-eval'" : null, posthog.assets])],
    // React style attributes and injected <style> elements (toasts, motion).
    ["style-src", ["'self'", "'unsafe-inline'"]],
    // data: and blob: cover inline SVG and local photo previews; Supabase serves storage objects.
    ["img-src", unique(["'self'", "data:", "blob:", supabase[0] ?? null])],
    ["font-src", ["'self'"]],
    ["connect-src", unique(["'self'", ...supabase, posthog.api, posthog.assets, sentry])],
    ["frame-src", [...VIDEO_EMBED_ORIGINS]],
    // The PostHog replay recorder starts its compression worker from a blob: URL.
    ["worker-src", ["'self'", "blob:"]],
    ["object-src", ["'none'"]],
    ["base-uri", ["'self'"]],
    ["form-action", ["'self'"]],
    ["frame-ancestors", ["'none'"]],
  ];
}

export function contentSecurityPolicy(source: SecurityHeaderSource): string {
  return contentSecurityPolicyDirectives(source)
    .map(([name, values]) => `${name} ${values.join(" ")}`)
    .join("; ");
}

/**
 * Features the application never uses. Features the video embeds request (autoplay,
 * fullscreen, encrypted-media, picture-in-picture, accelerometer, gyroscope, clipboard-write)
 * are left at the browser default so the embeds keep working.
 */
export const PERMISSIONS_POLICY = "camera=(), microphone=(), geolocation=(), payment=(), usb=(), browsing-topics=()";

export function securityHeaders(source: SecurityHeaderSource): SecurityHeader[] {
  return [
    { key: "Content-Security-Policy-Report-Only", value: contentSecurityPolicy(source) },
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    { key: "X-Frame-Options", value: "DENY" },
    { key: "Permissions-Policy", value: PERMISSIONS_POLICY },
  ];
}

/** The build's inlined NEXT_PUBLIC values, read the same way the browser bundle reads them. */
export function securityHeaderSourceFromEnv(env: NodeJS.ProcessEnv, development: boolean): SecurityHeaderSource {
  return {
    supabaseUrl: env.NEXT_PUBLIC_SUPABASE_URL,
    posthogEnabled: env.NEXT_PUBLIC_POSTHOG_ENABLED,
    posthogToken: env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN,
    posthogHost: env.NEXT_PUBLIC_POSTHOG_HOST,
    sentryDsn: env.NEXT_PUBLIC_SENTRY_DSN,
    development,
  };
}
