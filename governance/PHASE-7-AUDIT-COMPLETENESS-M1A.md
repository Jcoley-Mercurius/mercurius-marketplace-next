# Phase 7 M1-A — audit communication capture (TRACE-162, closeout checklist item 6, M1 defect D-1)

**Status:** **IMPLEMENTED FOR CODEX REVIEW; MIGRATION PUSHED TO HOSTED (2026-12-07 ET, owner-authorized, §7.1).** One PR (#269). Not merged, not deployed. Not Phase 7 acceptance. M1-B (D-2) is not part of it.
**Authority:** [DEC-2026-083](DECISION-LOG.md) (K-8, M1-A only) and [DEC-2026-082](DECISION-LOG.md) (Q-6 option A), owner instruction of 2026-12-07 ET, verbatim in [OWNER-APPROVALS](OWNER-APPROVALS.md). Design: [M1 repair plan](PHASE-7-AUDIT-COMPLETENESS-M1-REPAIR-PLAN.md) revision 3 §3. Defect: [M1 record](PHASE-7-AUDIT-COMPLETENESS-M1.md) §5.1 D-1. Governs: MPS §9 ("affected user communication").
**Base:** `main` `4d887cb` (#268 merged 2026-12-07 18:17 ET), verified before branching. **Branch:** `claude/phase7-m1a-implementation`. **Date:** 2026-12-07 (America/New_York).

## 1. What changed

| File | Change |
|---|---|
| `supabase/migrations/20261215001000_phase7_m1a_audit_communication_capture.sql` | Additive. Three private append-only tables (RC-1..RC-3), seven private functions, an `AFTER INSERT` trigger on `public.notifications`, a deferred constraint trigger, and the eight commands restated with capture lines only |
| `supabase/tests/143_audit_communication_capture.sql` | New, 173 checks (§3) |
| `scripts/m1a-audit-capture-concurrency.mjs` | New: T-A9 and concurrent recipient and account changes (§4); CI backend step after the O2 operator-alerts script |
| SQL 138, 140, 141 | Pins of the four restated commands they pin moved to the M1-A definitions (§5) |
| SQL 136 | Header pointer to SQL 143 only; the characterization is unchanged |
| Records | This file; OWNER-APPROVALS, DECISION-LOG (DEC-2026-082, 083); M1 record; TRACEABILITY TRACE-162; follow-up register; handoff |

**Tables (owner-only grants, RLS on, no policies, append-only and no-truncate triggers):**
- `private.audit_capture_sessions` (RC-1): one row per opened capture, keyed to the transaction (`xact_id = pg_current_xact_id()`), with source, parent and depth, actor and `opened_at`.
- `private.audit_communications` (RC-2): one row per message written while a capture is innermost: notification ID (no foreign key, so the audit copy can outlive the message), recipient, type, severity, title, link. No body.
- `private.audit_communication_captures` (RC-3): the closed capture, bound to its audit row (`unique (source, audit_row_id)`), with `communication_count` (0 records "none sent") and the expected bounds.

**Retention (DEC-2026-082):** RC-1..RC-3 kept together for seven years from RC-3 `closed_at`, stated in each table's comment. Nothing deletes rows; no purge or scheduler exists.

**Functions (all `SECURITY DEFINER`, `search_path ''`, execute revoked from `public`, `anon`, `authenticated`, `service_role`):** `audit_capture_innermost`, `audit_capture_begin(text)`, `audit_capture_communication()` (trigger), `audit_capture_end(uuid, text, text, integer, integer)`, `audit_capture_require_closed()` (constraint trigger), `audit_matcher_runs(uuid)`, `audit_expected_matcher_messages(uuid, uuid[], uuid)`. Every error has a fixed text naming the rule broken and no ID, recipient or count (N-6).

**Integrity.** The transaction-local pointer `mercurius.audit_capture` authorizes nothing: the trigger and `end` compare it with the innermost open capture of this transaction in RC-1. `end` checks source, ownership, order, that the trigger is enabled and replication role is `origin`, that the audit row exists, the count against the bounds, and each copied row against its notification. The deferred constraint trigger fails the commit for any capture left open, including one with no messages.

**The eight commands** (capture lines only; participant output equal old against new, §3 T-A11):

| Path | Command | Audit row | Expected count |
|---|---|---|---|
| P-01 | `admin_transition_job_status_expected` | `admin_request_actions` by request key | 0..2 (the transition's notice branch, drift-pinned) |
| P-03 | `create_job_offer` (and `admin_assign_contractor` delegating) | the new `admin_offer_override` job event | 0 if the returned offer already existed, else whether the offered provider has a user |
| P-04 | `record_job_operation` | the operation | `loop_sent + cancel_sent + matcher_sent` (§2) |
| P-05 | `admin_record_waiver_adjustment` | the adjustment | 1 |
| P-07 | `admin_decide_dispute` | the decision, by actor and request key | 1 |
| P-08 | `moderate_job_review` | the review-history row | 1 |
| P-13 | `admin_suspend_package` | the correction (bigint) | whether the provider has a user |
| P-23 | `admin_propose_replacement` | the proposal | 1 |

Every capture opens after the command's replay and stale checks, so a replay or a refused stale call writes no capture (T-A3).

## 2. P-04 expected count, independent of the captured rows

- `loop_sent` counts the command's own `notify_user` calls in its recipient loop. `notify_user` (`8101eef8…`) writes exactly one row per call, so concurrent role changes cannot make the count disagree with the loop.
- `cancel_sent` restates `transition_job_status`'s `cancelled` branch (homeowner, plus the provider's user if any). The provider row is share-locked first (§6 deviation 2), so its account link cannot change between this count and the transition's read.
- `matcher_sent` comes from the matcher's own records: runs written between two reads (`audit_matcher_runs` before the call), at most one, checked against the returned offer and the request's matching status. An offer message counts when the offered provider has a user (`create_job_offer_internal` share-locks the provider before its insert); a consent or exhaustion notice counts when the run is not a plan visit and the request has a homeowner.

Drift pins in SQL 143: `private.transition_job_status` `6c992180…`, `private.record_matching_run` `c3c01c91…`, `public.notify_user` `8101eef8…`.

## 3. SQL 143 (local, synthetic, rolled back): 173/173

- **C0:** the eight pre-migration definitions stored in the test, each md5-checked against the plan §1.2 baseline, then created as `pg_temp.old_*`.
- **T-A13 (P-04):** W-1..W-10 with literal counts (offer, admin no-show, no-user provider, consent needed, both exhaustion kinds, no matcher message inside 24 hours and for a plan visit, cancellation with and without a provider user, reschedule, replay, rollback, caught exception); X-1 extra message, X-2 skipped matcher notice, X-3 second run, each refused with `55000`.
- **T-A1 / T-A3 / T-A11 for the other seven paths:** P-01 over every admin-reachable target (0, 0, 1, 1, 1, 0, 0, 2, 0, 0, 0; 1 with a no-user provider); P-03 offer, repeat, forced no-user offer, delegated assignment; P-05, P-07, P-08, P-13, P-23 including replay and stale cases; each run on world `w` (new) and `w + 50` (old) with participant views and returned values compared.
- **T-A2** no capture with nothing open (`homeowner_raise_dispute` included); **T-A4** twenty integrity cases plus `23505` on a double bind, leaving nothing behind; **T-A5** rollback; **T-A6** caught exceptions outside and inside the span; **T-A7** nesting; **T-A8** later commands in one transaction.
- **P-04 helper on a plan visit:** a real exhaustion run with `plan_visit` set expects no message.
- **T-A10:** W-1..W-10 as exact sets (comments stripped, `pg_temp` excluded); N-1..N-7; update, delete and truncate refused as the owner.
- **T-A12:** the eight new hashes with unchanged grants; the three drift pins; matcher pin `11|4d495843117f4e713bd914acb55d589c` and money fingerprint `61|eb3f9702d45f9f22e61f6a7da17349c4`, both unchanged.

**Full local suite:** `Files=136, Tests=10327, Result: PASS` on the local isolated stack before any concurrency fixture was committed (SQL 143 then had 172 checks; the plan-visit check and the trigger rename came after, and SQL 143 alone then passed 173/173 on the reapplied migration). A second full run after the concurrency script had committed its fixtures failed only in files that require an empty database (010, 012, 127, 128 abort on that precondition; 030 counts every active provider; 064 rejected the script's first, `9`-prefixed ZIPs). The script now uses `0`-prefixed synthetic ZIPs and runs last in CI, before the reset; 030 and 064 pass again locally. A local reset was not run (not authorized in this session). The clean replay is exact-head CI (§7).

## 4. Concurrency (`scripts/m1a-audit-capture-concurrency.mjs`), local: all cases pass

It commits synthetic fixtures (per-run IDs, service, category and `07xxx` ZIPs), as the O2 script does, and runs as the last concurrency step in CI, followed by the clean reset and replay.

Order is forced and each wait is observed in `pg_stat_activity`. Every command session commits, so the commit check runs on every capture.
- **T-A9:** two transactions each hold an open capture; each message lands only in its own; a pointer to the other's open capture is refused for a message and for a close (`55000`); a pointer to a committed, closed capture is refused.
- **CC** (`customer_cancel` against the provider's account link): unlink committed first, unlink rolled back first, link committed first (the command waits on the provider row each time), command first then unlink, command first then link (the change waits on the command). The provider's cancellation notice follows the link the command saw; counts exact.
- **P3** (`create_job_offer` against the offered provider's link): unlink first, link first, command first.
- **MO** (the matcher's replacement offer in a withdrawal against the offered provider's unlink): both orders.
- **AR** (admin role grant and revoke around the recipient loop): committed before and after the command, both grant and revoke, then 10 unforced races. Every capture closed with its exact count.

## 5. Mutations (local)

Each SQL mutation was applied inside SQL 143's own transaction; each was caught by named checks:

| Mutation | Caught by |
|---|---|
| Trigger ignores a pointer mismatch | T-A4 forged pointer, pointer cleared while open |
| `end` skips the bounds | X-1, X-2, T-A4 above and below bounds |
| Commit check skips zero-message captures | T-A4 open with zero messages, T-A7 left open, T-A8 |
| `begin` placed before the replay check (P-05) | T-A3 P-05 replay opens no capture |
| `end` does not restore the parent | T-A7 (both checks) |
| P-04 omits `matcher_sent` | W-1, W-1a, W-3, W-4 (both kinds), W-8 fixtures |
| P-04 omits `cancel_sent` | W-6 (both) |
| Helper ignores the offered provider's `user_id` | W-2, T-A11 W-2 |
| Helper ignores `plan_visit` | the plan-visit helper check (P-04 never runs the matcher for a visit, so no W-case can see it) |
| P-04 counts `audit_communications` for its own capture | X-1, X-2 |
| `anon` grant on `audit_communications` | N-1 (grants, direct read) |
| Public view over `audit_communications` | N-3 |
| `FOR SHARE` removed from P-04's cancellation branch (committed locally, then restored to `615ad581…`) | the concurrency script: "CC unlink committed first: S1 was not observed waiting on a lock" |

## 6. Deviations from the plan, for Codex

1. **`audit_row_id` is `text`, not `uuid`.** `private.vendor_package_price_corrections.id` is `bigint`. `end` compares each source's key as text in a fixed branch per source; a malformed key is simply not found (T-A4 "malformed row").
2. **P-04's cancellation branch share-locks the provider row** before computing `cancel_sent`. Without it, a link committed between the count and the transition's read would fail the command. Lock order is request → provider, as in `create_job_offer_internal`. Proven by CC and the `FOR SHARE` mutation.
3. **W-8 replays through the admin.** A withdrawn provider's retry is refused `42501` before the replay check (existing behaviour), so the replay cases use the admin's `no_show` and the homeowner's cancellation.
4. **SQL 138's `record_job_operation` pin** also moved (the plan named SQL 140 and 141 only).
5. **Audit row lookup:** P-05, P-08, P-13 and P-23 take the row ID from `RETURNING`; P-07 looks the decision up by actor and request key; P-03 binds the new override event and recognises a pre-existing offer from sets read before the call.
6. **T-A11 P-01 `in_progress` step:** the CS-5 start-payment guard is set aside for that one step, on both worlds alike. Start-payment rules are outside M1-A and `transition_job_status` is drift-pinned.
7. **The plan-visit helper check** is an added direct test (mutation table).
8. **Replays and `same`:** on a replay no new message is written, so the fresh-message set (empty) differs from the original capture; SQL 143 asserts `same=false` there with the capture unchanged.
9. **Trigger names.** The append-only and no-truncate triggers on `audit_capture_sessions` are named `audit_sessions_append_only` and `audit_sessions_no_truncate`: the longer names matched the secret scanner's Resend-key pattern (`r`+`e_` followed by 20 characters).

## 7. CI, review and what stays open

- Exact-head CI, including the backend job's clean reset and replay, is reported in the PR.
- Codex review of this PR is outstanding.
- **Before merge:** the hosted push of `20261215001000` was done on the owner's instruction (§7.1).
- Not done or decided: M1-B (D-2) and its timing; Q-1..Q-5; any purge; any new message or reason code; hosted query, merge, deployment, email, scheduler, booking or payment activation. O3b stays postponed; Sentry stays dormant.
- D-1 is closed for the eight paths **from the migration onward**; earlier messages stay unlinked.

### 7.1 Hosted migration (DEC-2026-037)

Josh, 2026-12-07 ET, with #269 open at head `3dbd1fd` (exact-head CI 47960586254 success), verbatim:

> Please run migration

Readback before (read-only): 250 migrations, latest `20261214001000`; no M1-A table or function; the eight commands' hashes equal the SQL 143 baselines (`36185343…`, `2ba42d0f…`, `8bd20a56…`, `0fd6b661…`, `e267de2d…`, `f899c8d5…`, `10e643ee…`, `eb77ad30…`). Dry run: only `20261215001000`. Push applied 2026-12-08 01:44 UTC (2026-12-07 ET). Readback after: 251 migrations, latest `20261215001000`; the three tables owner-only (`{postgres=arwdDxtm/postgres}`), RLS on, 0 rows each; the seven helpers `{postgres=X/postgres}`; the eight commands at the SQL 143 T-A12 hashes with grants unchanged; the eight triggers enabled; matcher pin `11|4d495843…` and money fingerprint `61|eb3f9702…` unchanged; drift pins `transition_job_status` `6c992180…`, `record_matching_run` `c3c01c91…`, `notify_user` `8101eef8…` unchanged. It authorizes nothing further: not the merge or any activation.
