# Phase 7 M1 — audit-gap repair plan for D-1 and D-2 (TRACE-162, closeout checklist item 6)

**Status:** **PLAN FOR CODEX RE-REVIEW, revision 2.** Documentation only. It repairs nothing, approves nothing and decides no policy. Not Phase 7 acceptance.
- **Revision 1** (`1f5a8e4`) received a Codex conversation review relayed by Josh on 2026-12-07 ET.
- **Revision 2** answers its three blockers and two corrections (§6.0, §9). Revision 1's text stays in git history at `1f5a8e4`.

**Base:** `main` `273d372` (#266, M2, merged by the owner 2026-12-07 16:00:05 UTC). Branch `claude/phase7-m1-audit-repair-plan`, PR #267.
- No application or database change, migration, hosted query or push.
- No CI rerun, merge, deployment, email, scheduler, booking or payment activation.
- Sentry reporting stays dormant; O3b stays postponed. M2 is not repeated here.

**Date:** 2026-12-07 (America/New_York).
**Governs:** MPS §9 ("Each admin override should record actor, timestamp, reason code, free-text detail, before/after values, affected user communication, and related financial event"); MPS §6.5 (manual financial changes: reason, immutable audit record, restricted role); MPS §10 (messages "auditable"); AGENTS approved configuration ("disputes held"); CFG-011 (retention). Requirement IDs: TV-4, X-6, M1 D-1 and D-2.
**Read:** [AGENTS.md](../AGENTS.md); [M1 record](PHASE-7-AUDIT-COMPLETENESS-M1.md) and [SQL 136](../supabase/tests/136_admin_audit_completeness.sql); [follow-up register](PHASE-7-FOLLOW-UP-REGISTER.md) item 6 and card K-8; [OWNER-APPROVALS](OWNER-APPROVALS.md) through DEC-2026-081 (none decides K-8, Q-1..Q-6, D-1 or D-2); [C2b](PHASE-7-HOMEOWNER-NOTICES-C2B.md), [K-2](PHASE-7-VENDOR-PRICING-NOTICES-K2.md) and [M2](PHASE-7-MATCHING-MEASUREMENT-M2.md) records for what changed after M1.

## 0. Summary

D-1 and D-2 become two packages that are reviewed and shipped separately.

**M1-A, audit communications (D-1, no money logic).** One additive migration with:
- three private, append-only tables: open captures, captured messages and closed captures;
- four private helpers with fixed signatures (§3.2);
- an `AFTER INSERT` trigger on `public.notifications`;
- a deferred **constraint trigger** that makes the transaction fail if any opened capture is not closed, including a capture with no messages;
- eight command restatements.

Authorization comes from private transaction state, not from the custom setting. A message attributed to an unknown, closed or other transaction's capture is refused. Each command declares how many messages it expects, and that count is checked at close and again at commit. Nesting, caught exceptions, rollback and later commands in the same transaction each have defined behavior and tests.

**M1-B, dispute decision financial context (D-2, money-sensitive).** One additive migration with:
- one private, append-only table;
- one private read-only helper;
- a restatement of `admin_decide_dispute`.

It takes locks in a fixed order, matching the existing lifecycle and money paths. It reads a fixed snapshot of the job's obligation, open holds, pending refund authorizations and payout items. It also records **copied lifecycle dispute/completion blocker** values from before and after the decision. That boolean is a copy of one condition in `public.money_payable`. It is not payout eligibility. M1-B changes no payout rule, creates no money record and calls no money function that writes.

Both packages prove "no new participant-visible information" the same way: the old and new definitions run the same decision on equivalent fixtures, and their participant-visible outputs are compared (§3.12, §4.6).

Section 6 records the conversation review as relayed. Section 7 keeps Q-1..Q-5 and K-8 unapproved and adds **Q-6, the retention class of the new records**, as an explicit owner decision.

## 1. Reconciliation with current `main` (unchanged from revision 1 except where noted)

### 1.1 What was observed, and how

| Source | Observation (2026-12-07 ET) | Kind |
|---|---|---|
| GitHub | `main` `273d372` = #266 merge (head `ae5851c`), merged by the owner 16:00:05 UTC. No open PRs other than this one | Fresh |
| GitHub Actions on `273d372` (push) | CI 47860936769 success (16:00:08–16:29:35 UTC): `backend`, `lifecycle`, `application`, `browser (1)`, `(2)`, `(3)`. The backend log shows SQL 136 `ok` in both passes, `Files=135, Tests=10155, Result: PASS`. Analytics privacy 47860936990 and Error reporting privacy 47860936601 success. Check runs `Supabase Preview` success. Vercel status "Deployment has completed" 16:00:37 UTC (Production READY not read) | Fresh |
| GitHub Actions on `ae5851c` (#266 head) | CI 47854869863 (`pull_request`) success; Analytics privacy 47854869617 and Error reporting privacy 47854869661 success; push CI 47854854963 cancelled (concurrency group) | Fresh |
| GitHub Actions, previous `main` | CI 47853188141 on `7ee1ceb` (#264) **failure**: `browser (2)` failed, the other jobs passed. Not investigated and not rerun. The next `main` run (above) passed | Fresh |
| Local `phase5-isolated` stack | 250 migrations, latest `20261214001000`, the same set as `main`. It is not a clean replay of `273d372`. The function hashes below equal the pins in SQL 140 and SQL 141, and the money fingerprint equals `61\|eb3f9702…`. Revision 2's lock and trigger tracing (§3.4, §4.2) was read from it | Fresh, local only |
| Hosted | Not read. The only hosted facts here are recorded ones: the M2 push and readback 2026-12-07 15:29 UTC ([M2 record](PHASE-7-MATCHING-MEASUREMENT-M2.md) §5.1) | Recorded |

### 1.2 M1's findings against current code

Eight migrations landed after M1's 242-migration base: `20261207001000` (O2), `…08` (C2a), `…09` (vendor recipient correction), `…10` (invitation cutoff), `…11` and `…12` (C2b), `…13` (K-2) and `…14` (M2). SQL 136 is unchanged since #225 and still passes on `main`.

| Path | Command (current definition) | Message written by | Changed since M1 | D-1 still holds |
|---|---|---|---|---|
| P-01 | `admin_transition_job_status_expected` (`20261119001000`, md5 `e267de2d…`) | `private.transition_job_status` → `notify_user`, **before** the audit row is inserted | No | Yes |
| P-03 | `create_job_offer` (md5 `f899c8d5…`; `admin_assign_contractor` only delegates to it). The admin page calls `create_job_offer` (`src/app/admin/requests/page.tsx`) | `private.create_job_offer_internal`, a direct insert. That function is in the money fingerprint and the M2 matcher pin | No | Yes |
| P-04 | `record_job_operation` (`20261212001000`, `eb77ad30…`) | `notify_user` per recipient | Copy only (C2b) | Yes |
| P-05 | `admin_record_waiver_adjustment` (`20261211001000`, `8bd20a56…`) | `notify_user` | Copy only (C2b) | Yes |
| P-07 | `admin_decide_dispute` (`36185343…`) → `admin_resolve_dispute` (`c5572fbd…`, not client-callable) | `notify_user` in `admin_resolve_dispute`. A resolution is now titled "Dispute resolved" (DEC-2026-076 row 9) | Copy and title only (C2b) | Yes |
| P-08 | `moderate_job_review` (`20261211001000`, `10e643ee…`) | `notify_user` | Copy only (C2b) | Yes |
| P-13 | `admin_suspend_package` (`20261213001000`, `0fd6b661…`) | Direct insert, only if the vendor has a user | Vendor body only (K-2) | Yes |
| P-23 | `admin_propose_replacement` (`20261102001000`, `2ba42d0f…`) | `notify_user` | No | Yes |

**D-2 still holds.** `public.money_payable` (`93afc272…`) refuses payout while `service_requests.disputed` is set, while the job's status is outside the completed set, while any dispute on the job is not `resolved`, or while an appeal ticket is open. `admin_decide_dispute` → `admin_resolve_dispute` moves a dispute to `resolved`, clears `disputed` and resolves the tickets. `dispute_decisions` still names no obligation, hold or money event.

### 1.3 Facts that shape the repair

- **F-1. Callers cannot learn a message's ID.** `notify_user` returns `void`. Five functions insert directly: `create_job_offer_internal` (fingerprinted), `admin_suspend_package`, `admin_send_package_draft`, `admin_send_promotion_for_vendor_approval` and `private.record_matching_run` (M2).
- **F-2. A key stored on the message would not be audit evidence.** `authenticated` holds table-level `INSERT`, `UPDATE` and `DELETE` on `public.notifications`. RLS lets a recipient update every column of their own rows and delete them, and lets an admin insert rows directly. This overlaps PD-10 and is not repaired here.
- **F-3. The order of writes varies.** P-01 writes the message before its audit row; P-03 writes the offer and message before its `job_events` row.
- **F-4. Which money check reads which dispute.** The homeowner-dispute and completion payout condition is in `public.money_payable`, outside the promotion-money fingerprint. `private.money_payable`, inside the fingerprint, checks `money_obligations.dispute_open`, which is the payment-provider dispute flag. Each request has at most one obligation (`money_obligations_service_request_id_key`). `public.money_payable` evaluates the request returned by `private.money_completion_source`, which is the obligation's `service_request_id`, the same job as the dispute.
- **F-5. Participants read `dispute_decisions`** through `dispute_detail`.
- **F-6. The decision row is written too early to show the result.** It is written during `admin_resolve_dispute`'s `UPDATE`, before the request and tickets change.
- **F-7. A new correction path appeared after M1 (for R-1):** `vendor_correct_recipient` (DEC-2026-075, `20261209001000`). From the source only, it records:
  - actor, timestamp, reason and before/after: Present;
  - reason code: Absent;
  - in-app message: none sent;
  - financial event: N/A.
- **F-8. Relevant to Q-3:** `private.matching_runs` records automatic runs only. An override writes none.
- **F-9. New in revision 2: no existing pattern.** The schema has no deferrable foreign key and no constraint trigger. M1-A's commit-time check would be the first.
- **F-10. New in revision 2: no trigger sends messages for these tables.** The only trigger that writes notifications is `trg_notify_admins_new_vendor_application` on `vendor_applications`. No trigger on any table the eight commands write sends a message, so each path's message count is determined by the command and the functions it calls. `public.record_match_offer` sends a message but is attached to no trigger.

## 2. Packages and what each excludes

| | M1-A (D-1) | M1-B (D-2) |
|---|---|---|
| Money logic | None. Two restated functions (`record_job_operation`, `admin_record_waiver_adjustment`) compute cancellation and waiver terms. Their bodies must be unchanged apart from the capture lines (§3.10) | Reads money tables under locks. Changes no money function, rule or record |
| Promotion-money fingerprint | Unchanged (`61\|eb3f9702…`); matcher pin unchanged (`11\|4d495843…`) | Unchanged; adds a pin on `public.money_payable` (§4.3) |
| Review | Codex | Codex money review **and** the finance review. An unchanged fingerprint does not waive it (§6.0, B-4) |
| Order | Either order. If both land, M1-B restates `admin_decide_dispute` on top of M1-A's version, and its "old" comparison definition (§4.6) is whatever is on `main` just before it | |

**Not in either package:**
- reason codes (Q-1);
- new messages, or capture on paths that send none (Q-2);
- matcher counterfactuals (Q-3);
- finance before-state (Q-4);
- borderline commands and F-7 (Q-5, R-1);
- E-1 and E-3 tests;
- E-2 hosted readback;
- notification hardening (PD-10);
- any purge (PD-9);
- retention class (Q-6).

## 3. M1-A — linking an audit action to the messages it created (D-1)

### 3.1 Tables

All three tables are in `private`, owned by `postgres`, with RLS enabled, no policies and no grants to `anon`, `authenticated` or `service_role`. They are append-only: `UPDATE`, `DELETE` and `TRUNCATE` are refused by `private.refuse_history_change`.

**`private.audit_capture_sessions`**, one row per opened capture:

| Column | Definition |
|---|---|
| `capture_id` | `uuid` primary key, default `gen_random_uuid()` |
| `xact_id` | `xid8 not null`, `pg_current_xact_id()` at open. This is the top-level transaction, including inside subtransactions |
| `source` | `text not null`, checked against the eight audit sources in §3.5 |
| `parent_id` | `uuid null`, referencing `audit_capture_sessions(capture_id)`; the capture that was open when this one began |
| `depth` | `smallint not null`, `0` at the top |
| `actor` | `uuid null`, `auth.uid()` |
| `opened_at` | `timestamptz not null`, default `clock_timestamp()` |

There is an index on `xact_id`.

**`private.audit_communications`**, one row per message created while a capture was the innermost open one:

| Column | Definition |
|---|---|
| `notification_id` | `uuid` primary key. **No** foreign key to `notifications`, because recipients delete rows (F-2) and PD-9 may purge them |
| `capture_id` | `uuid not null`, referencing `audit_capture_sessions(capture_id)`. The key is immediate; the session row always exists first |
| `recipient_id` | `uuid not null` |
| `type`, `severity`, `title` | `text not null` |
| `link` | `text null` |
| `created_at` | `timestamptz not null`, default `clock_timestamp()` |

There is an index on `capture_id`. The message body is not copied (A-3).

**`private.audit_communication_captures`**, one row per closed capture:

| Column | Definition |
|---|---|
| `capture_id` | `uuid` primary key, referencing `audit_capture_sessions(capture_id)` |
| `source` | `text not null` |
| `audit_row_id` | `uuid not null` |
| `communication_count` | `integer not null`. **0 means "none sent", recorded positively** |
| `expected_min`, `expected_max` | `integer not null` |
| `closed_at` | `timestamptz not null`, default `clock_timestamp()` |

It is unique on (`source`, `audit_row_id`).

A capture is **open** when its session row exists and it has no closed-capture row. The **innermost open capture** of a transaction is the open session with that transaction's `xact_id` and the greatest `depth`.

### 3.2 Helpers: exact signatures and return shapes

All four are `SECURITY DEFINER`, `SET search_path = ''`, owned by `postgres`. `EXECUTE` is revoked from `public`, `anon`, `authenticated` and `service_role`, so only definer-context code such as the restated commands can call them. Errors use SQLSTATE `55000` for state violations and `22023` for invalid arguments; each message names the rule broken.

| Helper | Returns | Volatility |
|---|---|---|
| `private.audit_capture_innermost() returns private.audit_capture_sessions` | The innermost open session row of `pg_current_xact_id()`, or a row of nulls if none is open | `STABLE` |
| `private.audit_capture_begin(p_source text) returns uuid` | The new `capture_id` | `VOLATILE` |
| `private.audit_capture_end(p_capture uuid, p_source text, p_audit_row_id uuid, p_expected_min integer, p_expected_max integer) returns integer` | The number of messages captured (`communication_count`) | `VOLATILE` |
| `private.audit_capture_communication() returns trigger` | `NEW`. Attached as `AFTER INSERT ON public.notifications FOR EACH ROW` (trigger `audit_capture_communication`) | — |
| `private.audit_capture_require_closed() returns trigger` | `NULL`. Attached as `CONSTRAINT TRIGGER audit_capture_require_closed AFTER INSERT ON private.audit_capture_sessions DEFERRABLE INITIALLY DEFERRED FOR EACH ROW` | — |

The transaction-local setting `mercurius.audit_capture` is a **pointer only**. Every helper checks it against the private session table, and a mismatch fails. The setting alone authorizes nothing.

### 3.3 Rules

**`audit_capture_begin(p_source)`**
1. If `p_source` is not one of the eight sources: `22023`.
2. `open := audit_capture_innermost()`; `ptr := coalesce(current_setting('mercurius.audit_capture', true), '')`.
3. If `ptr <> coalesce(open.capture_id::text, '')`: `55000` "audit capture state is inconsistent". This catches a stale, forged or reset pointer.
4. Insert the session row (`parent_id = open.capture_id`, `depth = coalesce(open.depth + 1, 0)`). This also queues the commit-time check.
5. `set_config('mercurius.audit_capture', capture_id::text, true)`. Return `capture_id`.

**Trigger `audit_capture_communication`** (every notification insert in the database)
1. `open := audit_capture_innermost()`; `ptr` as above.
2. If `open` is null and `ptr = ''`: return `NEW`. **No capture is open, so behavior is as today.** The cost is one indexed lookup and no write.
3. If `ptr <> coalesce(open.capture_id::text, '')`: `55000` "message attributed to an unknown, closed or foreign audit capture". The insert fails, so the command fails. This is deliberately fail-closed. It covers:
   - a pointer to a closed capture;
   - a pointer to another transaction's capture;
   - a pointer to an unknown ID;
   - an open capture whose pointer was cleared.
4. Insert the `audit_communications` row from `NEW` with `capture_id = open.capture_id`.

**`audit_capture_end(p_capture, p_source, p_audit_row_id, p_expected_min, p_expected_max)`**
1. Bounds must satisfy `0 <= p_expected_min <= p_expected_max`, else `22023`.
2. The session must exist, with `xact_id = pg_current_xact_id()` and `source = p_source`, and must not be closed. Else `55000`.
3. It must be the innermost open capture, and `ptr = p_capture::text`. Else `55000` "out-of-order close".
4. The capture machinery must be live:
   - trigger `audit_capture_communication` has `tgenabled` in (`O`, `A`);
   - `current_setting('session_replication_role') = 'origin'`.

   Else `55000`, because a disabled trigger would miss messages silently.
5. The audit row must exist. A fixed `CASE` on `p_source` checks the named table for `p_audit_row_id`, with no dynamic SQL built from input. Else `55000`.
6. `n := count(*)` of `audit_communications` for `p_capture`.
7. **Cardinality:** `p_expected_min <= n <= p_expected_max`, else `55000` "audit capture message count outside expected range".
8. **Copy check:** every captured `notification_id` must exist in `public.notifications` with the same `user_id`, `type`, `severity`, `title` and `link`. Else `55000`.
9. Insert the closed-capture row. A second binding of the same audit row fails on the unique key (`23505`).
10. `set_config('mercurius.audit_capture', coalesce(parent_id::text, ''), true)`. Return `n`.

**Commit-time check `audit_capture_require_closed`** (one queued event per session row)
- The closed-capture row must exist, else `55000` "audit capture opened and not finalized". This applies to zero-message captures too.
- Its `communication_count` must equal the number of `audit_communications` rows for the capture, else `55000`.
- Either failure aborts the commit.

A deferred foreign key alone would not catch a zero-message capture. This check does.

### 3.4 Transaction behavior

| Case | What happens | Tested by (§3.11) |
|---|---|---|
| Replay or idempotent repeat | The command returns before `begin`. No session, message or record | T-A3 |
| Stale or refused call | It raises before or during the body. The transaction or subtransaction rolls back | T-A3 |
| Whole-transaction rollback | Nothing remains, including the queued commit check | T-A5 |
| **Exception after `begin`, caught by an outer `EXCEPTION` block** | The caller's subtransaction rolls back the session row, its messages and communication rows, and its queued commit event. Transaction-local settings revert with the subtransaction, so the pointer returns to its previous value. The outer transaction can then commit | T-A6 |
| Exception caught **inside** the command, between `begin` and `end` | Messages written in the rolled-back inner block disappear with their communication rows. `end` counts only surviving messages and applies the bounds | T-A6 |
| `end` raises (bounds, copy, out of order) | The command fails. If a caller catches it, the same as the caught-exception row | T-A4 |
| `begin` with no `end` | Commit fails (`audit_capture_require_closed`) | T-A4 |
| **Nesting** | `begin` inside an open capture pushes a child. Messages go to the innermost capture. `end` closes only the innermost one and restores the parent pointer. Closing the parent first fails (`55000`). An unclosed child fails at commit. None of the eight commands nests today: `admin_assign_contractor` → `create_job_offer` is delegation, not two audited actions | T-A7 |
| **Later commands in the same transaction** | After `end`, nothing is open and the pointer is `''`. A second command opens its own capture. A message written between the two commands is not captured. A message attributed to the first, closed capture is refused | T-A8 |
| Concurrent transactions | Sessions are scoped by `xact_id`. One transaction's open capture never receives another transaction's message, and a pointer to another transaction's capture is refused | T-A9 (two connections) |

### 3.5 Paths, audit rows and expected counts

Each restated command calls `begin` **after** its replay and stale checks. It runs its body unchanged, finds its audit row, computes its expected count from its own data, and calls `end`.

| Path | Restated function | Source / audit row | Row found by | Expected count (min = max unless stated) |
|---|---|---|---|---|
| P-01 | `public.admin_transition_job_status_expected` | `admin_request_actions` / `request_key` | `p_key` | **0..2.** `transition_job_status` sends 0 (for example `pending`), 1 (`quoted`, `in_progress`, `scheduled`, `vendor_completed`, `homeowner_confirmed` with a vendor user) or 2 (`completed`, `cancelled` with a vendor user). SQL 143 pins the exact count for each target an admin can reach |
| P-03 | `public.create_job_offer` | `job_events` / `id` | `offer_id = result` (`log_job_event` returns no ID) | `(offered contractor has a user_id)::int`, the condition of `create_job_offer_internal`'s insert |
| P-04 | `public.record_job_operation` | `job_operations` / `id` | (`job_id`, `operation_key`) | The number of distinct non-null recipients in the loop's own union (homeowner, provider user, admins), computed by the command |
| P-05 | `public.admin_record_waiver_adjustment` | `job_operation_adjustments` / `id` | (`job_id`, `adjustment_key`) | 1 |
| P-07 | `public.admin_decide_dispute` (`admin_resolve_dispute` unchanged) | `dispute_decisions` / `id` | (`actor_id`, `request_key`) | 1. `admin_resolve_dispute` notifies the homeowner once; `transition_job_status` has no `resolved` notice branch |
| P-08 | `public.moderate_job_review` | `review_history` / `id` | `RETURNING id` | 1 |
| P-13 | `public.admin_suspend_package` | `vendor_package_price_corrections` / `id` | `RETURNING id` | `(vendor_user is not null)::int`, the command's own condition |
| P-23 | `public.admin_propose_replacement` | `job_replacement_proposals` / `id` | (`job_id`, `proposal_key`) | 1 |

`admin_assign_contractor` is not restated; its delegation is captured through `create_job_offer`. Signatures, grants, return values and error codes stay the same.

**A-4.** `record_job_operation` is also called by homeowners and providers. Ruling A-4 decides whether the capture applies to every caller (recommended) or only when `is_admin`.

### 3.6 Permissions

- Tables and helpers are as in §3.1–3.2.
- No client reader is added (A-6).
- A client cannot open a capture. The helpers are not client-executable. No client-callable function sets a setting named or valued by its caller: the 8 that call `set_config` use fixed names. Even a forged pointer is refused unless it names this transaction's innermost open session, which only `begin` can create.

### 3.7 History

There is no backfill. Rows written before the migration keep M1's "not linked" status. M1 §4 is updated to say the field is Present for rows written after the migration only.

### 3.8 Alternatives not recommended

| Option | Why not |
|---|---|
| An audit key column on `notifications` | Recipients can rewrite or delete their rows (F-2), and every producer would have to change |
| Matching "this transaction's" rows by `xmin` | Subtransaction IDs differ, and rows updated in the transaction also match |
| `notify_user` returning the ID | Misses direct inserts, including the fingerprinted one |
| A deferred foreign key only (revision 1, A-2 (a)) | Misses zero-message captures and does not check the count (conversation review) |

### 3.9 Fingerprints and pins

- Unchanged: the money fingerprint, the matcher pin, `notify_user`, `admin_resolve_dispute` and `create_job_offer_internal`.
- Updated in the same PR, with a diff showing only the capture lines: SQL 140 Z (`record_job_operation`, `admin_record_waiver_adjustment`, `moderate_job_review`) and SQL 141 Z (`admin_suspend_package`).

### 3.10 Behavior preservation

For each of the eight functions, the PR shows a normalized `pg_get_functiondef` diff from the baseline hashes in §1.2 that contains only:
- the `begin` call;
- the audit-row lookup;
- the expected-count computation;
- the `end` call.

The participant-output comparison (§3.12) shows that these lines change nothing participants can see.

### 3.11 Tests: new SQL 143 (synthetic `example.invalid` users, rolled back) and `scripts/m1a-audit-capture-concurrency.mjs`

- **T-A1, per path (P-01, P-03, P-04, P-05, P-07 `vendor_contacted` and `resolved`, P-08, P-13 with and without a vendor user, P-23):**
  - one closed capture naming the audit row;
  - communication rows equal to the measured notification delta, with the recipient, type, severity, title and link copied;
  - `communication_count` within the declared bounds;
  - P-01 pins the exact count for every admin-reachable target, including `scheduled→pending` = 0.
- **T-A2, no-capture behavior:**
  - a message written with nothing open (for example `homeowner_raise_dispute`) creates no row;
  - the trigger performs no write.
- **T-A3, replay and stale:**
  - the same key writes no session, communication or capture (P-01, P-04, P-05, P-07, P-23);
  - stale P-08 and P-13 write nothing;
  - a repeated P-03 call is pinned.
- **T-A4, integrity:**
  - `begin` without `end`: `set constraints audit_capture_require_closed immediate` raises `55000`, also for zero messages;
  - out-of-order `end`, wrong source, a missing audit row, a count outside the bounds, a copy mismatch, `session_replication_role = replica`, and a disabled trigger each raise `55000`;
  - binding the same audit row twice raises `23505`.
- **T-A5, rollback:** a fault trigger created in the test (as SQL 120's `test_claim_fault`) raises on the closed-capture insert after a message was written. Nothing remains.
- **T-A6, caught exceptions:**
  - a test function calls a command inside `BEGIN … EXCEPTION WHEN OTHERS`, forcing a failure after the message;
  - afterwards there is no session, communication, capture or message, the pointer is `''`, and the transaction then commits (checked with `set constraints all immediate`);
  - a variant catches an exception inside the `begin..end` span.
- **T-A7, nesting:**
  - begin A, begin B, a message goes to B, end B restores A, a message goes to A, end A;
  - ending A before B raises;
  - leaving B open fails at commit.
- **T-A8, later commands:**
  - two commands in one transaction get separate captures;
  - a message between them is not captured;
  - a pointer forced back to the first capture makes the next message insert raise `55000`.
- **T-A9, concurrency (two connections):**
  - two transactions each hold an open capture, and each message lands only in its own transaction's capture;
  - a pointer to the other transaction's capture is refused.
- **T-A10, permissions:**
  - the three tables refuse `anon` and `authenticated`;
  - the helpers are not executable by `authenticated` or `service_role`;
  - `UPDATE`, `DELETE` and `TRUNCATE` are refused;
  - no function executable by `authenticated` references the three tables (`prosrc` scan).
- **T-A11, participant outputs:** §3.12.
- **T-A12, pins:** the eight functions, SQL 140 Z and SQL 141 Z updated, fingerprint and matcher pin unchanged.
- **Mutations:** at least
  - the trigger ignores a pointer mismatch;
  - `end` skips the bounds;
  - the commit check skips zero-message captures;
  - `begin` is placed before a replay check;
  - `end` does not restore the parent.

SQL 136 is kept as is. Its header gains a pointer to SQL 143.

### 3.12 Participant-visible output: old against new

For each path, SQL 143 builds **two equivalent fixtures**: the same states and texts, with distinct IDs. It runs the **old** definition on one and the **new** definition on the other, as the same synthetic actor.

- The old definition is the exact pre-migration `pg_get_functiondef` text stored in the test. The test asserts its md5 against the baseline hashes in §1.2, then creates it under a `pg_temp` name.
- After normalizing IDs, timestamps and ticket numbers, these must be equal:
  - the command's return value;
  - every `notifications` row written to a participant (`type`, `severity`, `title`, `body`, `link`, and the related request and provider positions);
  - participant-readable `job_events`;
  - `dispute_detail` for the homeowner and the provider (P-07);
  - `job_fulfillment` and `job_schedule` where the path touches them (P-04, P-05, P-23).
- This compares old and new on the **same** decision. It does not compare before and after a decision, which may legitimately differ.

## 4. M1-B — the financial context of a dispute decision (D-2)

### 4.1 Record

**`private.dispute_decision_money_context`**. Private, RLS on, no grants, append-only (as §3.1).

| Column | Definition |
|---|---|
| `decision_id` | `uuid` primary key, referencing `public.dispute_decisions(id)` |
| `dispute_id`, `job_id` | `uuid not null` |
| `obligation_id` | `uuid null`. The job's obligation at read time (at most one, F-4) |
| `open_hold_ids` | `uuid[] not null`. `money_holds` on the obligation with no `money_hold_resolutions` row |
| `pending_refund_authorization_ids` | `uuid[] not null`. `money_refund_authorizations` with no `money_refunds` and no `money_refund_releases`, the same test `private.money_payable` uses |
| `payout_item_ids` | `uuid[] not null`. All `money_ach_items` for the obligation |
| `copied_lifecycle_blocker_before`, `copied_lifecycle_blocker_after` | `boolean not null` |
| `copied_from` | `text not null`, fixed: `public.money_payable lifecycle dispute/completion clause, md5 93afc272…` |
| `context_version` | `text not null`, for example `dispute-money-context-v1` |
| `read_at` | `timestamptz not null`, default `clock_timestamp()` |

**What the boolean means.** `copied_lifecycle_blocker_*` is `true` when the copied first condition of `public.money_payable` would refuse payout:
- `disputed`;
- status outside the completed set;
- an unresolved dispute on the job;
- an open appeal ticket.

It is **not** payout eligibility. It does not evaluate:
- `private.money_completion_source`'s refusals (lifecycle confirmation, replacement reconciliation);
- anything in `private.money_payable`: payment captured, the payment-provider dispute flag, reconciliation, unprocessed events, 48 hours after confirmation, holds, pending refunds, vendor eligibility.

Column names, test names and any later reader carry the words "copied lifecycle blocker". **It is not**, and must never be presented as, a hold, a release, a journal entry or a payout decision.

With no obligation, which is the case today because payments are not active per the records, the row records `obligation_id` null and empty arrays.

### 4.2 Lock order and snapshot timing

Lock order traced on the local stack: every lifecycle and money path that reaches a request takes **the request advisory lock (`hashtextextended(request_id, 0)`) → the `service_requests` row → the `money_obligations` row**. `private.money_lock_lifecycle` documents it as "Lifecycle -> vendor -> obligation". `private.money_lock_dispute_write`, a trigger on `disputes`, takes the advisory lock and then the request row.

The restated `admin_decide_dispute` runs these steps; each S-step is its own SQL statement, so in READ COMMITTED it reads a fresh snapshot after the locks before it:

| Step | Statement | New? |
|---|---|---|
| L1 | `pg_advisory_xact_lock(hashtextextended(d.job_id::text, 0))` | Existing |
| L2 | `disputes` row `FOR UPDATE` | Existing |
| — | Replay check (returns, no context) and stale check | Existing |
| L3 | `perform 1 from public.service_requests where id = d.job_id for update`. Today the `disputes` trigger takes this same row inside `admin_resolve_dispute`, after L2. Taking it earlier keeps the same order | New |
| L4 | `select id into obl from public.money_obligations where service_request_id = d.job_id for share`. It blocks writers that take `FOR UPDATE` or `FOR NO KEY UPDATE` on the obligation | New |
| S1 | Read `obligation_id`, the three arrays and `copied_lifecycle_blocker_before := private.dispute_lifecycle_blocker(d.job_id)` | New |
| — | `perform public.admin_resolve_dispute(...)`, unchanged | Existing |
| S2 | `copied_lifecycle_blocker_after := private.dispute_lifecycle_blocker(d.job_id)` (sees the transaction's own writes) | New |
| S3 | Re-read the obligation and the three arrays. They must equal S1, else `55000`. With L1–L4 held they cannot differ, so a lock-order mistake fails loudly instead of producing a wrong record | New |
| — | Insert the context row, finding the decision by (`actor_id`, `request_key`) | New |

**Concurrent writers.** Traced at `273d372` from the function bodies and the triggers on `money_holds`, `money_hold_resolutions`, `money_refunds`, `money_refund_authorizations`, `money_webhook_events` and `money_checkout_attempts`:

| Writer | Path | First lock | Against the recorder |
|---|---|---|---|
| Obligation creation | `public.money_publish_snapshot` → `private.money_publish_snapshot` (the only `money_obligations` insert) | Request advisory lock → request row | Blocked by L1 until commit. If it ran first, S1 sees the obligation. "No obligation" therefore stays true to commit |
| Hold placed | `money_operator_place_hold` → `money_place_hold` | Obligation `FOR UPDATE` (no request lock) | Conflicts with L4. It either commits before L4 (listed in S1) or waits for the recorder's commit |
| Hold released | `money_operator_release_hold` → `money_resolve_hold` | Obligation `FOR UPDATE` | As above |
| Hold resolution, refund authorization or refund release by two-person review | `money_operator_execute_review` | Subject lock → request advisory lock → request row → obligation | Blocked by L1 |
| Cancellation refund authorization | `money_authorize_cancellation_refund` | Request advisory lock → request row | Blocked by L1 |
| Late refund release | `money_release_late_refund` | `money_lock_lifecycle` | Blocked by L1 |
| Refund completion from a payment event | `money_process_payment_event` | Event row → obligation `FOR UPDATE` | Conflicts with L4 |
| **Payout preparation** | `money_operator_execute_review` (`ach_preparation`) → `money_lock_lifecycle` (sorted batch) → `private.money_prepare_ach` | Request advisory locks in sorted order | Blocked by L1. It evaluates payability after the recorder commits, so it sees the decided dispute. If it committed first, S1 lists its `money_ach_items` |
| Completion evidence | `money_record_completion` (via `public.money_payable`) | `money_lock_lifecycle` | Blocked by L1 |

**Deadlock.**
- The writers that lock only the obligation (hold place and release, payment events), and their triggers, take no request advisory lock and no request row lock. The only request reference among those triggers, `private.money_guard_recurring_checkout`, is a plain read on insert. So there is no cycle with L1 → L3 → L4.
- Batch payout preparation takes request locks in sorted order and the recorder takes one, so there is no cycle there either.
- **Not traced:** application or edge code that calls these paths with the service role. It reaches the same SQL functions, so the same order applies.

### 4.3 The copied condition and drift

`private.dispute_lifecycle_blocker(p_job uuid) returns boolean` is `STABLE`, `SECURITY DEFINER`, `search_path ''`, and not client-executable. It is a read-only copy of the first condition of `public.money_payable`. It never calls `public.money_payable`, which locks rows and writes completion evidence.

**Drift guard (SQL 144):**
- pin `public.money_payable` at `93afc272…`;
- an equivalence matrix: for each fixture state (disputed, not completed, unresolved dispute, open appeal ticket, all clear), call `public.money_payable` inside a savepoint that is rolled back. The helper returns `true` exactly when that call raises "Lifecycle dispute or completion hold".

`public.money_payable` itself is unchanged, so payout rules do not change.

### 4.4 Permissions and readers

Private, with no grants, and the helper is not client-executable. No reader is added (B-3). `dispute_detail` is unchanged.

### 4.5 Replay and rollback

- A replay returns before L3, so it writes no context row.
- The row is in the decision's transaction, so it rolls back with it, including when a caller catches the exception (subtransaction).
- The primary key refuses a second row.

### 4.6 Participant-visible output: old against new

SQL 144 runs the **old** `admin_decide_dispute` and the **new** one on two equivalent fixtures: the same dispute state, texts, appeal tickets and money fixtures, with distinct IDs. The old definition is the exact text stored in the test and md5-checked against `36185343…`, or M1-A's version if M1-A landed first. Each case runs `vendor_contacted`, `escalated` and `resolved`, with and without an obligation.

After normalizing IDs, timestamps and ticket numbers, these must be equal:
- `dispute_detail` for the homeowner and for the provider;
- the participants' `notifications` rows;
- participant-readable `job_events`;
- `service_requests` participant fields;
- support ticket status and next action;
- the command's return value.

The decision itself changes `dispute_detail`. The test compares old and new on the same decision, not before and after.

Static check: no function executable by `anon` or `authenticated` references `dispute_decision_money_context` or `dispute_lifecycle_blocker`.

### 4.7 Tests: new SQL 144 and `scripts/m1b-dispute-context-concurrency.mjs` (CI backend job, like the existing `*-concurrency.mjs` scripts)

**SQL 144:**
- **T-B1, no obligation:** `resolved` records `obligation_id` null, empty arrays, `before = true`, `after = false`.
- **T-B2, with fixtures** (an obligation, a hold placed and one released, a pending and a completed refund authorization, a payout item; as SQL 043/048):
  - the arrays name exactly the open items;
  - `vendor_contacted` gives true/true, `resolved` gives true/false, and `resolved` with an earlier appeal ticket still open gives true/true.
- **T-B3, no side effects:** row counts in every `money_*` table are equal before and after each decision. `money_completion_evidence` and `money_journals` are unchanged.
- **T-B4:** replay, stale, and a caught exception leave no row.
- **T-B5:** the equivalence matrix (§4.3).
- **T-B6:** participant outputs (§4.6).
- **T-B7, permissions and static scan.**
- **T-B8, pins:**
  - `admin_decide_dispute` (new);
  - `admin_resolve_dispute` and `private.dispute_record_decision` unchanged;
  - `public.money_payable` `93afc272…`;
  - the money fingerprint.

**Concurrency script, two connections.** The second session is blocked by the recorder until it commits; this is checked by reading `pg_locks` wait state. Then:
- **C-B1:** obligation creation (`money_publish_snapshot`) blocks on L1, and the context records no obligation.
- **C-B2:** a hold placed by a session that already holds the obligation lock makes the recorder wait at L4; after commit, S1 lists the hold.
- **C-B3:** a hold release in flight, the same way.
- **C-B4:** refund authorization through execute-review blocks on L1.
- **C-B5:** payout preparation blocks on L1, and afterwards sees the decided dispute.
- **C-B6:** no deadlock (`40P01`) in any pairing, repeated 5 times.

**Mutations:** at least
- the helper drops the appeal clause;
- `after` is read before `admin_resolve_dispute`;
- L4 is removed (C-B2 must fail);
- context is written on replay;
- a participant reader exposes the context (T-B6 must fail).

### 4.8 Rollout (M1-B)

1. Owner instruction; Codex money review and the finance review; exact-head CI.
2. Hosted, with the owner's authorization, **before merge** (DEC-2026-037):
   - readback of the `admin_decide_dispute` and `public.money_payable` hashes and the fingerprint;
   - dry run;
   - push;
   - readback: the new table at 0 rows and owner-only; the new hashes; `public.money_payable` and the fingerprint unchanged.
3. Merge, and a separate read-only production check.

K-8 recommendation: before booking activation. Never in the same PR as a payment activation.

## 5. Records to update when a package lands (not now)

- M1 §4 communication cells for the eight paths, and the P-07 financial-event cell ("context: copied lifecycle blocker and money references, SQL 144").
- Dated closure notes under M1 §5.1, keeping the original text.
- SQL 136 header pointer.
- Register, TRACE-162 and handoff.

## 6. For Codex

### 6.0 Conversation review of revision 1 (`1f5a8e4`), as relayed by Josh, 2026-12-07 ET

**What this record is:** Codex's review relayed by Josh in this conversation. It is **not** a GitHub review, **not** owner approval, and not Phase 7 acceptance. Only what was relayed is recorded here.

**Relayed:**
- three blockers: capture integrity, financial-context timing and locks, and the participant-output method;
- "Keep retention classification as an explicit owner decision";
- "Do not claim unchanged fingerprints waive finance review".

| ID | Relayed ruling or effect | Revision 2 |
|---|---|---|
| R-1..R-4 | No ruling text relayed. No blocker was raised against them | Unchanged (§6.1); still for Codex |
| A-1 (link shape) | No separate ruling relayed. Blocker 1 sets the integrity requirements the shape must meet | L-1 kept and strengthened (§3.1–3.4) |
| A-2 (completeness) | **Ruled by blocker 1:** "A deferred foreign key alone is insufficient". Every opened capture must be finalized or the transaction fails, including zero-message actions; reject messages attributed to a closed capture; validate final cardinality; validate against private transaction state; exact helper signatures; cover nesting, caught exceptions, rollback and later commands | §3.2–3.5, §3.11 |
| A-3..A-6 | No ruling text relayed. No blocker raised | Unchanged; still for Codex |
| A-7 (retention) | **Ruled:** retention classification is an explicit owner decision, not a Codex classification | Moved to the owner as Q-6 (§7) |
| B-1 | No ruling text relayed. No blocker raised | Unchanged; still for Codex |
| B-2 (condition) | **Blocker 2:** define exact snapshot timing and lock order; cover concurrent obligation creation, hold and refund changes, and payout preparation; label the boolean as the copied lifecycle dispute/completion blocker, not overall payout eligibility; do not change payout rules | §4.1–4.3, §4.7 |
| B-3 | No ruling text relayed. **Blocker 3** replaced the isolation test method: compare old and new implementations on equivalent fixtures; the decision may change `dispute_detail`, but the private context must add nothing participant-visible | §4.6 (and §3.12 for M1-A) |
| B-4 (finance review) | **Ruled:** an unchanged fingerprint does not waive finance review | M1-B needs Codex money review **and** the finance review (§2, §4.8). The form of the finance review is for Codex and the owner to set before implementation |

### 6.1 M1's review items, unchanged

| ID | M1 item | Input from this reconciliation | Claude's recommendation |
|---|---|---|---|
| **R-1** | The inventory rule (M1 §2.3) and the §3.2 exclusions | F-7 adds a candidate, P-24 `vendor_correct_recipient`. The O2 alert commands and C2a support notices fall under the existing exclusions | Accept the rule. Add P-24, characterized from source. Keep the borderline rows excluded until Q-5 |
| **R-2** | The status vocabulary | M1-A adds a positive "none sent" for the eight paths only | Accept as written |
| **R-3** | D-1 and D-2 as defects | Both hold on `273d372` (§1.2) | Accept both as defects |
| **R-4** | SQL 136's absent-field assertions | It stayed green across eight migrations and would stay green after M1-A and M1-B | Accept. Behavior assertions go in SQL 143 and 144 |

### 6.2 This plan's rulings still open

| ID | Ruling | Recommendation |
|---|---|---|
| A-1 | Link shape | L-1 as revised (§3.1–3.4), including the first constraint trigger in the schema (F-9) |
| A-3 | What is copied from the message | Recipient, type, severity, title and link. No body |
| A-4 | `record_job_operation` capture | Every caller |
| A-5 | Nested audited calls | Push and pop with the checks in §3.3; no refusal |
| A-6 | Client reader for communications | None in M1-A |
| A-8 (new) | P-01's expected count | Bounds 0..2 in code, plus exact per-target counts pinned in SQL 143, rather than duplicating `transition_job_status`'s notice branches in the command |
| B-1 | Which decisions get context | Every admin decision; appeals out |
| B-2 | Copied condition with drift guard (§4.3) | Copy plus pin plus equivalence matrix; `public.money_payable` unchanged |
| B-3 | Reader for financial context | None in M1-B |
| B-5 (new) | L4 strength | `FOR SHARE` on the obligation, rather than `FOR UPDATE` |

## 7. For the owner — Q-1..Q-6 and K-8 (recommendations, not approvals)

None of these is decided (OWNER-APPROVALS through DEC-2026-081). Answer each by ID with approve, reject or amend.

| ID | Question | Claude's recommendation | What follows |
|---|---|---|---|
| **Q-1** | Which reason-code sets apply, and to which paths? | This plan proposes **no** sets. Choose between supplying sets (owner-authored), or recording that Phase 7 relies on required free text plus the DEC-2026-010 criteria, revisited before the Phase 9 cohort. Claude does not choose, because the sets would be new policy | With sets: a separate package. Without: X-6 closes the field by disposition |
| **Q-2** | Which overrides must tell the affected user where nothing is sent (P-01 `scheduled→pending`, P-09, P-10, P-11, P-12, P-15, P-19)? | Decide through the NM-1 owner-choice process, path by path. P-19 belongs with PD-3. **No recommendation on whether the others should send a message** | A new producer later joins M1-A's capture |
| **Q-3** | Prior state or the matcher's would-be offer (MPS §6.2)? | The prior state, already recorded. No counterfactual in Phase 7 | No code if approved |
| **Q-4** | Is the stored command plus the kernel ledger row enough before/after for P-20? | Yes (MPS §6.5) | No code if approved |
| **Q-5** | Characterize the borderline commands? | Yes, test-only with E-1, together with P-24 | Tests only |
| **Q-6** (new; moved from A-7) | **Retention class under CFG-011** of the new private records: M1-A's sessions, communications and closed captures, and M1-B's context rows. CFG-011 sets 7 years for "financial and completed-service records" and 3 years for "support tickets and platform messages". No authority read here places these records | Claude's recommendation, not a classification: M1-B context rows with financial records (7 years); M1-A rows with the audit record they name. **The decision is the owner's.** No purge is built in either package, so nothing is deleted before it | Records the class; any purge is a separate, reviewed package |
| **K-8** | Answer Q-1..Q-6, and set when D-1 and D-2 are repaired | (i) Codex re-reviews revision 2 and rules on what §6 leaves open. (ii) D-1 (M1-A) within Phase 7 closeout. (iii) D-2 (M1-B) before booking activation, with money review and finance review. Each package needs an implementation instruction and, before merge, a hosted push authorization | No implementation is authorized by this plan |

## 8. Not done

- No application or database change, migration, test change or hosted SQL.
- No merge, deployment, CI rerun, email, scheduler, booking or payment change.
- Codex's re-review, Q-1..Q-6 and K-8 stay open.
- The final-code reviews in register item 1 stay outstanding.
- O3b stays postponed. Sentry stays dormant.

## 9. Revision log

- **Revision 1, `1f5a8e4` (2026-12-07 ET).** First plan.
- **Revision 2 (2026-12-07 ET).** Answers the conversation review relayed by Josh (§6.0):
  - capture integrity: session table, constraint trigger, pointer validation, cardinality and copy checks, exact helpers, transaction-behavior table, tests T-A1..T-A12;
  - financial context: L1–L4 and S1–S3, a traced writer table, renamed copied-blocker columns, equivalence matrix, concurrency script;
  - participant output compared old against new on equivalent fixtures for both packages;
  - retention moved to the owner (Q-6);
  - finance review no longer waived by the fingerprint;
  - F-9 and F-10 added;
  - two new rulings (A-8, B-5).

  Revision 1's text is in git history.
