# Phase 7 C2b — homeowner notice privacy (TRACE-162)

**Status (2026-12-06 ET): PR #259 (`6e13cea`) merged by the owner 2026-12-05 23:09 UTC (`main` `9ea5340`); the review follow-up PR #260 (head `d3cd12e`) merged 2026-12-06 03:03 UTC (`main` `9f6a114`). The §10.4 reachability repair is in review on branch `claude/phase7-c2b-withdrawal-reason-reachability` (§11).** Merge facts are from GitHub (`gh pr view 259/260`), read 2026-12-06 ET; `main` CI, Analytics privacy and Error reporting privacy on `9f6a114` succeeded (runs 47601291704, 47601291735, 47601291631). Hosted: `20261211001000` found applied and `20261212001000` pushed, per the readbacks recorded in §10.6–10.7; not re-read since. The production deployment of `9f6a114` was not checked. Not production-verified. Not F1 completion or Phase 7 acceptance. G3-05 is not completely resolved (§9).

*Superseded status, as written 2026-12-05 ET before §10.6–10.7 and before #260 merged:* "PR #259 (`6e13cea`) merged by the owner 2026-12-05 23:09 UTC (`main` `9ea5340`). Codex review of `6e13cea` answered in a follow-up branch, `claude/phase7-c2b-review-fixes`, with forward-fix migration `20261212001000` (§10); in re-review. This record does not establish whether `20261211001000` is applied on hosted (not queried); `20261212001000` is not pushed."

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
| Migration `20261212001000_phase7_c2b_provider_notice_body.sql` (review follow-up) | Restates `record_job_operation` from `20261211001000` with only the provider's notice body changed (§10.3). |
| Migration `20261211001000_phase7_c2b_notice_reasons.sql` | Row 7 and row 9. Six producers and two readers restated with `create or replace` from `pg_get_functiondef` on a clean replay of `453e98d` (§2). Grants preserved (SQL 140 Z). No DML on `notifications`: existing rows are unchanged. |
| Detail readers and panels | The owner's gap answer: every reason a homeowner no longer reads in a notice is on an access-checked detail page (§3). |
| Tests | SQL 092, 135, 138 changed on purpose (§4); SQL 140 new; unit tests for the presentation and destination; browser spec `homeowner-notifications.spec.ts` updated (§5). |

## 2. Producer and reader changes (migration)

Each body differs from the `453e98d` definition only in the lines below.

