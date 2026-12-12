# Phase 7 M1-B — financial context of a dispute decision (TRACE-162, closeout checklist item 6, M1 defect D-2)

**Update 2026-12-11 ET:** Codex's full M1-B source review at `1c44709` found **no blocking finding**. It accepted B-1, B-5, the isolation guard and the context semantics, and ruled on V-3 (§13, from [closeout handoff](PHASE-7-FINAL-CLOSEOUT-HANDOFF.md) §3.2). **The finance sign-offs by Josh and the bookkeeper are still outstanding** and remain a pre-booking/payment blocker under DEC-2026-086. The status line below is historical.
**Status:** **MERGED (#272 as `8c28708`, 2026-12-08 11:46:59 UTC) AND ON HOSTED (§10.1).** Not Phase 7 acceptance. **The finance review is not waived** (§9). It and Codex's money review were not done before the hosted apply and the merge; both remain outstanding (§10.1). Retention of the new record: M1 Q-7 option A approved 2026-12-07 ET (DEC-2026-085, §8). **Review packet for both reviews prepared 2026-12-08 ET (§11); neither review is done.** **Isolation guard (forward fix `20261217001000`, Codex direction) implemented for review 2026-12-08 ET (§12); not merged, not on hosted.** *(History; superseded by the next sentence.)* **Isolation guard merged as #275 (`488222b`, 2026-12-09 03:36:34 UTC) without the pre-merge hosted push or readback §12.6 called for. Hosted state of `20261217001000` and production READY are not verified. Release readback prepared (§12.7).**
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
8. **Residual: a caller in `REPEATABLE READ` or `SERIALIZABLE`.** There, S1 reads the transaction's first snapshot, which can predate L1–L4. A hold placed and committed in between would be missed, and S3 (same snapshot) would not notice. Every application path calls the command through PostgREST in the default `READ COMMITTED`, where each statement reads after the locks before it. Not guarded in SQL; recorded for Codex and the finance review. **Superseded 2026-12-08 ET:** Codex directed a guard; it is the forward fix in §12.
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

## 11. Review packet: Codex money review and finance sign-off (2026-12-08 ET)

This section prepares both reviews. It is not either review, not a sign-off, not a ruling on B-1 or B-5, and not Phase 7 acceptance. Nothing hosted was read for it, no CI was rerun, and no code changed. GitHub and git facts below are fresh observations (2026-12-08 ET). Hosted facts are those in §10.1 and were not re-read.

### 11.1 The exact code to review

- **`main`:** `dd61ddb` (#273, records only, merged 2026-12-08 21:03:35 UTC), as Codex observed. #272 and #273 are merged. No PR is open.
- **#272:** base `c89485d`, head `18573a7`. Its three commits are `4323111` (implementation), `ad970ec` (handoff) and `18573a7` (retention, DEC-2026-085). The owner merged it as `8c28708` (2026-12-08 11:46:59 UTC).
- **No review is recorded on any head.** There is no GitHub review on #272, and no Codex review appears in any record. The range for review is therefore the PR's full range, `c89485d..18573a7`.
- **Merged code equals that range:**
  - `git diff 18573a7 8c28708` is empty: the trees are identical.
  - The first-parent diff of the merge (`8c28708^1..8c28708`) has the same stable patch-id as `c89485d..18573a7`: `a1390fa2…`.
- **Nothing since the merge touches it.**
  - #271 (`c59a61a`) changes only the vendor portal under `src/`, `tests/` and `docs/`.
  - #273 (`dd61ddb`) changes records only.
  - Neither touches `supabase/`, `scripts/` or `.github/`.
- **The code files under review** (blob prefixes are equal at `18573a7` and `dd61ddb`):

| File | Blob |
|---|---|
| `supabase/migrations/20261216001000_phase7_m1b_dispute_decision_money_context.sql` | `f9ea37d5a26e` |
| `supabase/tests/144_dispute_decision_money_context.sql` | `03e38c3c2d3b` |
| `scripts/m1b-dispute-context-concurrency.mjs` | `2d002395c486` |
| `supabase/tests/143_audit_communication_capture.sql` (one pin moved) | `fc462781875c` |
| `.github/workflows/ci.yml` (one backend step added after M1-A's script, before the clean reset) | `987a566066d4` |

- **Review command:** `git diff c89485d 8c28708 -- supabase/ scripts/ .github/`. The governance records in the same range are §1's "Records" row.
- **Hosted copy:** the §10.1 readback found `admin_decide_dispute` at the T-B8 hash `c6670054…` and the helper at `c1d9e851…`. These are the hashes SQL 144 pins for this migration.

### 11.2 CI on the merged code (read from GitHub, not rerun)

| Run | Commit | Event | Result | From the run log |
|---|---|---|---|---|
| 47980700234 | `18573a7` (PR head) | `pull_request` | success, 03:40–04:05 UTC | SQL 143 `ok`, SQL 144 `ok`; C-B1..C-B6 each `ok`, then "m1b-dispute-context concurrency: all cases passed"; both SQL passes `Files=137, Tests=10401` |
| 48053088344 | `8c28708` (merge) | `push` | success, 11:47–12:16 UTC | the same lines |
| 48160844064 | `dd61ddb` (`main`) | `push` | success, 21:03–21:31 UTC (attempt 1; `backend`, `lifecycle`, `application`, browser shards 1–3) | the same lines |

SQL 144 uses `no_plan()`. Its count, 73, is from the local run (§3); the CI log reports the file `ok`, not the count.

### 11.3 For Codex: what to review and rule on

**Ruling B-1: which decisions get context.**
- **Implemented as the plan recommends:** every admin decision gets a row (`vendor_contacted`, `escalated`, `resolved`); homeowner appeals get none.
- **Evidence:** T-B1 and T-B2 for each admin decision; T-B7 checks `admin_decide_dispute` is the only writer.
- **Effect, for Codex to weigh:** a homeowner appeal is not an admin decision, but it can move the copied blocker. An appeal whose ticket is missing or unresolved is one of its conditions (§1). Under B-1 that change gets no context row.
  - A later admin decision on the dispute records the blocker with the appeal in it: T-B2's appeal world, `resolved` with an earlier appeal ticket still open, records true/true.
  - The appeal's own transition is not recorded by M1-B.
  - Whether D-2 ("a dispute decision changes payout eligibility without naming the financial record") reaches appeals is the B-1 question.
- **No ruling recorded.**

**Ruling B-5: how strongly L4 locks the obligation.**
- **Implemented as the plan recommends:** `FOR SHARE`. It conflicts with every obligation writer that takes `FOR UPDATE` (§2), and nothing in the decision path upgrades it.
- **Evidence:**
  - T-B9 asserts that L4 is not `FOR UPDATE`;
  - C-B2, C-B3 and C-B4 observe the writer waiting at L4 (`Lock:transactionid`) in both orders;
  - the "L4 removed" mutation is caught by C-B2, T-B8 and T-B9 (§5).
- **No ruling recorded.**

**Deviations from the plan (§7):**
- items 1–3 are test-driver substitutions forced by current code: execute-review meets the recorder at L4, hold resolution is no longer a review operation, and payout preparation goes through `public.money_prepare_ach`;
- item 4 adds two drift pins;
- item 5 keeps the reads inline;
- item 6 is B-1 and B-5 as above;
- item 7 adds the static order check and a guarded replay call;
- item 8 is the isolation residual below;
- item 9 moves SQL 143's pin.

Correction for review: plan §4.2's "execute-review takes the request lock" holds only for some operations (§2, "Correction to plan §4.2").

**The `REPEATABLE READ` residual (§7.8): accept it, or require a fix.** *Answered 2026-12-08 ET: Codex required the guard (§12). The text below is kept as the packet was written.*
- **The risk:** under `REPEATABLE READ` or `SERIALIZABLE`, S1 and S3 read the transaction's first snapshot. A hold committed between that snapshot and L4 could be missed, and S3 would not notice.
- **Fresh check at `dd61ddb`:**
  - the only application caller is `src/app/admin/disputes/page.tsx:67`, a `supabase.rpc` call through PostgREST;
  - no file under `src/` or `supabase/functions/` sets an isolation level;
  - the other caller is the CI script `scripts/support-concurrency.mjs`.
- **Not checked:** hosted `default_transaction_isolation` for the PostgREST roles. That is a read-only hosted query; it can go in the read-only production check (§10 item 3) or current-release verification if Codex wants it.
- **Precedent, if Codex requires a guard:** the SLA detector and purge (`20261203001000`, `20261204001000`) and four O2 functions (`20261207001000`) already refuse any isolation other than READ COMMITTED with `55000`. Adding that guard to `admin_decide_dispute` would be a forward-fix migration and SQL 144 change, with its own review and a new finance sign-off head. None is proposed or authorized here.

**Lock order and concurrency evidence:**
- the §2 trace of 8 tables and their writers, pinned by T-B8 (the writer and lock-helper set `14|490aa31f…`);
- §4 (C-B1..C-B6), run in CI on both the PR head and the merge (§11.2);
- the order check T-B9.

**Participant-output equivalence:**
- **T-B6** compares M1-A's text (C0, md5 `dbc768aa…`) against the new text on equivalent worlds: `dispute_detail` (homeowner and provider), participant notifications, participant-readable job events, request participant fields, support ticket state and the return value. It runs all three decisions, with and without an obligation, and with a payout item.
- **T-B7 N-1..N-7:** no reader, grant, view, publication or foreign key exposes the table.
- **§5:** the "command returns the context" mutation fails all 9 comparisons.

**Unchanged money and matcher pins** (SQL 144 T-B8, and hosted §10.1):

| Pin | Value |
|---|---|
| `public.money_payable` | `93afc272a3e52fc285a0410f9a041fa0` (never called by the recorder) |
| Money fingerprint | `61\|eb3f9702d45f9f22e61f6a7da17349c4` |
| Matcher pin | `11\|4d495843117f4e713bd914acb55d589c` |
| `admin_resolve_dispute`, `private.dispute_record_decision` | `c5572fbd…`, `57fc2f71…` |
| Any `money_*` table | no write (T-B3 row counts before and after) |

**Out of this review's scope, recorded elsewhere:** M1-A's Codex review (#269); the M1 characterization review (#225); Q-1..Q-5; E-1 and E-3; the hosted apply mechanism (§10.1).

### 11.4 Finance sign-off checklist (for the reviewer the owner designates)

**Reviewer: not designated.**
- DEC-2026-084 says only that the finance review is not waived.
- DEC-2026-060 named two finance reviewers (Josh and the accountant) for the Phase 6 money-path repairs.
- DEC-2026-064's sole-owner exception covers CS-4, CS-3 and O-10 only.
- No record names M1-B's reviewer or says whether the review is one-person or two-person. Josh decides; this record does not assume either.
- *Designated 2026-12-09 ET (§12.8, OWNER-APPROVALS), verbatim: "Josh Coley and the bookkeeper are the designated M1-B finance reviewers." "This is designation only, not sign-off." There are two reviewers. Each one confirms F-1..F-9 or raises findings, separately, after Codex's full money review, and names the final reviewed commit. The text above is kept as written.*

**Covers:** `8c28708`, the same code as `18573a7` (§11.1). A later change to any §11.1 file, including a fix from Codex's review, needs a new sign-off on the new head. *The §12 guard is such a change: the sign-off covers the head that merges it.*

**Suggested order:** Codex money review → any finding fixed forward (new head) → finance sign-off on the final head → both recorded.

The reviewer confirms each line below in writing, or records a finding:

| # | Confirm | Where to look |
|---|---|---|
| F-1 | `copied_lifecycle_blocker_before/_after` records the copied dispute/completion condition of `public.money_payable`. It is **not** payout eligibility, a hold, a release, a journal entry or a payout decision | §1 "The copied blocker is not payout eligibility"; table and column comments in the migration; T-B5 equivalence |
| F-2 | The reference definitions: open hold = a hold with no resolution; pending refund authorization = no refund and no release (as `private.money_payable`); payout items = every ACH item on the obligation | §1 column table; T-B2; the "pending refunds ignore releases" and "payout items not read" mutations (§5) |
| F-3 | No money change: `public.money_payable`, the money fingerprint and the matcher pin are unchanged, no `money_*` table is written, and no payout rule changes | §11.3 pins; T-B3; T-B8; §10.1 hosted readback |
| F-4 | The lock order, and that the concurrency evidence covers snapshot publication, hold placement and release, refund authorization and payout preparation | §2; §4; §11.2 CI logs |
| F-5 | The `REPEATABLE READ` residual: accept it as recorded, or require a guard (§11.3). *Codex required the guard; confirm it as implemented (§12)* | §7.8; §11.3; §12 |
| F-6 | Retention: CFG-011 financial class, 7 years from `read_at`, kept at least as long as the decision row; no purge exists | §8; DEC-2026-085 |
| F-7 | What a row holds: IDs, two booleans, two fixed texts and a time. No amount, name, message text or bank data | §8 "What one row holds"; T-B7 |
| F-8 | The order: applied on hosted and merged before this review. The reviewer records whether that is acceptable after the fact; any finding is a forward fix | §10.1 "Order against §9" |
| F-9 | Coverage limit: D-2 is closed only for decisions made after the migration. Earlier decisions have no context row | §10 "Not done or decided" |

**How recorded:** the reviewer's statement goes verbatim into OWNER-APPROVALS and this record. It names the reviewer as Josh designates them, the head (`8c28708`), and each of F-1..F-9 as confirmed or a finding. Nothing is marked complete before that statement exists.

**State at this writing:** Codex money review not done; B-1 and B-5 not ruled; reviewer not designated; finance sign-off not done.

## 12. Isolation guard — forward fix `20261217001000` (2026-12-08 ET)

**Authority.** Josh's instruction of 2026-12-08 ET relayed Codex's direction, verbatim:

> admin_decide_dispute must refuse transactions whose isolation is not READ COMMITTED. The existing S1/S3 comparison does not establish freshness under REPEATABLE READ or SERIALIZABLE.

The same instruction: one forward migration, no edit to an applied migration; authorization checks, READ COMMITTED replay behavior, participant outputs, audit capture and all money rules preserved; no hosted action, merge, activation, payment, booking or scheduler change. This section is not the Codex money review, not the finance sign-off and not Phase 7 acceptance.

**Base.** `main` `7669d02` (#274 merged 2026-12-09 00:45:26 UTC; `main` CI 48198864924 in progress when checked; previous `main` run 48160844064 on `dd61ddb` succeeded). Branch `claude/phase7-m1b-isolation-guard`, worktree `../mm-m1b-isolation`. The main checkout's uncommitted edits (on `claude/phase7-o2-recipient-evidence`) were not touched.

### 12.1 What changed

| File | Change |
|---|---|
| `supabase/migrations/20261217001000_phase7_m1b_dispute_decision_isolation_guard.sql` | New. `public.admin_decide_dispute` restated with one check added. `20261216001000` is not edited |
| `supabase/tests/145_dispute_decision_isolation_guard.sql` | New, 48 checks (§12.2) |
| `scripts/m1b-dispute-context-concurrency.mjs` | Case C-B7 added (§12.3); CI step name mentions the guard |
| `supabase/tests/144_dispute_decision_money_context.sql` | T-B8 pin `c6670054…` → `1c34dbd5…`; T-B7 N-6 lists the two new error texts (M1-B's and the guard's) |
| `supabase/tests/143_audit_communication_capture.sql` | T-A12 pin of `admin_decide_dispute` → `1c34dbd5…` |
| Records | This section; §7.8, §11.3 and F-5 pointers; TRACEABILITY TRACE-162; follow-up register; handoff |

**The check**, after the authorization check (`42501`) and the request-key check (`22023`), before the first read of the dispute, L1, and the replay lookup:

```sql
  if current_setting('transaction_isolation') <> 'read committed' then
    raise exception 'Deciding a dispute requires READ COMMITTED isolation' using errcode = '55000';
  end if;
```

- **Everything else is the M1-B text byte for byte.** With the four guard lines (the comment and the check) removed, the live definition's md5 is M1-B's `c667005495e34c4f3069b7f6c6825a82` (SQL 145 G2). New hash `1c34dbd5d68f92c5b7a9696240dbb31c`; grants `{postgres=X/postgres,service_role=X/postgres,authenticated=X/postgres}` unchanged.
- **Same form as the precedent** in the SLA detector and purge (`20261203001000`, `20261204001000`) and the four O2 commands (`20261207001000`): `55000`, a fixed text, and the same order (authorization, arguments, isolation).
- **Replays outside READ COMMITTED are refused.** The guard precedes the replay lookup, so a replay in another isolation level gets `55000` and writes nothing. Under READ COMMITTED replays are unchanged.
- **READ UNCOMMITTED is refused too.** PostgreSQL runs it as READ COMMITTED, so it reads fresh (the demonstration below records the hold). It is refused because Codex's direction is "not READ COMMITTED" and the precedent refuses it. Codex may relax this.
- **Unchanged:** signature, return value, the other error codes and messages, M1-A's capture, the M1-B context row, participant-visible writes, `public.money_payable` (`93afc272…`), `admin_resolve_dispute`, `private.dispute_record_decision`, the copied blocker (`c1d9e851…`), the traced writer set (`14|490aa31f…`), matcher pin `11|4d495843…`, money fingerprint `61|eb3f9702…` (SQL 144 T-B8 and SQL 145 G3).
- **No application change.** `src/app/admin/disputes/page.tsx:67` calls the command through PostgREST and shows any error message as is. `database.types.ts` is unchanged (same signature).

### 12.2 SQL 145 (local, synthetic `example.invalid` users, rolled back): 48/48

A pgTAP file is one READ COMMITTED transaction and can't change its isolation level, so the refusals themselves are C-B7 (§12.3).
- **G0:** the file runs in READ COMMITTED.
- **G1:** M1-B's definition stored in the test, md5-checked (`c6670054…`), created as `pg_temp.m1b_admin_decide_dispute`.
- **G2:**
  - the hash and grants;
  - the guard lines appear exactly once;
  - without them the live text is M1-B's byte for byte;
  - the guard compares with `<> 'read committed'` and raises `55000` with a fixed text;
  - order: authorization → request key → guard → first read → L1 → replay lookup → replay return.
- **G3:** the copied blocker; `public.money_payable`, `admin_resolve_dispute`, `dispute_record_decision`; the 14 traced writers; the matcher pin; the money fingerprint. All unchanged.
- **G4: M1-B against the guarded definition under READ COMMITTED, on twin worlds:**
  - identical answers for a non-operator (`42501`), a missing key (`22023`), an unknown dispute (`22023`), a stale version (`40001`) and key reuse (`22023`), each writing nothing;
  - `vendor_contacted` and `resolved` give the same return value, context row and participant-visible state (notifications, job events, request, dispute, tickets);
  - their replays return `replayed: true` and write no decision, context, notification, event or capture;
  - with money records (an open and a released hold; pending, completed and released refund authorizations), the context names only the open hold and the pending authorization on both definitions, and no money table or obligation is written.

### 12.3 C-B7 in `scripts/m1b-dispute-context-concurrency.mjs` (local): all cases pass

Real sessions. Each case runs at REPEATABLE READ, SERIALIZABLE and READ UNCOMMITTED:
- **Stale snapshot:**
  1. The transaction takes its snapshot (`select 1`).
  2. A finance admin places a hold and commits.
  3. The decision is refused with `55000` "Deciding a dispute requires READ COMMITTED isolation".
  4. After rollback these are unchanged: decisions, context rows, notifications, job events, capture sessions, audit communications, support tickets, holds, refund authorizations, ACH items, and the dispute and request state. No decision row exists for the key.
  5. The same decision in READ COMMITTED then commits, and its context lists the hold.
- **Replays:** a READ COMMITTED replay returns `replayed: true`. At each other level the replay is refused. Nothing is written at any level.
- **Before any lock:** another session holds L1 (the request advisory lock). The refusal still returns at once with `lock_timeout` 3 s (no `55P03`), so it precedes L1.
- **Order:** at each level a homeowner gets `42501` and a missing key gets `22023`. Authorization and argument checks still come first.

The whole script (C-B1..C-B7) passed in 8 s locally. C-B1..C-B6 are unchanged and still pass on the guarded definition. `scripts/support-concurrency.mjs`, which also calls the command, passed too.

### 12.4 Mutations (local; each applied to the live definition, then `20261217001000` re-applied and `1c34dbd5…` rechecked)

| Mutation | Caught by |
|---|---|
| M-1 guard removed (the M1-B text) | C-B7: "repeatable read, snapshot older than a committed hold: refused with 55000 (got 00000)"; SQL 145 G2 (hash, guard once, order) |
| M-2 guard moved after L1 and the replay lookup | C-B7: "repeatable read replay: refused with 55000 (got 00000)"; SQL 145 G2 (hash, order) |
| M-3 READ UNCOMMITTED let through | C-B7: "read uncommitted … refused with 55000 (got 00000)"; SQL 145 G2 (hash, guard once, byte-identity) |

**The defect, shown on the unguarded M1-B text** (a throwaway copy of the script that reads the context inside the decision's transaction and then rolls back; not committed):

| Level | Decision | Its context | Committed open holds on the obligation |
|---|---|---|---|
| REPEATABLE READ | committed (`00000`) | `open_hold_ids={}` | 1 |
| SERIALIZABLE | committed (`00000`) | `open_hold_ids={}` | 1 |
| READ UNCOMMITTED | committed (`00000`) | the hold listed | 1 |

So under M1-B a REPEATABLE READ or SERIALIZABLE decision recorded a context missing a hold committed before it, and S3 did not notice. That is §7.8's residual, now refused.

### 12.5 Other local runs, and what was not run

- **Direct runs:** SQL 143 173/173, SQL 144 73/73, SQL 145 48/48, SQL 109 104/104, SQL 136 72/72.
- **SQL 008, 024, 103, 108 and 135 fail locally,** with the same test numbers on the guarded definition and on M1-B's restored text: 008 aborts (`Commercial checkout must be reconciled before changing source`); 024 #7; 103 #31; 108 #144; 135 #4. The failing values include other concurrency scripts' committed fixture IDs, which the local stack keeps (M1-A record §3; §6 above). They are not caused by the guard. The clean replay is exact-head CI.
- **Not run locally:**
  - the full SQL suite (CI runs it after a clean reset);
  - unit, build and browser tests (no application file changed).
- **Lint, secrets, whitespace:** ESLint on the script passed; `npm run scan:secrets` passed; `git diff --check` was clean.
- **Exact-head CI:** in the PR.

### 12.6 Hosted and open items

- **Hosted `default_transaction_isolation` is not checked** (no hosted read is authorized). Locally it is `read committed` (the Supabase default). No browser test submits a dispute decision: `admin-operations` and `admin-notifications` only open `/admin/disputes`.
  - If a hosted role defaulted to another level, every admin dispute decision would be refused with `55000` after the push.
  - A read-only check of the setting for the `authenticator` and `authenticated` roles belongs with the readback before the push.
- **Rollout, not authorized here.** With the owner's instruction (DEC-2026-037), before merge:
  1. readback: `admin_decide_dispute` at `c6670054…`, the M1-B pins, and the isolation setting above;
  2. dry run, which should list only `20261217001000`;
  3. push;
  4. readback: `1c34dbd5…` with grants unchanged, and every SQL 145 G3 pin unchanged.
- **Reviews.** The Codex money review and the finance sign-off (§9, §11) are not done. Both now cover the head that merges this guard; F-5 is to be confirmed against §12. B-1 and B-5 are not ruled. The finance reviewer is not designated. Q-1..Q-5 stay open.
- **Unchanged.** Phase 7 not accepted. O3b postponed. Sentry dormant. No hosted query or push, merge, deployment, payment, booking, scheduler or other activation.

### 12.7 Merge and release verification (2026-12-08 ET)

Observed on GitHub and in git on 2026-12-08 ET (2026-12-09 UTC). **Nothing hosted was read** (no Supabase query, dry run or push, and no Vercel read): no owner instruction authorizes a hosted action for #275. The DEC-2026-037 instructions recorded for #266, #269 and #272 ("Please run migration") covered those PRs only. No CI was rerun.

**Merge.**
- #275 was merged by the owner as `main` `488222bfeca3384dafeb4262ea4af9b8678b91a6` at 2026-12-09 03:36:34 UTC (22:36:34 ET). Parents: `7669d02` (`main`) and the PR head `3396677`. The merge tree equals the head's tree (`95cd3b52…`), so `main` holds exactly the reviewed code. Re-verified 2026-12-09 ET: `main` is still `488222b`. Vendor-portal PRs #276 (opened 03:47:33 UTC), #277 and #278 have opened since; this record does not touch them.
- **Exact-head CI** 48201859497 (`pull_request`, `3396677`): success, finished 01:33:57 UTC (details in the PR comment). Codex also verified this run.
- **`main` CI** 48222183765 (`push`, `488222b`, finished 04:03:23 UTC): **failure**, in one browser test. Re-read 2026-12-09 ET: still attempt 1, conclusion `failure`. **This run is not green.** It was not rerun; reruns are the owner's.
  - Passed: `backend`, `lifecycle`, `application`, `browser (2)` and `browser (3)`. The backend log has SQL 143, 144 and 145 `ok` in both passes (`Files=138, Tests=10449`, `Result: PASS`), all six C-B7 lines `ok`, and "m1b-dispute-context concurrency: all cases passed".
  - Failed: `browser (1)`, with 1 failed and 382 passed. The failing test is `tests/e2e/account-linking.spec.ts:172` ("releasing requires a reason and sends the read-back revision"). The error is `apiResponse.json: Response has been disposed`, at line 32, inside the test's own `page.route` handler for `vendor_account_link_overview`.
  - **Suspected teardown race (Codex read the log; not reproduced, not confirmed).**
    - Line 32 calls `response.json()` on the response that `route.fetch()` returned.
    - After the Release click, the component reads the overview back (`VendorAccountLinking.tsx`, `release` → `run(…, next => !next.linked)`), so the handler runs again.
    - The test ends once it has checked the outgoing `vendor_release_linked_account` request body. It does not wait for the readback or the UI that follows.
    - If the page closes while the handler is still between `route.fetch()` and `response.json()`, the response is disposed and the handler throws.
  - **Not done here:** no suppression of the error, no weakened assertion, and no test change. Any repair (for example, waiting for the readback's resulting UI before the test ends) belongs in a separate PR.
  - Why it is not attributed to the guard: #275 changed no application or test file (§12.1). The identical tree passed every browser shard in exact-head CI 48201859497. The five preceding `main` runs (`7669d02`, `dd61ddb`, `c59a61a`, `8c28708`, `c89485d`) succeeded.

**Reviews: three separate items, only the first done.**
- **Codex's isolation-guard review** (a conversation review relayed by Josh, not a GitHub review): the source review of the guard found no blocking issue. Its scope is the guard (`20261217001000`, SQL 145, C-B7) only. The PR has no GitHub review.
- **The full M1-B money review by Codex** (§11.3, covering `8c28708` and the guard, both in `488222b`): **not done.** Codex stated that the guard review does not complete it. B-1 and B-5 are not ruled.
- **The finance sign-off** (§9, §11.4): **not done.** No finance reviewer is designated.

**Order deviation.** §12.6 placed the hosted push before the merge (DEC-2026-037), with a readback of `admin_decide_dispute` and of hosted `default_transaction_isolation`. Claude ran none of these. No owner instruction for them is recorded. So whether hosted has `20261217001000` is **not established**.
- A "Supabase Preview" check ran on the merge commit (03:37:02–03:37:11 UTC, success), linking to the production project's dashboard. This is the third time the check has lined up with a merge after which a migration was found applied (#228 and #272, §10.1; register). It records no migration output, and **this record does not claim that merging applied the migration.**
- The PR's own Supabase comment concerns a separate preview-branch project. It is not production.

**Deployment (GitHub's record, not observed on Vercel).**
- GitHub deployment `8398892799`: environment `Production`, created 03:37:06 UTC by `vercel[bot]` for `488222b`. Status `success`, "Deployment has completed". Deployment URL `mercurius-marketplace-next-gzo7a60k1-mercurius-projects.vercel.app`.
- The `Vercel` commit status went from pending (03:36:37) to success (03:37:06).
- That is not an observed READY state, and it does not show which deployment is serving. **Not verified.**

**What a wrong hosted isolation default would do.** The release depends on what PostgREST runs the admin RPC under.
- PostgREST's documentation ("Transactions → Isolation Level", stable and v12, read 2026-12-08) says every transaction uses READ COMMITTED unless `default_transaction_isolation` is changed for an impersonated role or a function.
- PostgreSQL applies the connection role's (`authenticator`) settings and the database's settings. PostgREST then applies the impersonated role's (`authenticated`) settings per transaction, plus any hoisted function-level setting.
- So the configuration that feeds the effective level for `/admin/disputes` has three sources: the server default; any role, database or role-and-database entry (for `authenticator`, `authenticated` or any other role); and function-level settings, `admin_decide_dispute`'s included.
- Any entry other than `read committed`, or any function-level entry, would make every admin dispute decision fail with `55000` once the guard is live.
- Locally (`phase5-isolated`) there is no such entry, and the server default is `read committed`.

**Four things V-3 keeps apart.** The script reports the first three. **None of them, and no "no override" result, is proof of the fourth.**

| | What | Where it is read | What it shows |
|---|---|---|---|
| a | Server default | Script row H3a: `pg_settings` `boot_val`, `reset_val`, `source` | The value a session starts with when nothing overrides it. `reset_val` is for the CLI's own session and role. |
| b | Database and role overrides | Script row H3b: every `pg_db_role_setting` entry for `default_transaction_isolation`, any role and any database. Only that setting is extracted. | Whether any role, database, or role-and-database pair overrides the default. |
| c | Function configuration | Script row H3c (any function, any schema), and H2's `admin_decide_dispute` settings row | Whether any function carries a level that PostgREST would hoist. |
| d | **Effective PostgREST request isolation** | **Not read by the script.** The CLI connects to Postgres directly, not through PostgREST. | What a real `/rest/v1/rpc/admin_decide_dispute` transaction runs under. That also depends on PostgREST's version, its configuration and how it opens the transaction. Rows a–c do not show any of those. |

- **No test has exercised (d), here or on hosted.** C-B7 (§12.3) uses direct `pg` sessions. No browser test submits a dispute decision (§12.6). So the claim "every application path calls the command in READ COMMITTED" (§7.8) rests on the PostgREST documentation and the configuration rows, not on an observed request.
- **V-3b, proposed for Codex's ruling; not run, and not authorized.** It is a read-only probe of (d) through production PostgREST.
  - Signed in as an operator, call `admin_decide_dispute` once through PostgREST. Pass a freshly generated random `_dispute_id` that matches no dispute, a fresh `_request_key`, and any valid values for the other arguments.
  - The function checks authorization, then the request key, then isolation (the guard), and only then looks the dispute up. It reaches no lock or write before that lookup.
  - Read the result like this:
    - `22023` "Dispute not found": the guard passed, so the request ran in READ COMMITTED.
    - `55000`: the request did not run in READ COMMITTED. Stop, and raise it before anything else.
    - `42501`: the caller is not an operator, so the probe shows nothing about isolation.
  - The call writes no row. The raised error rolls PostgREST's transaction back, and Supabase's API logs record the request.
  - It is still a call into a money-adjacent admin command on production. It needs the owner's explicit authorization, and Codex's ruling on whether (d) needs observing at all.
  - **Alternatives for Codex:**
    1. Accept (a)–(c) plus the PostgREST documentation as sufficient, stated as such.
    2. Run the same probe first against the local stack's PostgREST. That shows how local PostgREST opens transactions, but not hosted.
    3. Wait for the first real decision after release, which would surface a `55000` to the operator.

**Release verification, read-only, each step needing the owner's authorization.** Run from the repository root at `488222b` or later. **Stop at the first difference and report it.**

1. **V-1 Hosted migration state, V-2 the `admin_decide_dispute` definition and grants, V-3a–c the isolation configuration, V-4 the pins.** All four are in one SELECT-only statement, which reads no table rows and no whole settings arrays. V-3d, effective PostgREST request isolation, is **not** in it (V-3b above):

   ```
   npx supabase db query --linked -f scripts/m1b-isolation-guard-readback.sql
   ```

   Each row is `(step, check, observed, expected)`. Expected values:

   | Step | Check | Expected |
   |---|---|---|
   | H1 | `20261216001000` recorded / `20261217001000` recorded | `1` / `1` |
   | H1 | `20261217001000` name; latest; count | `phase7_m1b_dispute_decision_isolation_guard`; `20261217001000`; `253` (§10.1's 252 plus this one) |
   | H2 | md5 \| grants | `1c34dbd5d68f92c5b7a9696240dbb31c\|{postgres=X/postgres,service_role=X/postgres,authenticated=X/postgres}` |
   | H2 | guard lines present; text without them | `1`; `c667005495e34c4f3069b7f6c6825a82` (M1-B, byte for byte) |
   | H2 | function-level settings | `search_path=""` |
   | H3a | server default (boot \| reset for this CLI session \| source) | `read committed\|read committed\|default` |
   | H3b | database/role overrides: `default_transaction_isolation` entries, any role or database | `none` |
   | H3c | function configuration: `default_transaction_isolation` entries, any schema | `none` |
   | H3 | `authenticator` can log in and is a member of `authenticated` (the role pair rows b–c concern) | `true\|true` |
   | H4 | copied blocker; `public.money_payable`; `admin_resolve_dispute`; `dispute_record_decision` | `c1d9e851…`; `93afc272…`; `c5572fbd…`; `57fc2f71…` |
   | H4 | traced writers; matcher pin; money fingerprint | `14\|490aa31f…`; `11\|4d495843…`; `61\|eb3f9702…` |

   - **H3a's reset value depends on the reading session.** It is read in the CLI's own session. H3b and H3c are what the script can show for `authenticator`, `authenticated` and the database, whatever the reading role.
   - **`none` in H3b and H3c means "no override found", not "PostgREST requests run in READ COMMITTED".** For the latter, see (d) and V-3b above.
   - **What the output can contain:** step labels, counts, md5 hashes, the migration name of `20261217001000`, the latest migration version, the `admin_decide_dispute` grant list (role names) and its function-level settings (`search_path=""`, from the reviewed migration). When an isolation override exists, it also shows `role@database=level` or `function=level`. It reads no table row other than `supabase_migrations.schema_migrations` metadata, and no account, email, secret or whole settings array.
   - **Tested locally** on `phase5-isolated`: H2–H4 equal the expected values. H1 differs, because that stack applies migrations without recording them. The statement also passes inside a `READ ONLY` transaction. With the guard removed (rolled back), H2 reads `c6670054…` and a guard count of `0`. The definition read `1c34dbd5…` again afterwards.

2. **If H1 shows `20261217001000` recorded and H2–H4 match:** the migration is on hosted. **Do not push it again, and do not propose a push.** An already-recorded migration is never reapplied. Record the readback, then go to V-5.

3. **If H1 shows `20261217001000` absent** (and H2 shows `c6670054…` with no guard): report it; do not push. Production would then run `488222b`'s code against the unguarded M1-B function. That is the same behaviour as before the guard, with §7.8's residual, and has no application dependency (§12.1: same signature, no application change). The fix forward is the owner's instruction under DEC-2026-037, then:
   1. this readback again, before the push;
   2. `supabase db push --linked --dry-run`, which must list only `20261217001000`. If it lists nothing ("up to date") or anything else, stop: the migration state changed after the readback;
   3. `supabase db push --linked`;
   4. this readback again, after the push: every row as in the table.

   If H3a shows a level other than `read committed`, or H3b or H3c shows any entry, raise it before any push. The guard would refuse every decision.

4. **If H1 shows the migration recorded but H2 or H4 differs:** stop. Something changed hosted outside the reviewed migrations.

5. **V-5 Production deployment commit and READY** (Vercel, read-only; run from the scratchpad, not the repository):
   - `npx -y vercel@latest inspect mercurius-marketplace-next-gzo7a60k1-mercurius-projects.vercel.app --scope mercurius-projects --json`. Expected: `readyState` `READY`, `target` `production`, and `meta.githubCommitSha` `488222bfeca3384dafeb4262ea4af9b8678b91a6`. The Vercel connector's `get_deployment` reads the same fields.
   - `npx -y vercel@latest inspect www.mercuriusmarketplace.com --scope mercurius-projects --json`. Expected: the same deployment id, so this is the deployment serving.
   - If a later `main` merge has deployed since, the serving deployment is that one. Then confirm that its commit contains `488222b` (`git merge-base --is-ancestor 488222b <sha>`).
   - On a failed or stuck state, roll back with `vercel promote <previous dpl_id>` and fix forward. That works whichever way H1 reads, because the guard needs no application change.

**No new review packet or plan.** §11's packet and F-1..F-9 checklist stand, with F-5 to be confirmed against §12.

**Still open after this section:**
- the full Codex money review of M1-B on the merged code (`488222b` contains both `8c28708` and the guard);
- Codex's rulings on B-1 and B-5;
- the owner designating a finance reviewer, and that reviewer's sign-off;
- V-1..V-5 above, each on the owner's authorization;
- Codex's ruling on V-3b (whether effective PostgREST isolation must be observed, and how);
- `main` CI 48222183765 stays a failure. The suspected teardown race in `account-linking.spec.ts` needs a separate test PR; it is not repaired here;
- Q-1..Q-5.

Phase 7 is not accepted. O3b stays postponed and Sentry dormant. Nothing was activated, and no payment, booking, scheduler or email change was made.

### 12.8 Release verification results, and the finance reviewers (2026-12-09 ET)

**Authority.** Josh, 2026-12-09 ET, verbatim in OWNER-APPROVALS. It authorized only (1) running `scripts/m1b-isolation-guard-readback.sql` against the linked production database, after confirming the script, and (2) a read-only Vercel inspection of the current Production deployment and of the deployment serving `www.mercuriusmarketplace.com`. No migration push, production RPC probe (V-3b), redeploy, rollback, merge, test alert, SLA scan, webhook check, email, scheduler, payment or booking activation was authorized. No CI rerun was authorized. Claude did none of these.

**Finance reviewers designated**, verbatim:

> Josh Coley and the bookkeeper are the designated M1-B finance reviewers.

> This is designation only, not sign-off.

After Codex's full money review, Josh and the bookkeeper each confirm F-1..F-9 (§11.4) or raise findings, and each names the final reviewed commit. Each statement is recorded separately and verbatim, here and in OWNER-APPROVALS. **Neither sign-off exists**, and neither is inferred.

**Base.** `main` `7e39b4a` (#279 merged by the owner 2026-12-09 20:19:43 UTC). Branch `claude/phase7-m1b-release-verification`, worktree `../mm-m1b-verify`. The main checkout's uncommitted edits (on `claude/phase7-o2-recipient-evidence`) and open PR #280 (vendor portal) were not touched.
- Since `488222b`, `main` has merged only #276, #278 (vendor portal) and #279 (records and the readback script). `git diff --stat 488222b 7e39b4a -- supabase/ scripts/ .github/` lists only `scripts/m1b-isolation-guard-readback.sql`. No `supabase/` file changed since the guard head: `git diff 3396677 7e39b4a -- supabase/` is empty.

**CI on `main`** (read from GitHub; nothing rerun):

| Run | Commit | Result |
|---|---|---|
| 48396382656 | `7e39b4a` (#279, current `main`) | **success**, attempt 1, 20:19–20:46 UTC. All six jobs passed: `backend`, `lifecycle`, `application`, `browser (1)`–`(3)`. The backend log has SQL 145 `ok` in both passes (`Files=138, Tests=10449`, `Result: PASS`), C-B7 `ok` and "m1b-dispute-context concurrency: all cases passed" |
| 48365120888 | `1a75812` (#278) | **failure**, attempt 1. Only `browser (2)` failed: 1 failed, 437 passed. The failure was `tests/e2e/owner-emails.spec.ts:468` ("7.2C-2: mixed kinds show exact totals and per-kind counts; filters reset paging"): it expected `p_kind` `contact_submission` and received `renewal_document`. Not diagnosed, not rerun, not green. #278 is vendor-portal work, outside M1-B |
| 48332786141 | `191cd86` (#276) | success |
| 48222183765 | `488222b` (#275) | **failure** in `browser (1)` (§12.7), still attempt 1. Not rerun, not green |

#### Script check before running

- The script's git blob is `e275b0e2…`. It is unchanged since its reviewed commit `60beae0` (#279): `git diff 60beae0 HEAD` on the file is empty.
- It is one `WITH … SELECT` statement, with no DDL, DML, `SET` or function call that writes. It reads catalog definitions only as md5 hashes, `supabase_migrations.schema_migrations` version and name, `admin_decide_dispute`'s grant list and function settings, and only the `default_transaction_isolation` entries from role, database and function settings. It reads no application row, account, email, secret or whole settings array.
- The linked project ref is `vugqqyemuptlvcieihww`, the production project. CLI `supabase` 2.111.0.

#### V-1..V-4 readback (production, 2026-12-09 21:51:50–21:51:56 UTC)

`npx supabase db query --linked -f scripts/m1b-isolation-guard-readback.sql -o json`, run once. **20 rows. Every observed value equals its expected value.**

| Step | Check | Observed (= expected) |
|---|---|---|
| H1 | `20261216001000` recorded / `20261217001000` recorded | `1` / `1` |
| H1 | `20261217001000` name; latest; count | `phase7_m1b_dispute_decision_isolation_guard`; `20261217001000`; `253` |
| H2 | md5 \| grants | `1c34dbd5d68f92c5b7a9696240dbb31c\|{postgres=X/postgres,service_role=X/postgres,authenticated=X/postgres}` |
| H2 | guard lines present; text without them | `1`; `c667005495e34c4f3069b7f6c6825a82` (M1-B, byte for byte) |
| H2 | function-level settings | `search_path=""` |
| H3a | server default (boot \| reset for this CLI session \| source) | `read committed\|read committed\|default` |
| H3b | database/role `default_transaction_isolation` overrides | `none` |
| H3c | function `default_transaction_isolation` configuration | `none` |
| H3 | `authenticator` can log in \| is a member of `authenticated` | `true\|true` |
| H4 | copied blocker; `public.money_payable`; `admin_resolve_dispute`; `dispute_record_decision` | `c1d9e85184a991ed86519a7b763a844b`; `93afc272a3e52fc285a0410f9a041fa0`; `c5572fbd1c5ffae7bb79cfbd23b36011`; `57fc2f7146dd3434090878add8ee90f3` |
| H4 | traced writers; matcher pin; money fingerprint | `14\|490aa31fad597db3a6ccdd0d6e37b55e`; `11\|4d495843117f4e713bd914acb55d589c`; `61\|eb3f9702d45f9f22e61f6a7da17349c4` |

- **V-1: migration `20261217001000` is recorded on production.** Following §12.7 step 2, Claude did not push it again and does not propose a push. No dry run was run. **How and when it reached production is still not established.** §12.7 records the "Supabase Preview" check on the merge commit. This readback shows only that the migration is recorded, not who applied it or when.
- **V-2:** `admin_decide_dispute` matches the reviewed guard: hash, grants, one guard block, and M1-B's text byte for byte without it.
- **V-3 (configuration only):** the server default is `read committed`. No role, database or role-and-database override exists, and no function carries an isolation setting. That covers (a)–(c) of §12.7's table. **Effective PostgREST request isolation, (d), was not observed.** "None" means no override was found. It does not mean a PostgREST request was seen running in READ COMMITTED. V-3b (the probe RPC) was not run, because it is not authorized. Codex's ruling on whether (d) must be observed, and how, is still outstanding.
- **V-4:** the copied blocker, `public.money_payable`, both dispute functions, the 14 traced writers, the matcher pin and the money fingerprint are all unchanged.

#### V-5 Production deployment (Vercel, read-only, through the Vercel connector, 2026-12-09 ET)

- **Serving `www.mercuriusmarketplace.com`:** the alias resolves to deployment `dpl_3M54rLwfH6YaM1ttGPF22X6p1CWd` (`mercurius-marketplace-next-c4j1801p7-mercurius-projects.vercel.app`). The alias was last updated at 20:20:25 UTC.
- **That deployment:** `readyState` `READY`, `target` `production`, source `git`, `githubCommitRef` `main`, `githubCommitSha` `7e39b4a78a1f899a32f60741ccbf003dbf3abaeb`. Created 20:19:46 UTC, ready 20:20:25 UTC, region `iad1`. Its aliases include `www.mercuriusmarketplace.com` and `mercuriusmarketplace.com`. `aliasError` is null.
- **The current Production deployment** is the same one: it is the newest production deployment in the project list, READY.
- **It contains the reviewed guard.** `488222b` and `3396677` are ancestors of `7e39b4a`. At `3396677` and `7e39b4a` the blobs are equal for `20261217001000` (`f32f637a5449`), SQL 145 (`1d556d23830a`), `20261216001000` (`f9ea37d5a26e`) and `src/app/admin/disputes/page.tsx` (`613861c94a31`). The guard needs no application change (§12.1), so the database readback above is what makes it live.
- **The `488222b` deployment** that GitHub recorded (§12.7, `…gzo7a60k1…` = `dpl_3vq3XTJ7eNNtvXHzY9rJuZmfCvqz`) is READY, production, created 03:36:36 UTC. It is no longer serving, and §12.7's "READY not observed" is now answered. The production deployments for `191cd86` and `1a75812` that came between are also READY.
- Production was not required to stay on `488222b`. No redeploy, promote or rollback was run.

**Mismatches: none.** Every V-1..V-5 expected value holds. **Still unverified:** effective PostgREST request isolation (V-3d), and the mechanism that applied `20261217001000`.

**Still open after this section:**
- Codex's full M1-B money review (§11.3, covering `8c28708` and the guard; the M1-B code at `7e39b4a` is unchanged from `488222b`). Codex's guard-only review does not clear it;
- Codex's rulings on B-1 and B-5;
- Codex's ruling on V-3b / (d);
- after Codex's full review, separate verbatim F-1..F-9 statements from Josh and from the bookkeeper, each naming the final reviewed commit. Neither exists;
- `main` CI 48222183765 (`488222b`) and 48365120888 (`1a75812`) remain failures. `account-linking.spec.ts` needs a separate test PR; the `owner-emails.spec.ts:468` failure has not been examined;
- Q-1..Q-5.

The order deviations stand as recorded in §10.1, §12.7 and §11.4 F-8: applied on hosted and merged before the money review, and the guard reached hosted with no pre-merge readback.

Phase 7 is not accepted. O3b stays postponed and Sentry dormant. Nothing was activated, and no payment, booking, scheduler, email, alert or webhook change was made.

## 13. Codex full money review disposition (2026-12-11 ET)

**Source.** Codex's source review in the [Phase 7 closeout handoff](PHASE-7-FINAL-CLOSEOUT-HANDOFF.md) §3.2 (PR #286, head `5ad170a`). It is recorded here as Codex's technical disposition. It is not a GitHub approval, an owner policy approval, a finance sign-off, a fresh local test run or a new hosted verification.

**Scope reviewed at `1c44709`:**
- migrations `20261216001000` and `20261217001000`;
- the private context table and helper;
- the restated `admin_decide_dispute`;
- SQL 144 and SQL 145;
- `scripts/m1b-dispute-context-concurrency.mjs`;
- the relevant money and dispute lock paths and the unchanged definition pins.

**Result: no blocking finding.** Each item, as §3.2 states it:

| Item | Disposition |
|---|---|
| B-1 | **Accepted.** Context is recorded for admin decisions through `admin_decide_dispute`, not for homeowner appeals. Appeals are not covered financial-context transitions; that coverage limit is kept and goes into the remaining audit disposition. A later admin decision includes the then-current appeal blocker |
| B-5 | **Accepted.** An obligation `FOR SHARE` suits this read-only capture. The inspected obligation writers take a conflicting update lock; lifecycle paths serialize on the request before the obligation; both forced orders and races are tested. A change to those writers requires revisiting the trace |
| Isolation guard (`20261217001000`) | **Accepted.** Authorization and request-key errors keep precedence. Every isolation level other than READ COMMITTED, READ UNCOMMITTED included, is refused before dispute reads, locks or replay |
| Context semantics | **Accepted.** The before/after booleans copy only the lifecycle dispute/completion blocker. They are not payout eligibility, a financial authorization, a release, a journal entry or a payout |
| Lock-trace correction | **Accepted.** Refund authorization and release may meet the recorder at the obligation lock rather than the request advisory lock the plan asserted. That documented deviation needs no further implementation |
| Privacy and atomicity | No participant reader or API-role grant; private helper; no additional financial detail returned; written with the decision and rolled back with it; replay unchanged under READ COMMITTED |
| Money behavior | Context only. No payout or refund rule is authorized or changed. Unchanged money and matcher fingerprints remain required evidence, not a waiver of finance review |

**V-3 ruling.** The recorded server, role, database and function configuration plus the explicit guard are sufficient configuration evidence for this release. No further production RPC probe (V-3b) is required to close Phase 7. Effective PostgREST isolation has not been directly observed, and that limit stays. The first controlled dispute-decision scenario before financial activation must exercise the real app/RPC path. A `55000` refusal there is a stop condition, not a reason to relax the guard.

**What it does not clear:** M1-A, the historical review backlog (register item 1), audit Q-1..Q-5, earlier missing evidence, or the finance review.

**Still open:**
- Josh's and the bookkeeper's separate verbatim F-1..F-9 statements, each naming the reviewed commit (§11.4, §12.8). Neither exists.
- Under DEC-2026-086 (Phase 7 delivery milestone closed with exceptions), they are a hard blocker before booking or payment activation. Any finding is fixed forward and re-reviewed.
