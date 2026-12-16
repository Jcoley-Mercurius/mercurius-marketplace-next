import type { NextConfig } from "next";
import { PHASE_DEVELOPMENT_SERVER } from "next/constants";
import { securityHeaderSourceFromEnv, securityHeaders } from "./src/lib/security/securityHeaders";

// Optional local verification limit for machines also running Docker/WSL.
// Keep the normal Next.js default unless explicitly requested. This changes
// concurrency only: every route and the full TypeScript check still run.
const buildWorkers = process.env.MERCURIUS_BUILD_WORKERS;
if (buildWorkers && !/^(?:[1-9]|1[0-6])$/.test(buildWorkers)) {
  throw new Error("MERCURIUS_BUILD_WORKERS must be an integer from 1 to 16.");
}

export default function nextConfig(phase: string): NextConfig {
  return {
    // TRACE-170 (Phase 8 S3a): do not advertise the framework.
    poweredByHeader: false,
    experimental: {
      // Keep upgrade reminders limited to published security advisories.
      agentUpgrade: "security",
      ...(buildWorkers ? { cpus: Number(buildWorkers) } : {}),
    },
    // TRACE-170 (Phase 8 S3a, inventory C-1): the same headers on every route, including API
    // routes, proxy redirects and static files. The policy is built from the NEXT_PUBLIC values
    // this build inlines, so it names the origins the browser bundle actually contacts.
    async headers() {
      return [{
        source: "/:path*",
        headers: securityHeaders(securityHeaderSourceFromEnv(process.env, phase === PHASE_DEVELOPMENT_SERVER)),
      }];
    },
  };
}
