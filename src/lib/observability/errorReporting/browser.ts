import {
  dedupeIntegration,
  globalHandlersIntegration,
  init,
  linkedErrorsIntegration,
  makeFetchTransport,
  type BrowserOptions,
} from "@sentry/browser";
import { allowlistEvent, MAX_EXCEPTIONS, routeTemplate, type ErrorReportingConfig } from "./policy";
import { hardenedOptions } from "./sdkOptions";

// TRACE-162 (Phase 7 O3a, DEC-2026-074): browser error reporting. Loaded by
// src/instrumentation-client.ts only when browserErrorReportingConfig() is non-null.
//
// Integrations are listed explicitly and the SDK defaults are off, so there is no breadcrumb,
// console, HTTP context, culture context, session, browser API wrapping, tracing, replay or
// feedback integration. Only uncaught errors and unhandled rejections are captured.

export function startBrowserErrorReporting(
  config: ErrorReportingConfig,
  transport: BrowserOptions["transport"] = makeFetchTransport,
) {
  return init({
    ...hardenedOptions(config),
    defaultIntegrations: false,
    integrations: [
      globalHandlersIntegration({ onerror: true, onunhandledrejection: true }),
      linkedErrorsIntegration({ limit: MAX_EXCEPTIONS }),
      dedupeIntegration(),
    ],
    transport,
    beforeSend: (event) =>
      allowlistEvent(event, {
        runtime: "browser",
        route: routeTemplate(globalThis.location?.pathname),
        userAgent: globalThis.navigator?.userAgent,
      }),
  });
}
