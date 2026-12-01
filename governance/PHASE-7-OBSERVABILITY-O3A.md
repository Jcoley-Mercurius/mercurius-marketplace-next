# Phase 7 O3a — error reporting, uptime and health: implementation record (TRACE-162)

**Status (2026-12-01 ET): #234 merged as `main` `8c6d654` (from head `a02c97c`). Codex's retrospective review of `a02c97c` found two defects (F-1, F-2; §10); the repair is in PR O3a-R1 (branch `claude/phase7-o3a-repair`), for Codex review. Dormant: no account, DSN, monitor, alert rule or production telemetry exists. Sentry activation (§8.2) is blocked until Codex has reviewed the repair and CI has passed on that PR's exact head.** Not activated. Not MR-5 or Phase 7 acceptance.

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
| `exception.values[].stacktrace.frames[]` | `filename` and `lineno` only (repair F-2, §10). `filename` is a recognized code location or `<unrecognized>`: browser, the `/_next/static/...` path of a script the page loaded from its own origin; server, the root-relative path of a file that exists under `.next/server/` or `node_modules/`; `<anonymous>`, `native`, or `node:internal`. Function names are not sent. At most 50 frames, at most 5 linked errors (the `cause` chain) |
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
- **Real browser** (`tests/error-reporting/sentry-browser.pw.ts`, CI): Chromium on the real `/contact` page with the browser client on. Planted data in the URL, a cookie, `localStorage`, the console and every form field. An uncaught error with a cause, and an unhandled rejection. Each intercepted request has the approved shape and no marker. The connection headers are recorded: no cookie, origin-only referer, the browser's user agent (§3.2). No Sentry cookie or storage key is left.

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

**Gate added by the retrospective review (§10):** stage S (A-1..A-8) is **blocked** until (1) Codex has reviewed the O3a-R1 repair PR, (2) CI, including the "Error reporting privacy" workflow, has passed on that PR's exact head, and (3) the repair is on `main`. The merged `8c6d654` code must not be activated: its DSN check refuses current Sentry DSNs (F-1) and its frame filter can send credential-shaped file and function names (F-2). Stage U is unaffected.

### 8.1 Stage R — code release (merge of this PR under DEC-2026-037)

| What it does | What it does not do |
|---|---|
| Vercel deploys `main`: `/api/health` becomes reachable in production; the dormant reporting code and the `@sentry/browser`/`@sentry/core` dependencies ship | No Sentry or UptimeRobot account, DSN, alert rule or monitor. `NEXT_PUBLIC_SENTRY_DSN` is unset, so neither SDK module is imported, the browser never requests the SDK chunk and **no telemetry is sent** (§5, activation test). Nothing polls `/api/health` |

**Status:** #234 merged as `main` `8c6d654` on 2026-12-01 ET; under DEC-2026-037 that merge is the stage R release. The release readback below has **not** been performed: it is a hosted check, not authorized in the repair slice.

Readback after release: deployment id and commit; `GET /api/health` returns 200 `{"status":"ok"}` with `Cache-Control: no-store` (a hosted check, separately authorized); no request to a Sentry host in the browser's network panel on `/`.

### 8.2 Stage S — Sentry production telemetry (after R; A-5 needs a redeploy)

| Step | Action | Readback |
|---|---|---|
| A-1 | Josh creates the Sentry organization and one JavaScript project on the **Developer** plan. | Plan Developer, $0. On-demand/pay-as-you-go budget **$0**. One member (Josh) |
| A-2 | Project Security & Privacy: turn on IP-address storage prevention and the default server-side data scrubbing; turn off JavaScript source fetching (Sentry would otherwise fetch scripts from the site). Exact setting names are confirmed in the dashboard at that time; they were not verified here. | Screenshot or written readback of each setting |
| A-3 | One alert rule: new issue → email to Josh. No other integration. | Rule readback |
| A-4 | In Vercel, set `NEXT_PUBLIC_SENTRY_DSN` for **Production only** (not Preview or Development). Confirm Vercel exposes the system variables, so `NEXT_PUBLIC_VERCEL_ENV` and `NEXT_PUBLIC_VERCEL_GIT_COMMIT_SHA` exist at build. | `vercel env ls` shows the name in Production only; no value printed |
| A-5 | Redeploy production after A-4 (the DSN is inlined at build). This is the step that turns telemetry on. | Deployment id and commit |
| A-6 | Browser check: Josh, on production, runs in DevTools `setTimeout(() => { throw new Error("Unexpected intake limit result") })`. | Network panel: one envelope POST to the DSN host; body matches §3.1–§3.2 |
| A-7 | **Stored-event readback:** Josh opens the event's JSON in Sentry and records every stored field. Compare with §3.1: note anything Sentry derived from connection metadata (§3.2), such as `user.ip_address`, request headers, or browser and OS details parsed from the user agent. Any personal data stored → remove the DSN (rollback) and report. | Field list recorded here |
| A-8 | Server check: no safe production trigger exists in O3a. Record the first real server event's stored fields as in A-7, or authorize a separately reviewed test hook. Note whether its frames resolve to `.next/server/...` or `node_modules/...` paths: that rule assumes the function's working directory is the deployment root (`/var/task` on Vercel), which was not observed. | First server event readback |

