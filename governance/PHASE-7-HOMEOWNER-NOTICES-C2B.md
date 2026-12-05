# Phase 7 C2b — homeowner notice privacy (TRACE-162)

**Status: implemented 2026-12-05 ET on branch `claude/phase7-c2b-homeowner-notice-text`; in review.** Not merged, not pushed to hosted, not production-verified. Not F1 completion or Phase 7 acceptance.

- **Authority:** owner approval of rows 6, 7 and 9 "as written", and the owner's answer "Show on detail pages" to the reason-gap question, both 2026-12-05 ET ([DEC-2026-076](DECISION-LOG.md); text verbatim in [OWNER-APPROVALS](OWNER-APPROVALS.md)).
- **Base:** `main` `453e98d`, merged with `a994335` (#256, admin vendor contact label; no migration or notification change), then with `5003e43` (#258, CI browser sharding; workflow and records only) at `ba59319`. No migration landed on `main` after `453e98d`, so the restated definitions (§2) are still current and `20261211001000` is still the newest migration.
- **Scope:** G3-05 for homeowner notices (rows 6 and 7) and C1 O-4 (row 9). The other C2 groups, G3-04, G2-03, email and fallback channels stay open.

## What this slice does not do

No hosted query, dry run or migration push. No merge. No production check. No email, scheduler, booking or payment change. No change to `notify_user`, the notifications table, its RLS or grants, or any existing notification row. No change to a money-fingerprinted function (the 61 in `scripts/promotion-money-fingerprint.sql`) or to matching. O3b stays postponed; Sentry reporting stays dormant.

## 1. What changed

| Area | Change |
|---|---|
| `src/lib/homeownerNotificationPresentation.ts` (new) | Row 6. Exact producer title (by type) → fixed title and description. Unknown title under a known type → that type's generic copy; unknown type → generic notice. Nothing from the row is interpolated. Every description points to the dashboard or Support. Same design as the vendor reader (DEC-2026-065). |
| `src/components/notifications/NotificationItem.tsx` | Renders the presentation, never the stored title or body. Severity, time and read state unchanged. |
| `src/lib/notificationDestination.ts` | Row 6 "a checked link for each recognized event": a stored link to `/notifications` itself opens `/dashboard?job=<request>` when a request is related, otherwise `/dashboard`. All other homeowner destinations unchanged (unit parity test). |
| Migration `20261211001000_phase7_c2b_notice_reasons.sql` | Row 7 and row 9. Six producers and two readers restated with `create or replace` from `pg_get_functiondef` on a clean replay of `453e98d` (§2). Grants preserved (SQL 140 Z). No DML on `notifications`: existing rows are unchanged. |
| Detail readers and panels | The owner's gap answer: every reason a homeowner no longer reads in a notice is on an access-checked detail page (§3). |
| Tests | SQL 092, 135, 138 changed on purpose (§4); SQL 140 new; unit tests for the presentation and destination; browser spec `homeowner-notifications.spec.ts` updated (§5). |

## 2. Producer and reader changes (migration)

Each body differs from the `453e98d` definition only in the lines below.

| Function | Event | Before (stored body to the homeowner and/or provider) | After |
|---|---|---|---|
| `admin_record_appointment` | N-APT-01 | `<time> (Eastern Time). <reason>` | `<time> (Eastern Time). The reason is in the service's schedule history.` |
| `record_job_operation` | N-APT-02, N-FUL-07, N-CXL-01/02 | every recipient: `<kind>: <reason>` | homeowner and the job's provider: `<kind> recorded. The reason is shown with the service.`; admin rows unchanged (`<kind>: <reason>`, DEC-2026-068) |
| `admin_record_waiver_adjustment` | N-CXL-06 | fixed sentence + ` <reason>` | fixed sentence + ` The reason is shown with the service.` (D-7 wording kept) |
| `admin_resolve_dispute` | N-FUL-10 | title `Dispute updated`; body = operator notes | title `Dispute resolved` when the status is `resolved`, else `Dispute updated` (row 9); body `Mercurius recorded a decision on your dispute. The decision and its notes are shown with the service.` / `Mercurius recorded an update to your dispute. Its notes are shown with the service.` The provider is still not notified (DEC-2026-054). |
| `admin_close_plan_stop_request` | N-REC-03 | `Future visits were not stopped. <resolution>` | `Future visits were not stopped. The resolution is shown with your plan.` |
| `moderate_job_review` | N-FUL-12 | criterion label + operator reason | criterion label + `The reason is in your review's history.` |
| `job_cancellation_outcome` (reader) | — | — | adds `cancel_reason` (the cancellation operation's reason) for the homeowner and admins; providers still get only the status |
| `job_schedule` (reader) | — | — | each reschedule request item adds `waiver_reason` for the homeowner and admins; `null` for the provider |

## 3. Where each reason now lives for the homeowner

| Reason | Detail surface | Change |
|---|---|---|
| Appointment and reschedule reasons | Appointment panel history (`job_schedule.reason`) | none (already shown) |
| Fee waiver reason | Appointment panel: "Exception reason" under the request (`waiver_reason`) | reader + UI |
| Cancellation reason; cancellation exception reason | Cancellation outcome: "Cancellation reason", "Exception reason" (`cancel_reason`, `adjustment.reason`) | reader (cancel) + UI (both) |
| Provider withdrawal or no-show reason | Fulfillment panel step detail "· Reason: …" (homeowner and admin viewers; not vendor) | UI only; `job_fulfillment` already returned it |
| Recurring visit reason (N-REC-01) | Recurring visits panel, per visit "Reason: …" (homeowner only) | UI only; `recurring_series.history` already returned it |
| Dispute notes, plan-stop resolution, review moderation reason | Dispute panel; plan stop line; review history | none (already shown) |

No reason is newly exposed to a provider: the provider branch of `job_cancellation_outcome` is unchanged, `waiver_reason` is null for providers, and the panels hide the new lines from vendor viewers.

## 4. Existing tests changed on purpose

| Test | Change | Why |
|---|---|---|
| SQL 092 #34 | Expected body ends "The reason is in the service's schedule history." | Row 7 |
| SQL 135 N-APT-02 (3), N-FUL-10 (2), N-CXL-06 (2), N-REC-03 (1) | Party rows expect fixed text; admin rows still expect the reason; the resolution expects "Dispute resolved". Header comment: G3-05 closed for stored text; G2-03 and G3-04 still open. | Rows 7 and 9 |
| SQL 138 Z | `record_job_operation` md5 `f324215c…` → `7e03c859…`; the other pins unchanged | Restated here; ticket behaviour unchanged (138 passes) |
| `notification-destination.test.ts` | The parity test now expects the `/notifications` case | Row 6 destination |
| `homeowner-notifications.spec.ts` | Rows asserted by controlled copy; stored strings asserted absent; the support acknowledgement shows its controlled copy; a new destination test. Since stored titles no longer render, row counts (not the "FOREIGN" title) are the isolation check. | Row 6 |

## 5. Tests

- **SQL 140** (new, 35 assertions): A, a homeowner reschedule request and its waiver: fixed party text, admin rows keep the reason, `waiver_reason` for the homeowner and admin only, a peer refused. B, a homeowner cancellation: `cancel_reason` for the homeowner and admin, providers read only the status, a peer refused. C, a provider withdrawal: fixed text to the homeowner and the withdrawing provider; reason on the homeowner's `job_fulfillment`. D, review moderation hide and restore. E, sweep: no homeowner or provider row carries the synthetic reasons; admin rows do. Z, md5 and ACL of the eight restated functions and the money fingerprint `61 | eb3f9702…`.
- **Unit:** `homeowner-notification-presentation.test.ts`: every recognized title, unique keys, resolved vs updated, ticket numbers hidden, injection sweeps, no stale-state wording (no "please confirm", money words or "is scheduled"), unknown types and prototype keys.

## 6. Decisions and deviations for Codex review

1. **Controlled copy.** The titles and descriptions in the presentation module are Claude's drafting of row 6's "standard wording", modelled on the vendor copy. They need review as copy (MDS voice); the owner approved the rule, not each sentence.
2. **Row 7 applied to provider rows.** `record_job_operation` rows to the job's provider also stop carrying the homeowner's or operator's reason (row 7 says "new notices"). Providers still read reschedule reasons in `job_schedule` history, as before.
3. **Not changed, for review:**
   - `create_recurring_visit_core` (N-REC-01) still stores the operator's reason in the homeowner's body. It is in the money fingerprint, so it waits for PD-4. The homeowner page no longer shows it, and the reason is on the recurring visits panel.
   - Admin-only rows keep free text (DEC-2026-068): `record_job_operation` admin rows, the admin copies of `homeowner_raise_dispute` and `homeowner_request_plan_stop`.
   - Vendor pricing notices: `admin_publish_package_draft` and `admin_suspend_package` (a direct insert) store `<package name>: <operator reason>` in the vendor's row. Read literally, row 7 covers them; rows 6–7 were framed for homeowners (G3-05). The vendor page already hides stored text (DEC-2026-065). Left for a ruling.
   - Support reply titles carry the ticket number, not a reason; the homeowner page does not show it.
4. **Fulfillment reason.** The owner's answer named the cancellation/fee outcome and the visit list. The provider withdrawal and no-show reason, also removed from the homeowner notice, is shown in the fulfillment panel under the same choice.
5. **Destination.** A stored `/notifications` link previously reopened the list. It now opens the related service, or the dashboard.

## 7. Verification

Local isolated stack `phase5-isolated` (synthetic data only). A clean `supabase db reset` of that stack was blocked by the session's permission classifier, so the SQL suite ran on the stack at `main`'s 246 migrations with `20261211001000` applied (idempotent `create or replace`, re-applied before the run). CI's backend job runs a clean replay on the PR.

| Check | Result |
|---|---|
| SQL suite, 132 existing files | all pass: every file exit 0, no `not ok`, 9,962 assertions, each count equal to its plan |
| SQL 140 | 35 / 35 |
| Unit (`vitest run --exclude '.phase5-local/**'`) | 103 files, 1,703 tests passed |
| `npm run lint`; `npm run scan:secrets` | pass; "no known credential patterns detected" |
| `tsc --noEmit` | exit 0 |
| Browser specs | locally `homeowner-notifications` 22 / 22; six other specs not verified locally under load (§7.1); all seven passed in exact-head CI (§7.2) |

### 7.1 Browser

Build as CI's `application` job (synthetic `NEXT_PUBLIC_SUPABASE_*`, one worker): exit 0; no hosted project host in `.next`. Playwright, one worker, host load 7–13 (shared host):

| Run | Specs | Result |
|---|---|---|
| 1 | `homeowner-notifications` (22), `appointments` (8), `exceptions` (10), `exception-resolutions` (13), `fulfillment` (8), `recurring-visits` (14), `homeowner` (7) | 53 passed, 29 failed; **`homeowner-notifications` 22 / 22 passed** |
| 2 (`--last-failed`) | the 29 | 12 passed, 17 failed |

The 17 are timeouts (test limit, axe `page.evaluate`, a click or an expected element not appearing in time). No failure reports a different value than expected, and the sampled page snapshots show the expected screen rendered (for example "Welcome back, Homeowner!" when the axe scan timed out). They are **not verified locally**: the exact-head CI `browser` shards are the evidence for these six specs (§7.2).

### 7.2 Exact-head CI (`ba59319`, sharded browser jobs from #258)

`CI` run 47559874041 (`pull_request`, head `ba5931978bd372862e90b02da1803d7a7bd8e342`): **success**, 23m40s. The push-event run 47559868386 on the same head was cancelled by the workflow's concurrency group, as on earlier heads; it is not a failure. `Analytics privacy` 47559873675 and `Error reporting privacy` 47559873753: success.

| Job | Result | Evidence |
|---|---|---|
| `backend` | success, 8m48s | fresh runner, so every migration through `20261211001000` replays from empty. "Database role and money contracts" and, after the clean reset, "Verify clean replay": each `Files=133, Tests=9997`, `Result: PASS`, `140_homeowner_notices_c2b.sql ... ok`; no `not ok` in the log |
| `lifecycle` | success, 3m45s | isolated reconstruction and lifecycle tests |
| `application` | success, 2m33s | secret scan passed; unit 103 files, 1,703 tests; audit 0 vulnerabilities; build compiled |
| `browser (1)` | success, 8m17s | 374 passed (7.1 min); includes `homeowner-notifications` 22, `appointments` 8, `exceptions` 10, `exception-resolutions` 13, `fulfillment` 8, `homeowner` 7 |
| `browser (2)` | success, 7m24s | 365 passed (6.3 min) |
| `browser (3)` | success, 8m19s | 343 passed (7.2 min); includes `recurring-visits` 14 |

The six specs not verified locally (§7.1) passed in CI: 60 tests, with no failures, retries or flaky results reported. They remain unverified on the local shared host. Shard totals (1,082) match `playwright test --grep-invert @visual --list --shard=k/3` on this head. Shard 1 has one test more than on `main` (373, run 47557743659) because of this PR's new destination test.

## 8. Rollout and rollback (each hosted step needs the owner's separate authorization)

1. Codex reviews this PR; exact-head CI.
2. Before merge (DEC-2026-037): read-only readback, then `supabase db push --linked --dry-run` (expect only `20261211001000`), then `supabase db push --linked`.
3. Readback after the push: the migration is recorded; the eight md5s in SQL 140 Z; the money fingerprint `61 | eb3f9702…`; grants unchanged.
4. Merge is the release. The UI change and the stored-text change are independent: the old UI shows the new fixed bodies correctly, and the new UI ignores stored text, so either order is safe.
5. Rollback: forward fix. Restating the `453e98d` definitions would bring back the free text in new rows; rows written meanwhile stay as written.

## 9. Still open

C2 Part B groups 1–10, G3-04, G2-03, email and fallback channels; D-1 timestamp contrast on the notifications page (characterized in the spec, not repaired).

Two items from §6.3 are unresolved and separate. This PR resolves neither:

- **N-REC-01 stored reason:** `private.create_recurring_visit_core` is money-fingerprinted. Changing it waits for PD-4.
- **Vendor pricing reasons:** `admin_publish_package_draft` and `admin_suspend_package` are outside this PR's scope. A ruling on whether row 7 covers them is needed.
