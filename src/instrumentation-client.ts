import { installAnalytics, stopAnalyticsReplay } from "@/lib/analytics/client";
import { browserErrorReportingConfig } from "@/lib/observability/errorReporting/config";

// No PostHog initialization, identifiers, or requests until usage analytics is allowed.
installAnalytics();

// TRACE-162 (Phase 7 O3a, DEC-2026-074): browser error reporting. Dormant unless
// NEXT_PUBLIC_SENTRY_DSN is a valid DSN and NEXT_PUBLIC_VERCEL_ENV is "production"; otherwise the
// SDK chunk is never requested. Independent of analytics consent: it sends only the allowlisted
// error fields (src/lib/observability/errorReporting/policy.ts).
const errorReporting = browserErrorReportingConfig();
if (errorReporting) {
  import("@/lib/observability/errorReporting/browser")
    .then(({ startBrowserErrorReporting }) => startBrowserErrorReporting(errorReporting))
    .catch(() => {
      // Error reporting never interrupts the page.
    });
}

export function onRouterTransitionStart() {
  // Stop before private content can render during an App Router transition.
  stopAnalyticsReplay();
}
