# Phase 7.5G-2 — sourcing queue: server reader, overview row and read-only list (TRACE-159)

> **Update 2026-12-21 (DEC-2026-105):** `20270108001000` replaces this reader to list requests awaiting a first offer; not on hosted until released. Record: [PHASE-9-SOURCING-FIRST-OFFER](PHASE-9-SOURCING-FIRST-OFFER.md). The text below is kept as written.

**Status:** **MERGED BY THE OWNER BEFORE CODEX IMPLEMENTATION REVIEW AND BEFORE ANY RECORDED MIGRATION PUSH.** #220 merged at 2026-11-28 18:01:53Z as `41d34ec` (head `d3e6126`), which deploys to production (DEC-2026-037). `20261206001000` was found already on hosted after the merge, and §6 step 4's readback matches (§6.1). `main` CI `46173623785` on `41d34ec`: success. Step 7 (HQ-2) passed, run by Claude's session; the sourcing queue had zero items, so items were not exercised. Step 5 (Production READY) was observed by Claude's session and is **not independently verified**. Steps 6 (HQ-1) and 8 (manual page) await the owner's results. Codex implementation review is still outstanding. Access-governance finding AG-1 (two hosted admin users) is open (§6.1). Status by step: §6.2. Built stacked on the plan PR #219; #219 merged to `main` as `7a52676` before this PR was opened, so this PR targets `main` directly (§7).
**Date:** 2026-11-27 to 2026-11-28 (America/New_York).
**Base:** built on #219's head `84359ea` (plan revision 2 with `main` `d47b0f4` merged in, plus the OD-4a and SG-9 records); rebased onto `main` `7a52676` (#219's merge, whose tree equals `84359ea`, so no file changed). Branch `claude/phase7-5g2-sourcing-queue`.
**Authority:** the owner's 7.5G-2 implementation instruction (2026-11-27 ET); OD-4a approved as [DEC-2026-070](DECISION-LOG.md); [7.5G-2 plan](PHASE-7-SOURCING-QUEUE-PLAN-7-5G-2.md) revision 2 (Codex SG-1..SG-8 rulings, SG-9 accepted, revision 2 technically clear at `ed209ae`; §11.4); [operations queues contract](PHASE-7-OPERATIONS-QUEUES-CONTRACT.md) Q-01, §7.2 HQ-1/HQ-2; the [7.5G-1 record](PHASE-7-APPLICATIONS-REVIEW-QUEUE-7-5G-1.md) as the pattern.

## What this slice does not do

- No business write anywhere: the reader is `STABLE`, the page calls only the reader, and neither settles an expired offer, runs matching or reads a table.
- No matching change: the matcher, `create_job_offer`, `record_job_operation`, `consent_to_provider_fallback`, the retry and `expire_stale_matches` are unchanged (fingerprints, §3).
- No deadline, `aged` rule or due time (OD-6), no "sourced" outcome (OD-4b), no eligible-provider count (OD-3, C-3), no customer copy, no reassignment authority (SG-6), no per-row link and no sidebar entry (SG-9).
- No hosted query (including the optional legacy `sourcing` count), push, merge, deployment, production scan or purge, email, scheduler, booking or payment change.
- 7.5G-1's outstanding release checks (Production READY for `1e97f95`, HQ-1, HQ-2) are not run or changed here. They stay in the [7.5G-1 record](PHASE-7-APPLICATIONS-REVIEW-QUEUE-7-5G-1.md) §8.6, separate from this slice's later steps (§6).

## 1. State verified before work (2026-11-27 ET; `git` and `gh` only)

| Item | Observation |
|---|---|
| `main` | `d47b0f4`: #216 (7.5G-1 ledger reconciliation) merged after #219 branched |
| #219 | Open at `ed209ae`, mergeable, behind `main` by #216. `main` merged into it (`fb8f0f7`, no conflict; #216 touched only the 7.5G-1 record, TRACE-159 and the handoff), then the OD-4a and SG-9 records committed (`84359ea`, plan §11.4, DEC-2026-070, OWNER-APPROVALS). Not merged |
| Numbering | Newest migration `20261205001000`, newest SQL test `133`, on `main` and on every remote branch. This slice uses `20261206001000` and `134`. DEC-2026-070 was free on every remote branch |
| Hosted | Not queried |

## 2. What was built