| Function | Event | Before (stored body to the homeowner and/or provider) | After |
|---|---|---|---|
| `admin_record_appointment` | N-APT-01 | `<time> (Eastern Time). <reason>` | `<time> (Eastern Time). The reason is in the service's schedule history.` |
| `record_job_operation` | N-APT-02, N-FUL-07, N-CXL-01/02 | every recipient: `<kind>: <reason>` | homeowner: `<kind> recorded. The reason is shown with the service.`; the job's provider: `reschedule request recorded. The reason is in the service's schedule history.` for a reschedule request, otherwise `<kind> recorded.` (§10.3, migration `20261212001000`; at `6e13cea` both party rows read as the homeowner's); admin rows unchanged (`<kind>: <reason>`, DEC-2026-068) |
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
| Provider withdrawal or no-show reason | Fulfillment panel step detail "· Reason: …" (homeowner and admin viewers; not vendor) | UI only; `job_fulfillment` already returned it. **Reachability gap (§10.4):** the homeowner's panel is hidden while the service has no provider, so after a withdrawal the reason is not reachable until a replacement is assigned and the service is scheduled. **Repair in review (2026-12-06 ET, §11):** while the request is pending with no assigned provider, the homeowner's dialog shows "Recorded updates" from the same reader |
| Recurring visit reason (N-REC-01) | Recurring visits panel, per visit "Reason: …" (homeowner only) | UI only; `recurring_series.history` already returned it |
| Dispute notes, plan-stop resolution, review moderation reason | Dispute panel; plan stop line; review history | none (already shown) |

No reason is newly exposed to a provider: the provider branch of `job_cancellation_outcome` is unchanged, `waiver_reason` is null for providers, and the panels hide the new lines from vendor viewers.

## 4. Existing tests changed on purpose

| Test | Change | Why |
|---|---|---|
| SQL 092 #34 | Expected body ends "The reason is in the service's schedule history." | Row 7 |
| SQL 135 N-APT-02 (3), N-FUL-10 (2), N-CXL-06 (2), N-REC-03 (1) | Party rows expect fixed text (the provider's N-APT-02 row points to the schedule history, §10.3); admin rows still expect the reason; the resolution expects "Dispute resolved". Header comment: G3-05 closed for stored text; G2-03 and G3-04 still open. | Rows 7 and 9 |
| SQL 138 Z | `record_job_operation` md5 `f324215c…` → `eb77ad30…` (was `7e03c859…` at `6e13cea`; §10.3); the other pins unchanged | Restated here; ticket behaviour unchanged (138 passes) |
| `notification-destination.test.ts` | The parity test now expects the `/notifications` case | Row 6 destination |
| `homeowner-notifications.spec.ts` | Rows asserted by controlled copy; stored strings asserted absent; the support acknowledgement shows its controlled copy; a new destination test. Since stored titles no longer render, row counts (not the "FOREIGN" title) are the isolation check. | Row 6 |

## 5. Tests

- **SQL 140** (new, 38 assertions since §10; 35 at `6e13cea`): A, a homeowner reschedule request and its waiver: fixed party text, admin rows keep the reason, `waiver_reason` for the homeowner and admin only, a peer refused. B, a homeowner cancellation: `cancel_reason` for the homeowner and admin, providers read only the status, a peer refused. C, a provider withdrawal: fixed text to the homeowner and the withdrawing provider; reason on the homeowner's `job_fulfillment`. D, review moderation hide and restore. E, sweep: no homeowner or provider row carries the synthetic reasons; admin rows do. Z, md5 and ACL of the eight restated functions and the money fingerprint `61 | eb3f9702…`.
- **Unit:** `homeowner-notification-presentation.test.ts`: every recognized title, unique keys, resolved vs updated, ticket numbers hidden, injection sweeps, no stale-state wording (no "please confirm", money words or "is scheduled"), unknown types and prototype keys.

## 6. Decisions and deviations for Codex review

1. **Controlled copy.** The titles and descriptions in the presentation module are Claude's drafting of row 6's "standard wording", modelled on the vendor copy. They need review as copy (MDS voice); the owner approved the rule, not each sentence. The acceptance and replacement copy was revised after review (§10.1).
2. **Row 7 applied to provider rows.** `record_job_operation` rows to the job's provider also stop carrying the homeowner's or operator's reason (row 7 says "new notices"). Providers still read reschedule reasons in `job_schedule` history, as before; the provider's row points there only for a reschedule request (§10.3).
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

Written for #259. #259 was merged on 2026-12-05 at 23:09 UTC; this record does not show whether steps 2–3 happened. For the follow-up branch: read-only readback of `supabase_migrations.schema_migrations` (is `20261211001000` applied?), then dry run (expect `20261212001000`, plus `20261211001000` if it is not yet applied), push, and readback of the SQL 140 Z md5s, before merging the follow-up PR.


1. Codex reviews this PR; exact-head CI.
2. Before merge (DEC-2026-037): read-only readback, then `supabase db push --linked --dry-run` (expect only `20261211001000`), then `supabase db push --linked`.
3. Readback after the push: the migration is recorded; the eight md5s in SQL 140 Z; the money fingerprint `61 | eb3f9702…`; grants unchanged.
4. Merge is the release. The UI change and the stored-text change are independent: the old UI shows the new fixed bodies correctly, and the new UI ignores stored text, so either order is safe.
5. Rollback: forward fix. Restating the `453e98d` definitions would bring back the free text in new rows; rows written meanwhile stay as written.

## 9. Still open

C2 Part B groups 1–10, G3-04, G2-03, email and fallback channels; D-1 timestamp contrast on the notifications page (characterized in the spec, not repaired).

Two items from §6.3 are unresolved and separate. This PR resolves neither, so G3-05 is not completely resolved:

- **N-REC-01 stored reason:** `private.create_recurring_visit_core` is money-fingerprinted. Changing it waits for PD-4.
- **Vendor pricing reasons:** `admin_publish_package_draft` and `admin_suspend_package` are outside this PR's scope. A ruling on whether row 7 covers them is needed.

A third item, found during the §10 review, needs a decision (§10.4): after a provider withdrawal, the homeowner cannot reach the withdrawal reason until a replacement is scheduled. *2026-12-06 ET:* Codex directed a read-only display of the recorded reason while the request is pending without a provider (close to §10.4 option (b)); implemented for review in §11 under DEC-2026-076's "Show on detail pages". It closes when reviewed and merged; the two items above stay open either way.

## 10. Codex review of `6e13cea` and corrections (2026-12-05 ET)

PR #259 was merged by the owner at `6e13cea` (2026-12-05 23:09 UTC) while these corrections were in progress. They are on `claude/phase7-c2b-review-fixes`, from `main` `9ea5340`. `20261211001000` is byte-identical to `main`; the `record_job_operation` change is the additive forward fix `20261212001000`, not an edit of a merged migration.

Codex accepted the provider-notice privacy change, admin-only free text, stored support ticket numbers, homeowner and admin fulfillment reasons and the `/notifications` destination mapping. It asked for three bounded corrections. No hosted action, migration push, merge, deployment or activation; O3b stays postponed and Sentry dormant.

### 10.1 Historical-safe acceptance and replacement copy

Notices can be read long after the homeowner answered or the offer lapsed. The four notices below no longer say that nothing is scheduled, that terms need an answer, or (for an acceptance) that an appointment exists. Each says what was recorded and sends the homeowner to current details and any response needed.

| Key (producer title) | Before (`6e13cea`) | After |
|---|---|---|
| `provider_terms` ("Review this provider's terms") | **Provider accepted at different terms.** A provider accepted your request at terms that need your answer. Nothing is scheduled until you accept them. Open your dashboard to see whether they still need your answer. | **Provider terms recorded.** A provider's acceptance at different terms was recorded for one of your service requests. Open your dashboard for current details and any response needed. |
| `provider_accepted` ("Provider accepted your service") | **Provider accepted your request.** A provider accepted one of your service requests. Open your dashboard for the appointment and any pending quote. | **Provider acceptance recorded.** A provider's acceptance was recorded for one of your service requests. Open your dashboard for current details and any response needed. |
| `replacement_found` ("Replacement provider found") | **Replacement provider found.** A replacement provider accepted one of your services. Nothing is scheduled until you accept the provider and a time. Open your dashboard for current details. | **Replacement provider recorded.** A replacement provider's acceptance was recorded for one of your services. Open your dashboard for current details and any response needed. |
| `replacement_proposed` ("Accept your replacement provider") | **Replacement provider proposed.** Mercurius proposed a replacement provider and appointment time. Nothing is scheduled until you accept. Open your dashboard to see whether the proposal still needs your answer. | **Replacement proposal recorded.** Mercurius recorded a proposed replacement provider and time for one of your services. Open your dashboard for current details and any response needed. |

Unit tests: no copy contains "nothing is scheduled", "until you accept" or "terms that need"; the four descriptions say "recorded", end "current details and any response needed." and mention no appointment, "scheduled" or "accepted your/one/at".

### 10.2 Tests for the reason displays

The display logic each panel renders moved into helpers so it can be tested without a browser: `cancellationOutcomeRows` (`exceptionResolutions.ts`; Refund status rows), `waiverReasonText` (`appointments.ts`; hidden for a vendor viewer even if a reader returned one), `visitReasonFor` (`recurringVisits.ts`; homeowner only, over `visitAddedReason`). `fulfillmentTimeline` was already a helper. The panels render the helpers' output; the rows, order and viewer rules are unchanged from `6e13cea`, except that the appointment panel now also hides a waiver reason from a vendor viewer (the reader already returns `null` to providers; no access rule changed).

| Display | Intended viewers | Excluded | Unit (`notice-reason-details.test.ts`) | Browser (`notice-reason-details.spec.ts`) | Reader restriction (SQL 140) |
|---|---|---|---|---|---|
| Cancellation reason; cancellation exception reason | homeowner, admin | provider | both rows, order, trimming, blank/missing left out, provider-shaped readback has no reason row, markup passed as text | homeowner and admin see both `<dd>` exactly as the markup-like text; provider's job details never call the reader or show it | B: provider reads only the status |
| Rescheduling waiver reason | homeowner, admin | provider | shown trimmed; vendor viewer gets nothing; only under a reschedule request; markup as text | homeowner and admin see "Exception reason: …" as text; provider sees no reason even when the stub returns one | A: `waiver_reason` null for the provider |
| Fulfillment operation reason | homeowner, admin | provider | " · Reason: …" for homeowner and admin, never vendor; blank, null, missing and non-text left out; markup as text | homeowner and admin step ends with the reason as text; provider step has none when the stub returns one | (reader returns it; the UI decides, as at `6e13cea`) |
| Recurring visit creation reason | homeowner | admin (visit history keeps it), provider | `visitAddedReason`: matching, missing and unrelated history (other visit, null visit, `existing`/`blocked` outcome), picks the right entry among several, blank ignored; `visitReasonFor` homeowner only | homeowner sees one "Reason: …" as text and not an unrelated blocked entry's reason; admin has no per-visit reason; provider sees none | — |

"As text" in the browser means: the exact string is visible, no `img[src="x"]` or `<b>` element is created from it, and its `onerror` handler never ran. Fixture: the synthetic portal server and session (`tests/fixtures/`), with the readers stubbed as in `exception-resolutions.spec.ts`, `fulfillment.spec.ts` and `recurring-visits.spec.ts`.

**Mutations (each applied alone, test run, file restored; restored files byte-identical by md5).** Unit, harness `.phase5-local/c2b-mut/unit-mutants.py` (git-ignored):

| Mutation | Caught by |
|---|---|
| U1 cancellation reason row removed | 3 tests (both viewers' rows; markup) |
| U2 exception reason row removed | 3 tests |
| U3 waiver reason never returned | 2 tests |
| U4 waiver reason vendor restriction removed | "never to a provider" |
| U5 fulfillment reason dropped from the step | 2 tests |
| U6 fulfillment vendor restriction removed | "never to a provider" |
| U7 visit reason never shown | "homeowner's visit list only" |
| U8 visit reason homeowner restriction removed | "homeowner's visit list only" |
| U9 visit reason ignores which visit | unrelated history; picks this visit's entry |
| U10 visit reason ignores the outcome | unrelated history; picks this visit's entry |
| U11–U14 each of the four old acceptance/replacement descriptions restored | historical-safe wording tests (1–2 each) |

SQL, harness `.phase5-local/c2b-mut/sql-mutants.py` (the migration re-applied with one change, SQL 140 run, original re-applied; 38 / 38 after restore). It ran while the provider-body change was still in `20261211001000`; the function text it mutated is identical to `20261212001000`'s:

| Mutation | SQL 140 failures |
|---|---|
| S1 `job_schedule` returns `waiver_reason` to every participant | "A: but not to provider P", Z md5 |
| S2 `job_cancellation_outcome` provider branch removed | "B: provider P still reads only the status", Z md5 |
| S3 provider body promises the reason again | A, B and C provider rows, Z md5 |

Browser, harness `.phase5-local/c2b-mut/browser-mutants.py`: two production builds (CI's synthetic environment), each with four mutants in different panels, then `notice-reason-details.spec.ts`; sources restored with `git checkout` after each build and before each run.

| Build | Mutation | Failing tests (others passed) |
|---|---|---|
| A | B1 waiver reason line removed from the appointment panel | homeowner and admin waiver tests |
| A | B2 recurring visit reason shown regardless of viewer | operations and provider recurring tests |
| A | B3 Refund status omits the two reason rows | homeowner and admin cancellation tests |
| A | B4 fulfillment vendor restriction removed | provider fulfillment test (the reason rendered as escaped text) |
| B | B5 waiver reason shown regardless of viewer | provider waiver test |
| B | B6 recurring visit reason line removed | homeowner recurring test |
| B | B7 fulfillment reason dropped | homeowner and admin fulfillment tests |
| B | B8 Refund status added to the provider's job details | **not caught at first**: the provider test asserted absence before the panel's read fired. The test now waits for the schedule to render and for network idle; re-run on build B it fails (Refund status region: expected 0, received 1). |

Build A: 7 failed, 5 passed. Build B: 4 failed, 8 passed, then the B8 re-run failed as intended.

### 10.3 Provider body in `record_job_operation`

At `6e13cea` the job's provider was told "The reason is shown with the service" for every kind. What a provider can open:

| Kind | Provider's access to the reason | Provider's row now |
|---|---|---|
| `reschedule_request` | `job_schedule` history returns it to the assigned provider, and the appointment panel shows it (unchanged) | `reschedule request recorded. The reason is in the service's schedule history.` (the N-APT-01 wording) |
| `customer_cancel` | `job_cancellation_outcome` gives the provider only the status; the provider's pages do not show Refund status; the fulfillment panel hides reasons from vendors | `customer cancel recorded.` |
| `provider_cancel`, `no_show` (admin) | the provider is unassigned and loses the service (SQL 140 C: `job_fulfillment` and `job_schedule` refuse 42501) | `provider cancel recorded.` / `no show recorded.` |
| other kinds (`no_show` by a participant, `partial_completion`, `unable_to_complete`, …) | fulfillment reasons are hidden from vendors | `<kind> recorded.` |

