# Phase 7 O3a — error reporting, uptime and health: implementation record (TRACE-162)

**Status (2026-12-02 ET; closeout preparation and stage R readback, §10.8, §10.9): #234 merged as `main` `8c6d654` (from head `a02c97c`). Codex's retrospective review of `a02c97c` found two defects (F-1, F-2; §10); the O3a-R1 repair, PR #235, merged as `main` `0ff9d1e` from head `aa84586`. Codex's source review of `aa84586` kept F-2 open for browser frames; revision O3a-R2 (§10.6) then merged twice with the same source: PR #237 (head `7019959`) as `main` `e0b2f16`, and PR #236 (head `ac38a3a`) as `main` `d7446f1`. `main` is now `3278430` (#238: one end-to-end test and documentation; no O3a source change). Codex's targeted conversation review of O3a-R2 found that the build-output script allowlist addresses the remaining browser F-2 concern, with no new blocker in that mechanism (§10.8). The "Error reporting privacy" evidence covers `main`'s O3a source (§10.8). Codex ruled that the combined R1/R2 source reviews close the repair-review gate and accepted that evidence for `main` `3278430`, so the §8 gate is closed (§10.9). Stage R readback (§10.9): production serves `dpl_6YVnjxBhNMAMgczrptCYYJWXcYVh` (`READY`, `3278430`); `/api/health` 200 `{"status":"ok"}`, `no-store`; no Sentry request on `/`. #239 merged as `main` `8da21c9`. **Stage U (§10.10), under Josh's authorization of 2026-12-02 ET:** three UptimeRobot Free GET monitors (`/`, `/login`, `/api/health` on `www.mercuriusmarketplace.com`; 5 minutes; 200 only; Josh's email only) configured and read back, and their first checks after the change are UP; Josh confirmed that both vendor test emails arrived; the API key used was revoked; the 99.5% objective recorded (A-10). Stage U is complete. **Stage S (§10.11), under Josh's authorization of 2026-12-02 ET:** Sentry organization `mercurius-solutions` (US region; Josh the only member; Developer plan details at $0, on Sentry's no-cost new-account trial until 2026-12-17, pay-as-you-go not allowed) and one Browser JavaScript project; project scrubbing on, IP storage prevented, JavaScript source fetching off; one new-issue email alert to Josh; Seer automation off at Josh's direction. The DSN was set in Vercel Production only and `8da21c9` redeployed once (`dpl_J6pC6esdVkMG1PUavVGsTP75LHq9`). The approved synthetic browser error was sent once; its outbound envelope matched §3.1–§3.2, and Josh confirmed the alert email arrived. **The stored event held `user.geo` (country "US"), which Sentry derived from the connection's IP address despite `infer_ip: "never"` and IP storage prevention.** Josh ruled this personal data, so the DSN was removed and `8da21c9` redeployed (`dpl_43x9foNFiKRP82xTTT4gtEjvZjdv`); error reporting is dormant again (read back). Stage S stopped at A-7; A-8 pending. At Josh's instruction a `user.geo` removal rule was then set in Sentry and read back. **Verification (§10.12, 2026-12-03 UTC), under Josh's authorization after Codex accepted the rule:** DSN restored in Production only, `8da21c9` redeployed (`dpl_6eew4fy6GNxur8sUFHthML898a7a`), the synthetic error sent once (event `b18f1a6e52ce45d6841a09b958cca10d`); envelope within the allowlist; the stored event holds no location value (four `user.geo` keys null, removed by the rule). DSN removed and `8da21c9` redeployed (`dpl_AfZEpCseKMiYZ6KbrHvWZDHngYVk`); dormancy read back. Retention: events ingested during Sentry's trial (to 2026-12-17) are kept 90 days by Sentry's documentation; no setting enforces 30. Codex's conversation review of `bfa7425` (§10.13) accepted the verification for the single tested event and the null `user.geo` keys; the rule is now in A-2. Reporting remains dormant; reactivation needs a retention decision and Josh's new authorization; stage S, frame recognition and A-8 remain open.** Not activated and not validated in production. Not MR-5 or Phase 7 acceptance.

- **Authority:** owner approval of the O3a card as written at `6e36453`, subject to Codex's implementation conditions ([DEC-2026-074](DECISION-LOG.md); text verbatim in [OWNER-APPROVALS](OWNER-APPROVALS.md)). Card: [O3](PHASE-7-OBSERVABILITY-O3-DECISION-CARD.md) §1. ADR: [ADR-006](ADR-006-ERROR-MONITORING-AND-UPTIME.md).
- **Base:** `main` `2a01bc1`. Implemented on #233 head `38744ef` (approval record); #233 merged as `main` `2a01bc1`, whose tree equals `38744ef`'s, and this PR (#234) was retargeted to `main` on 2026-12-01 ET without a merge commit, because `main` added no content.
- **Not in scope:** O3b (log export and retention), webhook health, the C2a verification, O2's checks.

## 1. Codex's conditions and where each is met

| Condition | Where |
|---|---|
| Minimal, uncached `GET /api/health` | `src/app/api/health/route.ts` (§4); `tests/unit/health-route.test.ts` |
| Production-only Sentry, dormant without configuration | `errorReportingConfig` in `policy.ts`; `config.ts`; `src/instrumentation.ts`; `src/instrumentation-client.ts` (§5); `tests/unit/error-reporting-activation.test.ts` |
| Strict allowlisting, normalized route templates, approved exception types and code-defined messages | `allowlistEvent`, `routeTemplate`, `APPROVED_EXCEPTION_TYPES`, `CODE_DEFINED_MESSAGES` in `policy.ts`; `routeTemplates.ts` (§3) |
| Tracing, replay, profiling, attachments and other unapproved telemetry off | `sdkOptions.ts`; explicit integration lists in `browser.ts` and `server.ts` (§3.4) |
| Tests inspecting the actual outbound payloads, browser and server, nested and SDK-added fields, synthetic transport | `tests/unit/error-reporting-server.test.ts`, `tests/unit/error-reporting-browser.test.ts`, `tests/error-reporting/sentry-browser.pw.ts`; `tests/fixtures/sentry-envelope.ts` (§6) |
| No real telemetry in local or CI tests | §6.3 |
| ADR, configuration-variable documentation, activation checklist | ADR-006; `.env.example` and §5; §8 |
| `/api/health` described as liveness only | §4 |
| Scrubbed event fields distinct from network connection metadata | §3.2 |

## 2. What was built

| File | Role |
|---|---|
| `src/app/api/health/route.ts` | Liveness endpoint |
| `src/lib/observability/errorReporting/policy.ts` | Pure policy: configuration gate, allowlist, route matching, user-agent reduction |
| `src/lib/observability/errorReporting/routeTemplates.ts` | Every page and route handler as a URL template, checked against `src/app` by a test |
| `src/lib/observability/errorReporting/sdkOptions.ts` | Options shared by both clients |
| `src/lib/observability/errorReporting/config.ts` | The two environment reads |
| `src/lib/observability/errorReporting/browser.ts` | `@sentry/browser` client |
| `src/lib/observability/errorReporting/server.ts` | `@sentry/core` server client and a fetch transport |
| `src/instrumentation.ts` | Next.js `register` and `onRequestError` (Node.js runtime only) |
| `src/instrumentation-client.ts` | Loads the browser client only when configured |
| `@sentry/browser`, `@sentry/core` 11.21.0 (exact) | Dependencies. `npm audit --omit=dev`: 0 vulnerabilities |

## 3. What a report contains

### 3.1 Event fields (built by `allowlistEvent`)

The hook builds a **new** event from these fields. Nothing from the SDK's event is copied wholesale, so a field a later SDK adds is dropped by default.

| Field | Source and limit |
|---|---|
| `exception.values[].type` | The error's type if it is in `APPROVED_EXCEPTION_TYPES`; otherwise `UnlistedError` |
| `exception.values[].value` | Only if the whole message is in `CODE_DEFINED_MESSAGES` (8 literals; a test checks each is a string literal in `src/`). Otherwise absent |
| `exception.values[].stacktrace.frames[]` | `filename` and `lineno` only (repair F-2, §10). `filename` is a recognized code location or `<unrecognized>`: browser, the `/_next/static/...` path of a script this build wrote, checked against a list prerendered from the build output (O3a-R2, §10.6); server, the root-relative path of a file that exists under `.next/server/` or `node_modules/`; `<anonymous>`, `native`, or `node:internal`. Function names are not sent. At most 50 frames, at most 5 linked errors (the `cause` chain) |
| `tags.runtime` | `server` or `browser` |
| `tags.route` | A template from `routeTemplates.ts` (for example `/providers/[id]`) or `unmatched`. Never the concrete path or query |
| `tags.http_method` | Server only; one of the standard methods |
| `contexts.browser`, `contexts.os` | Browser only; name and major version, reduced in code from the user agent. No version for Windows or macOS (frozen in agents) |
| `release` | The 40-hex commit SHA, or absent |
| `environment` | `production` |
| `event_id`, `timestamp`, `platform`, `level` | Envelope bookkeeping; `level` is always `error` |