| File | Change |
|---|---|
| `supabase/migrations/20261206001000_phase7_sourcing_queue.sql` | New `public.admin_sourcing_queue()`; `public.admin_operations_summary()` restated with one appended row |
| `src/lib/sourcingQueue.ts` | New: OD-4a name and description, kind and event labels, `parseSourcingQueue`, wording helpers |
| `src/lib/sourcingQueueController.ts`, `src/hooks/useSourcingQueue.ts` | New: account-bound reads (§2.4) |
| `src/app/admin/sourcing/page.tsx` | New: the read-only list |
| `src/lib/adminOperations.ts` | `SUMMARY_QUEUES.sourcing = { label: "Sourcing", href: "/admin/sourcing" }`, no `agedLabel`, after `applications` |
| `supabase/tests/134_sourcing_queue.sql` | New (§4.1) |
| `supabase/tests/127_operations_summary_truth.sql` | Changed on purpose: the `sourcing` row in S1–S4 and S8/S9 (count 1: the fixture's existing gate-blocked exhaustion). Fixtures unchanged |
| `supabase/tests/129_support_first_reply.sql` | R15 changed on purpose: pins the 7.5G-2 summary md5 `5d98e849…` instead of 7.5G-1's `779d61f5…` |
| `supabase/tests/133_applications_review_queue.sql` | S1 changed on purpose: its exact queue list now includes `sourcing` (not foreseen by the plan, which named only SQL 127 S1 and SQL 129 R15) |
| `tests/fixtures/admin-operations-summary.json` | Regenerated by `scripts/derive-operations-summary-fixture.mjs`: one `sourcing` row per caller |
| `tests/fixtures/portal-server.mjs` | The browser lane's fake Supabase answers `admin_sourcing_queue` (empty for an admin, `42501` otherwise) |
| `tests/unit/sourcing-queue.test.ts` | New (§4.3) |
| `src/lib/adminOperations.test.ts`, `tests/unit/admin-notification-readback.test.ts` | Each exempts `/admin/sourcing` by name from "every admin page is listed" and asserts it is not in the sidebar or the notice destinations (SG-9; I-7) |
| `tests/e2e/admin-operations.spec.ts` | Overview rows include "Sourcing · 1 · —"; the row opens `/admin/sourcing` |
| `tests/e2e/admin-sourcing.spec.ts` | New (§4.4) |

### 2.1 The reader

`STABLE`, `SECURITY DEFINER`, `search_path = ''`, guarded by `private.require_admin()` (`42501`). Execute revoked from `public`, `anon`, `authenticated` and `service_role`, then granted to `authenticated` only.

- **Entry (E-1):** `status = 'pending'` and `matching_status in ('exhausted', 'awaiting_consent', 'sourcing')`. `needs_admin_review` is not read (SG-1).
- **Kind:** `exhausted`, `awaiting_consent`, `legacy_sourcing`; never merged or relabeled (SG-5, SG-8).
- **Related event (SG-2):** `provider_operation` = latest `job_operations.created_at` with kind `provider_cancel` or `no_show`; `offer_closed` = latest `greatest(declined_at, withdrawn_at, responded_at)` over attempts with outcome `declined`, `expired` or `withdrawn`; the later of the two, `provider_operation` on equal times; `request_created` = `service_requests.created_at` when neither exists. `updated_at` and `expires_at` are not read.
- **`plan_visit`:** `recurrence_parent_id is not null` (SG-6).
- **`offer_terms_block`:** `exhausted` and the latest `offer_terms_blocks` row has no `offer_terms_retries` row strictly later: the condition `admin_offer_terms_queue` uses for `blocked_inactive` (SG-3). `candidates` is not read.
- **Order:** `related_event_at`, then `request_id`. **Shape:** `{checked_at, items: [{request_id, kind, related_event_at, related_event, plan_visit, offer_terms_block}]}`.

### 2.2 The summary

The `20261205001000` body with one change: `('sourcing', 'items', null)` after `applications`, inside the same per-queue error handling; finance stays last. `diff` of the two bodies: the values list and one `when` line, nothing else.

### 2.3 The page

`/admin/sourcing`: heading "Sourcing" and the approved description; "Checked …"; a count heading; "Listed by latest related event, earliest first. The time is the stored event named beside it."; "This page only reads. It makes no offer, assignment or other change, and it does not settle expired offers."; per item the request id, the kind label, "Latest related event" as "<event label> · <Eastern time>", and the markers "Plan visit: plan's provider only" and "Also in Offers at other terms". Empty: "No requests in this queue." Error: the server message with its code. `42501`: "Admin access required" / "This account can’t read the sourcing queue." The only control is Refresh. No link inside the page.

### 2.4 Account-bound reads

`SourcingQueueController` (as 7.5E F-1 and 7.5F-2): every read records the owner's epoch and a sequence number. A different owner, sign-out (`null`) or unmount starts a new epoch and resets the state, so an answer, a refusal or an error that arrives for an earlier epoch, or for a superseded refresh, is discarded. The hook shows a blank state until the controller has switched, and the page remounts per account (`key={user.id}`).

## 3. Function and schema evidence

Local isolated stack (`phase5-isolated`, PostgreSQL 17.6). Fingerprint query: the [7.5D record](PHASE-7-SUPPORT-FIRST-REPLY-7-5D.md) Appendix A, plus `scripts/promotion-money-fingerprint.sql`. "Base" is a clean reset on `main`'s 241 migrations (latest `20261205001000`); "Incremental" is that database with `20261206001000` applied; "Clean replay" is a fresh reset on 242 migrations (latest `20261206001000`).

| Measure | Base | Clean replay |
|---|---|---|
| Functions, all | `864 \| 35accd575f848d183093d71fe012dc1d` (= the 7.5G-1 record's clean replay) | `865 \| bdc44a598228f34368a5c90128873499` (one added) |
| Functions, excluding `admin_operations_summary()` and `admin_sourcing_queue()` | `863 \| c2675bc40b81bddd50eba26514c663c3` | same |
| Relations / columns / triggers / indexes / policies | `216 \| e47295e2…` / `2096 \| ba91a6e7…` / `226 \| 064d320b…` / `516 \| 69be4349…` / `154 \| f31814e7…` | same |
| Money | `61 \| eb3f9702d45f9f22e61f6a7da17349c4` | same |
| `admin_operations_summary()` | md5 `779d61f5d3509895233bfaaff855ce5b` (= hosted readback, 7.5G-1 §5) | md5 `5d98e8493d8ccbf6bbd561f3db003710`; `{postgres=X/postgres,service_role=X/postgres,authenticated=X/postgres}`, `v`, definer, `search_path=""`, owner postgres |
| `admin_sourcing_queue()` | absent | md5 `195b245cf986728412b5df5b0cf2e091`; `{postgres=X/postgres,authenticated=X/postgres}`, `s`, definer, `search_path=""`, owner postgres; execute `anon` false, `service_role` false, `authenticated` true |

The only schema change is the new reader and the restated summary.

## 4. Verification

### 4.1 SQL 134

104 assertions, rolled back. A guard refuses a database that already has a request in the queue; F0 checks the gate starts off.

| Fixture | Through | Expected and asserted |
|---|---|---|
| r01 no provider, gate on | matcher | `exhausted`, `request_created`, no block |
| r02 / r03 no provider, gate off | matcher | `exhausted`, `request_created`, block (`[]`; r03's candidates then set as the owner, I-5) |
| r04 same, then retried after activation | matcher → `admin_retry_offer_terms_matching` | re-exhausted, no new block; `offer_terms_block` false (the block's stored time moved back one hour first, I-4) |
| r24 failed re-match retried while the gate is off | owner-written failure → retry → matcher | the new block and the retry share `now()`; `offer_terms_block` true (strictly-later rule) |
| r05 declined, then exhausted | matcher → `vendor_decline_job` | `offer_closed` = the decline (moved two days back, I-4) |
| r06 expired in the matcher | matcher, `expires_at` in the past, matcher | `offer_closed` = `responded_at` (now), not `expires_at` |
| r07 E5 search closed after a provider cancel | accept → `record_job_operation` → B offered → appointment inside 24 h → B declines | `provider_operation` (operation and decline share `now()`: tie) |
| r08 same, operation moved one hour back | same | `offer_closed` = B's decline |
| r09 provider cancel inside the deadline after acceptance | accept → `record_job_operation` | `inside_search_deadline` true; `provider_operation` at the moved time, earlier than the acceptance (acceptance is not a closing event) |
| r10 provider cancel inside the deadline with a pending offer | matcher → `record_job_operation` | attempt `withdrawn`, `withdrawn_at` = operation time; `provider_operation` (tie) |
| r11 plan visit, provider cancel | offer → accept → `record_job_operation` | `exhausted`, `provider_operation`, `plan_visit` true |
| r12 plan visit, plan provider not eligible | matcher | `exhausted`, `request_created`, `plan_visit` true, no block |
| r13 fallback consent needed | matcher | `awaiting_consent`; after `consent_to_provider_fallback` (L2) offered and gone |
| r14 consented before the read | matcher → consent | excluded (offered) |
| r15 legacy `sourcing` | owner, replica mode | `legacy_sourcing` |
| r16 exhausted, then cancelled | matcher → customer cancel | excluded; `needs_admin_review` still true |
| r17 awaiting a first match; r18 `rematch_failed` (owner-written, as SQL 127) | — | excluded; r18 is in offers at other terms as `rematch_failed` |
| r19 offer past `expires_at`, unsettled | matcher, `expires_at` in the past | excluded on two reads and the offer stays `pending`; after `expire_stale_matches` (L1) listed, `offer_closed` = now |
| r20 accepted | offer → accept | excluded |
| r21 / r22 equal `created_at` (r22 inserted first) | matcher | ordered r21, r22 (by id) |

Groups: **F** fixture states, P-5 tie, expiry processing time, retry effects, and the `needs_admin_review` invariant for every live producer (SG-1); **Q** the exact 17 items, kind, event, time, flags and order (Q1, `results_eq`), exclusions, exactly three kinds and three events, not `updated_at`, not `expires_at`, tie rules, item and envelope fields, `checked_at`; **X** `offer_terms_block` equals `blocked_inactive` both ways (SG-3); **E/W** reads settle nothing, and six reader plus two summary calls change no row (`pg_stat_xact_all_tables`), reader `STABLE`; **S** summary order (sourcing after applications, finance last), count = reader, aged null, finance ready/restricted; **A** homeowner, provider, vendor without contractor, no identity and `anon` refused (`42501`), ACL and privileges, definer settings, summary grants unchanged; **L** settling elsewhere brings r19 in and the count follows (18), consent takes r13 out; **I** a failing reader turns only `sourcing` into `error`; **R** the real reader is restored from the catalog, then the reader and summary run in a `READ ONLY` transaction (HQ-2).

Changed on purpose and passing: SQL 127 79/79, SQL 129 82/82, SQL 133 36/36. Unchanged and passing on the incremental database: SQL 102 133/133, 108 154/154, 117 53/53, 128 149/149.

**Full suite** on the clean replay: see §4.5.

### 4.2 SQL mutations

Each mutant is one edit of the migration (the harness refuses an edit that does not apply), applied inside the test file's own transaction, then SQL 134 and SQL 127 run; nothing is committed. Control: 104/0 and 79/0.

| Mutant | SQL 134 failures | SQL 127 failures |
|---|---|---|
| M01 drop `status = 'pending'` | 3 (Q1) | 0 |
| M02 drop `awaiting_consent` | 3 | 0 |
| M03 `awaiting_consent` labelled `exhausted` | 2 | 0 |
| M04 drop legacy `sourcing` | 3 | 0 |
| M05 legacy merged into `exhausted` | 2 | 0 |
| M06 include `awaiting_match` | 3 | 2 |
| M07 include an offer past expiry | 4 | 0 |
| M08 reader settles expired offers | file aborts: "UPDATE is not allowed in a non-volatile function" | aborts |
| M09 time from `updated_at` | 2 | 0 |
| M10 expiry time from `expires_at` | 3 | 0 |
| M11 `accepted` counted as closing | 2 | 0 |
| M12 drop `provider_operation` | 3 | 0 |
| M13 tie reversed | 1 | 0 |
| M14 `plan_visit` inverted | 2 | 0 |
| M15 `offer_terms_block` inverted | 5 | 0 |
| M16 retry not strictly later (`>=`) | 3 | 0 |
| M17 `anon` execute | 3 (A2) | 0 |
| M18 admin check removed | 4 (A1) | 0 |
| M19 tie-break `id desc` | 2 | 0 |
| M20 summary row dropped | 5 | 7 |
| M21 summary row after finance | 1 (S1) | 3 |
| M22 summary aged rule added | 1 (S2) | 4 |

All 22 caught. M16 survived the first version of SQL 134 (no fixture had a retry at the block's own time); r24 was added for it.

### 4.3 Unit

`tests/unit/sourcing-queue.test.ts`: the parser accepts the shape (and an empty queue), keeps the server's order, copies only known fields, and refuses the **whole** answer for an unknown kind, a relabeled kind, an unknown or revision-1 event name, a missing or unparseable time, a non-uuid id, non-boolean flags, or a malformed envelope (I-3). Wording: the OD-4a strings exactly; every kind and event labelled; no "since", "waiting", "entered", "exhausted at", "at least", "lower bound", "longest", age, "aged", "overdue", "due" or "ago" in any shown string; `awaiting_consent` never says or implies no provider; the overview entry equals the approved name, links to `/admin/sourcing`, follows `applications`, finance last. Controller: only `admin_sourcing_queue`, once per owner and once per refresh; an answer after an account change, after sign-out (including a refusal), and A → B → A are discarded; a later refresh supersedes an earlier one; refusal, error with code, lost answer and unreadable answer show no stale items; items stay visible while a refresh loads.

### 4.4 Browser

Production build with CI's synthetic environment (§4.5); the fake Supabase on 55831; every other origin aborted.

- `tests/e2e/admin-sourcing.spec.ts` **9/9**: items in server order with kind, related-event and marker text at 1440 px (table) and 320 px (list), with axe and no horizontal overflow; none of "since", "waiting since", "longest", "at least", "lower bound", "overdue", "due" on the page; **open plus one Refresh sends exactly two `rpc/admin_sourcing_queue` calls, and the only `rest/v1` requests are `POST rpc/admin_sourcing_queue` and the shell's `POST rpc/has_role`** (characterized by recording every request to 55831: no `expire_stale_matches`, matcher, `find_eligible_packages` or table read); Refresh is the only button in `main`, with no link, textbox or select; empty state; a failed read shows the message with its code and Refresh recovers; an unreadable answer is an error, not a shorter list; `42501` shows the access state with Refresh disabled; a homeowner is refused by the shell and the reader is never called. The first run failed two tests on my selector (Next's route announcer is also `role="alert"`); scoped to `main`, 9/9.
- `tests/e2e/admin-operations.spec.ts` and `portals.spec.ts` **40/40**: the overview rows include "Sourcing · 1 · —" after Applications and before Finance for all three caller and viewport cases; the Sourcing row's link is `/admin/sourcing` and opens the "Sourcing" heading. An earlier run under host load 20–30 timed out in page loads across unrelated tests (Smart Picks redirect, public pages); that run's log was lost when the session was killed, and the rerun at load 4–7 passed every test.
- Not run: a browser mutant that makes the page call `expire_stale_matches` (each mutant needs a 25–40 minute rebuild on this host). The request assertion above fails for any extra `rest/v1` call by construction, and the unit controller test pins the single RPC name.

### 4.5 Application checks

| Check | Result |
|---|---|
| `npm run typecheck` | pass (stale `.next/types` removed first) |
| `npx eslint` on the changed source, test and fixture files | pass |
| `npx vitest run` (full unit suite) | **89 files, 1,485 tests, pass** on the final tree. A first full run had 2 failing files: `admin-notification-readback.test.ts` (the 7.5E allowlist test, I-7, fixed) and one other that did not fail on the immediate rerun and was not identified (host load 10–20) |
| `npm run scan:secrets`, `git diff --check` | pass (PR body) |
| `npm run build` with CI's synthetic environment | pass; `/admin/sourcing` built as a static client route; the hosted project host appears in no file under `.next/server` or `.next/static` |
| Clean replay, fingerprints | §3 |
| `derive-operations-summary-fixture.mjs --check` after the clean replay | equal |
| Full SQL suite (`supabase test db`, CI's step) on the clean replay | **127 files, 9,343 tests, PASS** |
| Old client on the new summary | §4.6 |
| Exact-head CI | §4.7 |

### 4.6 Old client on the new summary

A throwaway worktree of `main` `d47b0f4` (no `sourcing` entry in `SUMMARY_QUEUES`, no `/admin/sourcing`) with only the new `tests/fixtures/admin-operations-summary.json` copied in; that fixture has the `sourcing` row for both callers. Built with CI's synthetic environment, **including the type check** (unlike 7.5G-1, which had to skip it); no hosted host in the output.

- `main`'s own `admin-operations.spec.ts`: **18/19**. Every overview test passed, and they expect exactly `main`'s ten rows, so the old client drops the unknown `sourcing` row and renders everything else unchanged.
- The one failure, "deep link opens the record with its filter…", stayed on "Loading service requests…" and failed again alone. With `main`'s **original** fixture restored (no rebuild needed; the fixture is read at run time by the fake server and the spec), it failed the same way, so it is not caused by the new summary. The same test passes on this branch's build (§4.4). Not investigated further; `main`'s CI `application` job is the reference for that test.
- The worktree was removed afterwards.

So the previous deployment works on the new summary, and `vercel promote` remains a valid rollback.

**Limitation (disclosed, not a pass):** the old client was exercised against the new summary **fixture** in the browser lane's fake Supabase, not against a database running `20261206001000`. The deep-link test above is unexplained and was not run green on `main`'s build. On hosted, the previous client meets the new summary between §6 step 3 (push) and step 5 (READY). That window is not separately checked.

### 4.7 Exact-head CI on `d3e6126` (2026-11-28, `gh` only)

All completed and passed on the implementation head `d3e6126`. None was re-run by Claude.

| Run | Event | Attempt | Jobs | Result |
|---|---|---|---|---|
| CI `46151205881` | `pull_request` | 1 | `backend`, `lifecycle`, `application` | success (completed 14:21Z) |
| CI `46151144882` | `push` | 1 | — | cancelled by the workflow's `cancel-in-progress` concurrency when the PR run started (13:45Z), not by a failure |
| CI `46151144882` | `push` | 2 (re-run from the owner's account, 16:57Z) | `backend`, `lifecycle`, `application` | success (completed 17:34Z) |
| Analytics privacy `46151205894` | `pull_request` | 1 | `analytics-privacy` | success |
| Supabase Preview | — | — | — | pass |

**Merge commit `41d34ec` on `main`:** CI `46173623785` and Analytics privacy `46173623747` (`push`) were **in progress** when observed at merge time. Rechecked with `gh run view` on 2026-11-28 while preparing this documentation PR: both `completed`, `success`, `headSha` `41d34ec785942d04cde2f4d25b6765f5ad638e7c`, attempt 1, so neither was re-run. `main` was still `41d34ec` at that check. This record update is documentation only and is not on `main` until merged.

## 5. Implementation decisions for Codex

| ID | Choice | Reason |
|---|---|---|
| I-1 | Execute for `authenticated` only; no `service_role`, unlike the summary | As 7.5G-1 I-1; nothing server-side calls it |
| I-2 | Guard `private.require_admin()` | The plan's choice (§8.1); the summary's own guard |
| I-3 | `parseSourcingQueue` refuses the whole answer on any malformed item instead of dropping it | Dropping would show fewer items than the overview counts for the same read |
| I-4 | SQL 134 moves four stored times as the owner (r04's block, r05's decline, r08's and r09's operations) | One transaction has one `now()`; without the moves, no fixture could show "later of operation and decline", acceptance not being a closing event, or a retry strictly after a block. Each move is named in the file |
| I-5 | r03's block candidates, r15 (legacy) and the `rematch_failed` rows (r18, r24) are written as the owner in replica mode | No live producer writes `sourcing`; an other-terms candidate needs SQL 117's full pricing setup and the reader does not read candidates; `rematch_failed` is written as SQL 127 does |
| I-6 | r06 and r19 move `expires_at` into the past | Stands for a passed response window, as SQL 006 does |
| I-7 | Two unit tests exempt `/admin/sourcing` by name from "every admin page is in the sidebar" and "every admin page is a notice destination", and assert both absences | SG-9: no sidebar entry; no producer links there |
| I-8 | A failed refresh clears the previous items; a loading refresh keeps them | An error beside an old list could be read as current |
| I-9 | No cross-layer parity fixture like 7.5G-1's | The client does not classify; it shows the server's items. Parity is the summary row = the reader (SQL 134 S2, L1) and the page's item count = its own read |
| I-10 | The page shows the request id as text, with no link | SG-9: the only request page writes on load |

### 5.1 Review index

Line numbers are at `d3e6126`. Abbreviations: **mig** = [`20261206001000_phase7_sourcing_queue.sql`](../supabase/migrations/20261206001000_phase7_sourcing_queue.sql), **134** = [SQL 134](../supabase/tests/134_sourcing_queue.sql), **unit** = [`sourcing-queue.test.ts`](../tests/unit/sourcing-queue.test.ts), **e2e** = [`admin-sourcing.spec.ts`](../tests/e2e/admin-sourcing.spec.ts), **ctrl** = [`sourcingQueueController.ts`](../src/lib/sourcingQueueController.ts).

| Item | Implementation | Tests |
|---|---|---|
| I-1 `authenticated`-only execute | mig L84–85 | 134 A2 (L400–403); mutant M17 |
| I-2 `require_admin` guard | mig L53 | 134 A1 (L391–398); M18 |
| I-3 **whole-response refusal** | [`sourcingQueue.ts`](../src/lib/sourcingQueue.ts) L65–74: any bad item, time, flag or envelope returns `null` for the whole answer; ctrl L83–84 turns `null` into an error with no items | unit L43–63 (a valid item beside a malformed one still yields `null`); e2e L122 ("an error, not a shorter list") |
| I-4 four moved times | 134 L244–247 (r04 block), L266–271 (r05 decline, r08 and r09 operations) | 134 F/Q groups, X4 L361–362; M13, M16 (r24 at L215–225 added for M16) |
| I-5 owner-written replica rows | 134 L142–145 (r03 candidates), L215–225 (r24), L251–265 (r15 legacy, r18) | 134 Q1, X3 L360 |
| I-6 `expires_at` moved into the past | 134 L157 (r06), L210 (r19) | 134 Q (r06 = `responded_at`), E1 L368–370, L1 L411–415; M07, M10 |
| I-7 **two test exemptions** | [`adminOperations.ts`](../src/lib/adminOperations.ts) L61 (overview entry only) | [`adminOperations.test.ts`](../src/lib/adminOperations.test.ts) L202–212 (exempt by name, assert not in sidebar, assert in the overview map); [`admin-notification-readback.test.ts`](../tests/unit/admin-notification-readback.test.ts) L43–48 (exempt by name, assert not a notice destination) |
| I-8 **failed refresh clears items** | ctrl L76–84 (`denied`, `error` and unreadable set `data: null`); L67 (loading keeps the previous state); [page](../src/app/admin/sourcing/page.tsx) L47–51 (list rendered only outside `denied`/`error`) | unit L200 (refusal, error, lost and unreadable answers show no stale items), L227 (items stay while loading); e2e L112, L128 |
| I-9 no parity fixture | — | 134 S2 L385, L1 L415 (summary count = reader); e2e L85 (count heading = the read) |
| I-10 id as text, no link | page: no `Link` or anchor | e2e L96 (Refresh is the only control; no link) |
| **Account-bound reads** (§2.4) | ctrl L36–37, L53–75 (epoch and sequence; stale answers dropped at L75); [hook](../src/hooks/useSourcingQueue.ts) L17–26 (blank until switched); page L27 (`key={user.id}`) | unit L143 (account change), L157 (sign-out, including a refusal), L173 (A → B → A), L188 (superseded refresh) |
| Reader writes nothing; page calls only the reader | mig L51 (`stable`) | 134 E1, W1–W2 (L368–376), R1 (L440–443, read-only transaction); M08; e2e L85–94 (only `rpc/admin_sourcing_queue` ×2 and the shell's `rpc/has_role`) |
| SQL 133 S1 (not foreseen by the plan) | — | [SQL 133](../supabase/tests/133_applications_review_queue.sql) L218–219 |
| Summary row | mig L99 | 134 S1–S3 (L382–388), I1 (L428–431); SQL 127 S1–S4, S8/S9; [SQL 129](../supabase/tests/129_support_first_reply.sql) L318 (md5); M20–M22 |

**Not run:** the browser mutant (§4.4). **Limited:** the old-client check (§4.6). Neither is a pass.

## 6. Later rollout steps (each needs the owner's authorization; none run)

Order (DEC-2026-037): #219 is merged (§7); Codex reviews this PR; then steps 1–4 **before** this PR merges; then the merge (= production deploy); then steps 5–8. The client already on Production drops a queue it does not know ([admin/page.tsx](../src/app/admin/page.tsx), as 7.5G-1 §4.4 showed and §4.5 here rechecks), so it keeps working on the new summary until the deploy lands.

1. **Preflight (hosted, read-only):** `npx supabase db query --linked "select max(version) from supabase_migrations.schema_migrations"`. Expected `20261205001000`. **Stop** on anything else: a lower value means 7.5G-1's push did not hold (7.5G-1 §8.3), a higher one means another slice pushed.
2. **Dry run:** `npx supabase db push --linked --dry-run`. Expected: exactly `20261206001000_phase7_sourcing_queue.sql`. **Stop** if any other migration is listed.
3. **Push:** a guard dry run with the same expectation, then `npx supabase db push --linked`. **Stop** if the guard lists anything else, or if the push reports an error. Do not retry with other flags. Record the error, rerun step 1's read-only preflight to see the hosted latest version, and wait for a forward fix.
4. **Readback (hosted, catalog only, `npx supabase db query --linked`):**
   - `select max(version), count(*) from supabase_migrations.schema_migrations` = `20261206001000`, 242;
   - `select p.oid::regprocedure, md5(pg_get_functiondef(p.oid)), proacl, provolatile, prosecdef, proconfig from pg_proc p where p.oid in ('public.admin_operations_summary()'::regprocedure, 'public.admin_sourcing_queue()'::regprocedure)`. Expected: summary `5d98e8493d8ccbf6bbd561f3db003710`, `{postgres=X/postgres,service_role=X/postgres,authenticated=X/postgres}`, `v`, `t`, `{"search_path=\"\""}`; reader `195b245cf986728412b5df5b0cf2e091`, `{postgres=X/postgres,authenticated=X/postgres}`, `s`, `t`, `{"search_path=\"\""}`;
   - `select r, has_function_privilege(r, 'public.admin_sourcing_queue()', 'execute') from unnest(array['anon','service_role','authenticated']) r`: false, false, true;
   - `scripts/promotion-money-fingerprint.sql`: `61 | eb3f9702d45f9f22e61f6a7da17349c4`.
   Neither function is called; no request data is selected.
   **Stop, and do not merge,** on any difference: version or count, either md5, ACL, volatility, definer or `search_path`, any execute privilege, or the money fingerprint. A pushed but unmerged migration is safe to leave in place, because the deployed client drops the unknown row. Fix forward with a new migration, not a manual edit.
5. **After merge: Production READY** for the merge commit (Vercel `readyState` `READY`, target `production`, `meta.githubCommitSha` = the merge SHA; `vercel inspect www.mercuriusmarketplace.com` resolves to it). **Stop** on any other state or SHA, and record it. Rollback: `vercel promote <previous dpl_id>`; the previous client drops the `sourcing` row and has no `/admin/sourcing`.
6. **HQ-1 (in-app, read-only):** signed in as the owner on `/admin`: eleven rows in summary order, **Sourcing** after Applications awaiting review and before Finance exceptions, "—" for its aged column, linking to `/admin/sourcing`. Every row `ready` or `restricted`. Record counts only.
7. **HQ-2 runner check, then HQ-2** exactly as the [7.5G-1 record](PHASE-7-APPLICATIONS-REVIEW-QUEUE-7-5G-1.md) §8.6 steps 4–5 with one more `readers` line, after `applications`:
   ```sql
   union all select 'sourcing', public.admin_sourcing_queue()->'items', null
   ```
   **Pass:** eleven rows; `repeatable read`, `read_only` `on`, `caller_is_admin` true on every row; every `state` `ready` except finance, which may be `restricted`; `parity` true on every row; fulfillment, offer-terms, applications and sourcing `aged` null on both sides. In a read-only transaction a reader that tried to write would raise, so this also shows the reader writes nothing on hosted.
8. **Manual check of `/admin/sourcing`** as the owner: it lists the same number of requests as the overview's Sourcing row in the same minute (they are separate reads and can differ while requests change), shows only Refresh, and changes nothing. Record the count, not request ids.

### 6.1 After the early merge (2026-11-28; `git` and `gh` only)

The order above was not followed. #220 merged first, and steps 1–4 have no recorded run. What happens next depends on a fact this record could not check:

- **If the owner pushed `20261206001000` before the merge:** run step 4's readback now, then steps 5–8. The stop conditions are unchanged.
- **If it is not on hosted:** the deployed `41d34ec` client runs on the `20261205001000` summary. The overview keeps only the server's rows that have a map entry ([admin/page.tsx](../src/app/admin/page.tsx) L55), so it shows ten rows and no Sourcing row. `/admin/sourcing` has no link or sidebar entry; opened by URL, it shows the error state with the server's missing-function code. Nothing writes. Then run steps 1–4 as written: step 1 still expects `20261205001000`, step 2 still expects only `20261206001000`. After step 4, run steps 5–8.
- **Either way:** step 5 checks Production READY for `41d34ec`. **Stop** on any other result and decide on rollback (`vercel promote`) before going further.

This is an inference from the code at `d3e6126`. It has not been observed on Production.

**Hosted readback (2026-11-28, after the merge, owner-authorized; catalog only, no function called, no request data read):**

| Step | Result |
|---|---|
| 1 preflight | latest `20261206001000`, count 242: the migration was **already on hosted** (who pushed it, and when relative to the merge, was not recorded) |
| 2 dry run | `Remote database is up to date`; no migration listed |
| 3 push | not needed; nothing pushed |
| 4 readback | summary `5d98e8493d8ccbf6bbd561f3db003710`, `{postgres=X/postgres,service_role=X/postgres,authenticated=X/postgres}`, `v`, definer, `search_path=""`, owner postgres; reader `195b245cf986728412b5df5b0cf2e091`, `{postgres=X/postgres,authenticated=X/postgres}`, `s`, definer, `search_path=""`, owner postgres; execute `anon` false, `service_role` false, `authenticated` true; money `61 \| eb3f9702d45f9f22e61f6a7da17349c4`. **All match §6 step 4.** |

So the first path above applies: steps 5–8 for `41d34ec` remain.

**Step 5, Production READY (2026-11-28, owner-authorized, Vercel read-only):** deployment `dpl_8zhNDYzgLyv4hvR2dmHbYThaJKmg`: `readyState` `READY`, target `production`, `meta.githubCommitSha` `41d34ec785942d04cde2f4d25b6765f5ad638e7c` (ref `main`), created 13:01:56 ET. `vercel inspect www.mercuriusmarketplace.com` resolves to the same id. Rollback target if needed: `dpl_B8qQYV3pTxJSR32NaNdG5e7jejZz` (`7a52676`, READY). CI `46173623785` on `41d34ec` was still in progress at this check (it later completed `success`, §4.7). **Status: observed by Claude's session, values match the step 5 expectation, not independently verified.** Step 5 stays open until Codex or the owner confirms it. This documentation PR did not query Vercel again.

**Step 7, HQ-2 (2026-11-28, owner-authorized, hosted read-only; run by Claude's session with `npx supabase db query --linked`):** runner check: one row, `repeatable read`, `on`. HQ-2 as written in §6 step 7, with one difference in how the caller is set. Hosted has **two** admin users, so the plan's single-admin lookup could not be used. A `do` block, which returns no rows, set the claims to the one admin whose account email is the owner's, and raised an error if that match was not unique. The id was not printed or saved. A first attempt with a single-admin lookup returned 0 rows (two admins), and nothing ran under it.

| Queue | State | Summary / reader count | Aged (summary / reader) | Parity |
|---|---|---|---|---|
| applications | ready | 0 / 0 | null / null | true |
| cancellation | ready | 0 / 0 | null / null | true |
| compliance_renewal | ready | 14 / 14 | null / null | true |
| finance_exceptions | restricted | — | — | true |
| fulfillment | ready | 0 / 0 | null / null | true |
| offer_terms | ready | 0 / 0 | null / null | true |
| quote | ready | 0 / 0 | 0 / 0 | true |
| recurring_payment | ready | 0 / 0 | 0 / 0 | true |
| renewal_documents | ready | 2 / 2 | null / null | true |
| **sourcing** | ready | 0 / 0 | null / null | true |
| support | ready | 0 / 0 | 0 / 0 | true |

Eleven rows; every row `repeatable read`, `read_only` `on`, `caller_is_admin` true; parity true everywhere; fulfillment, offer-terms, applications and sourcing aged null on both sides; finance `restricted` (allowed). **Pass.** The summary and every reader ran in one statement inside a single `REPEATABLE READ READ ONLY` transaction that ended in `rollback`, so all eleven rows come from one snapshot. The caller was the owner's admin account.

**Limitation (retained):** the sourcing queue had **zero items** on hosted (0 / 0). This shows the reader runs read-only on hosted and agrees with the summary. It does not exercise any item, kind, related event, `plan_visit` or `offer_terms_block` on hosted data. Item behavior rests on the local evidence (§4) alone.

Steps 6 (HQ-1) and 8 (manual page) remain and need the owner signed in. They are recorded only from the owner's actual results (§6.2).

**Access-governance finding AG-1 (open, not decided here):** during the HQ-2 caller setup, hosted `public.user_roles` had **2 distinct admin users**. DEC-2026-025 makes Josh the sole administrator for R0. Its 2026-09-30 update records that the two remaining admin accounts were both Josh's. Whether the two admins seen on 2026-11-28 are those accounts was **not** checked. No account was identified, looked up beyond the count, modified or removed, and none is to be under this record. Resolution is the owner's decision. Until then, a hosted check that needs "the admin" resolves the caller by the owner's account email and refuses if the match is not unique, as step 7 did.

Optional and separate: the plan §4's read-only legacy count (`select status, count(*) from public.service_requests where matching_status = 'sourcing' group by status`), counts only.

**Rollback.** Application: `vercel promote` of the previous deployment. Database: a forward migration restoring the `20261205001000` summary body (md5 `779d61f5…`), with the reader left in place or revoked. No data is written at any step.

**Separate, unchanged:** 7.5G-1's release checks (Production READY for `1e97f95`, HQ-1 and HQ-2 with ten rows; [7.5G-1 record](PHASE-7-APPLICATIONS-REVIEW-QUEUE-7-5G-1.md) §8.6) are still outstanding and are not part of these steps. If both are run after this deploy, 7.5G-1's HQ-1/HQ-2 are subsumed by steps 6–7 here only if the owner says so.

### 6.2 Verification status for review (2026-11-28 ET)

| Item | Status | Run by | Evidence |
|---|---|---|---|
| Steps 1–2 preflight, dry run | done; migration already on hosted, up to date | owner-authorized hosted read-only | §6.1 |
| Step 3 push | not needed (nothing pushed); who pushed `20261206001000`, and when relative to the merge, is **unrecorded** | — | §6.1 |
| Step 4 readback | match | owner-authorized hosted read-only | §6.1 |
| Step 5 Production READY for `41d34ec` | **open**: observed, not independently verified | Claude's session (Vercel read-only) | §6.1 |
| Step 6 HQ-1 (`/admin`, owner signed in) | **pending**: no owner result supplied | owner | — |
| Step 7 HQ-2 | **pass**, eleven rows, single read-only snapshot, owner-admin caller, parity true, finance restricted; sourcing had zero items | Claude's session | §6.1 |
| Step 8 manual `/admin/sourcing` | **pending**: no owner result supplied | owner | — |
| `main` CI on `41d34ec` | success (`46173623785`; Analytics privacy `46173623747`) | GitHub Actions, `push`, attempt 1 | §4.7 |
| Codex implementation review of the merged code | **open** (I-1..I-10, §5.1); findings are fixed forward | Codex | §8 |
| AG-1 two hosted admin users | **open** finding; no account action | owner | §6.1 |

None of this is phase acceptance or production activation.

**Overlap with 7.5G-1 (cross-reference only).** Some of the evidence above touches 7.5G-1's checks. None of it is recorded as completing them. 7.5G-1's status stays as its [record](PHASE-7-APPLICATIONS-REVIEW-QUEUE-7-5G-1.md) §8.5–§8.7 states.

- Step 7's HQ-2 called `admin_application_review_queue()` on hosted. The `applications` row was `ready`, 0 / 0, aged null on both sides, parity true. That shows 7.5G-1's reader exists and agrees with the summary. It ran against the **7.5G-2** summary (`5d98e849…`, eleven rows), not the ten-row `779d61f5…` summary that 7.5G-1 §8.6 step 5 expects. The reader's md5 (`3070dcdd…`) was not read.
- Step 1's preflight found latest `20261206001000`, count 242. That is consistent with `20261205001000` still being applied, but it does not re-verify 7.5G-1's readback.
- Step 5 observed `41d34ec`, not `1e97f95`, serving `www`. 7.5G-1 §8.6 step 2, as written, can no longer be observed.

## 7. PR and base

- Built as a branch stacked on #219's head `84359ea`. Before the push, #219 was found **merged** (`main` `7a52676`, a merge of `84359ea`; `git diff 84359ea 7a52676` empty). The single implementation commit was rebased onto `7a52676` (tree unchanged) and the PR opened against `main`, so no retarget is needed and the stacked-base failure of 7.5G-1 (#215, record §8) cannot recur here.
- `git diff origin/main...HEAD --stat` is exactly the files in §2 plus this record, TRACE-159 and the handoff. Numbering rechecked on `main` and every remote branch at push time: `20261206001000`, `134` and DEC-2026-070 unused elsewhere.
- Not merged by Claude. The owner merged #220 at 2026-11-28 18:01:53Z (`41d34ec`); see §6.1. The §5.1 index, the §6 stop conditions and this section were written after the merge on a follow-up documentation branch.

## 8. Open items

- **Codex implementation review:** I-1..I-10 (§5), the SQL 133 S1 change the plan did not foresee (§2), the two unit-test exemptions (I-7), and the untested browser mutant (§4.4).
- **Owner, next (§6.2):** run steps 6 (HQ-1) and 8 (manual `/admin/sourcing`) signed in and supply the results; they stay pending until then. Optionally record who pushed `20261206001000` and when. Decide AG-1. Step 5 stays open until Codex or the owner confirms it.
- **Codex:** review the merged code (I-1..I-10, §5.1); a finding is fixed forward. Confirm or reject step 5's READY observation.
- **Access governance, AG-1 (§6.1):** two hosted admin users against DEC-2026-025's sole-administrator arrangement. Recorded only. No account is identified, modified or removed under this record.
- *(Superseded 2026-11-28, kept as history: "Owner, now (§6.1): confirm whether `20261206001000` was pushed before the merge. Then authorize step 4 alone, or steps 1–4 if it was not pushed, followed by steps 5–8 for `41d34ec`." Step 4's readback has since matched; §6.1.)*
- **Not decided here and unchanged:** OD-4b, OD-3 / C-3 (eligible-provider definitions), OD-6 (sourcing deadline), D-6, HQ-3..HQ-6, the optional hosted legacy `sourcing` count.
- **Separate:** 7.5G-1's Production READY for `1e97f95`, HQ-1 and HQ-2, and Codex's I-1..I-6 for 7.5G-1 ([7.5G-1 record](PHASE-7-APPLICATIONS-REVIEW-QUEUE-7-5G-1.md) §8.5–§8.6).
- **Sequencing question for 7.5G-1 (not changed here):** `main` has had three documentation-only merges since `1e97f95` (`6614691`, `d47b0f4`, `7a52676`; `git diff --name-only 1e97f95 7a52676` lists only `docs/` and `governance/` files). `vercel.json` deploys every `main` commit, so 7.5G-1 §8.6 step 2's "`www` resolves to the `1e97f95` deployment" may already be unobservable. It cannot hold now that #220 has merged (`41d34ec`). Once `20261206001000` is on hosted, 7.5G-1's ten-row HQ-1 cannot be observed either. *(Update 2026-11-28: §6.1 has since found `20261206001000` on hosted and `41d34ec` serving `www`, so both conditions now hold. Overlapping evidence is cross-referenced in §6.2 and 7.5G-1 §8.7, and does not complete any 7.5G-1 check.)* Codex or the owner decides whether 7.5G-1's READY, HQ-1 and HQ-2 are satisfied by steps 5–7 here (§6, last paragraph), or are recorded as superseded.
- **Local:** the `phase7-3d1` stack (another slice) was left running. The session was killed twice by host memory or load; the scratchpad was cleared once, losing the mutation harness and logs (results recorded above before the loss). The throwaway worktree `mercurius-phase7-5g2-oldclient` is removed after §4.6.
