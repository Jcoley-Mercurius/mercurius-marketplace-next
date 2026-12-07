# Phase 7 closeout item 5 — matching measurement (M2) (TRACE-162)

**Status (2026-12-07 ET): implemented for Codex review on branch `claude/phase7-m2-matching-runs` from `main` `b4f0c00` (#265 merged). Not merged, not production-verified.** **Migration pushed to hosted 2026-12-07 ~15:25 UTC with Josh's authorization (§5.1).** Not Phase 7 acceptance.

- **Authority:** [DEC-2026-078](DECISION-LOG.md) (K-3 (a): homeowner in-app notice when a request enters "consent needed" or "exhausted", not for plan visits, with the copy in the [M2 plan](PHASE-7-MATCHING-MEASUREMENT-M2-PLAN.md) §7), DEC-2026-079 (K-5: per-run counts of distinct providers and a code-defined matching version), DEC-2026-080 (K-6: build it in M2 now), DEC-2026-081 (K-7: no "sourced" outcome; lifecycle measures stay out of PostHog). Codex ruled event shape **S-1** (plan §5): one private table, nothing added to `job_events`.
- **Instruction:** the owner's instruction of 2026-12-07 ET, recorded in [OWNER-APPROVALS](OWNER-APPROVALS.md) ("Phase 7 matching measurement implementation — 2026-12-07"). It authorizes the implementation, tests, records, a push and a PR for Codex review. It does not authorize a hosted query or push, merge, deployment or activation.
- **Scope:** [closeout checklist](PHASE-7-FOLLOW-UP-REGISTER.md#phase-7-closeout-checklist--2026-12-06-et) item 5; MR-8, MR-9, OD-3, OD-4b, PD-5, N-REQ-04 ([notification contract](PHASE-7-NOTIFICATION-CONTRACT.md)).
- **Open for Codex:** the plan's §12 Q2–Q6 were not ruled separately. This implementation follows the plan's recommendation on each (§6 below). Review should confirm or reject them.

## What this slice does not do

No hosted query, dry run or migration push. No merge, deployment or production check. No change to a money-fingerprinted function (the 61 in `scripts/promotion-money-fingerprint.sql`): `create_job_offer_internal`, `find_eligible_packages_core`, `one_time_offer_basis`, `vendor_accept_job` and `submit_service_requests` are called, not restated. No change to `job_events`, `notify_user`, the notifications table, its RLS or grants, or any existing row. No backfill for requests already exhausted or awaiting consent. No reader, admin page or PostHog event for the run record (K-7). `record_job_operation`'s direct exhaustion (plan F-5) stays outside the record (Q4). Observations O-1..O-3 (plan §12) are untouched. Payments, scheduler, booking activation and email activation stay off; Sentry stays dormant; O3b stays postponed.

## 1. What changed

| Area | Change |
|---|---|
| Migration `20261214001000_phase7_m2_matching_runs.sql` | (1) `private.matching_version()` = `'matching-v1'`, `private.ranking_version()` = `'balanced-v2'` (the label `create_job_offer_internal` already writes on `match_offered`). (2) Table `private.matching_runs` (plan §5, S-1), with check constraints for outcome, kind, offer, counts present, identity and outcome-vs-counts; RLS on, no policy, revoked from `public`, `anon`, `authenticated`, `service_role`. (3) `private.record_matching_run(...)`: the only writer; transition rule (plan §6); homeowner notice (plan §7). Execute revoked from every API role. (4) `private.offer_next_for_request_internal` restated from 20261117001000; changes are marked `M2`. |
| `src/lib/homeownerNotificationPresentation.ts` | Two N-REQ-04 entries under `job_status`, matched by exact producer title: "Provider choice needed" → **Provider choice requested**; "Not available yet in your area" → **Request not available yet**, with the plan §7 descriptions. Nothing from the row is shown (DEC-2026-076 row 6). |
| Tests | SQL 142 new; SQL 119 and 128 changed on purpose; `scripts/phase6-matching-offers.mjs` gains M2 checks and two cleanup repairs; unit and browser tests (§4). |

### 1.1 The restated matcher

Every early return, state write, `needs_admin_review`, the `offer_terms_blocks` insert and the call to `create_job_offer_internal` are as before. The changes:

- **One read of the candidates.** `find_eligible_packages_core` is read once into a `jsonb` pool, with the plan-visit restriction (TRACE-132 E7), whether the provider already had an offer on this request (`accepted`, `declined`, `expired`, `withdrawn`), and the offer basis for the rest (`one_time_offer_basis`, which is `STABLE`). The selection uses the same filter and order as before: not attempted, basis not `blocked`, `preferred desc, rank_order`, limit 1. SQL 142 C compares each choice with the pre-M2 rule.
- **Counts** of distinct providers from that pool: eligible; previously offered; gate-blocked (no offerable row, at least one `inactive` block); other-blocked; offerable. Identity: eligible = previously offered + gate-blocked + other-blocked + offerable (a table constraint).
- **Kinds** for exhaustion, in plan §3.3 order: `replacement_window_closed` (no candidates evaluated, all counts null), `gate_blocked`, `offers_exhausted`, `no_eligible_providers`, `not_offerable`.
- **Recording.** `consent_needed`, `exhausted` and each `offered` run (after `create_job_offer_internal` returns) call `record_matching_run` in the caller's transaction, under the request lock.

### 1.2 One change from the plan

Plan §5 gives `created_at` as `now()`. The table uses **`clock_timestamp()`**: one transaction can run the matcher more than once (a lifecycle batch; a decline that re-offers), and with `now()` those records share one timestamp and lose their order. Nothing else depends on the value.

## 2. Replay, concurrency and the notice

- **Transition rule:** a `consent_needed` or `exhausted` run writes a record and a notice only when the locked request's `matching_status` differs from the target state. `offered` always writes (its `offer_id` is unique).
- **Notice:** to `service_requests.customer_id` only; none for a plan visit or a null customer; `type 'job_status'`, severity `warning` (consent) or `info` (exhausted), `link '/dashboard'` (the homeowner page opens `/dashboard?job=<id>`), `related_contractor_id` null. Stored text exactly as plan §7; no name, count, reason or time.
- **Concurrency:** the request advisory lock serializes runs, so concurrent callers produce one transition. Shown by the script (§4).

## 3. Expectations changed on purpose

| Test | Before | After | Why |
|---|---|---|---|
| SQL 119 (r5) | The homeowner had no notification after the exhaustion | Exactly "Not available yet in your area" | N-REQ-04 (DEC-2026-078) |
| SQL 128 SF-7 | Communication `{}`; nothing in the event log | Communication `{"participant_in_app": 1}` with the notice; still nothing on `job_events` (S-1); new assertion on the private record (`exhausted/offers_exhausted/awaiting_match/1/1/0`) | Same |
| SQL 128 whole-file list | Request 11 listed without a participant notice | Adds `participant: Not available yet in your area` | Same |
| `phase6-matching-offers.mjs` check 9 | Refusal message "Accept the offer before changing this request"; vendor B's PATCH returns `[]` | Either that message or "permission denied for table service_requests"; either `[]` or that refusal | **Pre-existing**, not M2: since `20261108001000` the API roles may update only `preferred_date` and `preferred_time`, so the table privilege refuses first. The row is still asserted unchanged |
| `phase6-matching-offers.mjs` cleanup | Deleted fixtures directly | Sets `mercurius.package_maintenance` and `mercurius.owner_maintenance` for its own session; also deletes `private.offer_terms_blocks` and `private.matching_runs` rows | **Pre-existing**: guards from `20261104001000` (live prices) and O-10 `20261117001000` (append-only offer terms) made the cleanup fail, which also hid check failures. Same switches as `recurring-payment-concurrency.mjs` and other scripts |

## 4. Evidence (local, synthetic only)

| Check | Result |
|---|---|
| SQL 142 (new) | **87/87**. Setup 1; A counts 6 (exclusions: inactive, marketing off, another ZIP, another service; one provider's two offerings counted once; gate-blocked; other-blocked through a declined promotion choice; previously offered after a decline; plan-visit scope); B outcomes 26 (offered with `offer_id`, actor and previous state; consent; every exhaustion kind incl. `replacement_window_closed` with null counts; an unknown request writes nothing); C preservation 13 (the provider chosen by the pre-M2 rule, incl. preferred-first and after consent; the `match_offered` ranking label; state columns; `offer_terms_blocks` rows and order, incl. the unchanged extra row per re-run, plan F-4); D replay 11 (re-runs on exhausted and awaiting-consent write nothing; a repeated consent adds no record; awaiting_consent → exhausted is one transition); E constraints 5; F notice 12 (homeowner only, exact stored text, link, null contractor, none for plan visits or offers); G access 7 (no privilege for any role but the owner; homeowner, admin, anon and service-role sessions refused); H pins 5; S-1 1 (no exhaustion row in `job_events`) |
| Mutation checks (each run inside SQL 142's transaction, rolled back) | All caught. M1 drop the transition rule: 5 fail (D, F). M2 count package rows: 8 fail (A). M3 count before excluding attempts: 13 fail, run aborts on the identity constraint (A, B). M4 restore `main`'s matcher: 33 fail (B). M5 grant the recorder to `authenticated`: 2 fail (G). M6 notify plan visits: 1 fails (F). M7 grant `matching_runs` to `authenticated`: 3 fail (G). Afterwards the matcher md5 and grants read back unchanged |
| SQL 119, SQL 128 | 86/86, 152/152 |
| `scripts/phase6-matching-offers.mjs` (real REST/RPC, concurrent sessions) | **12/12 × 5**, fixtures cleaned each time. New check 12: on the last open offer, expired in place, 3 `expire_stale_matches` + 3 `start_request_matching` + 2 declines in parallel → state `pending/exhausted`, no pending offer, 3 attempts, 3 `offered` records, **one** `exhausted` record, **one** notice. Check 7 adds one `consent_needed` record and one notice; check 11 adds one `exhausted` record (`offers_exhausted/3/3/0`) and one notice after four concurrent restarts |
| Full SQL suite, clean replay | **PASS: 135 files, 10,155 assertions** after a clean `prepare-phase5-local.mjs` and reset (250 migrations, the same set as `supabase/migrations`) |
| Unit | `homeowner-notification-presentation` and `notification-destination`: 116/116 (new: both N-REQ-04 rows in the producer list and every existing rule; exact shown copy; no stored body; no current-state or search claim; destination `/dashboard?job=<id>`; near-miss titles unrecognized). Whole unit suite: 104 files, 1,741 tests |
| Types, lint, secrets | `tsc --noEmit` clean; eslint on the changed TypeScript and script files clean; `npm run scan:secrets` passed |
| Browser | New `homeowner-notifications.spec.ts` case at 320 and 1440 px: both rows show the controlled copy, never the stored text; isolation by row count; unread summary; axe (with the known D-1 timestamp contrast); a click marks the row read and opens `/dashboard?job=<id>`. **Not run locally**: the host has 5 GB and a production build next to two database stacks risks killing the session; CI runs it |

### 4.1 Pins (SQL 142 H)

| Pin | Value |
|---|---|
| `offer_next_for_request_internal` md5 of `pg_get_functiondef` | `8aa3663ee1c586e2cfe9d8759d645946` (main: `21c2c222ecc4818a10288a18e5a79132`); `proacl` null (owner default), as before |
| Matcher set (plan §4, 11 functions: `offer_next_for_request_internal`, `create_job_offer_internal`, `find_eligible_packages_core`, `find_eligible_packages_with_answers`, `find_eligible_packages_without_onboarding`, `vendor_matching_eligible`, `one_time_offer_basis`, `fallback_permitted`, `replacement_search_closed`, `matching_version`, `ranking_version`) | `11|4d495843117f4e713bd914acb55d589c` for `matching-v1` |
| Money fingerprint | `61|eb3f9702d45f9f22e61f6a7da17349c4`, unchanged |

From M2 on, a change to any function in the matcher set fails SQL 142 until the pin is updated. The PR doing so must state whether eligibility, exclusion, gating, consent or ranking rules changed and, if they did, move `matching_version`.

## 5. Rollout (plan §11; each step its own evidence)

1. **Review:** Codex reviews this PR; exact-head CI run IDs recorded.
2. **Hosted migration, before merge (DEC-2026-037), needs Josh's authorization:** readback of the hosted migration list; `supabase db push --linked --dry-run` (expect only `20261214001000`); push; readback: table and helper present with zero rows, grants as in SQL 142 G, matcher md5 `8aa3663e…`, matcher set `11|4d495843…`, money fingerprint `61|eb3f9702…`.
3. **Merge** by Josh; `main` CI run recorded, not rerun.
4. **Production verification**, read-only: deployment READY at the merge commit; definitions match. No production request is expected to reach the matcher before R1.

### 5.1 Hosted migration (step 2), 2026-12-07 ET

Josh's instruction, verbatim: "Please run migration". Run from the branch at PR head `0448ef3` (Josh's merge of `main` `7ee1ceb`, #264, into the branch; it changes no migration: 250 files, `20261214001000` byte-identical to the tested `a06bfde`, sha256 `a6bcabcc…4879706`). Project `vugqqyemuptlvcieihww`.

| Step | Result |
|---|---|
| Readback before | 249 migrations, latest `20261213001000`; `private.matching_runs` absent; matcher md5 `21c2c222ecc4818a10288a18e5a79132` (main's); money fingerprint `61|eb3f9702d45f9f22e61f6a7da17349c4` |
| `supabase db push --linked --dry-run` | Would push only `20261214001000_phase7_m2_matching_runs.sql` |
| `supabase db push --linked` | Applied `20261214001000_phase7_m2_matching_runs.sql`; finished |
| Readback after (15:29 UTC) | 250 migrations, latest `20261214001000`. `private.matching_runs` present, **0 rows**, RLS on, ACL `{postgres=arwdDxtm/postgres}`; `anon`, `authenticated`, `service_role` hold no table privilege. `record_matching_run`, `matching_version`, `ranking_version` ACL `{postgres=X/postgres}` (owner only). `matching_version()` `matching-v1`, `ranking_version()` `balanced-v2`. Matcher `8aa3663ee1c586e2cfe9d8759d645946`, proacl null; matcher set `11|4d495843117f4e713bd914acb55d589c`; money fingerprint `61|eb3f9702d45f9f22e61f6a7da17349c4` (unchanged). No notification with either M2 title (0) |

All values equal the SQL 142 pins. No data was written by the push or the readback (read-only queries). The live site runs `main`'s code on the newer schema; the matcher is the M2 body from now on. Merge and production verification remain (steps 3–4).

**Rollback:** a forward-fix migration restating main's matcher body (`21c2c222…`); the table and helper stay (additive).

## 6. Codex questions (plan §12), as implemented

| Q | Plan recommendation followed | Where |
|---|---|---|
| Q1 event shape | S-1 (**ruled by Codex**) | §1 |
| Q2 counts per provider, not per package row | Yes | SQL 142 A; mutation M2 |
| Q3 `replacement_window_closed` with null counts | Yes | SQL 142 B, constraint `matching_runs_counts_present` |
| Q4 F-5 outside the record | Yes; `record_job_operation` unchanged | — |
| Q5 one read of candidates is behavior-preserving | Implemented; `one_time_offer_basis` is `STABLE`; selection compared with the pre-M2 rule | SQL 142 C; mutation M4 |
| Q6 matcher-pin membership | The 11 functions above | SQL 142 H |
