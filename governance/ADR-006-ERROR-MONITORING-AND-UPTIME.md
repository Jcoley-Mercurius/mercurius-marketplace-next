# ADR-006 — Error monitoring and uptime provider (MTS §15 item 6)

**Status:** services and data scope **approved by the owner** (DEC-2026-074, 2026-12-01 ET); implementation in review (TRACE-162, package O3a). **Not activated:** no account, DSN, monitor or alert rule exists.

## Context

MTS §2 requires error monitoring and uptime checks before real-customer activation; MTS §5 asks for PII scrubbing, alert routing and release correlation; MTS §11 lists uptime checks for marketing, login, API health and webhook health. Before O3a, API-route failures were logged only through O1's redacted logger, browser errors were collected nowhere, and nothing checked uptime from outside. The options and their official prices, quotas and terms are in the [O3 decision card](PHASE-7-OBSERVABILITY-O3-DECISION-CARD.md) §4.

## Decision

| Concern | Decision |
|---|---|
| Error reporting | **Sentry Developer** ($0, 1 user, 5,000 errors a month, 30-day retention, No-Charge terms accepted) |
| Uptime | **UptimeRobot Free** ($0, 5-minute HTTPS GET checks; email alerts are included on Free per its availability-monitoring page) |
| Targets | `/`, `/login`, `/api/health`, each expecting 200. Webhook health waits for payment activation (W-2) |
| `/api/health` | Application liveness only: a fixed `{"status":"ok"}`, `Cache-Control: no-store`, no database, authentication, environment or dependency check |
| Data to Sentry | Only the approved allowlist (card §1), enforced in Mercurius code and proved by tests ([record](PHASE-7-OBSERVABILITY-O3A.md) §3) |
| Alerts | Josh only, by each vendor's email |
| Objective | 99.5% monthly for critical routes, as the beta baseline (MTS §14) |
| Budget | $0 a month; on-demand spend stays at $0; any paid plan needs a new approval |
| Retention | Sentry events are 30-day alert copies, not CFG-011's 90-day log record (O3-13) |

### SDK choice (implementation)

Mercurius uses **`@sentry/browser`** in the browser and **`@sentry/core`'s minimal `ServerRuntimeClient`** on the server, pinned at 11.21.0, instead of `@sentry/nextjs` or `@sentry/node`:
- no build plugin, so no source-map upload and no auth token in the build;
- no OpenTelemetry, automatic HTTP, console, module or database instrumentation, and no process-level handlers;
- every integration is listed explicitly and the SDK defaults are off, so an SDK upgrade cannot add a collector silently; the payload tests pin the complete outbound shape, so an upgrade that adds a field fails CI.

The server client is fed by Next.js's own `onRequestError` hook (installed Next.js 16.4.6 docs: `node_modules/next/dist/docs/01-app/03-api-reference/03-file-conventions/instrumentation.md`).

## Alternatives considered

- **No service** (O1 logs plus a runbook query): no alert, and no browser errors.
- **PostHog error tracking:** no new vendor, but the PostHog contract bans raw errors and its retention is longer than 90 days.
- **Vercel Observability Plus:** request metrics and runtime logs, not browser errors or stack traces.
- **Better Stack Free:** labelled "Free for personal projects".
- **A scheduled GitHub Actions check, or a manual daily check:** a check alone does not alert, and the scheduled check needs its own automation approval.
- **`@sentry/nextjs`:** the vendor's recommended wrapper, rejected because its build plugin, tracing and automatic instrumentation exceed the approved data scope.

## Consequences

- Without source maps or column numbers (not in the approved list), browser stack frames point at minified files and lines; a minified bundle is often one line. Adding columns or source maps needs a new data or tooling decision.
- Stack frames carry only a recognized code location (a `/_next/static/` script whose path is in the build's own prerendered script list, or an existing file under `.next/server/` or `node_modules/`) and a line; function names are not sent (O3a-R1/R2 repair F-2, [O3a record](PHASE-7-OBSERVABILITY-O3A.md) §10, §10.6).
- Only errors Next.js reports through `onRequestError` (render, route handler, server action, proxy) and uncaught browser errors and rejections are reported. Failures that route code catches and logs through O1 stay in O1's logs.
- Each vendor is a free plan that the vendor may end at any time. Losing it removes alerts, not application behavior: the code is dormant without its DSN.
- Activation (accounts, DSN, monitors, alert rules, deploy) is a separate owner authorization with its own checklist ([record](PHASE-7-OBSERVABILITY-O3A.md) §8).
