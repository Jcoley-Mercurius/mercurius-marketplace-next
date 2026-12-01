import type { ErrorReportingConfig } from "./policy";

// TRACE-162 (Phase 7 O3a, DEC-2026-074): SDK options shared by the browser and server clients.
//
// Every collection category the SDK offers is switched off explicitly, because the SDK's own
// defaults collect user info, cookies, headers, bodies, query parameters and local variables.
// Tracing is off by omission: neither `tracesSampleRate` nor `tracesSampler` is set. Breadcrumbs,
// transactions, logs and metrics are dropped in their hooks as a second layer. Replay, profiling,
// feedback and attachments have no integration installed (each client lists its integrations
// explicitly and turns the SDK defaults off).
export function hardenedOptions(config: ErrorReportingConfig) {
  return {
    dsn: config.dsn,
    environment: config.environment,
    release: config.release,
    sampleRate: 1,
    // No client reports (counts of dropped events), no automatic stack on non-errors.
    sendClientReports: false,
    attachStacktrace: false,
    maxBreadcrumbs: 0,
    // Never rewrite the application's own fetch error messages.
    enhanceFetchErrorMessages: false as const,
    // No streamed spans: the server client otherwise adds a span-streaming integration.
    traceLifecycle: "static" as const,
    normalizeDepth: 3,
    maxValueLength: 250,
    dataCollection: {
      userInfo: false,
      cookies: false,
      httpHeaders: false,
      httpBodies: [],
      urlQueryParams: false,
      graphQL: { document: false, variables: false },
      genAI: { inputs: false, outputs: false },
      mcp: { inputs: false, outputs: false },
      databaseQueryData: false,
      queues: false,
      stackFrameVariables: false,
      frameContextLines: 0,
    },
    beforeBreadcrumb: () => null,
    beforeSendTransaction: () => null,
    beforeSendLog: () => null,
    beforeSendMetric: () => null,
  };
}