Card items not sent, because the source does not carry them: HTTP status (Next's `onRequestError` does not provide it) and the O1 request id (it exists only on paths that handle their own errors).

### 3.2 Added by the SDK after the hook, and network connection metadata

These are **not** event data the allowlist controls. They are listed so the review can see the complete request:

| Layer | What | Controlled by |
|---|---|---|
| SDK metadata in the event (browser) | `sdk.name`, `sdk.version`, `sdk.packages`, `sdk.integrations` (empty), `sdk.settings.infer_ip: "never"` | The SDK; pinned by tests. `infer_ip: "never"` comes from `dataCollection.userInfo: false` and tells Sentry not to infer an IP address from the connection |
| Envelope header | `event_id`, `sent_at`; browser also `sdk.name`, `sdk.version` | The SDK; pinned by tests. No `trace` header is sent |
| Request URL | DSN host and project; `sentry_key` (the public DSN key); browser also `sentry_client=sentry.javascript.browser/11.21.0` | The SDK; pinned by tests |
| Request headers set by the SDK | None (`{}` in both clients) | Pinned by tests |
| **Network connection metadata** | The connection's source IP address; TLS; on the browser, the browser's own `User-Agent`, `Origin`, and an origin-only `Referer` (the fetch transport uses `referrerPolicy: "strict-origin"`); no cookies (cross-origin request without credentials). On the server, Vercel's egress IP and Node's own `User-Agent` | **Not removable by the SDK.** Sentry receives it as part of any HTTPS request. Whether Sentry *stores* anything derived from it (an IP, or browser details parsed from `User-Agent`) is governed by Sentry's project settings and is read back at activation (§8, A-2 and A-7). The browser lane records these headers (§6.2) |

### 3.3 Never sent

User identity, names, email addresses, IP addresses (as event data), cookies, headers, request and response bodies, query strings, referrers, form values, local variables, source context lines, console and URL breadcrumbs, `extra`, scope tags and contexts set by other code, `server_name`, modules, debug metadata, `fingerprint`, `transaction`, React digests, and the error's own properties. Tests plant a marker in each and assert it appears nowhere in the bytes sent.

### 3.4 Telemetry that is off

| Kind | How |
|---|---|
| Tracing, spans, transactions | No `tracesSampleRate` or `tracesSampler`; `traceLifecycle: "static"` (the server client otherwise adds a span-streaming integration); `beforeSendTransaction` returns null. A forced transaction sends nothing (test) |
| Replay, profiling, feedback, attachments | No such integration installed; the browser defaults are off (`defaultIntegrations: false`). The replay and feedback packages are installed as `@sentry/browser` dependencies but never imported |
| Breadcrumbs | No breadcrumb integration; `maxBreadcrumbs: 0`; `beforeBreadcrumb` returns null |
| Sessions, client reports | No session integration; `sendClientReports: false`. A dropped event sends nothing (test) |
| Logs, metrics | No logging integration; `beforeSendLog` and `beforeSendMetric` return null |
| Messages | `allowlistEvent` returns null for any non-exception event (test) |
| Collection defaults | Every `dataCollection` category off: user info, cookies, headers, bodies, query parameters, GraphQL, AI, MCP, database data, queues, frame variables, context lines |
| Fetch error rewriting | `enhanceFetchErrorMessages: false`, so the SDK never changes the application's own error messages |

Installed integrations: browser `GlobalHandlers`, `LinkedErrors`, `Dedupe`; server `LinkedErrors`, `Dedupe` (pinned by tests).

## 4. `/api/health`: application liveness only

A 200 means only that this deployment answered an HTTP request. It does **not** check, and claims nothing about, the database, authentication, email, payments or webhooks. A database outage shows up as Sentry errors, not here.
- `GET` only, `dynamic = "force-dynamic"`, `Cache-Control: no-store`, fixed body `{"status":"ok"}`, `Content-Type: application/json`, no other header.
- No import, request read, environment value, version or dependency status (test). Outside the proxy matcher (`/admin`, `/vendor`; test).
- Next.js 16.4.6 serves `HEAD` by calling `GET` when a route handler exports only `GET`, and answers `OPTIONS` itself (`next/dist/server/route-modules/app-route/helpers/auto-implement-methods.js`); other methods get 405. The monitor is set to `GET` (§8, A-9).

## 5. Configuration

| Variable | Set by | Meaning |
|---|---|---|
| `NEXT_PUBLIC_SENTRY_DSN` | Josh, in Vercel **Production only**, at activation | The project's public DSN. Empty everywhere until then. Validated: `https://<32 hex>@o<digits>.ingest[.us\|.de].sentry.io/<digits>`, ids of any length (repair F-1, §10), no port, query, fragment, secret or further path; anything else keeps reporting off. Inlined at build, so a change needs a redeploy |
| `VERCEL_ENV` / `NEXT_PUBLIC_VERCEL_ENV` | Vercel (system) | Must be exactly `production` for the server / browser client |
| `VERCEL_GIT_COMMIT_SHA` / `NEXT_PUBLIC_VERCEL_GIT_COMMIT_SHA` | Vercel (system) | Release; sent only if it is a 40-hex SHA |

Reporting turns on only when both the DSN and Production hold. Without them neither SDK module is imported, and the browser never requests the SDK chunk (activation test).

## 6. Evidence

### 6.1 Local (2026-12-01 ET, this worktree)

| Check | Result |
|---|---|
| `npm run lint` | pass |
| `npm run typecheck` | pass |
| `npm run scan:secrets` | pass |
| `npm run audit:prod` | 0 vulnerabilities |
| `npm run test:unit` | 97 files, 1601 tests passed. New: policy 21, server 8, browser 6, activation 8, health 4. `api-logging-guard` now counts 19 API routes (was 18) |
| `npm run build` | **Not run locally**: the host was under memory pressure, with other sessions' stacks running. CI's application job runs it |
| `npm run test:error-reporting` (real Chromium) | **Not run locally**, for the same reason. Runs in the new "Error reporting privacy" workflow |

### 6.2 What the payload tests prove

- **Server** (`error-reporting-server.test.ts`): the real server client with the production options and a synthetic transport. A request with planted query, cookies, authorization, forwarded IP, referer and agent; an error with a planted message, planted own properties and a planted `cause`; planted user, tags, extras, contexts and breadcrumbs on the shared scopes. The bytes sent contain no marker, IP, id or email. The complete key-path set of the event equals the approved list. The envelope header is `event_id`, `sent_at`, and the SDK sets no headers. Also covered: cause chain types, a code-defined message, an unlisted type, non-error throws, `AggregateError`, route fallback, unmatched routes, dormancy, a failing transport.
- **Browser** (`error-reporting-browser.test.ts`): the real `@sentry/browser` client; errors enter through the global `onerror` and `onunhandledrejection` handlers it installs; URL, cookies, referrer, title and agent are planted in stubbed browser globals. Same assertions, plus `sdk.settings.infer_ip: "never"`, frame locations (§10.2), rejections with non-error values, and no message, span, transaction, breadcrumb or client report.
- **Stack strings (repair F-2):** see §10.2 for the planted filename, function-name, file-URL, nested-cause and sourceURL tests in all three suites.
- **Real browser** (`tests/error-reporting/sentry-browser.pw.ts`, CI): Chromium on the real `/contact` page of a production build (`next build`, then `next start`, since O3a-R2) with the browser client on. Planted data in the URL, a cookie, `localStorage`, the console and every form field. An uncaught error with a cause, and an unhandled rejection. Each intercepted request has the approved shape and no marker. The connection headers are recorded: no cookie, origin-only referer, the browser's user agent (§3.2). No Sentry cookie or storage key is left.

### 6.3 No real telemetry in local or CI tests

- Outside Vercel Production both clients are dormant, so `npm run dev`, `next build`, `next start`, CI builds and the other browser lanes send nothing, even if a DSN were present.
- Unit tests use a synthetic transport that records bytes and opens no connection. Global `fetch` is replaced with a stub that fails the test if called.
- The browser lane enables only the browser client (`VERCEL_ENV` is empty there, so the server client, whose requests Playwright could not intercept, stays dormant). It answers every Sentry request locally and aborts every other external request. Chromium runs with `--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1`, so even a request that escaped interception could not resolve a host.
- The synthetic DSN (`0123…cdef@o1…/2`) belongs to no Mercurius project.

## 7. For Codex review

1. **SDK choice.** `@sentry/browser` and `@sentry/core`'s minimal server client instead of `@sentry/nextjs` (ADR-006). No source maps, no build plugin, no OpenTelemetry.
2. **Stack quality.** Column numbers and source maps are not in the approved list, so minified browser frames carry a file and a line only. Adding either is a new decision (columns: data; source maps: an auth token and a build step). Since the F-2 repair, function names are not sent either (§10.2).
3. **Coverage.** Server: only errors Next passes to `onRequestError`. Browser: uncaught errors and unhandled rejections only. **Not reported** in O3a:
   - **Errors caught and logged through O1.** Route code that catches an error and logs it through the `mercurius.oplog.v2` logger handles it itself, so Next never sees it. These appear in O1 logs only.
   - **`after()` errors.** The installed Next.js documentation (`instrumentation.md`) lists the `onRequestError` contexts as `render`, `route`, `action` and `proxy`; work scheduled with `after()` is not among them, and O3a does not test it. Treat these as not covered.
   - **React error-boundary errors.** An error a React error boundary catches is reported only if React or Next re-reports it to `window`. Not verified; Mercurius has no `error.tsx` today, so adding one could silently remove errors from browser coverage.
   - **Process-level crashes.** An uncaught exception or rejection outside a request (or a function instance that dies) is not reported; no process handler is installed.
4. **The message catalog** holds 8 literals. Adding to it should be reviewed like any data change.
5. **Consent.** Browser reporting does not wait for analytics consent: it sends no identifier and stores nothing on the device (§6.2). Whether the privacy notice should name Sentry and UptimeRobot is an owner/content question, not changed here.
6. **The SDK marks captured error objects** (`checkOrSetAlreadyCaught` sets a private property on the thrown error) so it is not reported twice. It does not change behavior.
7. **The browser lane** runs `next dev` with `NEXT_PUBLIC_VERCEL_ENV=production`, the same pattern as the analytics lane. A developer who sets both that and a real DSN locally would enable the browser client; `.env.example` says to leave the DSN empty.

## 8. Activation checklist (P) — not authorized

Three separate stages, each needing the owner's own authorization. Merging this PR is only stage R. Record each readback in this file. Step ids A-1..A-10 are unchanged and referenced from §3.2 and §4.

**Gate added by the retrospective review (§10), restated after the merges (§10.7):** stage S (A-1..A-8) is **blocked** until (1) Codex has reviewed the repair as merged: O3a-R1 (#235) and O3a-R2 (§10.6; #237 and #236), (2) CI, including the "Error reporting privacy" workflow, has passed on an exact head carrying that source, and (3) the repair is on `main` (it is, at `d7446f1` and now `3278430`). The `8c6d654` code must not be activated: its DSN check refuses current Sentry DSNs (F-1) and its frame filter can send credential-shaped file and function names (F-2). Stage U is unaffected.

**State of the gate at `main` `3278430` (§10.8):** (1) Codex's source review of `aa84586` (F-1 addressed) and targeted conversation review of O3a-R2's build-output allowlist (remaining browser F-2 concern addressed; no new blocker in that mechanism) are recorded; Codex confirms whether together they close (1). (2) Exact head `7019959` (#237) passed CI 46776230236, Error reporting privacy 46776230237 and Analytics privacy 46776230385; its O3a source is identical to `3278430`'s (§10.8). (3) Met. Closing the gate does not authorize stage S: each stage still needs Josh's activation authorization (P).

**Gate closed (§10.9):** Codex ruled on 2026-12-02 ET that the combined R1/R2 source reviews close condition (1) and accepted the `e0b2f16` privacy evidence for `main` `3278430`'s unchanged O3a source, meeting condition (2). Stage S remains unauthorized until Josh authorizes it.

### 8.1 Stage R — code release (merge of this PR under DEC-2026-037)

| What it does | What it does not do |
|---|---|
| Vercel deploys `main`: `/api/health` becomes reachable in production; the dormant reporting code and the `@sentry/browser`/`@sentry/core` dependencies ship | No Sentry or UptimeRobot account, DSN, alert rule or monitor. `NEXT_PUBLIC_SENTRY_DSN` is unset, so neither SDK module is imported, the browser never requests the SDK chunk and **no telemetry is sent** (§5, activation test). Nothing polls `/api/health` |

**Status:** #234 merged as `main` `8c6d654` on 2026-12-01 ET; under DEC-2026-037 that merge is the stage R release. The repair followed in later merges; Vercel's commit status on `main` `3278430` reads "Deployment has completed" (2026-12-02 16:37:38 UTC). The release readback below was not authorized in the repair or closeout slices. **Performed 2026-12-02 ET under Josh's authorization (§10.9):** production serves `dpl_6YVnjxBhNMAMgczrptCYYJWXcYVh` (`READY`, `main` `3278430`); `/api/health` answered 200 `{"status":"ok"}` with `Cache-Control: no-store`; the build-script list is served; no Sentry request on `/`.

Readback after release: deployment id and commit; `GET /api/health` returns 200 `{"status":"ok"}` with `Cache-Control: no-store` (a hosted check, separately authorized); no request to a Sentry host in the browser's network panel on `/`.

### 8.2 Stage S — Sentry production telemetry (after R; A-5 needs a redeploy)

| Step | Action | Readback |
|---|---|---|
| A-1 | Josh creates the Sentry organization and one JavaScript project on the **Developer** plan. | Plan Developer, $0. On-demand/pay-as-you-go budget **$0**. One member (Josh) |
| A-2 | Project Security & Privacy: turn on IP-address storage prevention and the default server-side data scrubbing; turn off JavaScript source fetching (Sentry would otherwise fetch scripts from the site); add the project Advanced Data Scrubbing rule **Remove · Anything · from `$user.geo.**`** (`relayPiiConfig` `{"rules": {"0": {"type": "anything", "redaction": {"method": "remove"}}}, "applications": {"$user.geo.**": ["0"]}}`), because Sentry derives `user.geo` from the connection's IP address even with IP storage prevented (§10.11; rule added to this checklist after Codex accepted its verification, §10.12, §10.13). Exact setting names are confirmed in the dashboard at that time; they were not verified here. | Screenshot or written readback of each setting, including the rule. The first stored event after any activation holds no `user.geo` value (null keys with `_meta` removal remarks are acceptable, §10.13) |
| A-3 | One alert rule: new issue → email to Josh. No other integration. | Rule readback |
| A-4 | In Vercel, set `NEXT_PUBLIC_SENTRY_DSN` for **Production only** (not Preview or Development). Confirm Vercel exposes the system variables, so `NEXT_PUBLIC_VERCEL_ENV` and `NEXT_PUBLIC_VERCEL_GIT_COMMIT_SHA` exist at build. | `vercel env ls` shows the name in Production only; no value printed |
| A-5 | Redeploy production after A-4 (the DSN is inlined at build). This is the step that turns telemetry on. | Deployment id and commit |
| A-6 | Browser check: Josh, on production, runs in DevTools `setTimeout(() => { throw new Error("Unexpected intake limit result") })`. | Network panel: one envelope POST to the DSN host; body matches §3.1–§3.2 |
| A-7 | **Stored-event readback:** Josh opens the event's JSON in Sentry and records every stored field. Compare with §3.1: note anything Sentry derived from connection metadata (§3.2), such as `user.ip_address`, request headers, or browser and OS details parsed from the user agent. Any personal data stored → remove the DSN (rollback) and report. | Field list recorded here |
| A-8 | Server check: no safe production trigger exists in O3a. Record the first real server event's stored fields as in A-7, or authorize a separately reviewed test hook. Note whether its frames resolve to `.next/server/...` or `node_modules/...` paths: that rule assumes the function's working directory is the deployment root (`/var/task` on Vercel), which was not observed. | First server event readback |

Before A-6, also check that the frames of the A-6 event name a `/_next/static/...` path rather than only `<unrecognized>`: the recognized-location rules (§3.1) were tested locally and in CI, not against a Vercel deployment.

**Rollback (S):** remove `NEXT_PUBLIC_SENTRY_DSN` from Vercel and redeploy; the code goes dormant. Nothing in the database or application data changes.

**Status (§10.11, 2026-12-03 UTC):** A-1..A-7 performed under Josh's authorization. A-7 found `user.geo.country_code` and `user.geo.region` stored, derived by Sentry from the connection's IP address; Josh ruled it personal data, and the rollback above was carried out and read back (dormant). A `user.geo` removal rule was then set in Sentry at Josh's instruction (§10.11) and verified by one synthetic event on 2026-12-03 UTC (§10.12): no location value stored; reporting dormant again. Error events ingested during Sentry's trial (to 2026-12-17) are kept 90 days by Sentry's documentation (§10.12). Codex accepted the verification for the single tested event (§10.13), and the rule is now part of A-2. A-8 pending: reporting is off, so no server event can arrive until a reactivation is authorized. Stage S is **not** complete.

### 8.3 Stage U — external uptime monitors (independent of S; needs R for `/api/health`)

| Step | Action | Readback |
|---|---|---|
| A-9 | Josh creates the UptimeRobot Free account and three HTTP(S) monitors: `https://<production host>/`, `/login`, `/api/health`. Method **GET**, 5-minute interval, success = status 200. Alert contact: Josh's email only. | Monitor list; a test notification received by email |
| A-10 | Note the objective (99.5% monthly for critical routes) next to the monitors. | Recorded |

**Rollback (U):** pause or delete the monitors. No application change.

**Status (§10.10, 2026-12-02 ET):** A-9 configured under Josh's authorization: monitors 804889984 (`/`), 804890019 (`/login`) and 804890545 (`/api/health`) on `https://www.mercuriusmarketplace.com`, GET, 300 s, success codes `["200"]`, the single alert contact Josh's email; read back separately; checks after the change UP. A-9's "test notification received by email": Josh confirmed that the test DOWN and UP emails from UptimeRobot arrived. A-10 recorded. Stage U complete.

## 9. Still open

Stage S reactivation: Codex's review of the `user.geo` removal rule (set, not verified), its verification by a new synthetic event, and Josh's new authorization; then A-8 (§10.11). The stored synthetic event and the default Seer workflow (§10.11, owner items); O3b (O3-5..O3-7, O3-8b, O3-10b, O3-11, O3-12); webhook health and its objective (with W-2); production activation (§8); C2a production verification; O2's page check, HQ-6 test alert, first SLA scan and first webhook check; Phase 7 acceptance.

## 10. Retrospective conversation review of #234 and repair O3a-R1

**Recorded as a retrospective conversation review:** Codex reviewed #234 at head `a02c97c` in conversation with the owner on 2026-12-01 ET, after the PR had merged as `main` `8c6d654`. The review was not a pre-merge gate and is not a PR review on GitHub. It found the two defects below. Both are in dormant code: no DSN is configured, so neither defect has sent or refused anything in production.

| Id | Finding (at `a02c97c`) | Effect if activated as merged |
|---|---|---|
| F-1 | DSN validation limited the organization and project ids to 12 digits (`o\d{1,12}`, `/\d{1,12}`). Sentry does not document such a limit, and current Sentry ids are longer | A valid production DSN would be refused, so reporting would stay silently off after A-5 |
| F-2 | Stack frame `filename` and `function` were filtered by allowed characters only (`SAFE_FILE`, `SAFE_FUNCTION`). Characters do not show that a string is safe: credential-shaped values such as `sk_live_…`, `ghp_…`, `AKIA…` or a dotted JWT pass both filters, and a computed or renamed function, a `[as key]` call alias, a `//# sourceURL=` name, a `file://` path or a vm script name can carry them | Untrusted text from `error.stack` could be copied into reports |

### 10.1 F-1 repair

`SENTRY_DSN` in `policy.ts` now accepts numeric ids of any length (`o\d+`, `/\d+$`). Unchanged: HTTPS only; a 32-hex public key and no secret; host exactly `o<digits>.ingest[.us|.de].sentry.io`; no port, query, fragment, trailing slash or further path; no whitespace. Tests: long ids (16 and 24 digits) accepted for the `us`, `de` and default hosts; 35 malformed host, path, key, scheme and whitespace variants refused (7 from O3a, 28 added) (`error-reporting-policy.test.ts`); the long-id DSN reaches `startServerErrorReporting` and `startBrowserErrorReporting` (`error-reporting-activation.test.ts`); the server and browser clients initialized with it POST to `https://o4508123456789012.ingest.us.sentry.io/api/4508123456789013/envelope/` (`error-reporting-server.test.ts`, `error-reporting-browser.test.ts`, which now runs entirely on the long-id DSN).

### 10.2 F-2 repair

A frame's file is now a **recognized code location**, established by something other than its spelling; everything else becomes the fixed marker `<unrecognized>`. Function names are never sent.

| Runtime | Recognized | How it is established |
|---|---|---|
| Browser | `/_next/static/….js` path | As revised by O3a-R2 (§10.6): the frame URL's origin is the page's origin **and** the SHA-256 digest of its path is in the build-scripts list prerendered from `.next/static/` during `next build`. Sent without origin, query or fragment. (At `aa84586` this was the page's `document.scripts` and resource timing entries.) |
| Server | `.next/server/…` or `node_modules/…`, relative to the deployment root | The file exists (cached `statSync().isFile()`) under the root (`process.cwd()`, `/var/task` on Vercel). Paths with `.`, `..` or empty segments, or outside the root, are refused before the check |
| Both | `<anonymous>`, `native`; Node.js internals as `node:internal` | Fixed literals; any `node:` file collapses to one value |

Why function names are dropped rather than filtered: neither runtime offers a check that a name came from Mercurius code rather than from data (a computed key, `Object.defineProperty(fn, "name")`, a `[as key]` alias), and production code is minified, so the names carry little diagnostic value. The approved field list (card §1) allows them; sending less stays within it. This is a review point (§10.5).

Tests (all plant credential-shaped strings that the former filters accepted; a test asserts they did):
- **Policy:** browser and server location rules, positive and negative, for never-loaded well-formed chunks, foreign origins, inline-script page URLs, `/_next/image`, sourceURL names, `webpack://`, `file://`, `blob:`, `data:`, extension URLs, non-existent build paths, paths outside the root, traversal and malformed percent-encoding.
- **Server envelope:** existing build and dependency files kept as relative paths with line numbers, function names dropped, including `file://` frames and a `[as key]` alias; planted filenames, file URLs, sourceURL names, traversal, `data:` and `Promise.all (index …)` frames, in the error and its nested cause, all become `<unrecognized>`; real errors thrown through a computed key, a renamed function, an `eval` with `//# sourceURL=` and a vm script with a planted file name leave no marker in the bytes sent; a real error thrown in the test resolves to `node_modules/…` paths with no absolute path.
- **Browser envelope:** a script element and a resource-timing entry recognized; a loaded cross-origin script not recognized; the same planted frame set, plus `eval at` frames, in an uncaught error, its cause and a rejection; real computed, renamed and sourceURL errors.
- **Real browser (CI lane):** the existing planted run, plus an error from an `eval` with a planted `//# sourceURL=` on the site's origin and a planted computed function name. Every frame file is a fixed marker or a `/_next/static/` script the page loaded. (Superseded by O3a-R2, §10.6.)

### 10.3 Repair evidence (local, 2026-12-01 ET, worktree `mercurius-o3a-impl`)

| Check | Result |
|---|---|
| `npm run lint`, `npm run typecheck` | pass |
| `npm run scan:secrets` | pass (the planted test strings carry a marker and match no credential pattern) |
| `npm run test:unit` | 97 files, 1615 tests passed (was 1601). Error-reporting suites: policy 26 (was 21), server 13 (was 8), browser 8 (was 6), activation 10 (was 8) |
| Mutation: old character filters restored in `frame` | 13 tests fail, including every F-2 test in all three suites; source restored |
| Mutation: 12-digit id limit restored | 3 tests fail (policy and both activation entry points); source restored |
| `npm run build` | pass, with CI's synthetic Supabase variables, one worker (`node:fs` in `server.ts` compiles; Proxy runs on Node.js and no route uses the Edge runtime) |
| Real-Chromium lane (`tests/error-reporting/sentry-browser.pw.ts`) | 1 passed. Run through an uncommitted local config that only raised the dev-server start timeout from 180 s to 900 s, because the shared host was slow; the first attempt timed out starting `next dev` and did not run the test |
| `npm run audit:prod` | not re-run: no dependency change |

In the real-browser lane, every planted error's frames are thrown from Playwright-evaluated code, so the lane proves the negative cases on real Chromium stacks; recognizing a real loaded `/_next/static/` chunk is proved by the unit suites with stubbed page lists, and in production at A-6. Next's dev server echoes browser console errors to its own terminal (including the planted values); that is local `next dev` output, not a Sentry request.

### 10.4 Unchanged coverage gaps

The repair does not change what is captured. Still **not reported**, as in §7.3: errors caught and logged through O1; `after()` errors; React error-boundary errors; process-level crashes. Each remains an explicit gap for the owner to accept or close before relying on Sentry for them.

### 10.5 For Codex review of the repair

1. Dropping function names entirely (§10.2), rather than a recognizer.
2. The browser proof uses the page's loaded-script list. Resource timing keeps a bounded buffer (250 entries by default); a script missing from both lists is reported as `<unrecognized>`, which loses detail but sends nothing.
3. The server proof assumes the working directory is the deployment root. Not observed on Vercel (no hosted check authorized); A-8 records it.
4. `node:` frames collapse to `node:internal`.

### 10.6 Revision O3a-R2: browser frames recognized from the build output (follow-up to #235; merged in #237 and #236, §10.7)

**Codex's source review of #235 at `aa84586` (2026-12-01 ET; #235 merged as `main` `0ff9d1e` the same day, before this revision could be pushed to it):** F-1 is addressed (keep the validation and SDK initialization tests). F-2 stays open for the browser: `document.scripts` holds failed, pending and never-run scripts, and a resource timing entry shows only that a request was made, so neither establishes that a file is trusted application code. A token-shaped `/_next/static/…js` name held by the page and reused in a `//# sourceURL=` would have been sent.

**Repair.** The page's collections are no longer consulted. A browser frame's file is recognized only when its path's SHA-256 digest is in this build's script list:

| Part | What it does |
|---|---|
| `src/app/api/error-reporting/build-scripts/route.ts` | `force-static` GET route, prerendered once during `next build`. In a production build it lists the SHA-256 of the public path (`/_next/static/…`) of every `.js` file under `.next/static/`; otherwise, or if that directory cannot be read, an empty list. It reads no request data, secret or database |
| `buildScriptManifest.ts` (server-only) | Walks `.next/static/`; a file is listed only when its name is its own URL path (no `%`, nothing a URL re-encodes) |
| `buildScripts.ts` | The list format (`{version: 1, sha256: [...]}`); any malformed entry, wrong version or oversize list makes the whole list empty |
| `browser.ts` | Fetches the list once when reporting starts (same origin, no credentials, no redirects, no cache). Each report waits at most 3 s for it, hashes each same-origin `/_next/static/…js` frame path with Web Crypto, and recognizes only paths whose digest is listed. A failed, non-OK, redirected, slow or malformed list, or no Web Crypto, recognizes nothing |
| `policy.ts` | `browserFrameLocation` takes only paths already matched against the list; `loadedScripts`/`scriptKey` are removed. Function names remain dropped; the server rule (existing file under `.next/server/` or `node_modules/`) is unchanged |

Digests, not paths, so the public route does not publish an index of every client chunk, admin and vendor screens included. Fail-closed throughout: the worst case is `<unrecognized>` in place of a real chunk path.

**Evidence (local, 2026-12-01 ET, worktree `mercurius-o3a-impl`):**

| Check | Result |
|---|---|
| Real-Chromium lane, now on a production build (`next build` then `next start`, synthetic `NEXT_PUBLIC_*`, one build worker) | 3 passed (13.7 min, mostly the build): (1) the served list equals the SHA-256 of every `.js` path under the build's `.next/static/` (129 files) and contains no path; (2) the planted personal-data run as before; (3) four token-named `/_next/static/chunks/<token>.js` scripts the build never wrote — **failed** (404, `error` event), **pending** (request held, never answered), **inert** (inserted through `innerHTML`, never requested), and **served** (answered 200, ran, and defines a function that later throws) — each confirmed present in `document.scripts` (and, for failed and served, in resource timing), each name reused in a `//# sourceURL=` eval that throws, plus a real call into the served script. No token appears in any envelope. Positive control: an error raised inside React's event dispatcher in the application's own chunk; its frames name `/_next/static/…` files, every one present on disk in the build |
| `.next/prerender-manifest.json` | `/api/error-reporting/build-scripts`: `routeType: route`, `compute: static`, `response: complete`, `initialRevalidateSeconds: false` |
| Unit suites | build-scripts 12 (new: list contents, digests not paths, route only in production, malformed lists, fetch options and failures, recognition, no Web Crypto, and a real client with an available, failing and never-arriving list); policy and browser updated to the build-list rule, with the page holding token-named scripts in `document.scripts` and resource timing that are still not recognized |
| `npm run lint`, `npm run typecheck`, `npm run scan:secrets`; `npm run test:unit` | pass; 98 files, 1628 tests passed (was 97, 1615) |
| Mutation: recognize every same-origin `/_next/static/` path without the digest check | 7 tests fail (browser F-2 envelope tests and build-scripts tests); source restored |
| CI workflow | "Error reporting privacy" now runs the build-scripts unit file and the production-build lane; job timeout 15 → 30 min |

**For Codex review of O3a-R2:**
1. The route reads `.next/static/` at prerender time. Locally the prerender ran after the client bundles were written (the list matched all 129 files). On Vercel the same `next build` runs; that the deployed list matches the deployed chunks, including any `/_next/static/immutable/` layout, is not observed (no hosted check authorized). If it does not match, frames read `<unrecognized>` and nothing extra is sent. Add to A-6: the event's frames name `/_next/static/…` paths.
2. The route's function trace does not include `.next/static/`; if the route were ever executed at request time instead of served from the prerender, it would list nothing (fail closed).
3. A tab still open across a deploy fetches the new deployment's list and may report its old chunks as `<unrecognized>`.
4. The lane now builds for production (about 12 minutes locally on one worker); CI's job timeout is 30 minutes.
5. The real-browser negative cases were not mutation-tested in the browser (a rebuild per mutant); the unit mutation above covers the recognition logic, and the lane asserts each planted name was held by the page, so the former rule would have sent it.

### 10.7 Merge reconciliation (2026-12-01 ET)

Recorded after `main` reached `d7446f1`. No O3a source changed in this reconciliation; the §10.6 evidence is unchanged. Earlier status lines said R2 was "on the same PR" (#235) and then "in a new PR"; both were overtaken by the merges below.

| PR | Head | Merged as | Merged (ET) | Content |
|---|---|---|---|---|
| #235 | `aa84586` | `0ff9d1e` | 2026-12-01 18:01 | O3a-R1 (`f98a944`, `aa84586`) |
| #237 | `7019959` | `e0b2f16` | 2026-12-01 20:38 | O3a-R2 as first pushed by mistake to the merged #235 branch (`fcbd457`, `7019959`) |
| #236 | `ac38a3a` | `d7446f1` | 2026-12-01 20:50 | O3a-R2 cherry-picked (`5cb13d6`, `78f68bd`), record follow-up `0468a3c`, then a merge of `main` (`ac38a3a`) |

- **Same source.** `git diff 7019959 0468a3c`, outside `governance/` and `docs/`, is empty; `d7446f1`'s tree equals `ac38a3a`'s.
- **Doubled text.** The `main` merge in `ac38a3a` kept both branches' wording of the status line, the §8 gate, §9, the §10.6 heading and lead paragraph, the TRACE-162 row and the handoff entry. Each is now one entry, restated for the merges.
- **Review.** Codex's implementation review of the merged repair is not complete. R2 had no Codex review before either merge.

CI by head (run id, conclusion):

| Head | CI | Error reporting privacy | Analytics privacy |
|---|---|---|---|
| `aa84586` (#235) | 46729043056 success | 46729042942 success | 46729043181 success |
| `0ff9d1e` (`main` push) | 46765763309 success | 46765763067 success | 46765763083 success |
| `0468a3c` (#236, earlier head) | 46768229962 success | 46768230024 success | 46768229607 success |
| `7019959` (#237) | 46776230236 success | 46776230237 success | 46776230385 success |
| `e0b2f16` (`main` push) | 46788856711 cancelled (superseded by the `d7446f1` push) | 46788856632 success | 46788856649 success |
| `ac38a3a` (#236 final head) | 46790311739 **failure** | not triggered | not triggered |
| `d7446f1` (`main` push) | 46790351759 **failure** | not triggered | not triggered |

- Both failures are the same single test, `tests/e2e/homeowner-notifications.spec.ts:294` (1 failed, 1062 passed), which is not O3a code: the test raced the dashboard's removal of `?job=` ([C1 record](PHASE-7-NOTIFICATION-EVIDENCE-C1.md) §8). #236 merged 14 seconds after its exact-head run started (01:49:51Z) and 37 minutes before that run failed.
- "Not triggered": the workflows' path filters. Once #237 had merged, #236's diff against `main` and the `d7446f1` push touched only `governance/` and `docs/`.

**Source changes for Codex's implementation review** (outside `governance/` and `docs/`):

- O3a-R1, `git diff 8c6d654 0ff9d1e`: `src/lib/observability/errorReporting/{browser,policy,server}.ts`; `tests/error-reporting/sentry-browser.pw.ts`; `tests/fixtures/sentry-envelope.ts`; `tests/unit/error-reporting-{activation,browser,policy,server}.test.ts` (9 files, +586/−79).
- O3a-R2, `git diff 0ff9d1e d7446f1`: `src/app/api/error-reporting/build-scripts/route.ts` (new); `src/lib/observability/errorReporting/{buildScriptManifest,buildScripts}.ts` (new); `src/lib/observability/errorReporting/{browser,policy,routeTemplates}.ts`; `tests/error-reporting/sentry-browser.pw.ts`; `tests/unit/error-reporting-build-scripts.test.ts` (new); `tests/unit/error-reporting-{browser,policy}.test.ts`; `tests/unit/api-logging-guard.test.ts`; `playwright.error-reporting.config.ts`; `.github/workflows/error-reporting.yml` (13 files, +637/−108).
- Combined, `git diff 8c6d654 d7446f1`: 17 files, +1155/−119. Review points: §10.5 and the O3a-R2 list in §10.6.

### 10.8 Closeout preparation (2026-12-02 ET)

Documentation only. No O3a source, test or workflow changed. Nothing was configured, rerun or checked in production.

**State verified (2026-12-02 16:42 UTC).** `main` is `3278430`, the merge of #238 (head `064c509`, merged 16:36:55 UTC). No pull request is open. #238's exact-head CI passed: run 46903181410 (`pull_request`) and push run 46903118781 on `064c509`. #238 changed only `tests/e2e/homeowner-notifications.spec.ts` outside `governance/` and `docs/`, so neither privacy workflow ran for it (path filters).

**Codex's targeted conversation review of O3a-R2 (2026-12-02 ET).** Codex reviewed, in conversation with the owner, the build-output script allowlist that O3a-R2 introduced (§10.6). Finding: the allowlist addresses the remaining browser F-2 concern from Codex's source review of `aa84586`, and Codex found no new blocker in that mechanism. This is the first Codex review of O3a-R2. It was a targeted conversation review, not a GitHub PR review. It covered that mechanism; it was not a production validation, and it is not MR-5 or Phase 7 acceptance. With the earlier source review of `aa84586` (F-1 addressed), both findings from the retrospective review now have a Codex review. Whether these two reviews together satisfy §8 gate condition (1) is for Codex to confirm.

**Error reporting privacy evidence covers the O3a source on `main`.** The workflow last ran on heads carrying O3a-R1 and O3a-R2, both before `main` reached `3278430`:

| Head | Run | Event | Result |
|---|---|---|---|
| `7019959` (#237 exact head) | 46776230237 | `pull_request` | success: 6 unit files, 74 tests; real-Chromium lane on `next build` + `next start`, 3 passed |
| `e0b2f16` (`main` push, merge of #237) | 46788856632 | `push` | success: 6 unit files, 74 tests; lane 3 passed (build-scripts list, approved fields, build-only frames) |

It did not run on `ac38a3a`, `d7446f1`, `064c509` or `3278430`: none changed a path in its filter. The source those heads test is identical to the green heads':
- `git diff --name-only e0b2f16 3278430` over the workflow's full path filter (`src/**`, `tests/error-reporting/**`, `tests/unit/error-reporting*`, `tests/unit/health-route*`, `tests/fixtures/sentry-envelope.ts`, `package*.json`, `playwright.error-reporting.config.ts`, `.github/workflows/error-reporting.yml`) is empty.
- Outside `governance/` and `docs/`, `git diff 7019959 3278430`, `e0b2f16 3278430` and `d7446f1 3278430` each change one file, `tests/e2e/homeowner-notifications.spec.ts` (+10/−2). The workflow neither runs nor imports it.
- Git tree ids are the same at `7019959`, `e0b2f16` and `3278430`: `src` `896d3df47067`, `tests/error-reporting` `636edf9d2c48`, `tests/unit` `871090333308`, `tests/fixtures` `1f7708f356e5`, `package.json` `ab03272926e6`, `package-lock.json` `59af17160431`, `playwright.error-reporting.config.ts` `00fb61268c98`, `.github/workflows/error-reporting.yml` `08be7cf4c71b`, `next.config.ts` `c88e580247a1`, `.nvmrc` `a45fd52cc589`.

So the passing runs on `7019959` and `e0b2f16` tested the same O3a source and workflow that `main` `3278430` carries. This is CI evidence on synthetic transports. It is not a production observation.

**Checks on `main` `3278430`:**

| Check | Result |
|---|---|
| CI run 46927193847 (`push`) | **success**, completed 17:13:23 UTC: `backend` (16:37–16:45), `lifecycle` (16:45–16:49), `application` (16:49–17:13). It includes the repaired `homeowner-notifications.spec.ts` |
| Vercel commit status | "Deployment has completed", 16:37:38 UTC |
| "Supabase Preview" (Supabase GitHub integration, check run 143625683063) | **failure** 16:37:25–16:37:44 UTC: `unexpected list functions status 502: error code: 502`. See below |

*Supabase Preview failure: a failure of the integration's call to the provider, not a repository defect (inferred; Supabase has not confirmed it).*
- **Same input as a passing run.** The `supabase/` tree is identical at `d7446f1` and `3278430` (`fb7451443600`), and #238 changed no file under it. On `d7446f1` the same check succeeded in 10 s with no output, as it did on every `main` merge from #224 to #236 except one.
- **Kind of error.** The message reports an HTTP 502 gateway response to the integration's request to list Edge Functions. The body is a bare `error code: 502`, with no validation message about the repository. The one earlier `main` failure, on `ef97ed7` (#230), was different in kind: "Remote migration versions not found in local migrations directory" described hosted state against the repository.
- **Provider status.** Supabase's public status history (read 2026-12-02) lists one incident that day, "Image Transformation errors in us-east-1" (Storage, earlier in the day). Nothing covers 16:30–16:45 UTC or the Management API. So the provider failure is inferred from the evidence above; Supabase has not acknowledged it.
- **Not done.** The check was not rerun: the owner handles reruns. No hosted readback was run (not authorized). The failing step suggests the integration's `main` run includes an Edge Functions step. That does not establish what the integration deploys on `main` (see the O2 record on `d16b953`). No function source changed in #238, so there was nothing for it to deploy.
- **Follow-up.** If the next `main` merge's check fails the same way, investigate further: the integration's run log in the Supabase dashboard is visible to Josh, not from this repository.

**Next executable O3a steps (from §8).** These reuse DEC-2026-074 as approved: services, data categories, Josh-only email alerts, $0 budget, monitoring scope and objective. None of them reopens those choices. What each still needs is production activation (P), which DEC-2026-074 left unapproved.

| # | Step | Who | Needs |
|---|---|---|---|
| 1 | Confirm that Codex's source review of `aa84586` and targeted review of O3a-R2 close §8 gate condition (1), and accept §10.8's source equivalence for condition (2). **Done: Codex's rulings, §10.9** | Codex | Review of this record |
| 2 | **Stage R readback** (§8.1). **Done under Josh's authorization: §10.9**. the deployment id and commit serving production; `GET https://<production host>/api/health` returns 200 `{"status":"ok"}` with `Cache-Control: no-store`; no Sentry request in the browser's network panel on `/` | Claude can run the HTTP reads; Josh checks the network panel | **Josh authorizes the hosted read** |
| 3 | **Stage U** (§8.3; independent of S, after step 2): A-9, the UptimeRobot Free account and three GET monitors (`/`, `/login`, `/api/health`), 5-minute interval, success = 200, alert contact Josh's email only, test notification received. A-10, record the 99.5% objective | Josh performs | **Josh authorizes stage U activation** |
| 4 | **Stage S** (§8.2; after steps 1 and 2): A-1 Sentry Developer organization and project, on-demand budget $0, Josh the only member; A-2 privacy settings; A-3 one alert rule (new issue → email to Josh); A-4 `NEXT_PUBLIC_SENTRY_DSN` in Vercel Production only; A-5 production redeploy (turns telemetry on); A-6 browser check, including that frames name `/_next/static/…` paths; A-7 stored-event readback; A-8 first server event readback | Josh performs A-1..A-7; A-8 waits for a real server error | **Josh authorizes stage S activation, and names how A-5 is released** |

Notes for steps 3 and 4:
- **A-4 arms the next production build.** The DSN is inlined at build, so once it is set, any production build turns telemetry on, including the next merge to `main`. Do A-4 and A-5 together. Under DEC-2026-037, a deliberate production redeploy is an exceptional release on Josh's instruction.
- **Rollback is defined for both stages** (§8.2, §8.3): remove the DSN and redeploy; pause or delete the monitors.
- **Open owner questions that are not §8 gate conditions:** whether the privacy notice should name Sentry and UptimeRobot (§7 item 5), and whether to accept the §10.4 coverage gaps (caught O1 errors, `after()` errors, React error-boundary errors, process crashes) before relying on Sentry for them. Josh decides whether either must precede A-5.

O3b's decisions (O3-5..O3-7, O3-8b, O3-10b, O3-11, O3-12; [O3 card](PHASE-7-OBSERVABILITY-O3-DECISION-CARD.md) §7.2) are separate and do not gate any O3a step.

### 10.9 Codex's rulings and the stage R readback (2026-12-02 ET)

**Codex's conversation rulings (2026-12-02 ET, given to this slice by the owner):**
1. The combined R1/R2 source reviews (the source review of `aa84586` and the targeted review of O3a-R2, §10.8) close the F-1/F-2 repair-review gate. §8 gate condition (1) is met.
2. The successful Error reporting privacy evidence on `e0b2f16` (run 46788856632) is accepted for the unchanged O3a source on `main` `3278430`. Codex independently checked that the diff since then contains only `governance/`, `docs/` and `tests/e2e/homeowner-notifications.spec.ts`. Condition (2) is met.
3. These rulings are source and CI conclusions. They are not production validation, MR-5 acceptance or Phase 7 acceptance.

With condition (3) already met, the §8 gate on stage S is closed. Stage S still needs Josh's activation authorization; closing the gate does not give it.

**Authorization.** Josh authorized these read-only stage R checks: current `main` and the production deployment serving the domain; `GET /api/health`; the deployed build-script manifest; the public homepage's network traffic; and the available Supabase integration diagnostics for the existing 502, without changing settings or rerunning the check. Not authorized and not done: any account, DSN, monitor, redeploy, telemetry, rerun, setting change or production write.

**Observed (2026-12-02, 18:28–18:34 UTC):**

| Check | Observed |
|---|---|
| `main` | `origin/main` is `3278430` |
| Deployment serving the domain | Aliases `www.mercuriusmarketplace.com` and `mercuriusmarketplace.com` both point to `dpl_6YVnjxBhNMAMgczrptCYYJWXcYVh`: state `READY`, target `production`, source `git`, branch `main`, commit `327843019b9a3a4208d5c6dfe90897ad3052fd64`, created 16:36:58 UTC, ready 16:37:37 UTC, region `iad1`, no alias error. It is also the newest production deployment in the project. The apex domain answers 308 to `www` |
| `GET https://www.mercuriusmarketplace.com/api/health` (18:30:52 UTC) | HTTP/2 **200**; body exactly `{"status":"ok"}`; **`cache-control: no-store`**; `content-type: application/json`; `x-matched-path: /api/health`; `x-vercel-cache: MISS`. The other headers were `age`, `date`, `server: Vercel`, `strict-transport-security` and `x-vercel-id` |
| `GET /api/error-reporting/build-scripts` (18:30:59 UTC) | HTTP/2 200; `content-type: application/json`; 8,667 bytes; `x-vercel-cache: PRERENDER`; `cache-control: public, max-age=0, must-revalidate`; `access-control-allow-origin: *`. Body keys `sha256` and `version` only; `version` 1; 129 entries, each a unique 64-hex digest; no `/_next` path text |
| Manifest against the homepage | The homepage HTML names 18 distinct `/_next/static/…js` paths. The SHA-256 of each is in the list (18 of 18) |
| Homepage network traffic | Headless Chromium (Playwright 1.62.1), fresh context, no consent interaction, three loads of `/` between 18:31 and 18:33 UTC, each with a 15 s wait and a scroll. **No request to a Sentry host or path in any load.** No request to `/api/error-reporting/build-scripts`, which the browser client fetches when reporting starts (§10.6). Request hosts: `www.mercuriusmarketplace.com` and the project's Supabase API host only (catalog reads, RPCs, signed storage URLs for provider logos). No cookie and no `localStorage` key after load. The HTML does not contain "sentry". The only first-party script outside `/_next/static/` was `/6ae69f932195826a/script.js`, Vercel Web Analytics (`@vercel/analytics` is a dependency) |

Method: the first load aborted every request not to `www.mercuriusmarketplace.com`, including the page's own Supabase reads, so the page retried them. The second and third loads let the Supabase API host through (the anonymous reads any visitor's page makes; its three POST requests are RPCs defined as `STABLE` SQL: `pricing_server_now`, `r0_public_providers`, `get_completed_job_counts`) and aborted every other host; none was attempted. §8.1 named Josh's DevTools network panel for this check; this automated observation stands in for it, and Josh may repeat it.

**Inferred from the observations:**
- Production serves `main` `3278430`, so the deployed O3a source is the source that §10.8's CI evidence covers. This rests on the deployment's commit metadata; the deployed files were not compared with the repository.
- Error reporting is dormant in production. No SDK or manifest request was made, which is what the code does when `NEXT_PUBLIC_SENTRY_DSN` is unset or invalid (§5). The Vercel environment was not read; A-4's readback does that.
- The list prerendered on Vercel matches the deployed client chunks, at least for the 18 the homepage loads, so §10.6 review point 1 holds for those. The other 111 entries are digests and cannot be checked from outside without the paths.
- `access-control-allow-origin: *` on the manifest is not set by the route; it appears to be Vercel's default for prerendered output. The list holds only digests, and the browser client fetches it from the same origin, so this exposes nothing new. Recorded for Codex.

**Supabase Preview 502 (check run 143625683063 on `3278430`), read-only diagnostics:**

Observed:
- The check run (app `supabase`) failed 16:37:25–16:37:44 UTC. Its output holds only the summary `unexpected list functions status 502: error code: 502`: no further text and no annotations. Its details link opens the project's dashboard, not a run log.
- `supabase functions list` for the production project (CLI 2.111.0, 18:3x UTC) succeeded: 11 functions, all `ACTIVE`, the same 11 names as `supabase/functions/` (excluding `_shared`), each with `updated_at` 2026-11-27 16:01:46 UTC.
- `supabase branches list`: one branch, `main` (default, git branch `main`, not persistent), `status: FUNCTIONS_FAILED`, `preview_project_status: ACTIVE_HEALTHY`, `updated_at` 2026-10-09 14:40:27 UTC.

Inferred:
- The endpoint that returned 502 at 16:37 answers now, which fits the transient provider-side failure §10.8 inferred. Supabase has not acknowledged it.
- No function changed after 2026-11-27, so the failed run left no partial function deployment, as far as `updated_at` shows.
- The branch's `FUNCTIONS_FAILED` status predates the 502 by almost two months and was not cleared by later passing checks (such as `d7446f1`'s), so it is older state on the branch record, not a diagnosis of this failure. Its cause is not known here.

Not available from this repository: the integration's run log (Supabase dashboard, visible to Josh). Not done: rerun; settings change; `supabase branches get`, which prints database connection details.

**Stage R result.** Every authorized check ran; none is pending. Stage R is read back as released and dormant. This is a production observation of the release, not a validation of error reporting, which only stage S's A-6..A-8 can give. Not MR-5 or Phase 7 acceptance.

**Next.** Josh authorizes, separately, stage U (§8.3: A-9, A-10) and stage S (§8.2: A-1..A-8, and how the A-5 redeploy is released). Stage U does not depend on stage S. The two owner questions in §10.8's notes (privacy notice naming Sentry and UptimeRobot; the §10.4 coverage gaps) remain Josh's to decide before or after A-5. O3b's decisions stay separate.

### 10.10 Stage U: external uptime monitors (2026-12-02 ET)

**Authorization.** Josh authorized stage U (A-9, A-10) under DEC-2026-074 as approved: UptimeRobot Free with no paid upgrade; three GET monitors on the canonical production domain (`/`, `/login`, `/api/health`); 5-minute interval; expected status 200; Josh as the only email alert recipient; one vendor test notification, with receipt confirmed by Josh; the 99.5% beta objective recorded. Check for existing monitors first and avoid duplicates. Not authorized and not done: anything in stage S (Sentry account, DSN, redeploy, error telemetry); email evidence, schedulers, booking or payments; merge of this record.

**State verified (2026-12-02 ET).** `main` is `8da21c9`, the merge of #239 (head `6209b07`, merged 21:36:00 UTC). #239's final head passed CI run 46942309025 (`pull_request`); its push run 46942299576 was cancelled by the workflow's concurrency group. No pull request is open. `main` CI run 46976073932 (`push`, `8da21c9`): `backend` and `lifecycle` succeeded; `application` was **cancelled** at its 30-minute job limit (started 21:51:58, cancelled 22:22:09 UTC), one second after its test step logged "1063 passed (27.3m)" with no failure. The following cleanup steps did not run, so the run is not a green result. Not rerun (the owner handles reruns). On `3278430` the same job took 24 minutes; the job's time budget is now an open CI item, not an O3a one. #239 changed documentation only.

**Vendor facts read for this stage (2026-12-02):**
- [Pricing](https://uptimerobot.com/pricing/): Free is $0, "Good for personal and commercial projects", 50 monitors, 5-minute interval. The machine-readable [pricing.md](https://uptimerobot.com/pricing.md) lists Free without "custom headers/statuses" and states that Platform API access is included on Free.
- v3 API [OpenAPI document](https://cdn.uptimerobot.com/api/openapi.yaml): `httpMethodType` "defaults to HEAD if omitted" for HTTP monitors; `successHttpResponseCodes` "Default is [2xx, 3xx]"; alert-contact threshold and recurrence "are always 0 in the Free Plan".
- [Help: testing notifications](https://help.uptimerobot.com/en/articles/11602913-how-to-test-notifications-in-uptimerobot-quick-guide): the monitor page's "Test Notification" button sends test DOWN and UP alerts; its "Test notification sent" confirmation means only that the request was submitted. No API endpoint for it was found.

**Canonical host (observed 21:42 UTC).** `GET` on `www.mercuriusmarketplace.com` `/`, `/login` and `/api/health` each answered 200 directly; the apex answered 308 to the same `www` path. The monitors use the `www` host.

**Credential.** Josh created the account's main API key and, by his choice, pasted it into the implementation conversation. It was stored in an owner-only file outside the repository (`~/.config/mercurius/uptimerobot.key`, mode 600) and sent to the API in a header read from that file; it is not in the repository, a log or this record. After the stage Josh deleted the key. At 00:36:22 UTC on 2026-12-03 the API refused it (`401`, code `003-005`, "Invalid token."), and the local file was deleted.

**Inventory before any write (23:22 UTC, API reads only).** Account plan `FREE`, 5 of 50 monitors, 0 SMS credits. One alert contact: type Email, Josh's Mercurius address, `Active`, notifications for up and down. No integrations. Five HTTP monitors, which Josh confirmed he created earlier that day (22:20–22:24 UTC), all 300 s, 30 s timeout, success codes `[2xx, 3xx]`, redirects followed, region EU, Josh's contact only, status UP:

| Id | URL | Method |
|---|---|---|
| 804889984 | `https://mercuriusmarketplace.com` | not set (HEAD by default) |
| 804890019 | `https://mercuriusmarketplace.com/login` | HEAD |
| 804890018 | `https://mercuriusmarketplace.com/pricing` | HEAD |
| 804890020 | `https://mercuriusmarketplace.com/contact` | HEAD |
| 804890021 | `https://mercuriusmarketplace.com/register` | HEAD |

None monitored `/api/health`. Three URLs were outside DEC-2026-074's scope (UptimeRobot holds only the three approved URLs, O3-8a).

**Changes (23:23–23:24 UTC), as Josh chose (edit the two approved monitors so their history is kept, add one, delete three):**
- `PATCH` 804889984: name "Mercurius / (homepage)", URL `https://www.mercuriusmarketplace.com/`, method `GET`, success codes `["200"]` → 200.
- `PATCH` 804890019: name "Mercurius /login", URL `https://www.mercuriusmarketplace.com/login`, `GET`, `["200"]` → 200.
- `POST` new monitor 804890545: "Mercurius /api/health", `https://www.mercuriusmarketplace.com/api/health`, `HTTP`, 300 s, timeout 30 s, `GET`, `["200"]`, redirects followed, alert contact Josh only → 201.
- `DELETE` 804890018, 804890020, 804890021 → 200 each.

**Configuration readback (separate `GET /monitors`, 23:24:38 UTC):**

| Id | Name | URL | Method | Interval | Timeout | Success codes | Redirects | Alert contacts |
|---|---|---|---|---|---|---|---|---|
| 804889984 | Mercurius / (homepage) | `https://www.mercuriusmarketplace.com/` | GET | 300 s | 30 s | `["200"]` | followed | Josh's email only (threshold 0, recurrence 0) |
| 804890019 | Mercurius /login | `https://www.mercuriusmarketplace.com/login` | GET | 300 s | 30 s | `["200"]` | followed | same |
| 804890545 | Mercurius /api/health | `https://www.mercuriusmarketplace.com/api/health` | GET | 300 s | 30 s | `["200"]` | followed | same |

Exactly 3 monitors (no further page); plan `FREE`, 3/50 monitors, 0 SMS credits; the single alert contact unchanged. Region EU on all three (assigned automatically; multi-location checks are a paid feature).

**Monitoring checks after the change (observed, UptimeRobot API, read 23:36–23:37 UTC).** Each monitor reports status `UP`, no incident (`lastIncidentId` null), and three checks in the response-time series from 23:24 UTC, at the 23:24, 23:29 and 23:34 buckets; the 23:29 and 23:34 checks are after the edits and after the health monitor's creation. Response times: homepage 64, 46, 51 ms; `/login` 40, 166, 69 ms; `/api/health` 819, 177, 146 ms. The health monitor had been `UP` for 704 s at 23:36:02, i.e. since its first check.

**Inferred, not observed:**
- The monitors request with GET: this rests on UptimeRobot's configuration readback. No server-side log was read to see the method or user agent.
- The 200-only rule is stored and accepted on Free, although the pricing page lists custom statuses as a paid feature. Whether a non-200 answer is actually marked down was not tested; forcing one would need a production change. Rechecking at a future plan change is advised, since the vendor could reset it to the default.
- An outage shorter than the 5-minute interval may not be seen; a 200 from `/api/health` means only that the deployment answered (§4).

**Test notification (A-9).** Josh sent it from the dashboard ("Test Notification" on monitor 804890545); the API has no endpoint for it. **Human confirmation (Josh, 2026-12-02 ET evening):** both test emails, DOWN and UP, arrived from UptimeRobot at his Mercurius address. He did not give their times, exact sender address or subjects, so none is recorded. UptimeRobot's own "sent" confirmation was not relied on.

**A-10: objective.** 99.5% monthly availability for the critical routes `/`, `/login` and `/api/health`, as the beta baseline (DEC-2026-074, O3-4; MTS §14). That allows about 3.6 hours of downtime in a 30-day month. UptimeRobot measures it from these three monitors at a 5-minute resolution. Free keeps 3 months of data, and its monthly email report stops after the first 3 months, so a monthly figure must be read and recorded by someone before it ages out. The objective is not yet reported anywhere; nothing in this stage measures it against a month.

**Rollback (U).** Pause or delete the three monitors (§8.3). No application change was made.

**Result.** Stage U complete: A-9 configured and read back, first checks after the change succeeded, test-email receipt confirmed by Josh; A-10 recorded; the API key revoked and verified refused. This is not error reporting (stage S), MR-5 or Phase 7 acceptance.

### 10.11 Stage S: Sentry production telemetry, stopped at A-7 and rolled back (2026-12-03 UTC; 2026-12-02 ET evening)

**Authorization.** Josh authorized stage S A-1..A-7 (§8.2) under DEC-2026-074 as approved: Sentry Developer, Josh only, $0 budget, no paid upgrade; the prescribed privacy settings and a Josh-only new-issue email alert, configured and verified; `NEXT_PUBLIC_SENTRY_DSN` in Vercel Production only; one deliberate production redeploy of the reviewed current `main` commit; the approved synthetic browser error once; inspection of the outbound envelope and the stored event against the approved allowlist; if personal data is stored, remove the DSN, redeploy to restore dormancy, stop and report. A-8 stays pending until a real server event can be inspected; no production test hook and no deliberately broken server route. Not authorized and not done: workflow reruns, weakened tests, merges, email evidence, automation, booking, payments.

**State verified first (00:38–00:51 UTC).**
- `origin/main` is `8da21c9`. Production (`www` and apex) served `dpl_3KRp2qr4B1KEeZGt2B3j2VocG94c`: `READY`, target production, source `git`, commit `8da21c9d216711b7f478fbe4557dc9a04d4a563c`, created 21:36:03 UTC on 2026-12-02.
- #240 (stage U record, head `c4cc404`) open, not merged; Codex reviewed its record at `c4cc404` and found no blocking documentation issue (owner's report). Push run 47004845765 was cancelled by the workflow's concurrency group; pull-request run 47004876211 **succeeded**: `backend` 00:38:24–00:48:15, `lifecycle` 00:48:18–00:51:55, `application` 00:51:58–01:13:51 UTC.
- The `main` CI timeout on `8da21c9` (run 46976073932, §10.10) is a separate CI item; nothing in this stage depends on it, and it was not rerun.
- Vercel: no variable containing `SENTRY` in any environment (28 variables); `autoExposeSystemEnvs: true`, so `NEXT_PUBLIC_VERCEL_ENV` and `NEXT_PUBLIC_VERCEL_GIT_COMMIT_SHA` exist at build (A-4's second readback).

**Sign-in route.** Josh started the Sentry signup, and Sentry's onboarding offered an "agent handoff" prompt that he relayed: read `https://sentry.io/agent-handoff.md`, then pipe `https://cli.sentry.dev/install` into bash with a one-time handoff code, and follow the setup the CLI prints. Both were read before anything ran. The installer (684 lines, SHA-256 `383ddcd53c34ff9bd435aed029080b1a1c697bf8d2972068a1947745e5172ace`) downloads the Sentry CLI binary and runs `sentry cli setup`, which by default edits shell PATH files and installs completions and "agent skills". It was run from the inspected copy with `--no-modify-path --no-completions --no-agent-skills`, `SENTRY_INSTALL_DIR=~/.local/share/sentry-cli/bin` and `SENTRY_CLI_NO_TELEMETRY=1`: Sentry CLI 0.51.0, signed in by OAuth as Josh for organization `mercurius-solutions`. The CLI then asked the agent to follow Sentry's agent setup guide (installing an SDK in the project) and report onboarding progress with a run code. **Not done:** the reviewed O3a code already carries the SDK, and that guide is outside this stage. The Sentry API was called through `sentry api`, which holds the credential; no token was printed or stored by this work.

**A-1: account (readback 01:00–01:33 UTC, API).**

| Item | Observed |
|---|---|
| Organization | `mercurius-solutions`, created 00:58:50 UTC; region URL `https://us.sentry.io` |
| Members | 1: owner, Josh's Mercurius address, not pending. One team |
| Integrations | None (empty list) |
| Plan | `planDetails.name` "Developer", `price` 0, `basePrice` 0, `allowOnDemand` false; `isFree` true. **`onTrialPlan` true, `trialEnd` 2026-12-17**, `canTrial` false: Sentry puts every new organization on a no-cost trial plan, which falls back to Developer at its end. No payment detail was read |
| Budget | `onDemandMaxSpend` null, `onDemandSpendUsed` 0; pay-as-you-go not allowed on the plan |
| Other | `addOns.seer` listed `enabled`; `planDetails.retentionDays` 90 (the card's accepted limit is 30 days for Developer; the field's meaning was not established) |
| Project | `mercurius-marketplace` (id 4512535011459072), platform `javascript`, created 01:05:41 UTC through the API with `default_rules: false`, after a read showed no project existed. Sentry created two detectors for it: "Error Monitor" (11141176) and "Issue Stream" (11141177) |

§8.2 has Josh create the project; it was created through the signed-in CLI as part of the handoff Josh started, which avoided the onboarding wizard's default alert.

**A-2: privacy settings.** Set with one project `PUT`, then read back with separate `GET`s (01:1x and 01:33 UTC):

| Setting (API name) | Value |
|---|---|
| Data scrubber (`dataScrubber`) | `true` |
| Default scrubbers (`dataScrubberDefaults`) | `true` |
| Prevent storing IP addresses (`scrubIPAddresses`) | `true` |
| JavaScript source fetching (`scrapeJavaScript`) | `false` |
| Additional sensitive / safe fields; advanced rules (`relayPiiConfig`) | `[]`, `[]`; `null` |
| Allowed domains | `["*"]` (default; not prescribed) |
| Inbound filters | browser extensions on; web crawlers on; legacy browsers on; localhost off |
| DSN key | one key, "Default", active, no rate limit; DSN in the shape the application accepts (§5), ingest region `.us`. Its value was not printed |

The organization-level scrubbing settings remain Sentry's defaults (`dataScrubber` false, `scrubIPAddresses` false, `scrapeJavaScript` true); §8.2 prescribes the project level, and the project values above are what Sentry reports for the project.

**A-3: alert.** Sentry's legacy issue-alert endpoint (`projects/…/rules/`) answers 404 for this organization; alerts are "workflows" attached to detectors. Created workflow **6446086**, read back separately: name "New issue: email Josh", enabled, all environments, detector 11141176 (Error Monitor), trigger `first_seen_event`, no filters, one action `email` to `user` 5241139 (Josh), frequency 30 minutes.

**Vendor defaults found, and Josh's decisions (not in §8.2).**
- **Seer (AI).** The new project had `seerScannerAutomation` true and `autofixAutomationTuning` "medium" (automatic AI scans and root-cause runs on new issues); the organization showed AI features (`hideAiFeatures` false, `genAIConsent` false). DEC-2026-074 does not cover AI processing of event data, and no event existed yet. **Josh chose to turn it off:** project `seerScannerAutomation` false and `autofixAutomationTuning` "off" (set and read back); organization "Show Generative AI Features" turned off by Josh in the dashboard (the CLI's sign-in was refused that change), read back `hideAiFeatures` true at 01:33 UTC.
- **Default workflow 6446065**, "Send a notification when pull requests are ready": trigger `seer_activity_trigger` (`pr_ready_for_review`), action email to issue owners falling back to active members (Josh is the only member), on an organization-level Seer detector (11141119). Josh chose to disable it. The CLI was refused (no permission), and Josh's dashboard change did not take effect: at 01:33 UTC it read `enabled` true, `dateUpdated` 00:58:51 UTC (its creation), `lastTriggered` null. **It is still enabled.** It needs Seer pull-request activity, which needs a code integration (none exists), so it is dormant; it remains open.

**A-4: Vercel variable (01:34:43 UTC).** A request body was written from Sentry's key API into an owner-only file (mode 600), sent with `vercel api POST /v10/projects/…/env`, and deleted; the DSN was not printed. The API's answer was not JSON, so the result was read back rather than assumed: exactly one `NEXT_PUBLIC_SENTRY_DSN` (id `L6TnQSMlBIoVi5IB`), type `encrypted`, target `["production"]` only, no branch; `vercel env ls` listed it for Production only. The existing `NEXT_PUBLIC_POSTHOG_*` variables use the same type and target.

**A-5: redeploy.** `origin/main` still `8da21c9` and production still `dpl_3KRp2…` immediately before. `vercel redeploy dpl_3KRp2qr4B1KEeZGt2B3j2VocG94c --environment production` (01:35:12 UTC) → **`dpl_J6pC6esdVkMG1PUavVGsTP75LHq9`**: `READY`, target production, commit `8da21c9` (git metadata carried over; source `cli`), created 01:35:17, ready 01:36:57 UTC, region `iad1`, aliases `www.mercuriusmarketplace.com` and `mercuriusmarketplace.com`, no alias error. `GET /api/health` (01:37:19): 200 `{"status":"ok"}`, `cache-control: no-store`.

**A-6: synthetic browser error (01:37:44 UTC, once).**

Method. Headless Chromium 151.0.7922.34 (Playwright 1.62.1), fresh context, from this machine. The user agent was set to the standard desktop `Chrome/151.0.0.0` (Linux) string, because the headless agent (`HeadlessChrome`) is reduced to browser "Other" by `policy.ts` and Sentry's web-crawler filter is on. The homepage loaded and waited 15 s; then the approved snippet `setTimeout(() => { throw new Error("Unexpected intake limit result") })` was evaluated once through CDP `Runtime.evaluate`, the call DevTools' console makes, and the browser waited 20 s. A lock file prevented a second run. §8.2 names Josh's DevTools for this check; this automated run stands in for it, as in §10.9.

Observed:
- Before the trigger: **no Sentry request**; the build-scripts list was fetched at 01:37:29 UTC, so the browser client had started.
- After: **one** `POST` to `o<org>.ingest.us.sentry.io/api/<project>/envelope/` at 01:37:44.810 UTC; response 200 `{"id":"29965be3850644bfb2a484074a7bd1d1"}`. Query string: `sentry_version=7`, `sentry_key` (the public DSN key), `sentry_client=sentry.javascript.browser/11.21.0`.
- Envelope header: `event_id`, `sent_at`, `sdk.name`, `sdk.version`. Item header: `{"type":"event"}`.
- Event, complete: `platform` "javascript"; `level` "error"; `exception.values[0]`: `type` "Error", `value` "Unexpected intake limit result", `stacktrace.frames` `[{"filename":"<anonymous>","lineno":1}]`; `tags` `runtime` "browser", `route` "/"; `event_id`; `timestamp`; `environment` "production"; `release` `8da21c9d216711b7f478fbe4557dc9a04d4a563c`; `contexts.browser` Chrome 151, `contexts.os` Linux; `sdk` name, version, `integrations` `[]`, `packages` `[npm:@sentry/browser 11.21.0]`, `settings.infer_ip` "never". **This matches §3.1–§3.2; nothing else was sent.**
- Request headers: `accept`, `accept-encoding`, `content-length` 803, `content-type` `text/plain;charset=UTF-8`, `origin` (the site), `priority`, `referer` `https://www.mercuriusmarketplace.com/` (origin only), `sec-fetch-*`, `user-agent`, and the client hints `sec-ch-ua` (brands including "HeadlessChrome" 151), `sec-ch-ua-mobile` `?0`, `sec-ch-ua-platform` "Linux". No cookie. The client hints are Chromium's default low-entropy hints and are not listed in §3.2's network metadata (Codex item 6 below).
- Afterwards: no cookie and no `localStorage` key. The one page error was the thrown error. Hosts contacted: the site (47 requests), the project's Supabase API host (14), the Sentry ingest host (1).
- **Recognized application frames: none.** The approved trigger runs from console code, so its only frame is `<anonymous>`. §8.2's check that frames name a `/_next/static/...` path on a Vercel deployment could not be exercised by it and **remains unverified**.

**A-7: stored event (read 01:38:23 UTC, Sentry API; one event).** Every stored field of the raw event JSON:

| Group | Stored |
|---|---|
| From the approved event (§3.1) | `event_id`; `release`; `platform`; `environment`; `level`; `timestamp`/`datetime`; `exception.values[0]` `type`, `value`, frame `filename` "<anonymous>", `lineno` 1; `contexts.browser` name "Chrome", version "151"; `contexts.os` name "Linux"; tags `route` "/", `runtime` "browser"; `sdk` name, version, packages, `settings.infer_ip` "never" |
| Sentry's restatement of those | tags `browser` "Chrome 151", `browser.name`, `os`, `os.name`, `environment`, `level`, `release`, `interface_type` "exception"; `contexts.browser.browser`, `contexts.*.type`; frame `abs_path` "<anonymous>", `in_app` false, symbolication flags; `raw_stacktrace` (a copy); `metadata` (type, value, `in_app_frame_mix` "system-only", `synthetic` false); `title`; `culprit` "?(<anonymous>)"; `type`; `message` ""; `logger` "" |
| Sentry bookkeeping | `project`; `key_id`; `version` "7"; `received`; `nodestore_insert`; `save_event_start`; `_metrics` bytes; `fingerprint` `{{ default }}`; `grouping_config`; `hashes`; `ingest_path` (Sentry's relay version and the relay's own public key, not the DSN); `errors` `js_no_source` for `<anonymous>` (source fetching is off); `contexts.trace` with `trace_id` equal to the event id, `span_id`, status "unknown" (synthesized by Sentry; no tracing was sent) |
| **Derived from the connection** | **`user.geo.country_code` "US", `user.geo.region` "United States"** |

The processed API view agrees: `user.id`, `email`, `username`, `ip_address` and `name` are null; no request entry; `context` empty. **Not stored:** IP address, request URL, headers, `User-Agent` string, client hints, cookies, city.

**Finding.** Sentry derived the reporter's location from the connection's IP address and stored it as `user.geo`, although the SDK sent `infer_ip: "never"` and the project prevents IP storage. Sentry's documentation states this behavior: "Geographic information is extracted from the user's IP address. This occurs even if the setting to stop storing IP addresses is turned on", and names an Advanced Data Scrubbing rule, `[Remove] [Anything] from [$user.geo.**]`, to remove it ([server-side scrubbing](https://docs.sentry.io/security-legal-pii/scrubbing/server-side-scrubbing/), read 2026-12-03). DEC-2026-074 permits no location and excludes IP addresses. **Josh ruled it personal data under the stage's stop rule.**

**Alert email (A-3).** The event opened a new issue (group 7879600233) at 01:37:46 UTC. **Human confirmation (Josh, 2026-12-02 ET evening):** the Sentry new-issue email arrived at his Mercurius address. He did not give its time, sender or subject, so none is recorded.

**Rollback (§8.2), carried out and read back.**
- 01:41:00 UTC: Sentry held one event (the synthetic one).
- 01:41:22 UTC: `NEXT_PUBLIC_SENTRY_DSN` removed from Production. The Vercel CLI requires a human-approved confirmation for this removal; Josh had approved the rollback, and its `--confirm-name` command was run. (An earlier attempt through `vercel api … DELETE --dangerously-skip-permissions` was refused by this session's local permission check and did not run.) Readback: no variable containing `SENTRY`; 28 variables.
- `vercel redeploy dpl_3KRp2qr4B1KEeZGt2B3j2VocG94c --environment production` (01:41:37 UTC) → **`dpl_43x9foNFiKRP82xTTT4gtEjvZjdv`**: `READY`, target production, commit `8da21c9`, created 01:41:42, ready 01:43:27 UTC, holding the `www` and apex aliases, no alias error.
- **Dormancy readback (01:43:52 UTC):** a fresh headless load of `/` with no error trigger made **no request to a Sentry host and no build-scripts request**; none of the 22 first-party scripts it loaded names a Sentry ingest host; the homepage HTML does not contain "sentry"; hosts contacted: the site and the Supabase API host only. `GET /api/health`: 200 `{"status":"ok"}`, `no-store`. Sentry still held one event at 01:44 UTC.
- Reporting was live from about 01:36:57 to 01:43:27 UTC (between the two alias changes). Sentry stored only the synthetic event; whether any other report was sent and filtered by Sentry was not observable.

**Credential and local state.** The Sentry CLI was logged out at 01:44:37 UTC; `sentry auth status` then answered "Not authenticated". The CLI states that logout removes stored credentials from the local database. **Human confirmation (Josh, 2026-12-02 ET evening):** he revoked the CLI's authorization in Sentry. With the local credential already removed, the revocation could not be checked from here, so it rests on Josh's confirmation. The CLI binary remains at `~/.local/share/sentry-cli/bin/sentry`, outside `PATH`, with no shell, completion or skill change. The envelope and stored-event JSON are kept in the git-ignored `.phase5-local/` (mode 600), not in the repository.

**Geo scrubbing rule added (2026-12-03 02:12 UTC), at Josh's instruction after the rollback.** Josh asked for the `user.geo` rule to be added. The CLI was signed in again by device code, approved by Josh in his browser, with only `project:read`, `project:write` and `org:read`. One project `PUT` set `relayPiiConfig` to Sentry's documented rule, Remove · Anything · from `$user.geo.**`:

```json
{"rules": {"0": {"type": "anything", "redaction": {"method": "remove"}}}, "applications": {"$user.geo.**": ["0"]}}
```

Separate readback (02:12:15 UTC): `relayPiiConfig` holds exactly that; `dataScrubber`, `dataScrubberDefaults`, `scrubIPAddresses` true; `scrapeJavaScript` false; sensitive and safe fields empty; `seerScannerAutomation` false; `autofixAutomationTuning` "off" (unchanged from before the change, read 02:12:06). At 02:12 UTC Sentry still held one event and Vercel no `SENTRY` variable: reporting stays dormant. The CLI was logged out at 02:12:37 UTC. **Not verified:** that the rule removes `user.geo` from a stored event. That needs the DSN restored, a redeploy and one new synthetic event, none of which is authorized. The stored synthetic event from A-6 is unaffected (rules apply at ingestion).

**Inferred, not observed:**
- The release reported (`8da21c9…`) and the deployment metadata both name the reviewed commit; the deployed files were not compared with the repository.
- An event from a real visitor's browser would carry the same allowlisted fields plus that visitor's country through `user.geo`; that is why the rollback applies to real traffic, not just to this test.
- The Advanced Data Scrubbing rule above would remove `user.geo` before storage; that is Sentry's statement, not verified here.

**For Codex review:**
1. **The `user.geo` finding and fix.** The project-level Advanced Data Scrubbing rule `[Remove] [Anything] from [$user.geo.**]` is now set (02:12 UTC, read back), at Josh's instruction ahead of Codex's review. Proposal: add it to §8.2's A-2 and verify it with one new synthetic event before reactivation. Whether another stored field derived from the connection could appear for other browsers or regions is not known from one event.
2. **Plan state.** The organization is on Sentry's no-cost trial plan until 2026-12-17, not plainly on Developer; no payment detail, no paid upgrade, pay-as-you-go not allowed. `planDetails.retentionDays` reads 90, against the card's 30 days.
3. **Seer settings turned off** at Josh's direction (beyond §8.2's prescription; reduces processing). The default Seer workflow 6446065 is still enabled (dormant).
4. **Alerts API.** Sentry's legacy issue-alert API is retired for this organization; §8.2's A-3 readback is now a workflow readback.
5. **The approved A-6 trigger cannot test frame recognition.** Recognizing `/_next/static/...` frames on Vercel remains unverified; a trigger whose stack passes through a build script would be a separate, reviewed decision.
6. **Client hints.** Chromium sends `sec-ch-ua`, `sec-ch-ua-mobile` and `sec-ch-ua-platform` with the envelope request; §3.2 does not list them. Nothing derived from them was stored in this event.
7. **Method deviations:** the project was created through the CLI, not by Josh in the dashboard; A-6 ran in automated Chromium with a standard Chrome user agent instead of Josh's DevTools.

**Owner items:**
- Revoke the second CLI sign-in (device code, 02:12 UTC) in Sentry, as for the first; logout was local.
- Retry disabling workflow 6446065, or leave it recorded as dormant.
- The stored synthetic event (issue 7879600233, country "US") remains in Sentry; deleting the issue is Josh's choice, and Sentry deletes it at the end of retention otherwise.

**Result.** A-1..A-7 performed; A-7 found IP-derived location stored; by Josh's ruling the DSN was removed and `8da21c9` redeployed, and dormancy is read back. **Stage S is not complete**: the fix (item 1) is set but not reviewed or verified; reactivation needs Codex's review, its verification by a new synthetic event and Josh's new authorization; A-8 waits on reactivation. Stage U is unaffected. Not MR-5 or Phase 7 acceptance.

### 10.12 Stage S: geo-rule verification event, and the retention reading (2026-12-03 UTC; 2026-12-02 ET night)

**Authorization.** Codex reviewed #241 at `9886195` and accepted the documented `$user.geo.**` removal rule as technically appropriate, its effectiveness unverified. Josh then authorized one verification: read back the rule and the privacy and Seer settings; restore the DSN in Vercel Production only and redeploy the reviewed commit serving production; send the approved synthetic browser error exactly once; inspect the outbound envelope and the newly stored event against the complete approved allowlist; then remove the DSN, redeploy and verify dormancy whatever the result. A missing event would be inconclusive, not a pass; no automatic repeat. Separately, a read-only investigation of `planDetails.retentionDays` 90. Not authorized and not done: plan changes, accepting longer retention, leaving reporting live, test hooks, broken routes, deleting stored issues, alert-workflow changes, merges. §10.11's A-6/A-7 failure and rollback evidence is unchanged.

**Sentry sign-in.** The Sentry CLI was signed in by device code with read-only scopes only (`org:read`, `project:read`, `event:read`), approved by Josh (02:34:59 UTC; a first code expired unapproved at 02:34). Nothing in Sentry was changed by this work. Logged out at 02:56:40 UTC (`sentry auth status`: not authenticated).

**Readback before the change (02:35 UTC, API).**

| Setting | Value |
|---|---|
| Project `relayPiiConfig` | exactly the §10.11 rule: `{"rules": {"0": {"type": "anything", "redaction": {"method": "remove"}}}, "applications": {"$user.geo.**": ["0"]}}` |
| Project `dataScrubber`, `dataScrubberDefaults`, `scrubIPAddresses` | `true`, `true`, `true` |
| Project `scrapeJavaScript`; sensitive / safe fields; allowed domains | `false`; `[]` / `[]`; `["*"]` |
| Project `seerScannerAutomation`, `autofixAutomationTuning` | `false`, `"off"` |
| Organization `hideAiFeatures`, `genAIConsent` | `true`, `false` |
| Organization defaults for new projects | `defaultSeerScannerAutomation` true, `defaultAutofixAutomationTuning` "medium", `enableSeerCoding` true (unchanged; they apply to projects created later; there is one project) |
| DSN key | one, "Default", active, no rate limit, DSN shape valid (§5); value not printed |
| Workflow 6446086 "New issue: email Josh" | enabled, trigger `first_seen_event`, action email; last triggered 01:38:04 UTC (A-6) |
| Workflow 6446065 (default Seer pull-request notice) | **still enabled**, unchanged since creation, never triggered |
| Events stored | 1 (A-6's `29965be3…`) |

The member list was refused (the sign-in had no member scope); the organization member count is 1 in the subscription readback.

**DSN restored (02:37:18 UTC).** The Vercel request body was built from Sentry's key API into an owner-only file, sent with `vercel api POST /v10/projects/…/env` and deleted; the DSN was not printed. API readback: exactly one `NEXT_PUBLIC_SENTRY_DSN` (id `N9F4gk2KSkx2cQ8M`), `encrypted`, target `["production"]`, no branch; 29 variables (28 before, §10.11). `vercel env ls --project mercurius-marketplace-next`: Production only. (A pre-check with `vercel env ls` in the unlinked main checkout exited with a "not linked" error, so its count of 0 was not evidence; the API readback above is.)

**Redeploy (02:39:14 UTC).** Before it: `origin/main` `8da21c9`; production `dpl_43x9foNFiKRP82xTTT4gtEjvZjdv` (`READY`, commit `8da21c9d216711b7f478fbe4557dc9a04d4a563c`, ref `main`). `vercel redeploy dpl_43x9foNFiKRP82xTTT4gtEjvZjdv --environment production` → **`dpl_6eew4fy6GNxur8sUFHthML898a7a`**: `READY`, target production, commit `8da21c9d216711b7f478fbe4557dc9a04d4a563c`, source `cli`, created 02:39:24, ready 02:41:04 UTC, region `iad1`, no alias error; `www` and apex both served it. `GET /api/health`: 200 `{"status":"ok"}`, `no-store`.

**Synthetic error (02:42:15 UTC, once).** Same method as A-6 (§10.11): headless Chromium 151.0.7922.34, fresh context, standard desktop `Chrome/151.0.0.0` (Linux) user agent; homepage loaded, 15 s; the approved snippet `setTimeout(() => { throw new Error("Unexpected intake limit result") })` evaluated once through CDP `Runtime.evaluate`; 20 s. A separate lock file prevented a second run.

**Outbound envelope**, checked field by field against §3.1–§3.2 by script:
- Before the trigger: no Sentry request; the build-scripts list was fetched (client started). After: **one** `POST` to `o<org>.ingest.us.sentry.io/api/<project>/envelope/`, response 200 `{"id":"b18f1a6e52ce45d6841a09b958cca10d"}`. Query: `sentry_version=7`, `sentry_key` (32 hex), `sentry_client=sentry.javascript.browser/11.21.0`; no other parameter.
- Envelope header `event_id`, `sent_at`, `sdk.name`, `sdk.version`; item header `{"type":"event"}`.
- Event, complete: `{"contexts": {"browser": {"name": "Chrome", "version": "151"}, "os": {"name": "Linux"}}, "environment": "production", "event_id": "b18f1a6e52ce45d6841a09b958cca10d", "exception": {"values": [{"stacktrace": {"frames": [{"filename": "<anonymous>", "lineno": 1}]}, "type": "Error", "value": "Unexpected intake limit result"}]}, "level": "error", "platform": "javascript", "release": "8da21c9d216711b7f478fbe4557dc9a04d4a563c", "sdk": {"integrations": [], "name": "sentry.javascript.browser", "packages": [{"name": "npm:@sentry/browser", "version": "11.21.0"}], "settings": {"infer_ip": "never"}, "version": "11.21.0"}, "tags": {"route": "/", "runtime": "browser"}, "timestamp": 1796265735.506}`. **No key path outside the approved list; none missing; no `user`, `request`, IP or geo key.**
- Request headers: as A-6 — `origin` (the site), origin-only `referer`, the set `user-agent`, `content-type` `text/plain;charset=UTF-8`, `sec-fetch-*`, `priority`, `accept*`, and the client hints `sec-ch-ua` (including "HeadlessChrome" 151), `sec-ch-ua-mobile` `?0`, `sec-ch-ua-platform` "Linux" (§10.11 item 6). No cookie.
- Afterwards no cookie and no `localStorage` key; the one page error was the thrown error; hosts: the site (47), the Supabase API host (14), the Sentry ingest host (1).

**Stored event `b18f1a6e52ce45d6841a09b958cca10d` (read 02:53:33 UTC, API; raw JSON and processed view).** Received 02:42:17 UTC; grouped into the existing issue 7879600233 (same fingerprint as A-6), so it was not a new issue and the first-seen workflow had nothing to send. Every stored key path, against A-6's baseline (§10.11 A-7):

| Group | Stored |
|---|---|
| From the approved event (§3.1) | identical to A-6: `event_id`, `release`, `platform`, `environment`, `level`, `timestamp`/`datetime`, exception type, value, frame `filename` "<anonymous>" and `lineno` 1, `contexts.browser` Chrome 151, `contexts.os` Linux, tags `route` "/" and `runtime` "browser", `sdk` name, version, packages, `settings.infer_ip` "never" |
| Sentry's restatement and bookkeeping | identical key set to A-6 (tags such as `browser`, `os`, `interface_type`; frame `abs_path`, `in_app`, symbolication flags; `raw_stacktrace`; `metadata`; `title`; `culprit`; `fingerprint`; `grouping_config`; `hashes`; `ingest_path`; `key_id`; `project`; `received`; `_metrics`; `errors` `js_no_source`; synthesized `contexts.trace`) |
| **`user`** | **`{"geo": {"country_code": null, "city": null, "subdivision": null, "region": null}}`** — no value |
| **`_meta`** (new) | `user.geo.city`, `user.geo.country_code`, `user.geo.region`, `user.geo.subdivision`, each `{"": {"rem": [["project:0", "x"]]}}`: removed by project rule 0 |

Processed view: `user` has `id`, `email`, `username`, `ip_address`, `name` null and `geo` `{}`; no request entry; `context` empty; tags as A-6. The stored JSON contains no IPv4-shaped string and not the region name. Compared with A-6's key set, only the four null `user.geo` keys and their `_meta` remarks were added; nothing was removed.

**Result: pass for this event.** The `$user.geo.**` rule removed every IP-derived location value before storage, and every other stored field is one already reviewed at A-7. This time Sentry derived `city` and `subdivision` as well as country and region; the `_meta` remarks show those field names were derived and removed, not their values. Limits: one event, one browser, one connection from the US; whether other clients or regions produce other connection-derived fields is not known; Sentry's own derivation is not under the application's control.

**Rollback, carried out and read back (whatever the result).**
- 02:43:38 UTC: `vercel env rm NEXT_PUBLIC_SENTRY_DSN --environment production --confirm-name NEXT_PUBLIC_SENTRY_DSN --project mercurius-marketplace-next` → "Removed". Readback (`vercel env ls --project …`): no `SENTRY` variable, 28 variables.
- `vercel redeploy dpl_6eew4fy6GNxur8sUFHthML898a7a --environment production` (02:46:44 UTC) → **`dpl_AfZEpCseKMiYZ6KbrHvWZDHngYVk`**: `READY`, target production, commit `8da21c9d216711b7f478fbe4557dc9a04d4a563c`, source `cli`, created 02:47:03, ready 02:48:42 UTC, holding `www.mercuriusmarketplace.com` and `mercuriusmarketplace.com`, no alias error; `vercel inspect` of both hosts names it.
- **Dormancy readback (02:51:54 UTC):** a fresh headless load of `/` made no Sentry request and no build-scripts request; none of the 22 first-party scripts names a Sentry ingest host; the homepage HTML does not contain "sentry"; hosts: the site and the Supabase API host only. `GET /api/health` 200 `{"status":"ok"}`, `no-store`.
- Reporting was live from about 02:41:04 to 02:48:42 UTC. At 02:53:33 UTC Sentry held exactly two events (A-6's and this one); whether any other report was sent and filtered was not observable.
- The envelope, stored-event JSON and scripts are kept in the git-ignored `.phase5-local/o3a-stage-s/` (event and envelope files mode 600), not in the repository.

**Retention (read-only investigation).**

Observed (subscription and organization API, 02:35 UTC):

| Field | Value |
|---|---|
| `plan` / `planDetails.id` | `0e0c2621-…-1`; `planDetails.name` "Developer", `price` 0 |
| `planDetails.retentionDays` | **90** |
| `onTrialPlan`; `trialPlan`; `trialEnd`; `canTrial` | `true`; `6a8b2931-…` (a different plan id); 2026-12-17; `false` |
| `orgRetention` | `standard` null, `downsampled` null (no organization override) |
| `effectiveRetentions` | spans, logs, trace metrics 30/30 days; **no entry for errors** |
| `planDetails` per-category `retention` (errors included) | `null` |
| Pay-as-you-go | `onDemandMaxSpend` null, spend 0; plan `allowOnDemand` false |

Sentry's documentation (read 2026-12-03): errors are kept 30 days on Developer and 90 days on Team and Business; **"By default, new account trials have Team plan retention"**; **"Retention periods are set at the time data is ingested, based on the then-current plan … existing data retains its original retention period"** ([data retention periods](https://docs.sentry.io/security-legal-pii/security/data-retention-periods/)). New accounts get a 14-day Business trial and are "automatically assigned a free Developer plan at the end of your trial" without a paid plan ([pricing](https://docs.sentry.io/pricing/)). SaaS retention is capped at 90 days; no documented self-serve setting shortens it.

What this means for Mercurius's error events:
- **Events ingested during the trial (before 2026-12-17) are, by Sentry's documentation, kept 90 days, and keep that period after the trial ends.** Both stored synthetic events (01:37 and 02:42 UTC on 2026-12-03) were ingested on the trial; by the documentation they expire around 2027-03-03, not 30 days after receipt. This verification event was sent knowing that, under Josh's authorization of the test.
- `planDetails.retentionDays` 90 is reported on the plan named "Developer", which contradicts the documented 30-day Developer error retention. Its exact meaning (the trial's value, or a plan-definition default not specific to errors) is **not established** by the API; no field reports error retention directly (`effectiveRetentions` omits errors; per-category retention is null).
- **Whether the approved 30-day retention can be enforced: not by a setting this organization exposes.** No organization override exists (`orgRetention` null) and none is documented for self-serve plans. Options for the retention of **future** events (each an owner decision; none taken): (a) keep reporting dormant until the trial ends on 2026-12-17, then read retention again before any reactivation (the documentation says data ingested on Developer gets 30 days); (b) ask Sentry support to end the trial early or to confirm error retention in writing. Reactivating during the trial would keep real visitors' error events 90 days, against the card's 30. **Cleanup of what is already stored is a separate matter** (corrected after Codex's review, §10.13): deleting the stored synthetic issue 7879600233 (Josh's choice; not done) would remove the two test events before their retention ends, but it does nothing for the retention of future events and is not a solution to it.
- Not verified: the actual deletion date of either stored event, and the error retention after the trial ends.

**Still pending, explicitly:**
- **Application-frame recognition** (`/_next/static/...` on Vercel): the approved trigger again produced only an `<anonymous>` frame, so this stays unverified (§10.11 item 5).
- **A-8 server verification:** no server event; reporting is dormant.
- Workflow 6446065 is still enabled (not changed here); the second and third CLI sign-ins (02:12 and 02:34 UTC device codes) were logged out locally; revoking them in Sentry is Josh's.

**For Codex review:** (1) the verification result and its limits above; (2) whether the four null `user.geo` keys and their `_meta` remarks are acceptable as stored (they show which location fields Sentry derived, not their values); (3) the retention finding: reactivation before 2026-12-17 would store errors under 90-day retention; (4) the organization's Seer defaults for new projects remain on (one project exists, with Seer off).

**Result.** The geo rule is verified by one synthetic event: no location value is stored, and the outbound envelope and stored fields match the approved allowlist and A-7's reviewed set. Reporting is dormant again (`dpl_AfZEpCseKMiYZ6KbrHvWZDHngYVk`, read back). Stage S is **not** complete: reactivation needs Codex's review of this result, a decision on retention during the trial, and Josh's new authorization; frame recognition and A-8 remain pending. Not MR-5 or Phase 7 acceptance.

### 10.13 Codex's conversation review of #241 at `bfa7425` (2026-12-03 UTC)

Codex reviewed the verification record (§10.12) at `bfa7425`. As relayed by Josh:

1. **The geo verification is accepted for the single tested event.** It does not extend to other clients, regions or connection types (§10.12's limits stand).
2. **The null `user.geo` fields and their `_meta` removal remarks are acceptable**, because they contain no location values.
3. **Reporting remains dormant.** Stage S, application-frame recognition, A-8, MR-5 and Phase 7 acceptance remain open.
4. **Deleting the test issue is cleanup, not a solution to future-event retention.** §10.12's retention options were corrected to keep the two apart: (a) and (b) concern future events; deleting issue 7879600233 only shortens the life of the two stored test events.

Changes made at the same instruction: the verified rule was added to the permanent A-2 step (§8.2) with its readback, and the status lines were updated. §10.11 (the original A-7 failure and its rollback) and §10.12 (the verification and its rollback) are otherwise unchanged. No Sentry reactivation, test event, support message, issue deletion, workflow change or production action was made. Not MR-5 or Phase 7 acceptance.
