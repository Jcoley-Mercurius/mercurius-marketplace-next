import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { errorReportingConfig } from "@/lib/observability/errorReporting/policy";
import {
  contentSecurityPolicy,
  contentSecurityPolicyDirectives,
  PERMISSIONS_POLICY,
  posthogOrigins,
  securityHeaders,
  sentryOrigin,
  supabaseOrigins,
  type SecurityHeaderSource,
} from "@/lib/security/securityHeaders";

// TRACE-170 (Phase 8 S3a, inventory C-1): the header set and the report-only policy's origins.
// All values are synthetic; no hosted project reference, token or DSN appears here.

const SYNTHETIC_DSN = "https://0123456789abcdef0123456789abcdef@o1.ingest.us.sentry.io/2";

const base: SecurityHeaderSource = {
  supabaseUrl: "https://synthetic-ref.supabase.co",
  posthogEnabled: "1",
  posthogToken: "phc_synthetic",
  posthogHost: "https://us.i.posthog.com",
  sentryDsn: undefined,
  development: false,
};

const directive = (source: SecurityHeaderSource, name: string) =>
  Object.fromEntries(contentSecurityPolicyDirectives(source))[name];

describe("header set", () => {
  it("sends the policy as report-only and never as an enforcing CSP", () => {
    const keys = securityHeaders(base).map(header => header.key);
    expect(keys).toEqual([
      "Content-Security-Policy-Report-Only",
      "X-Content-Type-Options",
      "Referrer-Policy",
      "X-Frame-Options",
      "Permissions-Policy",
    ]);
    expect(keys).not.toContain("Content-Security-Policy");
    expect(keys).not.toContain("Strict-Transport-Security");
  });

  it("pins the enforced header values", () => {
    const headers = Object.fromEntries(securityHeaders(base).map(header => [header.key, header.value]));
    expect(headers["X-Content-Type-Options"]).toBe("nosniff");
    expect(headers["Referrer-Policy"]).toBe("strict-origin-when-cross-origin");
    expect(headers["X-Frame-Options"]).toBe("DENY");
    expect(headers["Permissions-Policy"]).toBe(PERMISSIONS_POLICY);
  });

  it("leaves the features the video embeds request at the browser default", () => {
    for (const feature of ["autoplay", "fullscreen", "encrypted-media", "picture-in-picture", "accelerometer", "gyroscope", "clipboard-write"]) {
      expect(PERMISSIONS_POLICY).not.toContain(feature);
    }
  });
});

describe("report-only policy", () => {
  it("is the reviewed production policy for a Supabase, PostHog US build without Sentry", () => {
    expect(contentSecurityPolicy(base)).toBe([
      "default-src 'self'",
      "script-src 'self' 'unsafe-inline' https://us-assets.i.posthog.com",
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data: blob: https://synthetic-ref.supabase.co",
      "font-src 'self'",
      "connect-src 'self' https://synthetic-ref.supabase.co wss://synthetic-ref.supabase.co https://us.i.posthog.com https://us-assets.i.posthog.com",
      "frame-src https://www.youtube.com https://player.vimeo.com",
      "worker-src 'self' blob:",
      "object-src 'none'",
      "base-uri 'self'",
      "form-action 'self'",
      "frame-ancestors 'none'",
    ].join("; "));
  });

  it("has no directive a report-only policy ignores or that sends data elsewhere", () => {
    const policy = contentSecurityPolicy({ ...base, sentryDsn: SYNTHETIC_DSN, development: true });
    expect(policy).not.toMatch(/upgrade-insecure-requests|report-uri|report-to|sandbox/);
  });

  it("allows eval only under next dev", () => {
    expect(directive(base, "script-src")).not.toContain("'unsafe-eval'");
    expect(directive({ ...base, development: true }, "script-src")).toContain("'unsafe-eval'");
  });

  it("names no Stripe origin: checkout and the billing portal are top-level navigations", () => {
    expect(contentSecurityPolicy({ ...base, sentryDsn: SYNTHETIC_DSN })).not.toMatch(/stripe/);
  });
});

