import { defineConfig } from "@playwright/test";

// TRACE-162 (Phase 7 O3a): isolated real-browser lane for error reporting. The browser client is
// switched on with a synthetic DSN; every Sentry request is intercepted and answered locally, and
// Chromium resolves no external host at all, so nothing can leave the machine. The server client
// stays dormant here (VERCEL_ENV is empty), because Node-side requests cannot be intercepted;
// tests/unit/error-reporting-server.test.ts covers it with a synthetic transport.
//
// It runs a production build (`next build`, then `next start`), because browser stack frames are
// recognized against the build-scripts list that only a production build prerenders. The
// NEXT_PUBLIC_ values below are inlined by that build; they are all synthetic.
export default defineConfig({
  testDir: "./tests/error-reporting", testMatch: "**/*.pw.ts", workers: 1, retries: 0, timeout: 90_000,
  reporter: [["list"]],
  use: {
    baseURL: "http://127.0.0.1:3105", browserName: "chromium", trace: "retain-on-failure",
    userAgent: "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/151.0.0.0 Safari/537.36",
    launchOptions: {
      args: ["--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1"],
      ...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH } : {}),
    },
  },
  webServer: {
    command: "node node_modules/next/dist/bin/next build && node node_modules/next/dist/bin/next start --hostname 127.0.0.1 --port 3105",
    url: "http://127.0.0.1:3105/faq", reuseExistingServer: false, timeout: 900_000,
    env: {
      MERCURIUS_BUILD_WORKERS: process.env.MERCURIUS_BUILD_WORKERS ?? "1",
      NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:55833", NEXT_PUBLIC_SUPABASE_ANON_KEY: "synthetic-anon-key",
      NEXT_PUBLIC_POSTHOG_ENABLED: "0",
      NEXT_PUBLIC_SENTRY_DSN: "https://0123456789abcdef0123456789abcdef@o1.ingest.us.sentry.io/2",
      NEXT_PUBLIC_VERCEL_ENV: "production",
      NEXT_PUBLIC_VERCEL_GIT_COMMIT_SHA: "f".repeat(40),
      VERCEL_ENV: "",
      VERCEL_GIT_COMMIT_SHA: "",
    },
  },
});
