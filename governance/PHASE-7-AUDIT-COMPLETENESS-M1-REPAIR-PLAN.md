# Phase 7 M1 — audit-gap repair plan for D-1 and D-2 (TRACE-162, closeout checklist item 6)

**Status:** **PLAN FOR REVIEW (Codex).** Documentation only. It repairs nothing, approves nothing and decides no policy. Not Phase 7 acceptance.
**Base:** `main` `273d372` (#266, M2, merged by the owner 2026-12-07 16:00:05 UTC). Branch `claude/phase7-m1-audit-repair-plan`. No application or database change, no migration, no hosted query or push, no CI rerun, merge, deployment, email, scheduler, booking or payment activation. Sentry reporting stays dormant; O3b stays postponed. M2 is not repeated here.
**Date:** 2026-12-07 (America/New_York).
**Governs:** MPS §9 ("Each admin override should record actor, timestamp, reason code, free-text detail, before/after values, affected user communication, and related financial event"); MPS §6.5 (manual financial changes: reason, immutable audit record, restricted role); MPS §10 (messages "auditable"); AGENTS approved configuration ("disputes held"); CFG-011 (retention). Requirement IDs: TV-4, X-6, M1 D-1 and D-2.
**Read:** [AGENTS.md](../AGENTS.md); [M1 record](PHASE-7-AUDIT-COMPLETENESS-M1.md) and [SQL 136](../supabase/tests/136_admin_audit_completeness.sql); [follow-up register](PHASE-7-FOLLOW-UP-REGISTER.md) item 6 and card K-8; [OWNER-APPROVALS](OWNER-APPROVALS.md) through DEC-2026-081 (none decides K-8, Q-1..Q-5, D-1 or D-2); [C2b](PHASE-7-HOMEOWNER-NOTICES-C2B.md), [K-2](PHASE-7-VENDOR-PRICING-NOTICES-K2.md) and [M2](PHASE-7-MATCHING-MEASUREMENT-M2.md) records for what changed after M1.

## 0. Summary

The plan splits D-1 and D-2 into two packages that can be reviewed and shipped separately:

- **M1-A, audit communications (D-1, no money logic).** One additive migration with:
  - two private, append-only tables;
  - one trigger on `public.notifications` that does nothing unless an audited command has opened a capture;
  - eight command restatements that open a capture, run their unchanged body, then bind the capture to the audit row they wrote.

  Result: each audited action records exactly the in-app messages it created: recipient, type and title, stored as copies. It also records "none sent" explicitly. Rollback and replay keep their current behavior. No money or matcher function changes, and the money fingerprint and matcher pin stay as they are.
- **M1-B, dispute decision financial context (D-2, money-sensitive).** One additive migration with:
  - one private, append-only table;
  - one private read-only helper;
  - a restatement of `admin_decide_dispute`.

  Each admin dispute decision then records which financial record it concerns: the job's obligation, if any, and the open holds, refund authorizations and payout items that exist at that moment. It also records whether the homeowner-dispute condition that blocks payout applied before and after the decision. It creates no money record, changes no payout rule and calls no money function that writes. The record says what was in place, not that money moved.

Neither package needs a reason-code set (Q-1) or a new message (Q-2). Section 6 restates M1's R-1..R-4 for Codex, together with this plan's own rulings. Section 7 restates Q-1..Q-5 and K-8 for the owner, with recommendations that are not approvals.

## 1. Reconciliation with current `main`

### 1.1 What was observed, and how

| Source | Observation (2026-12-07 ET) | Kind |
|---|---|---|
| GitHub | `main` `273d372` = #266 merge (head `ae5851c`), merged by the owner 16:00:05 UTC. No open PRs | Fresh |
| GitHub Actions on `273d372` (push) | CI 47860936769 success (16:00:08–16:29:35 UTC): `backend`, `lifecycle`, `application`, `browser (1)`, `(2)`, `(3)`. The backend log shows SQL 136 `ok` in both passes, `Files=135, Tests=10155, Result: PASS`. Analytics privacy 47860936990 and Error reporting privacy 47860936601 success. Check runs `Supabase Preview` success. Vercel status "Deployment has completed" 16:00:37 UTC (Production READY not read) | Fresh |
| GitHub Actions on `ae5851c` (#266 head) | CI 47854869863 (`pull_request`) success; Analytics privacy 47854869617 and Error reporting privacy 47854869661 success; push CI 47854854963 cancelled (concurrency group) | Fresh |
| GitHub Actions, previous `main` | CI 47853188141 on `7ee1ceb` (#264) **failure**: `browser (2)` failed, the other jobs passed. Not investigated and not rerun. The next `main` run (above) passed | Fresh |
| Local `phase5-isolated` stack | 250 migrations, latest `20261214001000`, the same set as `main`. It is not a clean replay of `273d372`. The function hashes below equal the pins in SQL 140 and SQL 141, and the money fingerprint equals `61\|eb3f9702…` | Fresh, local only |
| Hosted | Not read. The only hosted facts here are recorded ones: the M2 push and readback 2026-12-07 15:29 UTC ([M2 record](PHASE-7-MATCHING-MEASUREMENT-M2.md) §5.1) | Recorded |

Codex's review of M1 (#225, head `25bb041`, merged 2026-11-29 23:15 UTC) is **not recorded**: the PR has no review, and no ruling appears in the records. That is why section 6 restates R-1..R-4.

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
| P-13 | `admin_suspend_package` (`20261213001000`, `0fd6b661…`) | Direct insert | Vendor body only (K-2) | Yes |
| P-23 | `admin_propose_replacement` (`20261102001000`, `2ba42d0f…`) | `notify_user` | No | Yes |

**D-2 still holds.** `public.money_payable` (`93afc272…`) refuses payout while `service_requests.disputed` is set, while the job's status is outside the completed set, while any dispute on the job is not `resolved`, or while an appeal ticket is open. `admin_decide_dispute` → `admin_resolve_dispute` moves a dispute to `resolved`, clears `disputed` and resolves the tickets. `dispute_decisions` still names no obligation, hold or money event.

### 1.3 Facts that shape the repair (new in this plan)

- **F-1. Callers cannot learn a message's ID.** `notify_user` returns `void`. Five functions insert directly: `create_job_offer_internal` (fingerprinted), `admin_suspend_package`, `admin_send_package_draft`, `admin_send_promotion_for_vendor_approval` and `private.record_matching_run` (M2). A design that needs the ID from the producer would change the fingerprinted function.
- **F-2. A key stored on the message would not be audit evidence.** `authenticated` holds table-level `INSERT`, `UPDATE` and `DELETE` on `public.notifications`. RLS lets a recipient update every column of their own rows (policy "Users can mark own notifications read") and delete them, and lets an admin insert rows directly. So a column on the message could be rewritten or deleted by its recipient. This overlaps PD-10 (notification-table hardening) and is **not repaired here**.
- **F-3. The order of writes varies.** P-01 writes the message before its audit row. P-03 writes the offer and its message, then the `job_events` row. A capture therefore has to wrap the whole command, not follow the audit insert.
- **F-4. Which money check reads which dispute.** The homeowner-dispute payout condition is in `public.money_payable`, which is **outside** the promotion-money fingerprint. `private.money_payable` is inside the fingerprint. It checks `money_obligations.dispute_open`, which the payment-event functions set for a *payment-provider* dispute, not for the homeowner's dispute. Each request has at most one obligation (`money_obligations_service_request_id_key`).
- **F-5. Participants read `dispute_decisions`.** `dispute_detail` shows each decision row to the homeowner and the provider (action, from/to, version, notes, time, and who in general terms). Financial context must not be added to that row.
- **F-6. The decision row is written too early to show the result.** The trigger `private.dispute_record_decision` writes the row during `admin_resolve_dispute`'s `UPDATE public.disputes`. At that point `service_requests.disputed` and the ticket statuses have not been changed yet. The state *after* the decision can only be read at the end of `admin_decide_dispute`.
- **F-7. A new correction path appeared after M1 (for R-1).** `vendor_correct_recipient` (DEC-2026-075, `20261209001000`) writes `public.vendor_recipient_corrections`. From the source only (C), it records:
  - actor, timestamp and free-text reason: Present;
  - before/after (`previous_email` → `corrected_email`): Present;
  - reason code: Absent;
  - message: none sent in-app;
  - financial event: N/A.

  It is not in SQL 136 and is not part of D-1 or D-2.
- **F-8. Relevant to Q-3.** Since M2, `private.matching_runs` records each automatic matching run that changes state, with its outcome and offer. An override (`create_job_offer` with `_force`) does not write a run, so what the matcher would have offered at override time is still not recorded.
- **F-9. No existing pattern for a deferred check.** The schema has no deferrable foreign key, so using one (§3.5) would be the first.

## 2. Packages and what each excludes

| | M1-A (D-1) | M1-B (D-2) |
|---|---|---|
| Money logic | None. Two restated functions (`record_job_operation`, `admin_record_waiver_adjustment`) compute cancellation and waiver terms. Their bodies must be unchanged apart from the capture lines (§3.9) | Reads money tables. Changes no money function, rule or record |
| Fingerprint | Unchanged (`61\|eb3f9702…`); matcher pin unchanged (`11\|4d495843…`) | Unchanged; adds a pin on `public.money_payable` (§4.3) |
| Review | Codex | Codex money review (K-8 recommendation). Whether the finance review must re-sign: ruling B-4 |
| Order | Either order. If both land, M1-B restates `admin_decide_dispute` again on top of M1-A's version | |

**Not in either package:**
- reason-code columns or sets (Q-1);
- new messages, or capture on paths that send none (Q-2);
- matcher counterfactuals (Q-3);
- finance before-state (Q-4);
- the borderline commands and the new path F-7 (Q-5, R-1);
- E-1 and E-3 tests: these could be a separate test-only package using the SQL 043/048 money fixtures;
- E-2 hosted readback (TV-5);
- notification hardening (PD-10);
- any purge (PD-9).

## 3. M1-A — linking an audit action to the messages it created (D-1)

### 3.1 Shape (recommended, L-1; Codex ruling A-1)

**`private.audit_communication_captures`**, one row per audited action:

| Column | Meaning |
|---|---|
| `capture_id uuid` primary key | Generated by the command |
| `audit_source text` | One of a fixed list: `admin_request_actions`, `job_events`, `job_operations`, `job_operation_adjustments`, `dispute_decisions`, `review_history`, `vendor_package_price_corrections`, `job_replacement_proposals` |
| `audit_row_id uuid` | The audit row's primary key. For `admin_request_actions` this is `request_key` |
| `communication_count integer` | The number of messages captured. **0 means "none sent", recorded positively** |
| `created_at timestamptz` default `now()` | |

Unique on (`audit_source`, `audit_row_id`).

**`private.audit_communications`**, one row per message created while a capture is open:

| Column | Meaning |
|---|---|
| `notification_id uuid` primary key | **No** foreign key, because the recipient may delete the message (F-2), and PD-9 may purge it |
| `capture_id uuid` | References the captures table (§3.5) |
| `recipient_id uuid` | Copied at insert |
| `type text`, `severity text`, `title text`, `link text` | Copied at insert |
| `created_at timestamptz` | |

The message body is **not** copied (ruling A-3). Since C2b and K-2 the bodies on these paths are standard wording, and the type and title identify the message.

Both tables are append-only and refuse truncation (`private.refuse_history_change`, as on `admin_request_actions`). Their retention class under CFG-011 is open (§3.10).

### 3.2 Mechanism

1. **`private.audit_capture_begin() returns uuid`.** Generates `capture_id`. Saves the current value of the transaction-local setting `mercurius.audit_capture` (the setting style `admin_decide_dispute` already uses for `mercurius.dispute_key`), sets it to the new ID, and returns both.
2. **`private.audit_capture_communication()`**: an `AFTER INSERT … FOR EACH ROW` trigger on `public.notifications`. When the setting is empty it returns at once, so every other producer behaves exactly as today. Otherwise it inserts one `audit_communications` row from `NEW`. It captures direct inserts too, including the fingerprinted `create_job_offer_internal`, without changing them.
3. **`private.audit_capture_end(capture uuid, prior text, source text, row_id uuid)`.** Counts the captured rows, inserts the `audit_communication_captures` row and restores the saved setting.

Each restated command calls `begin` **after** its replay and stale-version checks, runs its body unchanged, finds its own audit row (by its key, or by `RETURNING` where it inserts the row itself), then calls `end`.

### 3.3 Paths and the exact changes

| Path | Restated function | Audit row bound | How the row is found | Replay or retry today |
|---|---|---|---|---|
| P-01 | `public.admin_transition_job_status_expected` | `private.admin_request_actions` | `request_key = p_key` | `admin_request_action_replay` returns before the body |
| P-03 | `public.create_job_offer` | `public.job_events` (`admin_offer_override`) | The event's ID for `offer_id = result`. `log_job_event` does not return the ID, so the row is selected back | No key. A repeat creates a second offer only if the matcher guards allow it. The test pins whatever happens |
| P-04 | `public.record_job_operation` | `public.job_operations` | `(job_id, operation_key)` | Returns the prior row before the body |
| P-05 | `public.admin_record_waiver_adjustment` | `public.job_operation_adjustments` | `(job_id, adjustment_key)` | Returns the prior row before the body |
| P-07 | `public.admin_decide_dispute` (wraps `admin_resolve_dispute`, which stays unchanged) | `public.dispute_decisions` | `(actor_id, request_key)` | Returns before the body |
| P-08 | `public.moderate_job_review` | `public.review_history` | `RETURNING id` | Stale version refused; no key |
| P-13 | `public.admin_suspend_package` | `private.vendor_package_price_corrections` | `RETURNING id` | Stale `updated_at` refused |
| P-23 | `public.admin_propose_replacement` | `public.job_replacement_proposals` | `(job_id, proposal_key)` | Returns the prior row before the body |

`admin_assign_contractor` is not restated: it delegates to `create_job_offer` and is captured through it. Signatures, grants, return values and error codes stay the same, so no application or generated-type change is needed.

`record_job_operation` is also called by homeowners and providers. Ruling A-4 decides whether the capture applies to every caller (recommended: one record for one table) or only when `is_admin`.

### 3.4 Replay and retry

- A replay returns before `begin`, so it writes no capture and no message, and the original capture stays the only one.
- A stale or refused call raises before or during the body. The transaction rolls back and nothing remains.
- The unique key on (`audit_source`, `audit_row_id`) makes a second binding for the same audit row fail loudly.

### 3.5 Transaction rollback and completeness

- **Rollback.** Everything happens in the command's transaction: the setting, the trigger rows and the binding. If the command raises after a message was written, all of it rolls back. No orphan link or message survives.
- **Completeness (ruling A-2).** The risk is a capture opened but never bound. Two options:
  - **(a) Recommended:** `audit_communications.capture_id` references the captures table as `DEFERRABLE INITIALLY DEFERRED`, so a commit with unbound captured messages fails (23503). This would be the schema's first deferrable key (F-9).
  - **(b)** `end` raises if the trigger rows for the capture do not equal the count it is about to write. This cannot detect a missing `end` call.

### 3.6 Nesting

`begin` saves the previous setting and `end` restores it, so an audited command called inside another gets its own capture, and the outer command's later messages go back to the outer capture. Today no audited command calls another one: `admin_assign_contractor` → `create_job_offer` is a delegation, not two audited actions. A nested call that skips `end` is caught by ruling A-2 (a). Ruling A-5 is whether an inner audited call should instead refuse while an outer capture is open.

### 3.7 Permissions

- The tables are in `private`, owned by `postgres`, with RLS enabled, no policies and no grants to `anon`, `authenticated` or `service_role`, as with `private.matching_runs`.
- The helper and trigger functions are `SECURITY DEFINER` with `search_path ''`, and `EXECUTE` is revoked from `public`, `anon` and `authenticated`.
- No client reader is added (ruling A-6). Evidence is read through SQL tests and owner-authorized SQL.
- A client cannot open a capture. No client-callable function sets a setting named or valued by its caller: the 8 that call `set_config` use fixed names. A capture opened without a matching `end` fails at commit under A-2 (a).

### 3.8 History

There is no backfill. Rows written before the migration keep M1's "not linked" status. The weak link M1 describes (same request or provider plus transaction time) is not upgraded into evidence. M1 §4 is updated to say the field is Present for rows written after the migration only.

### 3.9 Behavior preservation

For each of the eight functions, the PR shows a normalized diff of `pg_get_functiondef` before and after that contains only the capture lines. K-2 used the same "restated from a clean replay, body only" method.

The baseline hashes are those in §1.2. SQL 140 Z (`record_job_operation`, `admin_record_waiver_adjustment`, `moderate_job_review`) and SQL 141 Z (`admin_suspend_package`) are updated to the new hashes in the same PR, with that diff as the reason. These stay unchanged:
- `admin_resolve_dispute`'s pin;
- `notify_user`;
- `create_job_offer_internal`;
- the money fingerprint;
- the matcher pin.

### 3.10 Alternatives not recommended, and one open classification

| Option | Why not |
|---|---|
| L-2: an audit key column on `notifications` | Recipients can rewrite or delete their rows (F-2). Every producer, including the fingerprinted one, would have to pass the key |
| L-3: find "this transaction's" messages by `xmin` | Inserts inside a PL/pgSQL exception block get a subtransaction ID. Rows updated in the transaction also match. It also over-captures when one transaction runs several commands, as SQL tests do |
| L-4: make `notify_user` return the ID | Misses the direct inserts, so the fingerprinted function would have to change, and all 28 callers would be touched |

**Retention, open.** CFG-011 sets 7 years for financial and completed-service records and 3 years for platform messages. Whether the new rows follow the audit record they name or the message (PD-9) is not decided by any authority read here. Neither package deletes anything. Ruling A-7 asks Codex to place them, or to send the question to the owner.

### 3.11 Tests (new SQL 143; synthetic `example.invalid` users; rolled back)

- **Per path (P-01, P-03, P-04, P-05, P-07, P-08, P-13, P-23):**
  - one capture row naming the audit row;
  - one communication row per message, with the recipient, type and title copied;
  - `communication_count` equal to the measured notification delta, using SQL 136's before/after counting;
  - P-01's `scheduled→pending` records `count = 0` (none sent).
- **Replay:** a second call with the same key writes no capture, communication or message (P-01, P-04, P-05, P-07, P-23). A stale retry (P-08, P-13) is refused and writes nothing. A second P-03 call: whatever it does is pinned.
- **Rollback:** a fault trigger created in the test, as in SQL 120's `test_claim_fault`, raises on the capture insert after the message was written. Afterwards no notification, communication or capture remains.
- **Completeness:** with the setting open and no `end`, `set constraints all immediate` raises 23503 under A-2 (a).
- **Isolation:**
  - a message written with no capture open (for example `homeowner_raise_dispute`) creates no communication row;
  - after `end`, the setting is restored;
  - a nested begin/end restores the outer capture.
- **Permissions:** both tables refuse `authenticated` and `anon`; the helpers are not executable by `authenticated`; `UPDATE`, `DELETE` and `TRUNCATE` are refused.
- **Pins:**
  - the eight restated functions with their grants;
  - SQL 140 Z and SQL 141 Z updated;
  - the money fingerprint `61|eb3f9702…` and the matcher pin `11|4d495843…` unchanged.
- **Mutation checks:** at least three:
  - the trigger ignores the setting;
  - `end` drops the restore;
  - one command calls `begin` before its replay check.
- **SQL 136 is kept as is.** Its audit-row assertions remain true because the audit tables do not change. Its header and M1 §4 gain a pointer to SQL 143.

### 3.12 Rollout (M1-A)

1. Owner instruction to implement. Codex review of the PR, including exact-head CI and the restatement diffs.
2. Hosted, with the owner's authorization (DEC-2026-037), **before merge**:
   - readback of the eight hashes and the fingerprint;
   - `supabase db push --linked --dry-run` (only the M1-A migration);
   - push;
   - readback: both tables at 0 rows and owner-only; the trigger present; the new hashes; fingerprint and matcher pin unchanged.

   The migration is additive and the signatures do not change, so the live site works before and after the deploy.
3. Merge, which deploys. A read-only production check is recorded separately. Nothing is activated.

## 4. M1-B — the financial context of a dispute decision (D-2)

### 4.1 What is recorded, and what it is not

**`private.dispute_decision_money_context`**, one row per admin dispute decision:

| Column | Meaning |
|---|---|
| `decision_id uuid` primary key | References `public.dispute_decisions(id)` |
| `dispute_id`, `job_id` | |
| `obligation_id uuid` null | The job's obligation, if one exists (F-4: at most one) |
| `open_hold_ids uuid[]` | `money_holds` on the obligation with no resolution |
| `pending_refund_authorization_ids uuid[]` | Refund authorizations not refunded or released |
| `payout_item_ids uuid[]` | `money_ach_items` already created for the obligation |
| `dispute_condition_before boolean`, `dispute_condition_after boolean` | Whether `public.money_payable`'s homeowner-dispute condition (§4.3) would refuse payout, read before `admin_resolve_dispute` runs and after it returns |
| `context_version text` | Code-defined, for example `dispute-money-context-v1` |
| `created_at timestamptz` | |

- **It is not** a hold, a release, a money journal entry or a payout decision.
- `dispute_condition_after = false` means only that this one condition no longer refuses payout. Payout still needs every other check in `public.money_payable` and `private.money_payable`: 48 hours after the homeowner's confirmation, no open hold, no pending refund, vendor eligibility, and the payment and reconciliation checks. Those other checks are **not** evaluated or recorded. The record and its test names say so.
- With no obligation (the case today, since payments are not active per the records), the row records `obligation_id` null and empty arrays. That is true, and it is the evidence that no financial record existed.

### 4.2 Where and when it is written

Only `public.admin_decide_dispute` is restated:
- after its replay and stale checks: read `dispute_condition_before` and the job's obligation;
- `perform admin_resolve_dispute(...)`, unchanged;
- read `dispute_condition_after` and the arrays;
- find the decision row by (`actor_id`, `request_key`) and insert the context row.

It is not written by the trigger, because the trigger fires before the request and ticket updates (F-6). It is not written on `dispute_decisions`, which participants read (F-5).

**Scope (ruling B-1).**
- **Recommended:** every admin decision (`vendor_contacted`, `escalated`, `resolved`), because all of them go through the same command.
- **Not covered:** the homeowner's appeal (`appeal_dispute_resolution`, two overloads). An appeal re-establishes the condition, but it is the homeowner's action, not an admin override.

### 4.3 The dispute condition and drift

`private.dispute_payout_condition(job uuid) returns boolean` is a `STABLE`, read-only copy of the dispute clause in `public.money_payable`:
- `disputed`;
- status outside the completed set;
- an unresolved dispute;
- an open appeal ticket.

**Recommended (ruling B-2):** leave `public.money_payable` unchanged and pin its definition hash (`93afc272…`) in SQL 144. Any later change to the payout condition then fails the test until the copy is reviewed. The alternative, moving the clause into the shared helper and restating `public.money_payable` to call it, removes the copy but restates a payout function. That alternative is a money change. The helper never calls `public.money_payable`, which locks rows and writes completion evidence.

### 4.4 Permissions and readers

The table follows §3.7: private, RLS enabled, no grants, append-only. The helper's `EXECUTE` is revoked from clients. No reader is added (ruling B-3).
- `dispute_detail` is unchanged, so homeowners and providers see nothing new.
- Who may read financial context later (operations, finance authority only) is a separate decision.

### 4.5 Replay and rollback

A replay returns before any read, so it writes no context row. The context row is in the decision's transaction, so it rolls back with it. The primary key on `decision_id` refuses a second row for the same decision.

### 4.6 Fingerprints

No function in the promotion-money fingerprint changes (`61|eb3f9702…`). `public.money_payable` is outside the fingerprint (F-4) and also unchanged.

**Ruling B-4:** since the fingerprint does not move, the finance review's re-sign rule ([PRICING-FINANCE-REVIEW](PRICING-FINANCE-REVIEW.md) §10) is not triggered. Recommended: Codex money review only. Codex may require the two-person record anyway, because the change reads payout state.

### 4.7 Tests (new SQL 144)

- **No obligation:** a decision to `resolved` records `obligation_id` null, empty arrays, `before = true`, `after = false`.
- **With synthetic money fixtures** (an obligation, a hold placed and released, a refund authorization, a payout item, as in SQL 043/048):
  - the arrays name exactly the open items at that moment;
  - a released hold is not listed;
  - `before` and `after` are correct for `vendor_contacted` (true, true) and `resolved` (true, false);
  - `resolved` with an appeal ticket still open from an earlier version gives `after = true`.
- **No side effects:** row counts in every money table are equal before and after each decision; `money_completion_evidence` is unchanged; `money_journals` is unchanged.
- **Replay and stale:** no second row.
- **Rollback:** a fault-trigger test as in §3.11.
- **Isolation:** the homeowner's and provider's `dispute_detail` output is byte-identical before and after.
- **Permissions:** as in §3.11.
- **Pins:**
  - `admin_decide_dispute` (new);
  - `admin_resolve_dispute` and `private.dispute_record_decision` unchanged;
  - `public.money_payable` `93afc272…`;
  - the money fingerprint.
- **Mutations:**
  - the helper drops the appeal clause;
  - `after` is read before `admin_resolve_dispute`;
  - context is written on replay.

### 4.8 Rollout (M1-B)

As §3.12, with a Codex money review in place of the ordinary review. The hosted readback adds the `public.money_payable` hash and 0 rows in the new table. **K-8 recommendation:** before booking activation. It must not be merged in the same PR as any payment activation.

## 5. Records to update when a package lands (not now)

- M1 §4: P-01, P-03, P-04, P-05, P-07, P-08, P-13 and P-23 communication cells become "Present (linked, SQL 143), for rows after `<migration>`". The P-07 financial-event cell becomes "Present as context (SQL 144)". The totals change accordingly.
- M1 §5.1: D-1 and D-2 get dated closure notes. The original text is kept.
- SQL 136 header: a pointer to SQL 143 and 144.
- The register's M1 row and item 6, TRACE-162 and the handoff.

## 6. For Codex

### 6.1 M1's review items, unchanged, with input from this reconciliation

| ID | M1 item | Input from this plan | Claude's recommendation |
|---|---|---|---|
| **R-1** | The inventory rule (M1 §2.3) and the §3.2 exclusions, especially the borderline rows | F-7 adds a candidate, P-24 `vendor_correct_recipient`. The O2 alert commands and C2a support notices fall under the existing "operations tooling" and "support" exclusions | Accept the rule. Add P-24 to M1 §3.1 as characterized from source. Keep the borderline rows excluded until Q-5 is answered |
| **R-2** | The status vocabulary ("Implied"; "N/A" where an approved decision says nothing is sent) | M1-A adds a positive "none sent" (`count = 0`) for the eight paths only. Rows written before it stay as characterized | Accept as written |
| **R-3** | D-1 and D-2 as implementation defects rather than policy questions | Both still hold on `273d372` (§1.2). Neither repair needs a policy answer | Accept both as defects |
| **R-4** | Whether SQL 136's absent-field assertions are the right form of characterization | It stayed green across eight later migrations, and it would stay green after M1-A and M1-B, because they add tables rather than change audit rows | Accept. Behavior assertions go in SQL 143 and 144, not in 136 |

### 6.2 This plan's rulings

| ID | Ruling | Recommendation |
|---|---|---|
| A-1 | Link shape | L-1 (§3.1–3.2) |
| A-2 | Completeness check | (a) deferred foreign key, the schema's first |
| A-3 | What is copied from the message | Recipient, type, severity, title and link. No body |
| A-4 | `record_job_operation` capture | Every caller |
| A-5 | Nested audited calls | Save and restore; no refusal |
| A-6 | Client reader for communications | None in M1-A |
| A-7 | CFG-011 class of the new rows | Classify with the audit record named, or send to the owner |
| B-1 | Which decisions get context | Every admin decision; appeals out |
| B-2 | Dispute condition | A copy plus a hash pin of `public.money_payable` |
| B-3 | Reader for financial context | None in M1-B |
| B-4 | Finance review re-sign | Not triggered (fingerprint unchanged); Codex money review |

## 7. For the owner — Q-1..Q-5 and K-8 (recommendations, not approvals)

None of these is decided (OWNER-APPROVALS through DEC-2026-081). Answer each by ID with approve, reject or amend.

| ID | Question (M1 §5.2) | Claude's recommendation | What follows |
|---|---|---|---|
| **Q-1** | Which reason-code sets apply, and to which paths? | This plan proposes **no** sets. Two choices: supply the sets (owner-authored), or record that Phase 7 relies on required free text plus the DEC-2026-010 criteria, with reason codes revisited before the Phase 9 cohort. Claude does not choose between them, because the sets themselves would be new policy | With sets: a separate package adds the columns, without changing M1-A or M1-B. Without: X-6 closes the reason-code field by disposition |
| **Q-2** | Which overrides must tell the affected user where nothing is sent (P-01 `scheduled→pending`, P-09, P-10, P-11, P-12, P-15, P-19)? | Decide through the NM-1 owner-choice process, path by path. P-19 belongs with PD-3, because MPS §9 names the payout-exception communication. **No recommendation on whether the others should send a message**, because that would be a new notification policy | Any new producer later joins M1-A's capture |
| **Q-3** | Does "preserves the pre-override result" (MPS §6.2) mean the request's prior state or the matcher's would-be offer? | The prior state, which `create_job_offer` already records. M2's run record (F-8) keeps the latest automatic outcome. A counterfactual at override time is not built in Phase 7 | No code if approved |
| **Q-4** | Is the stored command plus the kernel ledger row enough before/after for finance reviews (P-20)? | Yes: MPS §6.5's reason, immutable record and restricted role are met, and the ledger row is the money before/after | No code if approved |
| **Q-5** | Should the borderline commands be characterized as overrides? | Characterize them, and P-24, as a test-only extension alongside E-1, with no repair until gaps are known | Tests only |
| **K-8** | Answer Q-1..Q-5, and set when D-1 and D-2 are repaired | (i) Codex rules on R-1..R-4 and §6.2 first. (ii) D-1 (M1-A) within Phase 7 closeout. (iii) D-2 (M1-B) before booking activation, money-reviewed, as the card already recommends. Each package needs an implementation instruction and, before merge, a hosted push authorization | Sets the repair order. No implementation is authorized by this plan |

## 8. Not done

- No application or database change, migration, test change or SQL run against hosted.
- No merge, deployment, CI rerun, email, scheduler, booking or payment change.
- Codex's M1 review, Q-1..Q-5 and K-8 stay open.
- Codex's final-code reviews listed in register item 1 stay outstanding, including M2 (#266, `ae5851c`; no review recorded).
- O3b stays postponed. Sentry stays dormant.