describe("Supabase origins", () => {
  it.each([
    ["https://synthetic-ref.supabase.co", ["https://synthetic-ref.supabase.co", "wss://synthetic-ref.supabase.co"]],
    ["https://synthetic-ref.supabase.co/", ["https://synthetic-ref.supabase.co", "wss://synthetic-ref.supabase.co"]],
    ["http://127.0.0.1:55831", ["http://127.0.0.1:55831", "ws://127.0.0.1:55831"]],
  ])("%s → origin and realtime twin", (url, expected) => {
    expect(supabaseOrigins(url)).toEqual(expected);
  });

  it.each([undefined, "", " https://synthetic-ref.supabase.co", "not a url", "ftp://synthetic-ref.supabase.co", "https://user:pass@synthetic-ref.supabase.co"])(
    "names nothing for %j",
    url => expect(supabaseOrigins(url)).toEqual([]),
  );
});

describe("PostHog origins", () => {
  it("names the API and assets hosts of each cloud region", () => {
    expect(posthogOrigins(base)).toEqual({ api: "https://us.i.posthog.com", assets: "https://us-assets.i.posthog.com" });
    expect(posthogOrigins({ ...base, posthogHost: "https://eu.i.posthog.com" })).toEqual({ api: "https://eu.i.posthog.com", assets: "https://eu-assets.i.posthog.com" });
  });

  it("uses a custom host for both, as posthog-js does", () => {
    expect(posthogOrigins({ ...base, posthogHost: "https://e.example.test" })).toEqual({ api: "https://e.example.test", assets: "https://e.example.test" });
  });

  it.each([
    { posthogEnabled: "0" },
    { posthogEnabled: undefined },
    { posthogToken: "" },
    { posthogHost: undefined },
    { posthogHost: "http://us.i.posthog.com" },
  ])("names nothing when analytics is not configured: %j", change => {
    const source = { ...base, ...change };
    expect(posthogOrigins(source)).toEqual({ api: null, assets: null });
    expect(contentSecurityPolicy(source)).not.toMatch(/posthog/);
  });
});

describe("Sentry origin", () => {
  it("names the ingest origin of a well-formed DSN, and nothing while dormant", () => {
    expect(sentryOrigin(SYNTHETIC_DSN)).toBe("https://o1.ingest.us.sentry.io");
    expect(directive({ ...base, sentryDsn: SYNTHETIC_DSN }, "connect-src")).toContain("https://o1.ingest.us.sentry.io");
    expect(contentSecurityPolicy(base)).not.toMatch(/sentry/);
  });

  it.each([
    SYNTHETIC_DSN,
    "https://0123456789abcdef0123456789abcdef@o4500000000000000.ingest.sentry.io/4500000000000001",
    "https://0123456789abcdef0123456789abcdef@o1.ingest.de.sentry.io/2",
    "https://0123456789abcdef0123456789abcdef@o1.ingest.sentry.io:8443/2",
    "https://0123456789abcdef0123456789abcdef@sentry.example.test/2",
    "http://0123456789abcdef0123456789abcdef@o1.ingest.us.sentry.io/2",
    "",
  ])("agrees with the error-reporting gate for %j", dsn => {
    const enabled = errorReportingConfig({ dsn, vercelEnv: "production", commitSha: undefined }) !== null;
    if (enabled) expect(sentryOrigin(dsn)).toBe(new URL(dsn).origin);
    else expect(sentryOrigin(dsn)).toBeNull();
  });
});

describe("next.config.ts", () => {
  beforeEach(() => vi.resetModules());
  afterEach(() => vi.unstubAllEnvs());

  async function routes(phase: string) {
    const config = (await import("../../next.config")).default(phase);
    return { config, routes: await config.headers!() };
  }

  it("applies the header set to every path and drops X-Powered-By", async () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "http://127.0.0.1:55831");
    vi.stubEnv("NEXT_PUBLIC_POSTHOG_ENABLED", "0");
    vi.stubEnv("NEXT_PUBLIC_SENTRY_DSN", "");
    const { config, routes: list } = await routes("phase-production-build");
    expect(config.poweredByHeader).toBe(false);
    expect(list).toHaveLength(1);
    expect(list[0].source).toBe("/:path*");
    const policy = list[0].headers.find(header => header.key === "Content-Security-Policy-Report-Only")!.value;
    expect(policy).toContain("connect-src 'self' http://127.0.0.1:55831 ws://127.0.0.1:55831;");
    expect(policy).not.toContain("'unsafe-eval'");
  });

  it("adds eval only in the development server phase", async () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "http://127.0.0.1:55831");
    const { routes: list } = await routes("phase-development-server");
    expect(list[0].headers[0].value).toContain("'unsafe-eval'");
  });
});