Access rules are unchanged. The vendor notifications page shows controlled copy, not this stored body (DEC-2026-065). `admin_record_appointment`'s provider row ("The reason is in the service's schedule history.") was checked and is accurate: `job_schedule` returns appointment reasons to the assigned provider. Replaying both migrations in order gives `record_job_operation` md5 `7e03c859e97fd60715b0f20cf324254c` after `20261211001000` (the merged definition) and `eb77ad30050ba480a15c38bd84f1b4f4` after `20261212001000` (pinned in SQL 138 Z and SQL 140 Z). The two definitions differ only in the provider branch of the notice body.

### 10.4 Finding for decision: withdrawal reason after a withdrawal

`provider_cancel` and an admin `no_show` unassign the provider and return the service to `pending`. The homeowner's fulfillment panel shows only when the service has a provider and is past `pending`/`matched`/`quoted`/`cancelled` (`HomeownerJobDetailDialog`), and `cancel_reason` covers only `customer_cancel`; `job_replacement_state` has no withdrawal reason. So between the withdrawal and a scheduled replacement, the homeowner's notice says "The reason is shown with the service" but no homeowner panel shows it. The reader does return it (SQL 140 C). Not changed here, to keep this correction bounded. Options for Codex/owner: (a) show the latest withdrawal reason on the homeowner's replacement or Refund status panel (reader + UI); (b) show the fulfillment panel's operations while a withdrawal is open; (c) change the homeowner wording for withdrawals to neutral. No option is chosen.

