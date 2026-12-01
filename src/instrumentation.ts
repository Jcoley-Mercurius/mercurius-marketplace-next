import type { Instrumentation } from "next";
import { serverErrorReportingConfig } from "@/lib/observability/errorReporting/config";

// TRACE-162 (Phase 7 O3a, DEC-2026-074): server error reporting. Dormant unless
// NEXT_PUBLIC_SENTRY_DSN is a valid DSN and VERCEL_ENV is "production"; otherwise the SDK module is
// never imported. Node.js runtime only.

export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const config = serverErrorReportingConfig();
  if (!config) return;
  const { startServerErrorReporting } = await import("@/lib/observability/errorReporting/server");
  startServerErrorReporting(config);
}

export const onRequestError: Instrumentation.onRequestError = async (error, request, context) => {
  if (process.env.NEXT_RUNTIME !== "nodejs" || !serverErrorReportingConfig()) return;
  const { reportServerRequestError } = await import("@/lib/observability/errorReporting/server");
  await reportServerRequestError(error, request, context);
};
