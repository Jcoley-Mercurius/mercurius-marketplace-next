# Phase 7 M1-B — financial context of a dispute decision (TRACE-162, closeout checklist item 6, M1 defect D-2)

**Status:** **MERGED (#272 as `8c28708`, 2026-12-08 11:46:59 UTC) AND ON HOSTED (§10.1).** Not Phase 7 acceptance. **The finance review is not waived** (§9). It and Codex's money review were not done before the hosted apply and the merge; both remain outstanding (§10.1). Retention of the new record: M1 Q-7 option A approved 2026-12-07 ET (DEC-2026-085, §8).
**Authority:** owner instruction of 2026-12-07 ET, verbatim in [OWNER-APPROVALS](OWNER-APPROVALS.md) ("Phase 7 M1-B dispute money context — 2026-12-07"), recorded as [DEC-2026-084](DECISION-LOG.md) (K-8, M1-B part). Design: [M1 repair plan](PHASE-7-AUDIT-COMPLETENESS-M1-REPAIR-PLAN.md) revision 3 §4. Defect: [M1 record](PHASE-7-AUDIT-COMPLETENESS-M1.md) §5.1 D-2. Builds on [M1-A](PHASE-7-AUDIT-COMPLETENESS-M1A.md) (#269, merged as `1dbd70f`; migration `20261215001000` on hosted). Governs: MPS §9 ("related financial event"), MPS §6.5, AGENTS approved configuration ("disputes held").
**Base:** `main` `1dbd70f` (#269 merged), as Codex observed, verified before branching; rebased onto `c89485d` (#270, homepage only, no database file) before the PR. **Branch:** `claude/phase7-m1b-implementation`. **Date:** 2026-12-07 (America/New_York).

## 1. What changed

| File | Change |
|---|---|
| `supabase/migrations/20261216001000_phase7_m1b_dispute_decision_money_context.sql` | Additive. One private append-only table, one private read-only helper, and `public.admin_decide_dispute` restated from its M1-A text with context lines only |
| `supabase/tests/144_dispute_decision_money_context.sql` | New, 73 checks (§3) |
| `scripts/m1b-dispute-context-concurrency.mjs` | New (§4); CI backend step after the M1-A script, before the clean reset |
| `supabase/tests/143_audit_communication_capture.sql` | T-A12's `admin_decide_dispute` pin moves to the M1-B hash; SQL 144 C0 keeps the M1-A text (`dbc768aa…`) |
| Records | This file; OWNER-APPROVALS; DECISION-LOG (DEC-2026-084); M1 record; plan header; TRACEABILITY TRACE-162; follow-up register; handoff |

**Table `private.dispute_decision_money_context`** (owner-only grants, RLS on, no policies; update, delete and truncate refused by triggers, as the owner too). One row per admin decision:

| Column | Meaning |
|---|---|
| `decision_id` | Primary key, references `public.dispute_decisions(id)` |
| `dispute_id`, `job_id` | The dispute and its job |
| `obligation_id` | The job's money obligation when the decision read it; null if none (today, because payments are not active) |
| `open_hold_ids` | Payout holds on that obligation with no resolution |
| `pending_refund_authorization_ids` | Refund authorizations with no refund and no release (the same test `private.money_payable` uses) |
| `payout_item_ids` | Every ACH payout item on the obligation |
| `copied_lifecycle_blocker_before`, `_after` | The copied lifecycle dispute/completion blocker, before and after the decision |
| `copied_from` | Fixed: `public.money_payable lifecycle dispute/completion clause, md5 93afc272a3e52fc285a0410f9a041fa0` |
| `context_version` | Fixed: `dispute-money-context-v1` |
| `read_at` | `clock_timestamp()` |

Checks: no null array element; a null obligation means all three arrays are empty.

**The copied blocker is not payout eligibility.** `private.dispute_lifecycle_blocker(job)` is a read-only copy of the first condition of `public.money_payable`: the job is flagged disputed, its status is outside the completed set, it has an unresolved dispute, or it has an appeal whose ticket is missing or unresolved. It does not evaluate completion evidence, capture, the payment-provider dispute flag, reconciliation, unprocessed events, the 48-hour wait, holds, pending refunds or vendor eligibility. It is not a hold, a release, a journal entry or a payout decision. The table comment, the column comments and every test name say "copied lifecycle blocker". The helper is `STABLE`, `SECURITY DEFINER`, `search_path ''`, and executable by the owner only. It never calls `public.money_payable`, which locks rows and writes completion evidence.

**`admin_decide_dispute`.** Signature, grants, return value, error codes, messages, M1-A's capture and participant-visible writes are unchanged. After the replay and stale checks it:
1. takes the request row `FOR UPDATE` (L3; the disputes trigger already took this row inside `admin_resolve_dispute`, so the order is unchanged);
2. takes the obligation `FOR SHARE` (L4, B-5);
3. reads the obligation, the three arrays and the blocker (S1);
4. runs M1-A's capture around `admin_resolve_dispute`, unchanged;
5. reads the blocker again (S2) and re-reads the references (S3); if they differ from S1 it raises `55000` "dispute money context changed during the decision";
6. inserts the context row.

A replay returns before step 1 and writes nothing. The row is in the decision's transaction, so it rolls back with it. Every admin decision gets a row (`vendor_contacted`, `escalated`, `resolved`); homeowner appeals do not (B-1).

**What does not change.** No money function, rule or record. `public.money_payable` stays at `93afc272…` and is never called. Nothing is written to any `money_*` table (T-B3). Money fingerprint `61|eb3f9702d45f9f22e61f6a7da17349c4` and matcher pin `11|4d495843117f4e713bd914acb55d589c` unchanged. No reader, view, grant, purge or scheduler. Participants see exactly what they saw before (T-B6).

## 2. Lock order and the concurrent writers (traced on the local stack)

The recorder takes L1 request advisory lock → L2 dispute row → L3 request row → L4 obligation `FOR SHARE`. Every writer that inserts into a table the context reads first takes either L1 or the obligation `FOR UPDATE`:

| Table read | Writer | Its first conflicting lock | Meets the recorder at |
|---|---|---|---|
| `money_obligations` | `public.money_publish_snapshot` → `private.money_publish_snapshot` | request advisory lock → request row | L1 |
| `money_holds` | `money_operator_place_hold` → `money_place_hold` | obligation `FOR UPDATE` | L4 |
| `money_hold_resolutions` | `money_operator_release_hold` → `money_resolve_hold` | obligation `FOR UPDATE` | L4 |
| `money_refund_authorizations` | `money_authorize_refund` (directly or through `money_operator_execute_review`) | obligation `FOR UPDATE` | L4 |
| `money_refund_authorizations` | `money_authorize_cancellation_refund` | request advisory lock | L1 |
| `money_refund_releases` | `money_release_refund` (obligation, then attempt); `money_release_late_refund` (`money_lock_lifecycle`) | obligation `FOR UPDATE`; L1 | L4; L1 |
| `money_refunds` | `money_process_payment_event`, called by `money_process_event` (pinned by the money fingerprint and the writer set respectively) | event row → obligation `FOR UPDATE` | L4 |
| `money_ach_items` | `private.money_prepare_ach` via `public.money_prepare_ach` or execute-review `ach_*` (both through `money_lock_lifecycle`) | request advisory locks, sorted | L1 |

None of these writers takes a request lock after the obligation lock, and nothing in the decision path updates or locks the obligation for update (the `service_requests` triggers only read it). So there is no cycle and no lock upgrade. SQL 144 T-B8 pins the 14 traced writers and lock helpers (`14|490aa31f…`); if one changes, this trace and the concurrency script must be revisited.

**Correction to plan §4.2.** The plan says two-person execute-review takes "subject lock → request advisory lock → request row → obligation" for every operation. It does so only for `cancellation_refund`, the `ach_*` operations, `payout_recovery`, `repayment_reversal` and `refund_late_release`. For `refund_authorization`, `refund_release` and the rest it takes the subject lock and then the obligation `FOR UPDATE`. Those writers therefore meet the recorder at L4, not L1. The order is still safe (above), and C-B4 proves the L4 wait.

## 3. SQL 144 (local, synthetic `example.invalid` users, rolled back): 73/73

- **C0:** M1-A's `admin_decide_dispute` text stored in the test, md5-checked (`dbc768aa…`), created as `pg_temp.old_admin_decide_dispute`.
- **T-B1, no obligation:** `vendor_contacted` and `escalated` record true/true; `resolved` records true/false; obligation null, arrays empty.
- **T-B2, with money:** an obligation with an open and a released hold, and pending, completed and released refund authorizations: the arrays name exactly the open hold and the pending authorization; `vendor_contacted` true/true, `resolved` true/false. A funded world (SQL 024's flow: onboarding, two-person snapshot, capture, confirmation 49 hours ago, a real ACH item, then a dispute): the item is listed. An appeal world: `resolved` with an earlier appeal ticket still open records true/true.
- **T-B3:** row counts of every `money_*` table and the obligation row are equal before and after each decision.
- **T-B4:** replay (guarded, so a replay that writes fails by name), stale `40001`, key reuse `22023`, a fault on the context insert, and a caught exception leave no row.
- **T-B5, equivalence with `public.money_payable`:** every request status; the disputed flag; every dispute status; a resolved dispute with its appeal ticket open, then resolved; another job's dispute and appeal; an unknown job (null). The helper is `true` exactly when `public.money_payable`, called inside a rolled-back savepoint, raises "Lifecycle dispute or completion hold".
- **T-B6, participant output, old against new** on equivalent worlds: `dispute_detail` for homeowner and provider, participant notifications, participant-readable job events, request participant fields, support ticket state, and the command's return value. Each case runs `vendor_contacted`, `escalated` and `resolved`, with and without an obligation, and funded with a payout item.
- **T-B7:** exact permitted lists (the only writer of the table, the only function that references it, the only caller of the helper: `public.admin_decide_dispute`); its two triggers exactly; N-1 owner-only grants, RLS on, no policies, direct `SELECT` refused to `anon`, `service_role`, homeowner, provider and admin sessions; N-2 helper owner-only and refused to `anon`, `authenticated`, `service_role`; N-3 no view; N-4 no publication; N-5 no foreign key into it; N-6 the same return type and one new fixed error text with no ID or amount; N-7 no other client-executable function reads it; update, delete and truncate refused.
- **T-B8, pins:** `admin_decide_dispute` `c667005495e34c4f3069b7f6c6825a82` with grants `{postgres=X/postgres,service_role=X/postgres,authenticated=X/postgres}`; helper `c1d9e85184a991ed86519a7b763a844b`; `public.money_payable` `93afc272…`, `admin_resolve_dispute` `c5572fbd…` and `private.dispute_record_decision` `57fc2f71…` unchanged; the traced writer set `14|490aa31f…`; matcher pin and money fingerprint unchanged.
- **T-B9:** statement order in the function text (L1, L2, replay, stale, L3, L4, S1, capture, decision, S2/S3, insert) and L4 is not `FOR UPDATE`.

SQL 143 (M1-A) on the M1-B definition: 173/173.

## 4. Concurrency (`scripts/m1b-dispute-context-concurrency.mjs`), local: all cases pass

Two sessions. Order is forced, never slept: the first holds its transaction open and the second is observed waiting in `pg_stat_activity`. The wait event names the lock (`advisory` = L1; `transactionid` = a row lock, here L4 against the obligation `FOR UPDATE`). The script commits synthetic fixtures (per-run IDs, a real snapshot publication through the public wrapper, onboarding, ACH periods in a per-run far-future range), removes its admin roles and finance authorities at the end, and runs last in CI before the clean reset.

| Case | Recorder first | Writer first |
|---|---|---|
| **C-B1** snapshot publication | publisher waited on `Lock:advisory`; context has no obligation; the obligation exists after both commit | recorder waited on `Lock:advisory`; context names the obligation |
| **C-B2** hold placed (`money_operator_place_hold`) | placement waited on `Lock:transactionid` (L4); context without the hold | recorder waited on `Lock:transactionid` at L4; context lists the hold |
| **C-B3** hold released (`money_operator_release_hold`) | release waited on `Lock:transactionid`; context lists the then-open hold | recorder waited at L4; context without the released hold |
| **C-B4** refund authorization (`money_authorize_refund`, two-person approved) | authorization waited on `Lock:transactionid` (L4, not L1); context without it | recorder waited at L4; context lists the pending authorization |
| **C-B5** payout preparation (`public.money_prepare_ach`) | `resolved`: preparation waited on `Lock:advisory` (L1), then created the item; context: no item, before true, after false. `vendor_contacted`: preparation waited on L1, then met "Lifecycle dispute or completion hold" | Under the open dispute the preparation is refused at once; its error releases its locks, so there is no wait to force. The decision then records no item |

**C-B6:** 5 unforced races of each of the five pairings: every decision committed; no `40P01` and no `55000`; each context matches one of the two commit orders, and an item exists exactly when the racing preparation committed. A final check: one context row per decision the script made.

## 5. Mutations (local; each applied to the live definitions, then the reviewed text restored and its md5 rechecked)

| Mutation | Caught by |
|---|---|
| Helper drops the appeal clause | T-B2 appeals; T-B5 resolved dispute with an open appeal ticket; T-B8 |
| `after` read before `admin_resolve_dispute` | T-B1 resolved; T-B2 resolved (3 checks); 7 checks in all |
| L4 removed | Concurrency: "C-B2 recorder first: S2 was not observed waiting on a lock"; T-B8; T-B9 |
| Context written on replay | T-B4 replay (`23505`); T-B8 |
| The command returns the context to the caller (a participant-visible reader) | T-B6, all 9 old-against-new comparisons |
| `SELECT` granted to `authenticated` | T-B7 N-1 |
| Helper drops the disputed flag | T-B5 disputed flag; T-B8 |
| Pending refunds ignore releases | T-B2 (2 checks); T-B6 with an obligation (S3 refuses with `55000`) |
| Payout items not read | T-B2 funded; T-B6 funded; T-B8 |

## 6. Full local suite and regression

- Full suite on the local isolated stack (CLI 2.116.0): `Files=137, Tests=10159`. SQL 143 and 144 pass. Failures only in files that need an empty database or count every active provider: 010, 012, 127, 128 (abort on their precondition) and 030 (cutover counts every active provider). These are caused by committed concurrency fixtures already on the local stack (M1-A's and earlier), as recorded in the M1-A record §3. A local reset was not run (not authorized in this session). The clean replay is exact-head CI.
- `git diff --check` and the secret scan: reported in the PR.

## 7. Deviations from the plan, for Codex

1. **Execute-review locks (plan §4.2, C-B4).** As §2: refund authorization and release through execute-review meet the recorder at L4, not L1. C-B4 drives the kernel `public.money_authorize_refund` with Y's approval of X's exact command and an owner-inserted captured checkout attempt, because payments are not active.
2. **C-B3 uses `money_operator_release_hold`.** Hold resolution through review is gone (`money_operator_request_review('hold_resolution')` raises "A payout hold is released by one finance operator").
3. **C-B5 uses `public.money_prepare_ach`**, which takes the same `money_lock_lifecycle` as execute-review's `ach_preparation`. The writer-first order has no wait (above); an item committed before the dispute is covered by SQL 144 T-B2.
4. **Added drift pins:** the copied blocker (`c1d9e851…`) and the 14 traced writers and lock helpers (`14|490aa31f…`).
5. **Reads inline.** S1 and S3 are inline in `admin_decide_dispute`; only the blocker is a helper (the plan's one helper).
6. **B-1 and B-5 implemented as the plan recommends** (every admin decision, appeals out; L4 `FOR SHARE`). Codex has not ruled on either.
7. **T-B9 (statement order) is an added static check**, and T-B4's replay call is guarded so the "context written on replay" mutation fails by name instead of aborting the file.
8. **Residual: a caller in `REPEATABLE READ` or `SERIALIZABLE`.** There, S1 reads the transaction's first snapshot, which can predate L1–L4. A hold placed and committed in between would be missed, and S3 (same snapshot) would not notice. Every application path calls the command through PostgREST in the default `READ COMMITTED`, where each statement reads after the locks before it. Not guarded in SQL; recorded for Codex and the finance review.
9. **SQL 143's pin** of `admin_decide_dispute` moves to the M1-B hash (the plan's §5 list did not name it).

## 8. Retention — M1 Q-7: option A approved

**Decided 2026-12-07 ET** (with #272 at `ad970ec`): Josh, verbatim, "I approve M1 Q-7 option A" ([DEC-2026-085](DECISION-LOG.md), OWNER-APPROVALS). The table takes CFG-011 "Financial and completed-service records: 7 years", clocked from `read_at`, kept at least as long as the dispute decision it names. The migration's header and table comment state it (amended in place, as the migration is not yet pushed; SQL 144 still 73/73). Nothing deletes rows; no purge or scheduler exists.

The question as presented, kept for the record: called **M1 Q-7** to keep it apart from the scope-freeze proposal's Q-7. DEC-2026-082 (Q-6 option A) covers RC-1..RC-3 only, M1-A's capture records, and does not extend to this table; this is a separate decision.

**What one row holds:** IDs only: the decision, dispute and job; the obligation, open holds, pending refund authorizations and payout items; two booleans; two fixed texts; `read_at`. No amount, name, message text or bank data.

**Claude's recommendation, option A:** the CFG-011 class "Financial and completed-service records: 7 years", clocked from the row's `read_at` (the decision's own transaction), kept at least as long as the `dispute_decisions` row it names. The foreign key already requires the context row to go first. Why:
- the row exists to name the financial records a dispute decision affected (MPS §9 "related financial event"), and the money records it names are in the 7-year class;
- a shorter period would recreate D-2 for older decisions while the financial records remain.

**Alternatives:**
- **Option B:** align to the obligation: keep while the named money records are kept. Precise, but it needs a retention rule for the money tables that does not exist yet.
- **Option C:** "Support tickets and platform messages: 3 years" (disputes as support). Not recommended: the context would go while the financial records it names remain.

**In every option:** no purge, scheduler or deletion path is built here; any purge is a separate, reviewed package (PD-9). CFG-011's legal-hold wording, which applies to vendor documents, is not extended.

**What followed:** the answer is recorded verbatim in OWNER-APPROVALS, in this record and in the table comment, before the hosted push.

## 9. Finance sign-off — required before the hosted push

The owner's instruction does not waive the finance review. Proposed arrangement, for the owner to confirm:

1. **Codex money review** of this PR at its exact head: code, lock trace (§2), the deviations (§7) and B-1/B-5.
2. **Finance review** by the reviewer the owner designates (not named in the records), on the same head. What to confirm, in writing:
   - the copied-blocker label and meaning: a record of the dispute/completion condition, not payout eligibility, and not a hold, release, journal entry or payout decision;
   - the reference definitions: open hold = no resolution; pending refund authorization = no refund and no release (as `private.money_payable`); payout items = all ACH items on the obligation;
   - no money change: `public.money_payable` and the money fingerprint unchanged; T-B3 no side effect;
   - the lock order and its evidence (§2, §4), and the `REPEATABLE READ` residual (§7.8);
   - the retention class approved by the owner (DEC-2026-085, §8).
3. **How recorded:** each sign-off verbatim in OWNER-APPROVALS and in this record, naming the PR head it covers. A later code change needs a new sign-off on the new head.
4. **Order:** Codex money review → finance sign-off → the owner's instruction for the hosted push (DEC-2026-037) → readback, dry run, push, readback → the owner's merge.

## 10. Rollout and what stays open

1. Codex money review; finance sign-off; exact-head CI. (M1 Q-7 answered, §8.)
2. Hosted, with the owner's authorization, **before merge** (DEC-2026-037): readback of the `admin_decide_dispute` hash (M1-A `dbc768aa…` expected), `public.money_payable` `93afc272…` and the fingerprint; dry run (only `20261216001000`); push; readback: the table owner-only, RLS on, 0 rows; helper `{postgres=X/postgres}`; `admin_decide_dispute` at the T-B8 hash with grants unchanged; `public.money_payable`, the fingerprint and the matcher pin unchanged.
3. Merge by the owner, then a separate read-only production check.

K-8 placement (plan): before booking activation; never in the same PR as a payment activation.

**Not done or decided:** Codex's money review; the finance sign-off; Codex rulings B-1 and B-5; Q-1..Q-5; payment activation or any other activation. O3b stays postponed; Sentry stays dormant. D-2 is closed for admin decisions **from the migration onward**; earlier decisions keep no context.

### 10.1 Hosted migration (DEC-2026-037)

Josh, 2026-12-07 ET, with #272 open at head `18573a7`, verbatim:

> Please run migration

- **Readback before** (read-only, while exact-head CI 47980700234 was running): 251 migrations, latest `20261215001000`; no M1-B table or helper; `admin_decide_dispute` at M1-A's `dbc768aa…` with grants `{postgres=X/postgres,service_role=X/postgres,authenticated=X/postgres}`; `public.money_payable` `93afc272…`, `admin_resolve_dispute` `c5572fbd…`, `private.dispute_record_decision` `57fc2f71…`, the traced writer set `14|490aa31f…`, matcher pin `11|4d495843…` and money fingerprint `61|eb3f9702…`, all at their SQL 144 pins.
- **Dry run:** only `20261216001000`.
- **Push: not run by Claude.** Claude held the push until exact-head CI passed (47980700234: success). Before Claude resumed, the owner merged #272 as `8c28708` (2026-12-08 11:46:59 UTC; `main` CI 48053088344 success). A "Supabase Preview" check ran on the merge commit at 11:47:28–11:47:38 UTC. **How and when the migration reached hosted is not established** (the same open question as the M1-A predecessor #228 in the register); this record does not claim that merging applies migrations.
- **Readback after** (read-only, 2026-12-08 20:19 UTC): 252 migrations, latest `20261216001000` (`phase7_m1b_dispute_decision_money_context`); the table owner-only (`{postgres=arwdDxtm/postgres}`), RLS on, no policies, 0 rows, both append-only triggers enabled; the helper `c1d9e851…` with `{postgres=X/postgres}`; the table comment equals the merged migration's (md5 `a5ec3434…`, the text carrying DEC-2026-085); `admin_decide_dispute` at the T-B8 hash `c6670054…` with grants unchanged; `public.money_payable`, the two dispute functions, the writer set, the matcher pin and the money fingerprint unchanged.

**Order against §9.** The plan's order (Codex money review and finance sign-off before the hosted push) was not followed: the migration was applied and merged on the owner's instruction and merge before either review. Neither is waived; both remain due on the merged code (`8c28708`), and any finding is a forward fix. The change writes no money record and changes no payout rule (T-B3, T-B8).