### 10.5 Verification on the corrected head

Local, synthetic data only. The isolated stack (`phase5-isolated`) at the 246 migrations before C2b, then `20261211001000` (as on `main`) and `20261212001000` applied in order; no clean reset (as §7). Host load 4–30 during the runs.

| Check | Result |
|---|---|
| SQL 092, 135, 138, 140 | 70 / 161 / 94 / 38, all `ok`, exit 0 |
| SQL mutations S1–S3 | each caught by SQL 140; 38 / 38 after restore |
| Unit, full (`vitest run --exclude '.phase5-local/**'`) | 104 files, 1,724 tests passed |
| Unit mutations U1–U14 | each caught; sources md5-identical after restore |
| `npm run lint`; `npm run scan:secrets`; `tsc --noEmit` | pass; "no known credential patterns detected"; exit 0 |
| Build (CI's synthetic `NEXT_PUBLIC_SUPABASE_*`, one worker) | exit 0; the hosted project host appears nowhere under `.next/server` or `.next/static` |
| Browser, final clean build | `notice-reason-details` 12 / 12; `homeowner-notifications` 22 / 22; `exception-resolutions` 13 / 13. In the first runs, each spec run's first test (the notifications page ×2 in one run, the 320px homeowner answer in another) timed out on the cold first page load; each passed on rerun (10 s). |
| Browser mutations B1–B8 | each caught (B8 after the test fix above) |

Exact-head CI: `CI` run 47582357198 (`pull_request`, PR #260, head `e84493f2e7cd9cf2b7a6cf88e74016c6b3b3dbde`): **success**, 23:25–23:53 UTC. The push-event run 47582352179 on the same head was cancelled by the workflow's concurrency group, as on earlier heads. `Analytics privacy` 47582357199 and `Error reporting privacy` 47582357228: success.

| Job | Result | Evidence |
|---|---|---|
| `backend` | success, 10m08s | every migration through `20261212001000` replayed from empty on a fresh runner. "Database role and money contracts" and "Verify clean replay": each `Files=133, Tests=10000`, `Result: PASS` (9,997 at `ba59319` + 3 new in SQL 140) |
| `lifecycle` | success, 2m58s | |
| `application` | success, 2m35s | unit 104 files, 1,724 tests (`notice-reason-details.test.ts` 19) |
| `browser (1)` | success, 8m48s | 374 passed |
| `browser (2)` | success, 7m25s | 356 passed; includes `notice-reason-details` 12 / 12 |
| `browser (3)` | success, 11m51s | 364 passed |

Shard total 1,094 = 1,082 at `ba59319` + 12 new. No failed, flaky or retried test in any shard log. This run covers the code; a later records-only commit (this table) gets its own run, reported in the PR.

### 10.6 Hosted readback and dry run (2026-12-06 00:46–00:48 UTC)

On the owner's instruction ("yes, read back hosted migrations and dry-run 20261212001000"). Read-only queries and a dry run against the linked production project; nothing was pushed or written.

| Check | Result |
|---|---|
| `supabase_migrations.schema_migrations` | 247 applied; newest `20261211001000`; `20261211001000` applied, `20261212001000` not. How and when `20261211001000` reached hosted is not established here (no push of it is recorded in this record). |
| The eight C2b functions (SQL 140 Z query) | seven match their pins (md5 and grants); `record_job_operation` = `7e03c859e97fd60715b0f20cf324254c`, the `20261211001000` definition, as expected before `20261212001000`; grants `{postgres=X/postgres,service_role=X/postgres,authenticated=X/postgres}` |
| Money fingerprint (`scripts/promotion-money-fingerprint.sql`) | `61 | eb3f9702d45f9f22e61f6a7da17349c4`, unchanged |
| `supabase db push --linked --dry-run` (from `750c7e7`) | would push only `20261212001000_phase7_c2b_provider_notice_body.sql` |

So, on hosted now, the job's provider still gets "The reason is shown with the service" for every `record_job_operation` kind (the §10.3 defect) until `20261212001000` is pushed. Next, with the owner's separate authorization: `supabase db push --linked`, then read back `record_job_operation` = `eb77ad30050ba480a15c38bd84f1b4f4`, its grants, and the money fingerprint; then merge #260.

### 10.7 Hosted push of `20261212001000` (2026-12-06 01:30 UTC)

On the owner's instruction ("yes, push 20261212001000 to hosted"), from `8720d02` on `claude/phase7-c2b-review-fixes`, PR #260 open.

| Step | Result |
|---|---|
| Dry run, 01:30:18 UTC | would push only `20261212001000_phase7_c2b_provider_notice_body.sql` |
| `supabase db push --linked`, 01:30:42–01:30:55 UTC | "Applying migration 20261212001000_phase7_c2b_provider_notice_body.sql..."; finished |
| Readback, by 01:31:23 UTC | 248 applied, newest `20261212001000`; `record_job_operation` = `eb77ad30050ba480a15c38bd84f1b4f4`, one overload, `SECURITY DEFINER`, `search_path=public, private, pg_temp`, grants `{postgres=X/postgres,service_role=X/postgres,authenticated=X/postgres}` (unchanged); the other seven C2b functions match SQL 140 Z; money fingerprint `61 | eb3f9702d45f9f22e61f6a7da17349c4` (unchanged) |
| Dry run after the push | "Remote database is up to date." |

New `record_job_operation` notices to the job's provider now carry the §10.3 wording; rows written before 01:30:55 UTC stay as written. Not verified by a live operation (no hosted write was made). The UI and tests in #260 reach production only when the owner merges #260.

*Reconciled 2026-12-06 ET (GitHub):* #260 merged 2026-12-06 03:03:26 UTC at head `d3cd12e` (`main` `9f6a114`). `main` runs on `9f6a114`: CI 47601291704, Analytics privacy 47601291735, Error reporting privacy 47601291631, all success. Whether `9f6a114` is serving in production was not checked.

## 11. §10.4 repair: the withdrawal or no-show reason while the request waits for a provider (2026-12-06 ET)

**Direction and authority.** Codex directed this bounded repair on 2026-12-06 ET: make the homeowner's recorded withdrawal or no-show reason reachable while the request is pending with no assigned provider, reusing the access-checked `job_fulfillment` reader, as a read-only presentation change. It implements DEC-2026-076's "Show on detail pages" for the reason the homeowner's notice points to ("The reason is shown with the service"); it is not a new owner decision. Branch `claude/phase7-c2b-withdrawal-reason-reachability` from `main` `9f6a114`. No hosted action, migration, merge, deployment, email, scheduler, booking or payment activation.

### 11.1 What changed

| Area | Change |
|---|---|
| `src/lib/fulfillment.ts` | `recordedOperations(data)`: the reader's recorded operations as timeline steps (label, who, when, and for homeowner/operations viewers the reason), nothing for a recurring plan. Never the started, completion, confirmation or dispute steps, which belong to the ended assignment. |
| `src/components/dashboard/FulfillmentPanel.tsx` | New `variant="recorded"`: the same `job_fulfillment` call, headed "Recorded updates", list "Update history". Renders nothing while loading or when nothing is recorded; on a failed read, an alert and Refresh. No "Work hasn't started yet", waiting, payout or admin lines. The default variant ("Work and completion") renders as before; its step list moved into a shared `StepList` with the same markup. |
| `src/components/dashboard/HomeownerJobDetailDialog.tsx` | Shows the recorded variant when `status === "pending"`, no provider is assigned (`providerStatus(job).assigned` is false, TRACE-099's rule, which also covers an offered-but-unaccepted replacement) and the request is not a recurring plan. It and the work panel are mutually exclusive (the work panel requires a non-pending status). |

Not changed: `job_fulfillment` and every other function, permissions, matching, money functions, notification producers, stored notices, the vendor and admin views. No completion, confirmation, payment or other action control is added; the only button in the section is Refresh. A recurring plan shows nothing (each visit is its own request and shows its own history).

### 11.2 Access

The reader already returns the operations, with reasons, to the request's homeowner whatever the status (`customer_id = auth.uid()`), and refuses anyone who is not the homeowner, an admin or the currently assigned provider (42501). A withdrawal or admin no-show sets `contractor_id` to null (or to a newly offered provider), so the withdrawn provider loses the reader, the schedule and the row. SQL 140 now proves this for both paths:

| Section | New assertions |
|---|---|
| C (provider withdrawal, existing) | service is `pending` and not the withdrawn provider's; the homeowner's reader returns `role` homeowner, `status` pending, the `provider_cancel` operation with its reason and `by` provider, and `started` null; the withdrawn provider reads 0 service rows (already: 42501 on `job_fulfillment` and `job_schedule`) |
| F (operator no-show, new; fresh job 14) | before: the assigned provider reads the row and gets `role` vendor (so the later zeros are not vacuous); operator records `no_show`; fixed text to the homeowner ("no show recorded. The reason is shown with the service.") and provider ("no show recorded."); admin rows keep the reason; service `pending` and not the provider's; the homeowner's reader returns the `no_show` with its reason, `by` operations, `started` null; the provider gets 42501 on `job_fulfillment` and `job_schedule` and 0 service rows; another homeowner gets 42501 |

### 11.3 Tests

Unit (`notice-reason-details.test.ts`, 7 new): withdrawal step and reason; no-show attributed to Mercurius; nothing recorded gives nothing; never a started/completion/confirmation/dispute step; every operation kept, in order; none for a plan; markup passed as text.

Browser (`notice-reason-details.spec.ts`, 7 new), on the real homeowner detail dialog (dashboard → "Open Synthetic Lawn Service details"), with the reader stubbed as in the existing tests:

| Test | Asserts |
|---|---|
| provider withdrawal, `contractor_id` null, pending | "Recorded updates" has one step, "Provider cancelled", detail `Provider · <time> · Reason: <markup>` as text (no `img`/`b` created, no handler ran); a `started` from the ended assignment is not shown; read-only (only Refresh; no "Work started", "Work hasn't started yet", completion, confirmation, "Payout", "Waiting for"; no "Work and completion") |
| operator-recorded no-show | "No-show reported", `Mercurius · <time> · Reason: …`; read-only |
| fresh pending request, no operations | after the reader responded and the network is idle: no "Recorded updates", no "Work and completion", no "Reason:" |
| replacement assigned and scheduled | the normal "Work and completion" step shows the earlier reason; no "Recorded updates"; the reason appears once; one reader call |
| failed read, then Refresh | alert "Recorded updates couldn't be loaded: Synthetic outage", no reason; after Refresh the reason shows and the alert is gone; read-only |
| recurring plan (pending, no provider) | the plan's "Recurring visits" shows; no "Recorded updates"; the reader is never called |
| withdrawn visit of a plan | "This is one visit of your recurring plan" and the visit's own reason under "Recorded updates" |

### 11.4 Mutation checks

| Mutation | Result |
|---|---|
| U15 `recordedOperations` returns the whole timeline | caught: "never claims work started, completed, confirmed or disputed" |
| U16 plan guard removed | caught: "a recurring plan has none" |
| B9 the dialog's "Recorded updates" line removed (`{showRecordedUpdates && …}`), production build with CI's synthetic environment, source restored by `git checkout` after the build (md5 identical) | **5 of the 7 new browser tests fail:** withdrawal, no-show, failed read and recovery, withdrawn visit (step count 0 / reason never shown) and fresh pending (the reader is never called). The replacement and recurring-plan tests pass, as they should: neither depends on the pending display. |

### 11.5 Verification (local, synthetic data only)

| Check | Result |
|---|---|
| SQL 140 on the `phase5-isolated` DB container (the C2b functions at their `20261212001000` definitions, as §10.5; run with psql, rolled back) | 52 / 52 (38 before + 14 new) |
| Unit (`vitest run --exclude '.phase5-local/**'`) | 104 files, 1,731 tests passed (1,724 + 7) |
| `eslint` (changed files); `tsc --noEmit` (`src/`) | pass; exit 0 |
| Build (CI's synthetic `NEXT_PUBLIC_SUPABASE_*`, one worker) | exit 0; the hosted project host appears nowhere under `.next/server` or `.next/static` |
| `notice-reason-details` | 19 / 19 (12 existing + 7 new). In the first run the first new test failed its 5 s wait while host load was about 25; the failure snapshot shows the expected section, step and text-rendered reason; it passed on rerun |
| Neighbouring specs: `exception-resolutions`, `fulfillment`, `exceptions` | all passed |
| `homeowner.spec.ts` | 6 / 7, then 2 / 2 for the failing case: "service and payment screens" timed out on page loads under load (four variants in the first run, the cold first test in the second). It visits dashboard tabs and never opens a detail dialog, so this change does not render in it. Exact-head CI is the evidence |

Exact-head CI: recorded in the PR.

### 11.6 Still open

Unchanged by this repair: vendor pricing reasons (`admin_publish_package_draft`, `admin_suspend_package`; scope ruling); N-REC-01 stored reason (PD-4); C2 Part B groups 1–10, G3-04, G2-03 and the remaining communication decisions; G3-05 is not completely resolved. Not production-verified; not F1 completion or Phase 7 acceptance. O3b remains postponed; Sentry reporting remains dormant.