Before A-6, also check that the frames of the A-6 event name a `/_next/static/...` path rather than only `<unrecognized>`: the recognized-location rules (§3.1) were tested locally and in CI, not against a Vercel deployment.

**Rollback (S):** remove `NEXT_PUBLIC_SENTRY_DSN` from Vercel and redeploy; the code goes dormant. Nothing in the database or application data changes.

### 8.3 Stage U — external uptime monitors (independent of S; needs R for `/api/health`)

| Step | Action | Readback |
|---|---|---|
| A-9 | Josh creates the UptimeRobot Free account and three HTTP(S) monitors: `https://<production host>/`, `/login`, `/api/health`. Method **GET**, 5-minute interval, success = status 200. Alert contact: Josh's email only. | Monitor list; a test notification received by email |
| A-10 | Note the objective (99.5% monthly for critical routes) next to the monitors. | Recorded |

**Rollback (U):** pause or delete the monitors. No application change.

## 9. Still open

Sentry activation, blocked on the O3a-R1 repair review and exact-head CI (§8, §10); O3b (O3-5..O3-7, O3-8b, O3-10b, O3-11, O3-12); webhook health and its objective (with W-2); production activation (§8); C2a production verification; O2's page check, HQ-6 test alert, first SLA scan and first webhook check; Phase 7 acceptance.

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
| Browser | `/_next/static/….js` path | The frame URL's origin is the page's origin **and** its `origin + path` is a script the page actually loaded (`document.scripts` or `performance.getEntriesByType("resource")`). Sent without origin, query or fragment |
| Server | `.next/server/…` or `node_modules/…`, relative to the deployment root | The file exists (cached `statSync().isFile()`) under the root (`process.cwd()`, `/var/task` on Vercel). Paths with `.`, `..` or empty segments, or outside the root, are refused before the check |
| Both | `<anonymous>`, `native`; Node.js internals as `node:internal` | Fixed literals; any `node:` file collapses to one value |

Why function names are dropped rather than filtered: neither runtime offers a check that a name came from Mercurius code rather than from data (a computed key, `Object.defineProperty(fn, "name")`, a `[as key]` alias), and production code is minified, so the names carry little diagnostic value. The approved field list (card §1) allows them; sending less stays within it. This is a review point (§10.5).

Tests (all plant credential-shaped strings that the former filters accepted; a test asserts they did):
- **Policy:** browser and server location rules, positive and negative, for never-loaded well-formed chunks, foreign origins, inline-script page URLs, `/_next/image`, sourceURL names, `webpack://`, `file://`, `blob:`, `data:`, extension URLs, non-existent build paths, paths outside the root, traversal and malformed percent-encoding.
- **Server envelope:** existing build and dependency files kept as relative paths with line numbers, function names dropped, including `file://` frames and a `[as key]` alias; planted filenames, file URLs, sourceURL names, traversal, `data:` and `Promise.all (index …)` frames, in the error and its nested cause, all become `<unrecognized>`; real errors thrown through a computed key, a renamed function, an `eval` with `//# sourceURL=` and a vm script with a planted file name leave no marker in the bytes sent; a real error thrown in the test resolves to `node_modules/…` paths with no absolute path.
- **Browser envelope:** a script element and a resource-timing entry recognized; a loaded cross-origin script not recognized; the same planted frame set, plus `eval at` frames, in an uncaught error, its cause and a rejection; real computed, renamed and sourceURL errors.
- **Real browser (CI lane):** the existing planted run, plus an error from an `eval` with a planted `//# sourceURL=` on the site's origin and a planted computed function name. Every frame file is a fixed marker or a `/_next/static/` script the page loaded.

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
