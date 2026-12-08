# Phase 7 M1 — audit-gap repair plan for D-1 and D-2 (TRACE-162, closeout checklist item 6)

**Status:** **M1-A PREPARED FOR IMPLEMENTATION, revision 3, for Codex review.** Documentation only. It repairs nothing, approves nothing and decides no policy. Not Phase 7 acceptance. **M1-A implementation is not authorized until Josh answers K-8 (§7).**
**Answered (2026-12-07 ET, after this revision merged as `4d887cb`):** Josh approved Q-6 option A (DEC-2026-082) and authorized K-8 for M1-A only (DEC-2026-083). M1-A is implemented for review in [M1-A](PHASE-7-AUDIT-COMPLETENESS-M1A.md); its deviations from §3 are listed there (§6). The plan text below is unchanged.
**M1-B (2026-12-07 ET, after M1-A merged as `1dbd70f`):** Josh authorized M1-B implementation as one separate PR for Codex money review (DEC-2026-084), without waiving the finance review. Implemented for review in [M1-B](PHASE-7-AUDIT-COMPLETENESS-M1B.md); its deviations from §4 (notably: execute-review refund authorization and release meet the recorder at L4, not L1) are listed there (§7). Retention of the new record: M1 Q-7 option A, approved (DEC-2026-085; record §8). The plan text below is unchanged.
- **Revision 1** (`1f5a8e4`) received a Codex conversation review relayed by Josh on 2026-12-07 ET.
- **Revision 2** (`0a05307`, merged in #267 as `463e7e6`) answered its three blockers and two corrections.
- **Revision 3** (this text) answers Codex's review of revision 2, relayed by Josh on 2026-12-07 ET (§6.0). It does not restart planning. It corrects M1-A's expected-count design for P-04 (§3.5.1) and the permission scans (§3.6), and records both reviews' rulings as given (§6.0). It presents only the remaining M1-A decisions, Q-6 and K-8 (§7). M1-B (§4) is carried separately and is not proposed for implementation here. Earlier revisions stay in git history.

**Base:** `main` `463e7e6` (#267 merged by the owner 2026-12-07 18:39:32 UTC). Branch `claude/phase7-m1a-implementation-prep`.
- No application or database change, migration, hosted query or push.
- No CI rerun, merge, deployment, email, scheduler, booking or payment activation.
- Sentry reporting stays dormant; O3b stays postponed. M2 is not repeated here.

**Date:** 2026-12-07 (America/New_York).
**Governs:** MPS §9 ("Each admin override should record actor, timestamp, reason code, free-text detail, before/after values, affected user communication, and related financial event"); MPS §6.5 (manual financial changes: reason, immutable audit record, restricted role); MPS §10 (messages "auditable"); AGENTS approved configuration ("disputes held"); CFG-011 (retention). Requirement IDs: TV-4, X-6, M1 D-1 and D-2.
**Read:** [AGENTS.md](../AGENTS.md); [M1 record](PHASE-7-AUDIT-COMPLETENESS-M1.md) and [SQL 136](../supabase/tests/136_admin_audit_completeness.sql); [follow-up register](PHASE-7-FOLLOW-UP-REGISTER.md) item 6 and card K-8; [OWNER-APPROVALS](OWNER-APPROVALS.md) through DEC-2026-081 (none decides K-8, Q-1..Q-6, D-1 or D-2; rechecked for revision 3); [C2b](PHASE-7-HOMEOWNER-NOTICES-C2B.md), [K-2](PHASE-7-VENDOR-PRICING-NOTICES-K2.md) and [M2](PHASE-7-MATCHING-MEASUREMENT-M2.md) records for what changed after M1.

## 0. Summary

D-1 and D-2 become two packages that are reviewed and shipped separately.

**M1-A, audit communications (D-1, no money logic).** One additive migration with:
- three private, append-only tables: open captures, captured messages and closed captures;
- seven private functions with fixed signatures (§3.2): three capture helpers, two trigger functions and two read-only P-04 expectation helpers;
- an `AFTER INSERT` trigger on `public.notifications`;
- a deferred **constraint trigger** that makes the transaction fail if any opened capture is not closed, including a capture with no messages;
- eight command restatements.

Authorization comes from private transaction state, not from the custom setting. A message attributed to an unknown, closed or other transaction's capture is refused. Each command declares how many messages it expects, and that count is checked at close and again at commit.

**The expected count is computed independently of the captured rows.** It comes from:
- the command's own control flow, such as how many `notify_user` calls it made;
- the producer conditions it restates;
- the decision records of the functions it calls, such as the M2 matcher's run record and offer row.

It never comes from `audit_communications` or `public.notifications`. The captured rows are what the expected count is checked against.

P-04 (`record_job_operation`) counts all three producers it can reach: its own recipient loop, the cancellation notices of `transition_job_status`, and the matcher's replacement offer or M2 homeowner notice (§3.5.1). Matching behavior is unchanged.

Nesting, caught exceptions, rollback and later commands in the same transaction each have defined behavior and tests. Permissions are checked against explicit permitted-writer lists and a set of no-reader checks (§3.6).

**M1-B, dispute decision financial context (D-2, money-sensitive).** One additive migration with:
- one private, append-only table;
- one private read-only helper;
- a restatement of `admin_decide_dispute`.

It takes locks in a fixed order, matching the existing lifecycle and money paths. It reads a fixed snapshot of the job's obligation, open holds, pending refund authorizations and payout items. It also records **copied lifecycle dispute/completion blocker** values from before and after the decision. That boolean is a copy of one condition in `public.money_payable`. It is not payout eligibility. M1-B changes no payout rule, creates no money record and calls no money function that writes.

Both packages prove "no new participant-visible information" the same way: the old and new definitions run the same decision on equivalent fixtures, and their participant-visible outputs are compared (§3.12, §4.6).

Section 6 records both conversation reviews and their rulings. Section 7 presents only the remaining M1-A decisions:
- **Q-6**, an exact retention mapping for each capture-record category;
- **K-8**, authorization to implement M1-A during Phase 7.

Q-1..Q-5 and M1-B's timing stay open and unapproved. They are not M1-A decisions (§7.3).

## 1. Reconciliation with current `main` (unchanged from revision 1 except where noted)

### 1.1 What was observed, and how

**Revision 3 observations (2026-12-07 ET):**

| Source | Observation | Kind |
|---|---|---|
| GitHub | `main` `463e7e6` = #267 merge (head `0a05307`), merged by the owner 18:39:32 UTC. No open PRs. #267 has no GitHub review; its review was relayed in conversation | Fresh |
| GitHub Actions | #267 exact-head CI 47885704375 (`pull_request`, `0a05307`): success. `main` CI 47893235085 (push, `463e7e6`, 18:39:35–19:09:26 UTC): success, jobs `backend`, `lifecycle`, `application`, `browser (1)`, `(2)`, `(3)` all success. Not rerun | Fresh |
| Local `phase5-isolated` stack | Read-only catalog reads: still 250 migrations, latest `20261214001000`, the same set as `main` `463e7e6` (#267 changed documentation only). F-11..F-14 below were read from it. `record_job_operation` md5 `eb77ad30…`, `private.transition_job_status` `6c992180…`, `private.record_matching_run` `c3c01c91…`, `private.create_job_offer_internal` `73765727…`, `public.notify_user` `8101eef8…` | Fresh, local only |
| Hosted | Not read | — |

**Revision 1 and 2 observations (kept):**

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
- **F-11. New in revision 3: every message producer each command can reach.** This was computed on the local stack as a reachability set. It follows function calls, qualified and unqualified, and the triggers on every table a reached function writes. It is an over-approximation, and each hit was then read:

  | Path | Producers reached | Fires when |
  |---|---|---|
  | P-01 | `private.transition_job_status` → `notify_user` | Per target (§3.5) |
  | P-03 | `create_job_offer_internal` (direct insert) | Offered contractor has a `user_id` |
  | **P-04** | (a) its own loop → `notify_user`; (b) `public.transition_job_status` → `private.transition_job_status` → `notify_user`; (c) `private.offer_next_for_request_internal` → `create_job_offer_internal`; (d) `private.offer_next_for_request_internal` → `private.record_matching_run` (direct insert) | (a) always; (b) `customer_cancel` only; (c) and (d) only on the withdrawal branch (`provider_cancel`, or admin `no_show`) when neither a plan visit nor inside the 24-hour search deadline |
  | P-05, P-08, P-23 | Their own `notify_user` | Once, unconditionally |
  | P-07 | `admin_resolve_dispute` → `notify_user`. It also reaches `transition_job_status('resolved')`, which has no `resolved` notice branch | Once |
  | P-13 | Its own direct insert | Vendor has a user |

  P-01, P-03 and P-04 also reach `trg_auto_complete_after_confirmation`, which fires only on a move to `homeowner_confirmed`. None of the eight commands makes that move: an admin can't reach `homeowner_confirmed`, and `transition_job_status` refuses any actor but the homeowner. So it adds nothing. **Revision 2's P-04 count (loop recipients only) missed (b), (c) and (d).**
- **F-12. New in revision 3: what the matcher can do after a P-04 withdrawal.** The command sets `status = 'pending'` and `matching_status = 'awaiting_match'` and withdraws every pending offer, then calls the matcher. So the matcher:
  - never takes its early return or returns an existing pending offer;
  - always sees `awaiting_match` as the previous state, so a move to consent-needed or exhausted always changes state, and `record_matching_run` writes a run and the homeowner notice;
  - **cannot reach its `replacement_window_closed` branch.** `private.replacement_search_closed` requires the same condition as the command's `inside_search_deadline` (no recurrence parent, a start time, `now() >= start − 24 hours`) plus `provider_withdrawal_open`, with the same transaction-stable `now()` and the same `scheduled_start_at`, which the command doesn't clear. The matcher is called only when `inside_search_deadline` is false.

  Reachable outcomes:
  - a replacement offer: `create_job_offer_internal` messages the offered provider if that provider has a user;
  - consent needed ("Provider choice needed");
  - exhausted (`gate_blocked`, `offers_exhausted`, `no_eligible_providers` or `not_offerable`, all "Not available yet in your area").

  The M2 notice is sent only when the run is not a plan visit and the request has a homeowner.
- **F-13. New in revision 3: an offer can go to a provider with no user account.** `private.vendor_matching_eligible`'s legacy branch (cutover not enforced, no `vendor_onboarding` row) needs only an active contractor that isn't managed by R0. So a replacement offer to a provider with no `user_id` can be built as a fixture. It sends no offer message.
- **F-14. New in revision 3: readers and permission precedents.** `public.notifications` is in the `supabase_realtime` publication. No publication is `FOR ALL TABLES`. SQL 137 M4 already pins a function list for "who inserts into `private.operations_alerts`" and "who calls the producer", and that is the pattern used in §3.6. `private.matching_runs` is referenced only by `private.record_matching_run` today. Its access tests are SQL 142 G (grants and role refusals), which have no function-reference scan.

## 2. Packages and what each excludes

| | M1-A (D-1) | M1-B (D-2) |
|---|---|---|
| Money logic | None. Two restated functions (`record_job_operation`, `admin_record_waiver_adjustment`) compute cancellation and waiver terms. Their bodies must be unchanged apart from the capture lines (§3.10) | Reads money tables under locks. Changes no money function, rule or record |
| Matching logic | None. `record_job_operation` calls `private.offer_next_for_request_internal` exactly as today. It only reads the run IDs before the call and the matcher's records after it, through private read-only helpers (§3.5.1). No matcher function is restated | None |
| Promotion-money fingerprint | Unchanged (`61\|eb3f9702…`); matcher pin unchanged (`11\|4d495843…`) | Unchanged; adds a pin on `public.money_payable` (§4.3) |
| Review | Codex | Codex money review **and** the finance review. An unchanged fingerprint does not waive it (§6.0, B-4). **Carried separately; not proposed for implementation in revision 3** |
| Order | M1-A first is the expected order (K-8, §7.2). If both land, M1-B restates `admin_decide_dispute` on top of M1-A's version, and its "old" comparison definition (§4.6) is whatever is on `main` just before it | |

**Not in either package:**
- reason codes (Q-1);
- new messages, or capture on paths that send none (Q-2);
- matcher counterfactuals (Q-3);
- finance before-state (Q-4);
- borderline commands and F-7 (Q-5, R-1);
- E-1 and E-3 tests;
- E-2 hosted readback;
- notification hardening (PD-10);
- any purge (PD-9). Q-6 records a retention class for each record category (§7.1); nothing in either package deletes rows.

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

All seven are `SECURITY DEFINER`, `SET search_path = ''`, owned by `postgres`. `EXECUTE` is revoked from `public`, `anon`, `authenticated` and `service_role`, so only definer-context code such as the restated commands can call them. Errors use SQLSTATE `55000` for state violations and `22023` for invalid arguments.

**Error text is fixed.** Each message names the rule broken and contains no capture ID, notification ID, recipient, count or other captured value. A client sees the error of a command it called, so the message must not leak the private records (§3.6, check N-6).

| Helper | Returns | Volatility |
|---|---|---|
| `private.audit_capture_innermost() returns private.audit_capture_sessions` | The innermost open session row of `pg_current_xact_id()`, or a row of nulls if none is open | `STABLE` |
| `private.audit_capture_begin(p_source text) returns uuid` | The new `capture_id` | `VOLATILE` |
| `private.audit_capture_end(p_capture uuid, p_source text, p_audit_row_id uuid, p_expected_min integer, p_expected_max integer) returns integer` | The number of messages captured (`communication_count`) | `VOLATILE` |
| `private.audit_capture_communication() returns trigger` | `NEW`. Attached as `AFTER INSERT ON public.notifications FOR EACH ROW` (trigger `audit_capture_communication`) | — |
| `private.audit_capture_require_closed() returns trigger` | `NULL`. Attached as `CONSTRAINT TRIGGER audit_capture_require_closed AFTER INSERT ON private.audit_capture_sessions DEFERRABLE INITIALLY DEFERRED FOR EACH ROW` | — |
| **New in revision 3.** `private.audit_matcher_runs(p_request uuid) returns uuid[]` | The IDs of the request's `private.matching_runs` rows, sorted, and `'{}'` if there are none. Read-only | `STABLE` |
| **New in revision 3.** `private.audit_expected_matcher_messages(p_request uuid, p_prior_runs uuid[], p_offer uuid) returns integer` | The number of messages the matcher call between the two reads caused (0 or 1), computed from the matcher's own records (§3.5.1). It raises `55000` if those records are inconsistent | `STABLE` |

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

Each restated command calls `begin` **after** its replay and stale checks. It runs its body unchanged, finds its audit row, computes its expected count, and calls `end`.

**Where expected counts come from (revision 3).** Every expected count is built only from:
- the command's own control flow, such as a counter it increments for each `notify_user` call it makes;
- a producer's insert condition, restated over rows the command has locked, with that producer's definition pinned in SQL 143 (§3.9);
- the decision records of a callee that sends messages, such as the matcher's `private.matching_runs` row and the `job_match_attempts` offer row.

No expected count reads `private.audit_communications`, `private.audit_communication_captures` or `public.notifications`. The captured rows are what the expected count is checked against, never where it comes from. SQL 143 proves this independence with fault-injection tests (T-A13 X-1, X-2): an extra message, or a missing one, must make `end` fail.

| Path | Restated function | Source / audit row | Row found by | Expected count (min = max unless stated) |
|---|---|---|---|---|
| P-01 | `public.admin_transition_job_status_expected` | `admin_request_actions` / `request_key` | `p_key` | **0..2.** `transition_job_status` sends 0 (for example `pending`), 1 (`quoted`, `in_progress`, `scheduled`, `vendor_completed`, `homeowner_confirmed` with a vendor user) or 2 (`completed`, `cancelled` with a vendor user). SQL 143 pins the exact count for each target an admin can reach |
| P-03 | `public.create_job_offer` | `job_events` / `id` | `offer_id = result` (`log_job_event` returns no ID) | `(offered contractor has a user_id)::int`, the condition of `create_job_offer_internal`'s insert |
| P-04 | `public.record_job_operation` | `job_operations` / `id` | `op_id`, the command's own `RETURNING id` | **Revised in revision 3 (§3.5.1):** `loop_sent + cancel_sent + matcher_sent`, with min = max. Revision 2 counted the loop only |
| P-05 | `public.admin_record_waiver_adjustment` | `job_operation_adjustments` / `id` | (`job_id`, `adjustment_key`) | 1 |
| P-07 | `public.admin_decide_dispute` (`admin_resolve_dispute` unchanged) | `dispute_decisions` / `id` | (`actor_id`, `request_key`) | 1. `admin_resolve_dispute` notifies the homeowner once; `transition_job_status` has no `resolved` notice branch |
| P-08 | `public.moderate_job_review` | `review_history` / `id` | `RETURNING id` | 1 |
| P-13 | `public.admin_suspend_package` | `vendor_package_price_corrections` / `id` | `RETURNING id` | `(vendor_user is not null)::int`, the command's own condition |
| P-23 | `public.admin_propose_replacement` | `job_replacement_proposals` / `id` | (`job_id`, `proposal_key`) | 1 |

`admin_assign_contractor` is not restated; its delegation is captured through `create_job_offer`. Signatures, grants, return values and error codes stay the same.

**A-4.** `record_job_operation` is also called by homeowners and providers. Revision 2 recommended capturing for every caller. Revision 3 builds on that (§6.0): a provider's own withdrawal (`provider_cancel`) is the main path that reaches the matcher.

### 3.5.1 P-04: every message `record_job_operation` causes (revision 3)

The command's body, the matcher and the transition stay as they are. The capture adds these lines (shown in the §3.10 diff):

| Step | Where in the current body (`eb77ad30…`) | Added line |
|---|---|---|
| B | After the refusal and reschedule checks, before the `job_operations` insert | `cap := private.audit_capture_begin('job_operations')` |
| L | Inside the existing `if recipient is not null then` branch, right after `perform public.notify_user(...)` | `loop_sent := loop_sent + 1` |
| C | In the `customer_cancel` branch, before `transition_job_status(r.id, 'cancelled', …)` | `cancel_sent := (r.customer_id is not null)::int + (exists(select 1 from public.contractors c where c.id = r.contractor_id and c.user_id is not null))::int` |
| M1 | In the withdrawal branch, inside the existing `if not (visit or inside)`, before the matcher call | `prior_runs := private.audit_matcher_runs(r.id)` |
| M2 | Right after `next_offer := private.offer_next_for_request_internal(r.id)` | `matcher_sent := private.audit_expected_matcher_messages(r.id, prior_runs, next_offer)` |
| E | Before the `return` | `perform private.audit_capture_end(cap, 'job_operations', op_id, loop_sent + cancel_sent + matcher_sent, loop_sent + cancel_sent + matcher_sent)` |

`loop_sent`, `cancel_sent` and `matcher_sent` start at 0.

**Why each part is exact:**
- **`loop_sent`** counts the calls the command makes. `notify_user` (`8101eef8…`) is a single `INSERT … VALUES`, so each call writes exactly one row. The loop's union is evaluated once, by the loop itself, so concurrent role changes can't make a separate count disagree with it.
- **`cancel_sent`** restates the `cancelled` branch of `private.transition_job_status` (`6c992180…`): one message to `j.customer_id`, plus one to the contractor's user if there is one. `j` is the same request row, which the command holds `FOR UPDATE`, and `vendor_user` is that contractor's `user_id` through the same join. `notifications.user_id` is `NOT NULL`, so a null homeowner would fail the insert, as it does today. SQL 143 pins `6c992180…`, so a change to that branch fails the pin and must be revisited.
- **`matcher_sent`**, from `audit_expected_matcher_messages`. `new` is the request's `matching_runs` rows whose ID is not in `p_prior_runs`. Only this transaction can add them: every matcher caller holds the request's advisory lock, and the command holds it until commit. Then:

  | Matcher result | Requirement (else `55000`) | `matcher_sent` |
  |---|---|---|
  | No new run | None. The matcher records an `offered` run for every offer it creates (M2), so with no new run it created no offer and sent no message. Either it returned null, or it returned an existing pending offer, which F-12 shows can't happen after a withdrawal | 0 |
  | One new run, outcome `offered` | `run.offer_id = p_offer` | 1 if the offered contractor (`job_match_attempts.id = p_offer`) has a non-null `user_id`, else 0. This is `create_job_offer_internal`'s own insert condition (`… FROM public.contractors WHERE id = candidate.contractor_id AND user_id IS NOT NULL`) |
  | One new run, outcome `consent_needed` or `exhausted` | `p_offer` is null; the request's current `matching_status` is the outcome's target (`awaiting_consent` or `exhausted`) | 1 if `not run.plan_visit and request.customer_id is not null`, else 0. This is `record_matching_run`'s notice condition. A run row exists only when the state changed, which is the notice's other condition |
  | More than one new run | — | `55000` "matcher wrote more than one run" |

  Run IDs are compared, not timestamps, so the result does not depend on clock order. The helper reads only `private.matching_runs`, `public.job_match_attempts`, `public.contractors` and `public.service_requests`. It reads no capture table and no notification.

**Result for each `_kind`** (`R` = the number of distinct non-null recipients of the loop: homeowner, the provider's user *before* the withdrawal, admins):

| Case | Matcher called | Expected |
|---|---|---|
| `customer_cancel` | No | `R + 1 + (provider has a user)` |
| `reschedule_request`, a `no_show` recorded by a non-admin (where `job_operation_refusal` allows it), or any other kind outside both branches | No | `R` |
| Withdrawal (`provider_cancel`, admin `no_show`), plan visit or inside 24 hours | No. The command sets `exhausted` itself and writes no run (existing behavior, unchanged) | `R` |
| Withdrawal → replacement offer to a provider with a user | Yes | `R + 1` |
| Withdrawal → replacement offer to a provider with no user (F-13) | Yes | `R` |
| Withdrawal → consent needed | Yes | `R + 1` ("Provider choice needed" to the homeowner) |
| Withdrawal → exhausted (any reachable kind) | Yes | `R + 1` ("Not available yet in your area" to the homeowner) |
| Replay (same key) | No. The command returns before step B | No capture |

**Drift guards (SQL 143, §3.9):** pins on `private.record_matching_run` `c3c01c91…`, `private.transition_job_status` `6c992180…` and `public.notify_user` `8101eef8…`. `create_job_offer_internal` and the matcher are already pinned by the money fingerprint and the matcher set, both unchanged. If any of them changes, SQL 143 fails until this computation is revisited.

### 3.6 Permissions: permitted writers and no client reader (revised in revision 3)

**Correction.** Revision 2 (T-A10) planned to check that "no function executable by `authenticated` references the three tables". That check is wrong by design:
- the eight restated commands are client-callable and `SECURITY DEFINER`, and they deliberately write the private records through the helpers;
- `audit_capture_communication` runs for every notification insert, including inserts from client-callable commands.

Revision 3 replaces it with **explicit permitted lists**, pinned as exact sets as in SQL 137 M4, and **separate checks that no client reader exposes the tables**.

**Permitted lists.** Each is an exact sorted array of `schema.name` over every non-`pg_temp` function whose `prosrc` (comments stripped) matches the pattern. Any added or removed reference fails the test.

| ID | Pattern | Exact permitted set |
|---|---|---|
| W-1 | `insert\s+into\s+private\.audit_capture_sessions\M` | `private.audit_capture_begin` |
| W-2 | `insert\s+into\s+private\.audit_communications\M` | `private.audit_capture_communication` |
| W-3 | `insert\s+into\s+private\.audit_communication_captures\M` | `private.audit_capture_end` |
| W-4 | `(update\|delete\s+from\|truncate)\s+(table\s+)?private\.audit_(capture_sessions\|communications\|communication_captures)\M` | none (empty) |
| W-5 | any reference to one of the three tables (`private\.audit_(capture_sessions\|communications\|communication_captures)\M`) | `private.audit_capture_begin`, `private.audit_capture_communication`, `private.audit_capture_end`, `private.audit_capture_innermost`, `private.audit_capture_require_closed` |
| W-6 | `audit_capture_begin\s*\(`, and separately `audit_capture_end\s*\(` | each is exactly the eight restated commands: `public.admin_decide_dispute`, `public.admin_propose_replacement`, `public.admin_record_waiver_adjustment`, `public.admin_suspend_package`, `public.admin_transition_job_status_expected`, `public.create_job_offer`, `public.moderate_job_review`, `public.record_job_operation` |
| W-7 | `audit_capture_innermost\s*\(` | `private.audit_capture_begin`, `private.audit_capture_communication`, `private.audit_capture_end` |
| W-8 | `audit_matcher_runs\s*\(`, and separately `audit_expected_matcher_messages\s*\(` | `public.record_job_operation` |
| W-9 | `private\.matching_runs\M` | `private.audit_expected_matcher_messages`, `private.audit_matcher_runs`, `private.record_matching_run`. Today only `record_matching_run` references it (F-14). SQL 142 is not changed |
| W-10 | Triggers whose function is one of the M1-A functions or `private.refuse_history_change` on an M1-A table | `audit_capture_communication` on `public.notifications`; constraint trigger `audit_capture_require_closed` on `private.audit_capture_sessions`; the append-only refusal triggers on the three tables |

The client-callable members of these lists are the eight commands. Members of W-6 and W-8 are intentional callers. The checks below show they expose nothing.

**No client reader (N-1..N-7):**

| ID | Check | Expected |
|---|---|---|
| N-1 | `relacl` and `relrowsecurity` of the three tables | `{postgres=arwdDxtm/postgres}` and RLS on. `pg_policies` has no rows for them. Direct `SELECT` as `anon`, `authenticated` (homeowner, provider and admin sessions) and `service_role` raises `42501`, as in SQL 142 G |
| N-2 | `proacl` of the seven M1-A functions | `{postgres=X/postgres}`. A direct call as `anon`, `authenticated` or `service_role` raises `42501` |
| N-3 | Views and materialized views in any schema that depend on the three tables (`pg_depend` through `pg_rewrite`) | none |
| N-4 | `pg_publication_tables` for the three tables, and any `FOR ALL TABLES` publication | none. `public.notifications` stays in `supabase_realtime` and is unchanged (F-14) |
| N-5 | Foreign keys from any non-`private` table to the three tables | none |
| N-6 | What the client-callable writers return: for each of the eight commands, the return type is unchanged (`pg_get_function_result` equals the baseline), and the returned value is equal old against new (§3.12). Every `55000` or `22023` raised by an M1-A function has a fixed `SQLERRM`, checked against a list, with no ID, recipient or count in it | as stated |
| N-7 | Functions executable by `anon` or `authenticated` that are outside W-5, W-6 and W-8 and reference the three tables or call the seven functions | none. This is the reader check. It holds because W-5..W-8 are exact sets, and it is asserted separately so that a failure names the exposing function |

- A client cannot open a capture. The helpers are not client-executable.
- No client-callable function sets a setting named or valued by its caller: the 8 that call `set_config` use fixed names.
- A client can set the `mercurius.audit_capture` custom setting in its own session. Its notification inserts then fail with the same fixed `55000` text in every mismatch case (unknown, closed or foreign capture). So the error says nothing about other transactions' captures, and the only effect is on the client's own transaction.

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
- **New in revision 3: drift pins in SQL 143 for the producers whose conditions an expected count restates:**
  - `private.transition_job_status` `6c992180…` (P-01's per-target counts and P-04's `cancel_sent`);
  - `private.record_matching_run` `c3c01c91…` (P-04's `matcher_sent`);
  - `public.notify_user` `8101eef8…` (one row per call).

  `create_job_offer_internal` and `private.offer_next_for_request_internal` are covered by the unchanged fingerprint and matcher set.

### 3.10 Behavior preservation

For each of the eight functions, the PR shows a normalized `pg_get_functiondef` diff from the baseline hashes in §1.2 that contains only:
- the `begin` call;
- the audit-row lookup;
- the expected-count computation (for P-04, the lines B, L, C, M1, M2 and E of §3.5.1, and three new declared variables);
- the `end` call.

For P-04, the diff shows that the matcher call, the withdrawal and request updates, the support ticket, the event and the loop's union and `notify_user` arguments are byte-identical.

The participant-output comparison (§3.12) shows that these lines change nothing participants can see.

### 3.11 Tests: new SQL 143 (synthetic `example.invalid` users, rolled back) and `scripts/m1a-audit-capture-concurrency.mjs`

- **T-A1, per path (P-01, P-03, P-04, P-05, P-07 `vendor_contacted` and `resolved`, P-08, P-13 with and without a vendor user, P-23):**
  - one closed capture naming the audit row;
  - communication rows equal to the measured notification delta, with the recipient, type, severity, title and link copied;
  - `communication_count` within the declared bounds;
  - P-01 pins the exact count for every admin-reachable target, including `scheduled→pending` = 0.
  - **Every expected number in SQL 143 is a literal written from the fixture.** For example, "homeowner + withdrawn provider + 1 admin + offered provider = 4". It is never read from the capture or notification tables. The notification delta is measured separately, and both must equal the literal.
- **T-A13, P-04 (new in revision 3).** Each case asserts:
  - the literal expected count;
  - `communication_count`;
  - the set of captured `(recipient, title)`;
  - the new `matching_runs` rows;
  - the new offer rows.

  | ID | Case | Expected literal and evidence |
  |---|---|---|
  | W-1 | Provider withdrawal (`provider_cancel` by the provider), not a plan visit, outside 24 hours, a second eligible provider with a user | `R + 1`. One `offered` run whose `offer_id` is the returned offer. The new provider's "New job offer" is captured to the P-04 capture |
  | W-1a | As W-1, recorded by an admin as `no_show` | `R + 1` |
  | W-2 | As W-1, but the second provider has no user (F-13, legacy eligibility branch) | `R`. One `offered` run; no offer message |
  | W-3 | Preferred-provider request without fallback consent, the preferred provider withdraws, another eligible provider exists | `R + 1`. One `consent_needed` run; "Provider choice needed" to the homeowner; `matching_status = awaiting_consent` |
  | W-4 | Withdrawal with no other provider (`offers_exhausted`); and with the gate off and only other-terms candidates (`gate_blocked`) | `R + 1` each. One `exhausted` run of that kind; "Not available yet in your area" to the homeowner |
  | W-5 | **No additional matching message:** withdrawal inside 24 hours; and a plan-visit withdrawal | `R`. No new run, no offer, no M2 notice. `matching_status = exhausted`, set by the command as today |
  | W-6 | `customer_cancel` with and without a provider user | `R + 2` and `R + 1`. The two "Job cancelled" rows are captured |
  | W-7 | `reschedule_request` by the provider | `R` |
  | W-8 | **Replay** of W-1, W-3 and W-4 with the same key | Returns the recorded operation. No new session, capture, communication, run, offer or notification |
  | W-9 | **Rollback** of W-1 and W-4: a fault trigger created in the test raises on the closed-capture insert (as T-A5) | Nothing remains: no operation, offer, run, notification, session or communication. The request row equals its state before the call |
  | W-10 | **Caught exception** around W-1, as T-A6 | As W-9; the outer transaction then commits |
  | X-1 | **Extra message:** a test-only `AFTER INSERT` trigger on `public.job_operations` calls `notify_user` once | `end` raises `55000` (count above expected). This proves the expected count is not taken from the captured rows |
  | X-2 | **Missing message:** in the test transaction, `private.record_matching_run` is replaced with a copy that skips the notice; then W-4 | `end` raises `55000` (count below expected). The replaced function is restored by the rollback |
  | X-3 | **Inconsistent matcher record:** a test trigger on `private.matching_runs` inserts a second run in W-1 | `audit_expected_matcher_messages` raises `55000` |

  **Participant output (§3.12)** for P-04 covers W-1, W-2, W-3, W-4, W-5 and W-6: the old against the new definition, including the matcher's offer row, offer terms, run row and notices.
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
- **T-A10, permissions (revised in revision 3, §3.6):**
  - W-1..W-10 as exact sets;
  - N-1..N-7;
  - `UPDATE`, `DELETE` and `TRUNCATE` are refused, as the owner too.

  Revision 2's blanket rule ("no function executable by `authenticated` references the three tables") is withdrawn. It would fail on the eight intended callers.
- **T-A11, participant outputs:** §3.12.
- **T-A12, pins:** the eight functions, SQL 140 Z and SQL 141 Z updated, fingerprint and matcher pin unchanged, and the three drift pins of §3.9.
- **Mutations:** at least
  - the trigger ignores a pointer mismatch;
  - `end` skips the bounds;
  - the commit check skips zero-message captures;
  - `begin` is placed before a replay check;
  - `end` does not restore the parent;
  - **(revision 3)** P-04's expected count omits `matcher_sent` (W-1, W-3 and W-4 must fail);
  - P-04 omits `cancel_sent` (W-6 must fail);
  - `audit_expected_matcher_messages` ignores `plan_visit` or the offered provider's `user_id` (W-2 must fail);
  - P-04 computes its expected count by counting `audit_communications` for the capture (X-1 must fail);
  - an added `anon` grant on `audit_communications`, or a public view over it (N-1 or N-3 must fail).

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

### 3.13 Implementation package and rollout (M1-A; new in revision 3)

**The package is one PR from current `main`:**
- one additive migration (§3.1–3.5.1);
- `supabase/tests/143_audit_communication_capture.sql`;
- `scripts/m1a-audit-capture-concurrency.mjs` (T-A9), run in the CI backend job like the existing `*-concurrency.mjs` scripts;
- the SQL 140 Z, SQL 141 Z and SQL 136 header updates;
- the record updates in §5.

There are no application or UI changes. No participant-visible output changes (§3.12).

**Steps, each needing what is stated:**
1. Josh's K-8 answer and an implementation instruction (§7.2).
2. Implementation, then local evidence: a clean replay, the full SQL suite (`Files=` and SQL 143 named in the output), the concurrency script, and the mutation results.
3. Codex code review; exact-head CI.
4. **Hosted, with Josh's separate authorization, before merge** (DEC-2026-037):
   - readback of the eight function hashes, the fingerprint and the matcher set;
   - dry run (expect only the M1-A migration);
   - push;
   - readback:
     - the three tables present with 0 rows, ACL owner-only, RLS on, no policies;
     - the seven functions owner-only;
     - the two triggers present and enabled;
     - the eight new hashes;
     - fingerprint and matcher set unchanged.
5. Merge by the owner, then a separate read-only production check.

Q-6 should be answered before merge, so the record states the class. No purge is built.

## 4. M1-B — the financial context of a dispute decision (D-2)

**Carried separately (RV-8).** Not proposed for implementation in revision 3. Its only change in revision 3 is the static-check correction in §4.6. It still needs Codex money review, the finance review, B-1 and B-5, its own K-8 timing and an implementation instruction.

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

Static check, **corrected in revision 3** (as M1-A, §3.6). Revision 2 said "no function executable by `anon` or `authenticated` references `dispute_decision_money_context` or `dispute_lifecycle_blocker`". That is wrong: `admin_decide_dispute` is client-callable and writes the context on purpose. The replacement:
- exact permitted lists: the insert into `private.dispute_decision_money_context` is `public.admin_decide_dispute` only; references to the table are `public.admin_decide_dispute` only; calls of `private.dispute_lifecycle_blocker` are `public.admin_decide_dispute` only;
- the no-reader checks N-1..N-7 applied to the table and the helper.

Nothing else in M1-B changes in revision 3.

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
- **T-B7, permissions, permitted lists and no-reader checks** (§4.6, as corrected in revision 3).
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
- **(M1-A, revision 3)** The Q-6 class for RC-1..RC-3, as answered, in the M1 record and the register.

## 6. For Codex

### 6.0 Conversation reviews and their rulings

**What these records are:** Codex's reviews, relayed by Josh in conversation. They are **not** GitHub reviews (#267 has none), **not** owner approval and not Phase 7 acceptance. Text in quotation marks is as relayed.

#### 6.0.1 Review of revision 1 (`1f5a8e4`), relayed 2026-12-07 ET

Josh's instruction asked to "Record the R-1..R-4 and A-1..A-7/B-1..B-4 rulings from this conversation explicitly as conversation review". The review supplied explicit rulings through three blockers and two corrections. Revision 2 marked two of the supplied rulings (A-1 and B-3) as having no ruling text. **That was wrong, and it is corrected here.**

| ID | Explicit ruling, as relayed | Effect in this plan |
|---|---|---|
| **A-1** (link shape) | **Blocker 1, "Capture integrity":** "Every opened capture must be finalized or the transaction must fail, including zero-message actions." "Reject messages attributed to a closed capture." "Validate final message cardinality." "Validate context against private transaction state; a custom setting alone is not authorization." "Define exact helper signatures/return shapes." "Cover nesting, caught exceptions, rollback and subsequent commands in the same transaction." | The link shape must meet these. §3.1–3.4, T-A4..T-A9 |
| **A-2** (completeness) | Blocker 1, as above, and: "A deferred foreign key alone is insufficient." | Commit-time constraint trigger, cardinality and copy checks. §3.3, §3.8 |
| **A-7** (retention) | "Keep retention classification as an explicit owner decision." | Owner decision Q-6 (§7.1) |
| **B-2** (condition) | **Blocker 2, "Financial context":** "Define exact before/after snapshot timing and lock order from existing money/lifecycle paths." "Cover concurrent obligation creation, hold/refund changes and payout preparation." "Label the boolean as the copied lifecycle dispute/completion blocker, not overall payout eligibility." "Do not change payout rules." | §4.1–4.3, §4.7 |
| **B-3** (reader and isolation) | **Blocker 3, "Participant-output verification":** "Compare old and new implementations executing the same decision on equivalent fixtures. The decision itself may legitimately change dispute_detail; the new private context must add no participant-visible information." | No participant reader of the context; verified old against new (§4.6). Revision 2 applied the same method to M1-A (§3.12) |
| **B-4** (finance review) | "Do not claim unchanged fingerprints waive finance review." | M1-B needs Codex money review **and** the finance review (§2, §4.8) |
| R-1..R-4, A-3, A-4, A-5, A-6, B-1 | The relayed message contains no text specific to these IDs, apart from the instruction quoted above. This plan attributes no content to Codex for them beyond what is quoted here | A-3..A-6 are settled for M1-A by the review of revision 2 (§6.0.2). A-6 also has explicit text there. R-1..R-4 and B-1 are carried (§6.1, §6.2) |

#### 6.0.2 Review of revision 2 (`0a05307`, merged as `463e7e6`), relayed 2026-12-07 ET

| ID | Explicit ruling, as relayed | Answered in |
|---|---|---|
| RV-1 | "Prepare the existing M1-A plan for implementation; do not restart planning." | This revision. §3 is amended in place |
| RV-2 | "record_job_operation can call offer_next_for_request_internal, which may create a replacement-offer notification or an M2 homeowner notice before the normal recipient loop. Account for every notification actually caused by the command without changing matching behavior." | §3.5.1. Tracing every producer (F-11) also found the `customer_cancel` notices from `transition_job_status`, which revision 2 had also missed. These are counted as well |
| RV-3 | "Cover withdrawal followed by: a replacement offer; exhaustion or consent-needed communication; no additional matching notification; replay and rollback." | T-A13 W-1..W-10 |
| RV-4 | "Do not derive 'expected' counts merely from the capture rows themselves." | §3.5 (where counts come from), §3.5.1, T-A1 literals, T-A13 X-1..X-3, mutations |
| RV-5 | "client-callable SECURITY DEFINER commands intentionally reference private audit/context tables. Use explicit permitted-writer lists and verify that no client reader exposes those tables." | §3.6 W-1..W-10 and N-1..N-7; M1-B's static check corrected the same way (§4.6) |
| RV-6 | "Record Codex's explicit rulings from the previous review accurately; do not leave supplied rulings marked 'not relayed.'" | §6.0.1 |
| RV-7 | The remaining M1-A decisions are "Q-6: an exact retention mapping for each capture-record category" and "K-8: authorization to implement M1-A during Phase 7." | §7.1, §7.2 |
| RV-8 | "Keep M1-B and its finance review separate." | §2 and §4: carried, not proposed for implementation |

**M1-A rulings after both reviews.** RV-7 names Q-6 and K-8 as the only remaining M1-A decisions. Claude reads that as leaving none of A-3, A-4, A-5 and A-8 open for M1-A, and the plan implements them as written below. If that reading is wrong, Codex's review of this revision corrects it.

| ID | Ruling | Basis | Implemented as |
|---|---|---|---|
| A-1 | Link shape L-1, meeting blocker 1 | §6.0.1 | §3.1–3.4 |
| A-2 | Commit-time completeness, not a deferred foreign key alone | §6.0.1 | §3.3 |
| A-3 | Copy recipient, type, severity, title and link; no body | RV-7 (not listed as remaining) | §3.1 |
| A-4 | Capture for every caller of `record_job_operation` | RV-7. RV-2 and RV-3 require the provider withdrawal path, which a provider calls | §3.5, §3.5.1 |
| A-5 | Nested captures push and pop with checks; no refusal | RV-7 | §3.3, T-A7 |
| A-6 | No client reader of the capture records | RV-5 ("verify that no client reader exposes those tables") | §3.6 N-1..N-7 |
| A-7 | Retention is the owner's decision | §6.0.1 | Q-6 (§7.1) |
| A-8 | P-01: bounds 0..2 in code, exact per-target counts pinned in SQL 143 | RV-7. The bounds come from `transition_job_status`'s notice branches, pinned by `6c992180…` (§3.9), not from capture rows (RV-4) | §3.5, T-A1 |

### 6.1 M1's review items, carried (not M1-A decisions)

| ID | M1 item | Input from this reconciliation | Claude's recommendation |
|---|---|---|---|
| **R-1** | The inventory rule (M1 §2.3) and the §3.2 exclusions | F-7 adds a candidate, P-24 `vendor_correct_recipient`. The O2 alert commands and C2a support notices fall under the existing exclusions | Accept the rule. Add P-24, characterized from source. Keep the borderline rows excluded until Q-5 |
| **R-2** | The status vocabulary | M1-A adds a positive "none sent" for the eight paths only | Accept as written |
| **R-3** | D-1 and D-2 as defects | Both hold on `463e7e6` (§1.2; no migration since `273d372`) | Accept both as defects |
| **R-4** | SQL 136's absent-field assertions | It stayed green across eight migrations and would stay green after M1-A and M1-B | Accept. Behavior assertions go in SQL 143 and 144 |

### 6.2 M1-B rulings still open (carried separately; RV-8)

| ID | Ruling | Recommendation |
|---|---|---|
| B-1 | Which decisions get context | Every admin decision; appeals out |
| B-5 | L4 strength | `FOR SHARE` on the obligation, rather than `FOR UPDATE` |

B-2, B-3 and B-4 are ruled (§6.0.1). The finance review's form is for Codex and the owner to set before any M1-B implementation.

## 7. For the owner — the remaining M1-A decisions: Q-6 and K-8 (recommendations, not approvals)

Neither is decided (OWNER-APPROVALS through DEC-2026-081). Answer each by ID: approve, reject or amend.

### 7.1 Q-6 — exact retention mapping for each capture-record category

**The classes available (CFG-011, approved 2026-08-29):**
- "Financial and completed-service records: 7 years";
- "Support tickets and platform messages: 3 years";
- "Operational application logs: 90 days".

The owner applied 90-day operational retention to O3a observations (P-2) and O2 alerts (E-1). No authority read here places M1-A's records.

**The categories:**

| Category | Table | What one row holds | Written when |
|---|---|---|---|
| **RC-1, capture opening** | `private.audit_capture_sessions` | Audit source, acting user ID, transaction ID, parent capture and depth, `opened_at` | An audited command starts its capture |
| **RC-2, captured message metadata** | `private.audit_communications` | Notification ID, recipient user ID, type, severity, title, link, `created_at`. **No body** (A-3) | Each message the command causes |
| **RC-3, closed capture (the binding)** | `private.audit_communication_captures` | Audit source, audit row ID, message count (0 = "none sent"), expected bounds, `closed_at` | The command finishes |

The three always exist together: one RC-1 and one RC-3 per audited action, and 0..n RC-2 rows.

**Claude's recommendation, option A: one unit, 7 years.**

| Category | Class | Period | Clock starts | Deleted |
|---|---|---|---|---|
| RC-1 | Financial and completed-service records | 7 years | RC-3 `closed_at` | Only together with its RC-3 and RC-2 rows |
| RC-2 | Financial and completed-service records (as audit evidence; **not** the platform-message class) | 7 years | RC-3 `closed_at` | Only together with its capture |
| RC-3 | Financial and completed-service records | 7 years | `closed_at` | With its RC-1 and RC-2 rows |

**Why option A:**
- The three rows are the "affected user communication" field of the MPS §9 admin-override audit record. They explain the cancellations, withdrawals, waivers, dispute decisions and package corrections they name.
- Keeping them for less time than the service and financial records those actions concern would recreate D-1 for older records.
- Deleting them as one unit keeps the recorded count equal to the stored rows.
- `public.notifications` keeps its own class (platform messages, 3 years) and is unchanged. The audit copy can outlive the message, which is why there is no foreign key (F-2).

**Alternatives:**
- **Option B:** RC-1 and RC-3 at 7 years, RC-2 at 3 years like platform messages. After 3 years, the binding and its count survive but the recipient list is gone. Stored rows would then no longer match `communication_count`, so any later verification must allow for that.
- **Option C:** 90-day operational (the P-2/E-1 precedent). Not recommended: these are audit evidence, not operational logs, and D-1 would return after 90 days.

**In every option:**
- M1-A builds no purge, scheduler or deletion path. The class is recorded in the M1 record and the register. Any purge is a separate, reviewed package (PD-9).
- CFG-011's legal-hold wording applies only to vendor documents, and nothing here extends it.

**What follows:** the answer is recorded in OWNER-APPROVALS and in the M1-A record before merge (§3.13).

### 7.2 K-8 — authorization to implement M1-A during Phase 7

**The question:** may Claude implement M1-A, as revised here, as one PR within Phase 7 closeout (§3.13)?

**What an approval covers:**
- the migration, SQL 143, the concurrency script, and the pin and record updates;
- local evidence;
- an implementation PR for Codex review and exact-head CI.

**What it does not cover. Each still needs its own instruction:**
- the hosted push before merge (DEC-2026-037);
- the merge, which is the owner's;
- M1-B or its finance review;
- Q-1..Q-5;
- any purge;
- any new message or reason code.

**Claude's recommendation:** approve. D-1 has no money logic and changes nothing participants see. It closes X-6's "affected user communication" field for the eight paths from the migration onward. Answer Q-6 before merge. Implementation can begin before Q-6, because nothing deletes rows.

### 7.3 Carried, not M1-A decisions (unchanged, unapproved, not presented here)

- **Q-1..Q-5**, as written in revision 2 (`0a05307` §7): reason-code sets, messages on silent overrides, matcher counterfactuals, P-20 before-state, borderline characterization.
- **The M1-B part of K-8**: when D-2 is repaired. Claude's earlier recommendation stays: before booking activation, with money review and finance review.

Q-1..Q-5 do not block M1-A, and M1-A answers none of them.

## 8. Not done

- No application or database change, migration, test change or hosted SQL.
- No merge, deployment, CI rerun, email, scheduler, booking or payment change.
- Codex's review of revision 3, Q-6 and K-8 (M1-A) stay open. Q-1..Q-5 and M1-B's timing stay open and are not presented (§7.3).
- No M1-A implementation has started; it waits for K-8.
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
- **Revision 3 (2026-12-07 ET, from `main` `463e7e6`).** Answers Codex's review of revision 2, relayed by Josh (§6.0.2). M1-A prepared for implementation without restarting planning:
  - F-11..F-14: every message producer each command reaches, the matcher's reachable outcomes after a withdrawal, an offer to a provider with no user, and reader precedents;
  - P-04's expected count is `loop_sent + cancel_sent + matcher_sent` (§3.5.1). Revision 2 counted the loop only and missed the matcher's offer and M2 notices and the `customer_cancel` notices. Two read-only expectation helpers; matching unchanged;
  - expected counts are never derived from capture or notification rows (§3.5), proved by T-A13 X-1..X-3;
  - withdrawal tests: replacement offer, consent needed, exhaustion, no additional matching message, replay, rollback, caught exception (T-A13);
  - permission scans replaced by permitted-writer lists W-1..W-10 and no-reader checks N-1..N-7 (§3.6); M1-B's static check corrected the same way (§4.6);
  - three drift pins (§3.9); M1-A implementation package and rollout (§3.13);
  - §6.0 records both reviews' explicit rulings as given. A-1 and B-3, which revision 2 wrongly marked as having no ruling text, are recorded with their blocker text;
  - §7 presents only Q-6 (exact retention mapping RC-1..RC-3) and K-8 (M1-A authorization). Q-1..Q-5 and M1-B carried (§7.3).
