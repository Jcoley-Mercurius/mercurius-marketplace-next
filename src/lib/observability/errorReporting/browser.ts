import {
  dedupeIntegration,
  globalHandlersIntegration,
  init,
  linkedErrorsIntegration,
  makeFetchTransport,
  type BrowserOptions,
} from "@sentry/browser";
import {
  allowlistEvent,
  browserFrameLocation,
  MAX_EXCEPTIONS,
  routeTemplate,
  scriptKey,
  type ErrorReportingConfig,
} from "./policy";
import { hardenedOptions } from "./sdkOptions";

// TRACE-162 (Phase 7 O3a, DEC-2026-074): browser error reporting. Loaded by
// src/instrumentation-client.ts only when browserErrorReportingConfig() is non-null.
//
// Integrations are listed explicitly and the SDK defaults are off, so there is no breadcrumb,
// console, HTTP context, culture context, session, browser API wrapping, tracing, replay or
// feedback integration. Only uncaught errors and unhandled rejections are captured.
//
// A frame's script is reported only if this page loaded it from its own `/_next/static/`
// (policy.ts, browserFrameLocation); function names are never sent.

/** The scripts this page loaded, as `origin + path`: script elements and resource timing entries. */
export function loadedScripts(): Set<string> {
  const keys = new Set<string>();
  const add = (url: unknown) => {
    const key = scriptKey(url);
    if (key) keys.add(key);
  };
  try {
    for (const script of Array.from(globalThis.document?.scripts ?? [])) add(script.src);
  } catch {
    // No document: nothing is recognized.
  }
  try {
    for (const entry of globalThis.performance?.getEntriesByType?.("resource") ?? []) add(entry.name);
  } catch {
    // No resource timing: script elements only.
  }
  return keys;
}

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
    beforeSend: (event) => {
      const page = { origin: globalThis.location?.origin, loadedScripts: loadedScripts() };
      return allowlistEvent(event, {
        runtime: "browser",
        route: routeTemplate(globalThis.location?.pathname),
        userAgent: globalThis.navigator?.userAgent,
        locate: (file) => browserFrameLocation(file, page),
      });
    },
  });
}
