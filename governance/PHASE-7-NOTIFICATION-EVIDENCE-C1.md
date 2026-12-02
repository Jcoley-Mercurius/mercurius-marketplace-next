# Phase 7 C1 — notification acceptance evidence (TRACE-162)

**Status:** **TESTS AND EVIDENCE FOR REVIEW (Codex).** Not merged or deployed. No producer, application, schema or migration change. No hosted query or action, email activation, automation, booking or payment change. Not Phase 7 acceptance. It approves no copy and no deferral.
**Base:** `main` `3988989` (#223, the O1 merge). Re-fetched 2026-11-29 ET before work and again before push; unchanged. Its CI run 46278212388 passed (backend, lifecycle, application). O1 is not duplicated here.
**Branch:** `claude/phase7-c1-notification-evidence`.
**Date:** 2026-11-29 (America/New_York).
**Authority:**
- The owner's C1 instruction (2026-11-29 ET).
- [Scope-freeze proposal](PHASE-7-SCOPE-FREEZE-PROPOSAL.md) §3.2 TV-1 and TV-2, and package C1 (§7.1): "TV-1 producer assertions and TV-2 homeowner UI acceptance. Current text pinned as characterization of G3-05". Tests only.
- [Notification contract NM-1](PHASE-7-NOTIFICATION-CONTRACT.md) (TRACE-152): gaps G2-02 ("per-event recipient and isolation assertions") and G2-04 ("loading, empty, error/retry, mark read, mark all, realtime-unavailable, keyboard, axe, 320 px").
- DEC-2026-026 (light mode only), DEC-2026-054 (providers don't see homeowner tickets).

## 1. Outcome

| Item | Evidence |
|---|---|
| TV-1: the 15 events of G2-02 | [SQL 135](../supabase/tests/135_notification_producer_acceptance.sql): 161 assertions. Each event is driven through the database command its client calls; for N-QTE-06 that is the lifecycle worker's batch. The test asserts every row the command writes: recipient, type, severity, title, body, link and related ids. Replay or repeat behavior is asserted for each event, and every asserted row is read back under RLS |
| TV-2: homeowner bell and `/notifications` | [`homeowner-notifications.spec.ts`](../tests/e2e/homeowner-notifications.spec.ts): 19 synthetic browser tests at 320 and 1440 px |
| Copy | All stored and displayed text is **characterization of the current producers and UI, not approved copy**. G3-05 (free text), G2-03 (CFG-006 consistency) and G3-04 remain open |
| Defects | Reported in §4. None is repaired; tests pin the current behavior so that a repair changes them deliberately |

## 2. TV-1 producer evidence (SQL 135)

**Method:**
- `pg_temp.mark()` records every notification id before a command; `pg_temp.fresh()` returns the rows written after it.
- A command's whole output is compared:
  - the multiset of recipients;
  - for each recipient, the full row (type | severity | title | body | link | request | provider | read state).
- A row to any other account fails the test. "Every admin" means every `user_roles` admin at run time, because the producers loop over that table. The fixture adds two admins.
- Refusals by the wrong account are asserted with their SQLSTATE and no row.
- **Isolation:** every asserted row is read back as accounts 1, 2, 3, 4, 7 and 8 under RLS. Each account reads exactly its own rows. An update aimed at other accounts' rows changes none.
- **Fixtures** follow SQL 098 (paid one-time job), SQL 102 (offers, operations, replacement, waivers, plan stop), SQL 103 (disputes, support) and SQL 007/090 (quotes). Synthetic only; rolled back.

**Coverage reuse.** SQL 129 R1 and R14b already assert N-SUP-03 by count and its `/support` link (7.5D F-1). No earlier test asserted the other 14 events' recipients or rows (NM-1 G2-02). SQL 135 adds the full row, the recipient set, the provider-owner case and replay for N-SUP-03.

| Event | Command (client) | Recipients asserted | Replay or repeat |
|---|---|---|---|
| N-QTE-06 | `run_lifecycle_batch` (worker, service role) → `private.expire_request_quotes` | Homeowner only | Same run ID replays with no row. A new run ID expires nothing and writes no row |
| N-QTE-02 | `admin_return_quote_proposal` (AdminQuotePanel) | Proposing provider only. The operator's reason is **not** in the notice | No key. An identical return (same reason and operator) is a no-op with no row. A different return is refused (22023) with no row |
| N-FUL-01 | `start_job` (vendor jobs) | Homeowner only | Same operation key replays with no row. A new key is refused (40001) |
| N-FUL-03 | `homeowner_confirm_completion` (job detail) | Provider: "Homeowner confirmed the job" | A retry is keyed by the completion time and replays with no row |
| N-FUL-04 | Same command (confirmation closes the job out) | Homeowner "Job complete"; provider "Job completed" | As N-FUL-03 |
| N-FUL-09 | `homeowner_dispute_completion` with category (job detail) | Homeowner, and every admin (with the homeowner's reason). **Not the provider**, as DEC-2026-054 requires | The same report on the same completion replays with no row |
| N-FUL-10 | `admin_decide_dispute` (admin disputes; keyed) → `admin_resolve_dispute` | Homeowner only, for an update and for the resolution. The body is the operator's note verbatim | Same request key replays with no row |
| N-SUP-03 | `post_support_message` (SupportCenter) | The request's owner only, a homeowner or a provider. Not the replying admin or other admins | Same message key replays with no row |
| N-APT-02 | `record_job_operation` `reschedule_request` (AppointmentPanel, JobOperations) | Homeowner, provider and every admin, whether the homeowner, the provider or operations recorded it. Each row carries the actor's reason | Same operation key returns the recorded request with no row |
| N-APT-03 | `respond_to_reschedule_request` (AppointmentPanel) | Provider and every admin; not the homeowner. Accept and decline are both asserted | Same response key replays with no row |
| N-CXL-03 | `vendor_accept_job` by the replacement provider | Homeowner, and every admin; not the withdrawn or the replacement provider | No key. A repeat is refused (P0001, no open offer) with no row |
| N-CXL-05 | `homeowner_respond_replacement` (AppointmentPanel) | Accept: the replacement provider and every admin. Decline: the declined provider and every admin, **plus** an N-REQ-01 offer row to the one remaining provider from the same command's re-match | Same response key replays with no row and no second offer (accept and decline) |
| N-CXL-06 | `admin_record_waiver_adjustment` (LaterWaiver) | Homeowner only, for a reschedule-fee waiver and for an unpaid cancellation. The operator's reason is appended verbatim | Same adjustment key replays with no row |
| N-REC-02 | `homeowner_request_plan_stop` (PlanStopRequest) | Homeowner, and every admin (with the homeowner's reason); not the plan's provider | Same key replays; a new key while one is open returns it. No row either way |
| N-REC-03 | `admin_close_plan_stop_request` (PlanStopRequest) | Homeowner only; the resolution is appended verbatim | No key. Closing again replays with no row |

Guarantees not invented: transactional rollback of a failed notice write is already shown by SQL 003 (batch) and SQL 119 (DEC-2026-063). SQL 135 does not restate it. Concurrency is not part of C1; the producers' concurrency scripts are unchanged.

**Mutation check** (harness under the git-ignored `.phase5-local/c1/`; each mutation runs inside the test's rolled-back transaction, and no repository file is changed). All 5 are caught:

| Mutation | Failing assertions |
|---|---|
| M1 extra recipient: every homeowner-A row copied to homeowner B | 16 |
| M2 missing recipient: admin rows of the plan-stop request dropped | 2 |
| M3 changed text: the dispute-update body rewritten | 2 |
| M4 replay notifies: `post_support_message` ignores `replayed` | 1 |
| M5 RLS leak: every signed-in account reads every row | 8 |

## 3. TV-2 browser evidence (`homeowner-notifications.spec.ts`)

**Method:**
- Same synthetic pattern as `admin-notifications.spec.ts`. An in-memory PostgREST store serves `notifications`. It is stricter than RLS: an unfiltered read would also return another homeowner's and a vendor's rows. Updates touch only the homeowner's own rows.
- The realtime socket is stubbed, live or closed.
- Only local origins are allowed. The build used CI's synthetic `NEXT_PUBLIC_SUPABASE_*`, and the hosted project host is in 0 build files.
- Light mode only (DEC-2026-026).

| G2-04 item | Tests |
|---|---|
| Own rows; stored text as text; summary; reads | 320 and 1440 px: 6 own rows. Foreign rows never shown. The read names `user_id=eq.<self>`, `order=created_at.desc`, `limit=100` and the nine columns. Markup in a title or body is shown as text. A null body is shown as nothing |
| Loading | A held read shows the screen-reader "Loading notifications", no rows and no mark-all control (axe passes), then the rows |
| Empty | "No notifications yet" and its text; no mark-all control; another homeowner's row does not count (axe passes) |
| Error and retry | A 500 shows "Notifications could not be loaded" with the error. "Try again" by keyboard reads again and recovers (axe passes) |
| Mark read | Enter on a focused unread row sends one PATCH: `id`, `user_id` and `read_at=is.null`, body `read_at` only. It then opens `/dashboard?job=<request>`. A local link (`/support`) is kept; an external one falls back to `/dashboard`. A failed PATCH reports the error and reads again |
| Mark all | One PATCH, scoped by `user_id` and `read_at=is.null`. The toast appears; the summary, unread dots and control clear. A failed PATCH reports the error, reads again and stays unread |
| Realtime | The page and bell subscriptions name `user_id=eq.<self>`. Insert, update and delete apply in place, and the counts follow. When the socket is closed, the page shows the unavailable notice and keeps the loaded rows |
| Keyboard and focus | Tab order runs from mark all through the rows in order, with a visible focus ring. Enter opens a row. The bell is focusable, and Enter opens `/notifications` |
| Accessibility | axe (WCAG 2 A/AA, 2.1 AA, 2.2 AA) on the page at 320 and 1440 px, on the loading, empty, error, mark-all and realtime-unavailable states, and on the header at both widths. No horizontal overflow. One known violation, D-1, is separated; any other violation fails |
| Bell | One visible bell per width. While loading: spinner and plain label. Labels: "3 unread notifications", plain "Notifications", "9+". A failed read or closed socket gives "Notifications unavailable". A live insert raises the count. Not shown signed out or to a vendor, with no read |
| Route guard | Signed out → `/login?redirect=%2Fnotifications`, with no notification read. The vendor and admin redirects are already in `vendor-notifications.spec.ts` |

## 4. Defects and observations (reported, not repaired)

None is repaired, because C1 is tests only. Each is pinned by a test, so a repair must change the test deliberately.

| ID | Finding | Where pinned | Authority touched |
|---|---|---|---|
| D-1 | **Contrast failure:** the relative time under each row (12 px `text-muted-foreground/80`) is 3.16:1 on an unread row and 3.36:1 on a read row, below WCAG 2 AA 4.5:1. `NotificationItem` is rendered only on the homeowner page; the vendor and admin readers use their own row components | Spec, `accessible()` | MDS accessibility; WCAG 1.4.3 |
| D-2 | **Unread is visual only:** bold weight and a dot. A row's accessible name carries no "unread", so a screen-reader user cannot tell read rows from unread | Spec, page tests | WCAG 1.3.1 |
| D-3 | **Live-update notice not announced:** the realtime-unavailable notice is not a live region and offers no in-page refresh; it asks the homeowner to refresh the browser | Spec, realtime-unavailable test | WCAG 4.1.3 |
| D-4 | **Focus lost after mark all:** the control disappears while focused, and focus falls back to the document body | Spec, mark-all test | WCAG 2.4.3 |
| D-5 | **Bell count capped:** the bell counts only the newest 20 rows it reads, so 25 unread rows are labelled "20 unread notifications" (the badge shows 9+). The page likewise counts and shows only the newest 100, with no older page | Spec, bell test | Honest-outcome rule (MPS) |
| D-6 | **Mixed bell signal:** when live updates are unavailable, the bell's label says "Notifications unavailable" while its badge still shows the loaded count | Spec, bell test | — |
| D-7 | **Unpaid-cancellation wording:** an exception accepted for a cancellation with nothing paid tells the homeowner "the full amount is owed back", while `job_cancellation_outcome` reports nothing remaining | SQL 135, N-CXL-06 | CFG-006; G2-03 (NM-1) |
| O-1 | **Contract drift:** NM-1 cites `admin_resolve_dispute` as the N-FUL-10 producer. That function is not executable by `authenticated`; clients reach it only through the keyed `admin_decide_dispute`. NM-1 is not edited here (DR-5, V1) | SQL 135 | NM-1 |
| O-2 | **Unlisted second row:** a declined replacement (N-CXL-05) also writes an N-REQ-01 offer row to the next provider through the same command's re-match. The NM-1 row does not list it | SQL 135 | NM-1 |
| O-3 | **Free text to other parties** (known, G3-05): the actor's or operator's text goes verbatim to the other party (N-APT-02 in both directions, N-FUL-10, N-CXL-06, N-REC-03). The admin rows of N-FUL-09 and N-REC-02 carry the homeowner's reason. N-QTE-02 does not copy the operator's reason | SQL 135 | G3-05 |
| O-4 | **Same title for update and resolution:** N-FUL-10 uses "Dispute updated" for both, and the provider is not told of the resolution (consistent with NM-1) | SQL 135 | — |
| O-5 | **Characterized behaviors:** opening an already-read row still sends one PATCH that matches nothing. A failed mark-read still navigates. Mark all marks every unread row of the homeowner, including any beyond the 100 shown | Spec | — |

## 5. Verification (local, 2026-11-29 ET)

| Check | Result |
|---|---|
| SQL 135 alone | 161/161 |
| Full SQL suite on the isolated stack (`phase5-db.sh test`, after `prepare-phase5-local.mjs` copied SQL 135) | `Files=128, Tests=9504, Result: PASS`. An earlier run before the copy had 127 files and did not include SQL 135; it is not counted |
| Mutations | 5/5 caught (§2) |
| Browser: new spec | 19/19, then `--repeat-each=2` 38/38. The first repeat had one timeout in an axe pass at load average ~25; the axe tests are now `test.slow()`, as in the admin spec |
| Browser: neighbors | `vendor-notifications`, `admin-notifications`, `early-access-account`: 45/45 |
| Build | `EXIT=0` with CI's synthetic env; hosted project host in 0 build files |
| Unit | 91 files, 1,525 tests (`--exclude '.phase5-local/**'`) |
| Lint, typecheck, secret scan | Pass |
| Numbering | SQL 135 is the next free number: no `135`–`139` on any remote branch, and no open PR. The duplicate numbers 122 and 127 on `main` are older and unchanged |
| Exact-head CI | In the PR body |

## 6. Unresolved and out of scope

- **Open for review and owner decision:** copy and free text (G3-05, G2-03, G3-04); D-1..D-7 repairs, which need an authorized application slice; NM-1 reconciliation (O-1, O-2, V1/DR-5).
- **Not part of C1:** the vendor and admin readbacks (7.2B, 7.5E), hosted parity (G2-06, V3), and concurrency of these producers.
- **Kept open, unchanged by C1:** O1 review; TV-10 production log readback; log retention (MR-7, O3).
- **Not authorized and not done:** migration, hosted action, merge, deploy, email activation, scheduler, booking or payment change. Phase 7 is not accepted, and no deferral is approved.

## 7. Next

Codex reviews SQL 135, the spec and D-1..D-7 / O-1..O-5. The owner decides whether any defect gets an application slice and when the PR merges.

## 8. CI repair: the `?job=` destination race (2026-12-01/02 ET)

**Failure.** `main` CI run 46790351759 (`d7446f1`), and #236's exact-head run 46790311739 (same tree), failed one test: `mark read failure: the error is reported, the list is read again, and the row still opens` (line 294 then). Expected `/dashboard?job=00000000-0000-4000-8000-000000000010`; received `/dashboard`. Every other test passed (1062).

**Root cause: a race in the test, not an application defect and not an unexplained flake.** The saved trace (run 46790351759) shows, in order:

| Trace time (ms) | Event |
|---|---|
| 470898 | PATCH `notifications` → 500 (synthetic outage) |
| 470912 | re-read GET `notifications` → 200 (the page's unknown-outcome handling) |
| 470969 | frame URL `/dashboard?job=…0010`: the intended destination was reached |
| 470974 | the dashboard reads `service_requests` from the synthetic portal (`tests/fixtures/portal-server.mjs` serves job `…0010`, "Synthetic Lawn Service") |
| 471005 | the late `toHaveURL` starts; its snapshot still shows `?job=` |
| 471070–471095 | `job_schedule`, `job_cancellation_preview`, `disputes?job_id=eq.…0010`: the requested job's dialog is opening |
| 476009 | `toHaveURL` gives up after 14 polls, each seeing `/dashboard`; the page snapshot shows the "Synthetic Lawn Service" dialog open |

`/dashboard?job=` is transient by design: once its live data loads, `src/app/(homeowner)/dashboard/page.tsx` selects that job (or reports it unavailable) and removes `job` with `history.replaceState`. The test asserted the address after two toast checks and a read poll, so it passed only while that assertion polled before the dashboard's data arrived. The neighbouring keyboard test (`mark read: opening an unread row …`) had the same latent race, but it asserted immediately after Enter, so it usually won.

**Change (test only).** A `jobDestination(page)` waiter, `page.waitForURL` with an exact path-and-query predicate (`/dashboard` and `?job=<request>`), is armed before the click or Enter in both tests and awaited where the `toHaveURL` was. Playwright's waiter observes every main-frame navigation, same-document ones included (checked in the installed 1.62.1 client), so it records the destination however soon the dashboard consumes it. Nothing else changed: the toast, re-read, PATCH-scope and `read_at` assertions, the privacy assertions, timeouts and retries (0) are as before. No application change.

**Evidence (local, production build with CI's synthetic `NEXT_PUBLIC_*`, hosted project host in 0 build files).** The shared dev host was heavily loaded by processes outside this slice (load 7–30 for hours). Some runs therefore used a local harness that only lengthened time windows (expect 20 s, test 90 s, web-server start 240 s; same spec code; not committed). Each row says which.

| Check | Config | Result |
|---|---|---|
| Repro: the original test, but waiting for the job dialog before its `toHaveURL` | harness | 5/5 fail with the CI signature (expected `?job=…0010`, received `/dashboard`), even with a 20 s window: once the dashboard has loaded, the address never returns |
| Sensitivity: the fixed tests with row 1's `related_request_id` null, so the app's own mapping sends it to bare `/dashboard` | harness | 2/2 fail at the new waiter; its log shows `navigated to "…/dashboard"`. The exact destination is still required |
| Fixed tests, `--repeat-each=15` | harness, load ~3 | 30/30 pass |
| Fixed tests, `--repeat-each=15` | harness, load 7–17 | 28 pass, 2 fail, both in the failure test: one at the unchanged `"Synthetic update outage"` toast check (line 310), one a 90 s test timeout. Their traces were overwritten by the next run and are not analysed; sonner's 4 s toast lifetime can expire between the toast's title and description checks on a starved host (a hypothesis, not observed) |
| Full spec | harness | 21/21 |
| Fixed tests, `--repeat-each=15` | **default (CI config)**, load ~5 | **30/30 pass** |
| Neighbours: this spec, `homeowner.spec.ts` (the dashboard), `vendor-notifications.spec.ts`, `admin-notifications.spec.ts` | default, load 5–8 | 52 pass, 2 fail in unchanged specs: `admin-notifications` "failed updates are reported truthfully and recover" (rechecked 2/2 pass) and `homeowner` "dark 1440px" (first heading past 5 s; on recheck 1 of 2 hit the 30 s test timeout inside an axe pass). Both passed in CI run 46790351759; neither file is touched here |
| Full spec, earlier | default | 21/21 |
| Original spec, unchanged, `--repeat-each=5` (in the repro run) | default, load 12–18 | the original failure test passed 5/5 locally. 12 other failures were all in unchanged setup steps (first page load past 5 s) |
| `eslint` on the spec; `npm run scan:secrets` | — | pass |
| `npm run typecheck` | — | stopped by me after ~45 min of CPU starvation (exit 143). Its `tsconfig.json` covers only `src/**` and `.next` types, not `tests/e2e`; CI runs it on the PR |

**Not done:** a merge, any hosted query or action, or an application change. The dashboard's `?job=` handling and the notification destination mapping (`src/lib/notificationDestination.ts`) are unchanged. Exact-head CI is in the PR body.
