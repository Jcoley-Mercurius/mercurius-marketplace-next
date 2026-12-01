import { errorReportingConfig, type ErrorReportingConfig } from "./policy";

// TRACE-162 (Phase 7 O3a, DEC-2026-074): the two configuration reads. Direct `process.env.X` reads
// are required for Next.js to inline the NEXT_PUBLIC values into browser code.
//
// NEXT_PUBLIC_SENTRY_DSN is the one Mercurius-set variable. The DSN is a public client key (it is
// shipped to every browser), not a secret. VERCEL_ENV / NEXT_PUBLIC_VERCEL_ENV and the commit SHA
// are Vercel system variables. Outside Vercel Production both functions return null.

export function browserErrorReportingConfig(): ErrorReportingConfig | null {
  return errorReportingConfig({
    dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
    vercelEnv: process.env.NEXT_PUBLIC_VERCEL_ENV,
    commitSha: process.env.NEXT_PUBLIC_VERCEL_GIT_COMMIT_SHA,
  });
}

export function serverErrorReportingConfig(): ErrorReportingConfig | null {
  return errorReportingConfig({
    dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
    vercelEnv: process.env.VERCEL_ENV,
    commitSha: process.env.VERCEL_GIT_COMMIT_SHA,
  });
}
