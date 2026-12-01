import "server-only";

import {
  createStackParser,
  createTransport,
  dedupeIntegration,
  linkedErrorsIntegration,
  Scope,
  type BaseTransportOptions,
  type Transport,
} from "@sentry/core";
import { nodeStackLineParser, ServerRuntimeClient } from "@sentry/core/server";
import {
  allowlistEvent,
  MAX_EXCEPTIONS,
  routeTemplate,
  routeTemplateFromRoutePath,
  UNMATCHED_ROUTE,
  type ErrorReportingConfig,
  type ReportFacts,
} from "./policy";
import { hardenedOptions } from "./sdkOptions";

// TRACE-162 (Phase 7 O3a, DEC-2026-074): server error reporting through Next.js `onRequestError`
// (src/instrumentation.ts), Node.js runtime only.
//
// This uses @sentry/core's minimal server client, not a full Node SDK: no OpenTelemetry, no HTTP,
// console or module instrumentation, no process-level handlers, no local-variable capture. The
// only integrations are linked errors (the `cause` chain) and de-duplication.

export type ServerTransportFactory = (options: BaseTransportOptions) => Transport;

const SEND_TIMEOUT_MS = 5_000;
const FLUSH_TIMEOUT_MS = 2_000;

/** POSTs each envelope with fetch. The request carries only the envelope and the SDK's headers. */
export const fetchTransport: ServerTransportFactory = (options) =>
  createTransport(options, async (request) => {
    const response = await fetch(options.url, {
      method: "POST",
      body: request.body as BodyInit,
      headers: options.headers,
      signal: AbortSignal.timeout(SEND_TIMEOUT_MS),
    });
    return {
      statusCode: response.status,
      headers: {
        "x-sentry-rate-limits": response.headers.get("X-Sentry-Rate-Limits"),
        "retry-after": response.headers.get("Retry-After"),
      },
    };
  });

let client: ServerRuntimeClient | null = null;

export function startServerErrorReporting(
  config: ErrorReportingConfig,
  transport: ServerTransportFactory = fetchTransport,
): ServerRuntimeClient {
  const next = new ServerRuntimeClient({
    ...hardenedOptions(config),
    platform: "node",
    integrations: [linkedErrorsIntegration({ limit: MAX_EXCEPTIONS }), dedupeIntegration()],
    stackParser: createStackParser(nodeStackLineParser()),
    transport,
    beforeSend: (event, hint) => allowlistEvent(event, factsFrom(hint?.data)),
  });
  next.init();
  client = next;
  return next;
}

/** Test-only: forget the client so another test can start a fresh one. */
export function stopServerErrorReporting() {
  client = null;
}

function factsFrom(data: unknown): ReportFacts {
  const facts = (data && typeof data === "object" ? data : {}) as { route?: unknown; method?: unknown };
  return {
    runtime: "server",
    route: typeof facts.route === "string" ? facts.route : UNMATCHED_ROUTE,
    method: typeof facts.method === "string" ? facts.method : undefined,
  };
}

type RequestInfo = Readonly<{ path?: unknown; method?: unknown }>;
type RouteContext = Readonly<{ routePath?: unknown }>;

/**
 * Reports one server error and waits (bounded) for it to be sent. Never throws: a reporting
 * failure must not change the response the application already chose.
 */
export async function reportServerRequestError(error: unknown, request: RequestInfo, context: RouteContext) {
  const active = client;
  if (!active) return;
  try {
    const fromPath = routeTemplate(request?.path);
    const route = fromPath !== UNMATCHED_ROUTE ? fromPath : routeTemplateFromRoutePath(context?.routePath);
    const method = typeof request?.method === "string" ? request.method.toUpperCase() : undefined;
    // `originalException` lets the linked-errors integration follow the `cause` chain.
    active.captureException(error, { originalException: error, data: { route, method } }, new Scope());
    await active.flush(FLUSH_TIMEOUT_MS);
  } catch {
    // Reporting is best effort.
  }
}
