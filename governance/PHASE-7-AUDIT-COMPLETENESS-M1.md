# Phase 7 M1 — admin override and manual-correction audit completeness (TRACE-162, TV-4)

**Status:** **CHARACTERIZATION FOR REVIEW (Codex).** Tests and documentation only. No application or database change, no migration, no audit-record change, no hosted query or traffic. Not merged or deployed. No email activation, scheduler, booking or payment change. Not Phase 7 acceptance. It approves no deferral and decides no policy.
**Repair plan (added 2026-12-07 ET; the record below is unchanged):** [M1 repair plan](PHASE-7-AUDIT-COMPLETENESS-M1-REPAIR-PLAN.md), from `main` `273d372`, for Codex review. D-1 and D-2 still hold; nothing is repaired yet. This record's Codex review is not recorded.
**M1-A (added 2026-12-07 ET; the characterization below is unchanged):** D-1 is implemented for Codex review in [M1-A](PHASE-7-AUDIT-COMPLETENESS-M1A.md) (migration `20261215001000`, DEC-2026-082/083). From the migration onward, each of P-01, P-03, P-04, P-05, P-07, P-08, P-13 and P-23 binds the messages it causes (or "none sent") to its audit row in private capture records (SQL 143). Earlier messages stay unlinked. D-2 (M1-B) is not repaired.
**M1-B (added 2026-12-07 ET; the characterization below is unchanged):** D-2 is implemented for Codex money review in [M1-B](PHASE-7-AUDIT-COMPLETENESS-M1B.md) (migration `20261216001000`, DEC-2026-084); not merged or pushed to hosted, and the finance review is outstanding; its retention is M1 Q-7 option A (DEC-2026-085, seven years). From the migration onward, each admin dispute decision (P-07) records, in a private append-only row, the job's money obligation, open holds, pending refund authorizations and payout items, and the copied lifecycle dispute/completion blocker before and after (SQL 144). The blocker is not payout eligibility. Earlier decisions keep no context.
**Base:** work started on `main` `3988989` (#223 O1 merged), fetched 2026-11-29 ET. #224 (C1) was open then and was not touched by this package. It merged as `85715cf` (16:17 ET) during the session. The work was then moved onto `85715cf`: no M1 file overlaps C1's, apart from appends to the TRACE-162 row and the handoff. The full suite was rerun on that base (§6).
**Branch:** `claude/phase7-m1-audit-completeness`.
**Date:** 2026-11-29 (America/New_York).
**Authority:**
- The owner's M1 instruction (2026-11-29 ET).
- [Scope-freeze proposal](PHASE-7-SCOPE-FREEZE-PROPOSAL.md) TV-4 → package M1: "MPS §9 field table with characterization tests; gaps go to the owner". X-6 needs "TV-4 done, with each MPS §9 gap fixed or explicitly decided". M1 does the table; fixing and deciding come later.
- MPS §9 (approved, OWNER-APPROVALS line 9): "Each admin override should record actor, timestamp, reason code, free-text detail, before/after values, affected user communication, and related financial event."
- Related MPS rules: §2 (manual actions need "reason codes, customer communication, and audit records"); §4 admin cells ("override with reason", "correction with reason", "send/correct with reason", "restricted finance authority", "restricted resolution authority", "authorized moderator"); §6.2 ("Admin override requires a reason and preserves the pre-override result"); §6.5 ("Manual financial changes require a reason, immutable audit record, and restricted role; high-risk changes require second-person approval"); §10 (messages "auditable").
- [Analytics coverage contract](PHASE-7-ANALYTICS-COVERAGE-CONTRACT.md) §6.6: O-1 (admin override, "MPS §9 field completeness … is not characterized here") and O-3 (manual correction).
- Existing records: [Phase 6.13 admin operations](PHASE-6-ADMIN-OPERATIONS-BRIEF.md) (DEC-2026-057) and the [notification contract NM-1](PHASE-7-NOTIFICATION-CONTRACT.md) (who each command notifies).

## 1. Outcome

- **Inventory:** 23 paths (§3): the records AC-1 O-1 and O-3 name, plus the admin commands the MPS §4 and §6.5 cells cover. Three of the 23 have no live client command.
- **Field table:** §4 covers 7 fields on each of the 23 paths, with the source of each value.
- **Tests:** new SQL 136. It runs the real commands of 11 paths (13 calls: P-01, P-02, P-03, P-07, P-08, P-09, P-12, P-13, P-14, P-15, P-19) as a synthetic admin or finance operator. It also pins the column set of 25 audit tables plus `notifications`. Run directly it gives 72/72; the full suite passes (§6). Other paths reuse existing tests, cited per row.
- **Findings (§5):** 2 implementation defects, 5 policy questions, 3 evidence gaps. None repaired.

Short version: actor, timestamp and free-text reason are recorded on all 21 paths that have a record. Before/after is recorded, or follows from the event, on all but two. The gaps are three fields:
- **Reason code:** only review moderation has one.
- **Communication:** no audit record names the message it caused. The message table has no key that could name the audit record.
- **Financial event:** linked on the finance-authority paths. Absent from the dispute decision, which changes payout eligibility.

## 2. Method

### 2.1 Field status vocabulary

| Status | Meaning |
|---|---|
| **Present** | Stored on the audit record, or on a row written in the same transaction that names the audit record or the same business key |
| **Implied** | Not stored as a value, but fixed by the record type: a one-direction event whose prior state the command checks (e.g. a hold placed, a line dismissed) |
| **Partial** | Part of the value is stored (e.g. the after state only, or a copy of payment state without a reference) |
| **Absent** | Not stored, and the field applies |
| **N/A** | The field cannot apply (no money involved), or an approved decision says the path sends nothing. M1 does not invent a requirement here |
| **None sent** | (Communication only.) The command writes no message, and no authority decides whether it should. This is reported as a policy question (Q-2), not as a defect |

**Reason code** means a value from a defined set, separate from the free text. An operation type (`kind`, `operation`, `action`) is not a reason code: it says *what* was done, not *why*.

**Affected user communication** is judged against the in-app channel (`public.notifications`), the only channel these commands write. NM-1 owns whether each message is correct. M1 asks only whether the audit record captures it.

### 2.2 Evidence codes

- **T:** asserted in SQL 136 through the real command (step ID given).
- **S:** column set pinned in SQL 136 Part S.
- **E:** existing test, by file.
- **C:** source read of the current local definition only (`pg_get_functiondef`, clean replay of `main`'s 242 migrations).

### 2.3 Inventory rule

A path is in scope if it is one of these:
- it writes a record AC-1 O-1 or O-3 names;
- an MPS §4 admin cell covers it: override, correction, finance or resolution authority, moderation;
- MPS §6.5 covers it: manual financial changes.

**Excluded:** primary operator workflows that override no other party's outcome and correct no stored value, listed in §3.2. Codex may move any of them in (review item R-1).

## 3. Inventory

### 3.1 In scope

| ID | Path (real command) | Audit record(s) | AC-1 |
|---|---|---|---|
| P-01 | Status correction `admin_transition_job_status_expected` | `private.admin_request_actions` (`status_change`); `job_events` | O-1 |
| P-02 | Request detail correction `admin_correct_request_details` | `private.admin_request_actions` (`detail_correction`) | O-1, O-3 |
| P-03 | Matching override `admin_assign_contractor` → `create_job_offer` | `job_events` `admin_offer_override` | (MPS §4, §6.2) |
| P-04 | Fulfillment exception by an admin `record_job_operation` (`no_show`, `provider_cancel`) | `job_operations`; `job_events`; a support ticket | (MPS §4) |
| P-05 | Waiver `admin_record_waiver_adjustment` | `job_operation_adjustments`; `job_events` | O-1 |
| P-06 | Quote review and exception close `admin_record_quote_review`, `admin_close_quote_exception` | `request_quote_exceptions`; `job_events` | (MPS §4) |
| P-07 | Dispute decision `admin_decide_dispute` | `dispute_decisions` (trigger); `job_events` | (MPS §4) |
| P-08 | Review moderation `moderate_job_review` | `review_history` | O-1 |
| P-09 | Provider badges `admin_set_provider_badges` | `private.provider_badge_events` | (MPS §4) |
| P-10 | Onboarding decision `vendor_decide_onboarding` (activate, suspend, reject, renew) | `vendor_onboarding_events`; `vendor_role_decisions` via the activation-role grant | O-1 |
| P-11 | Linked-account release `vendor_release_linked_account` | `vendor_onboarding_events`; `vendor_account_link_decisions`; `vendor_role_decisions` | O-1 |
| P-12 | Public listing exclusion `r0_set_public_listing_exclusion` | `private.r0_public_listing_events` | (DEC-2026-057 Q3) |
| P-13 | Package suspension `admin_suspend_package` | `private.vendor_package_price_corrections` | (MPS §4) |
| P-14 | Package Review clearance `admin_clear_package_review` | `private.package_review_clearances`; `private.vendor_package_price_corrections` | (DEC-2026-057 Q6) |
| P-15 | Trial admission grant or revoke `r0_set_trial_admission` | `private.r0_trial_admission_events` | (MPS §13 "audited trial access") |
| P-16 | Catalog hide | `private.catalog_visibility_events` | O-1 |
| P-17 | Package price correction `admin_correct_package_prices` | — | (MPS §4) |
| P-18 | Money feature gate change | `private.money_feature_gate_events` (trigger) | O-1 |
| P-19 | Payout hold and release `money_operator_place_hold`, `money_operator_release_hold` | `money_holds`; `money_hold_resolutions` | (MPS §4, §6.5) |
| P-20 | Two-person finance reviews: `money_operator_request_review` and the `money_operator_request_*` family, then `money_operator_approve_review` and `money_operator_execute_review` | `money_review_requests`; `money_review_request_approvals`; `money_review_executions`; the kernel row of each operation | O-1 |
| P-21 | Reconciliation resolution (P-20 operation `reconciliation_resolution`) | `money_reconciliation_resolutions` | O-3 |
| P-22 | Bank line manual match and dismissal `money_operator_match_bank_line`, `money_operator_dismiss_bank_line` | `money_bank_line_matches`; `money_bank_line_dismissals` | O-3 |
| P-23 | Replacement proposal after a withdrawal `admin_propose_replacement` | `job_replacement_proposals`; `job_events` | (MPS §4) |

**No live client command (P-16, P-17, P-18):**
- **P-16:** the hide command was dropped under DEC-2026-057 Q2 (amended). Nothing writes its history table (S29); hiding is a reviewed migration.
- **P-17:** `admin_correct_package_prices` always refuses with `55000` and points to a vendor-approved replacement draft (C).
- **P-18:** no client function changes `money_feature_gates` (S28). Changes are reviewed migrations, and the gate trigger records them.

### 3.2 Admin commands excluded, with the reason

| Commands | Why not an override or correction |
|---|---|
| Support (`admin_update_support_ticket`, `add_support_note`, `post_support_message`), request notes (`admin_add_request_note`) | Primary support workflow. The ticket events record actor and reason (Q-4 in AC-1) |
| Vendor review steps, invitations, evidence and renewal (`vendor_begin_review`, `vendor_start_onboarding_review`, `vendor_prepare_invitation`, `vendor_record_checklist_evidence`, `vendor_bind_requirement_evidence`, `vendor_decline_renewal_document`, retention commands, the `r0_*_provider_access` commands, cutover) | Primary onboarding workflow (Phase 5 records). P-10 and P-11 are the decisions that change a provider's standing |
| Package drafting and promotions (`admin_save_package_draft*`, `admin_send_package_draft`, `admin_publish_package_draft`, `admin_archive_package`, promotion authoring) | Operator authoring with vendor approval. Price changes go through the vendor (P-17) |
| Ordinary quote sending (`admin_send_itemized_quote`, `admin_return_quote_proposal`) | The approved quote workflow (DEC-2026-045). P-06 covers the exception and review path |
| Scheduling and plans (`admin_record_appointment`, `admin_record_fulfillment_follow_up`, `admin_set_recurring_plan_state`, `admin_close_plan_stop_request`, `admin_resolve_cadence_date`, `admin_create_cadence_visit`, `admin_record_recurring_anchor`) | Operator scheduling under DEC-2026-049. **Borderline:** plan pause, resume and stop change a homeowner's plan. Not characterized here (R-1) |
| `admin_retry_offer_terms_matching`, `admin_start_visit_payment_exception`, `admin_restore_promotion`, `record_provider_replacement_decision` | Recovery steps inside approved flows. **Borderline**, not characterized (R-1) |
| SLA scan and purge, owner-email acknowledge and resend | Operations tooling (DEC-2026-069, TRACE-157) |

## 4. Field table

Each cell gives the status, then the evidence. "Not linked" means the message exists but neither record names the other.

| ID | Actor | Timestamp | Reason code | Free-text detail | Before / after | Affected communication | Financial event |
|---|---|---|---|---|---|---|---|
| P-01 | Present (T C1) | Present (T C1) | **Absent** (T C1: payload keys) | Present (T C1) | Present: `result.from_status`, `result.status`; `job_events` repeats from/to (T C1) | **Depends on target:** `scheduled→pending` sends **none** (T C1a). `pending→scheduled` sends 1 to the homeowner, **not linked** (T C1b) | **Absent**, no reference (T C1 result keys). Applicability by target is not characterized (E-3) |
| P-02 | Present (T C2) | Present (T C2) | **Absent** | Present (T C2) | Present: `result.before`, `result.after` (T C2) | N/A: none sent (T C2), and DEC-2026-057 Q5 says it "notifies nobody automatically" | N/A: refuses with `55000` once any quote, payment, promotion or price binding exists (E 108 C4; C) |
| P-03 | Present (T C10) | Present (T C10) | **Absent** | Present (T C10; E 006) | Present: `metadata.before` (contractor, status, matching status), after = `contractor_id`, `offer_id` (T C10). Not the matcher's own outcome (Q-3) | 1 offer notice to the provider, **not linked** (T C10). The homeowner gets none (T C10) | N/A: the offer creates no money record (C) |
| P-04 | Present (C; E 098, 102) | Present (C) | **Absent** (`kind` is the operation) | Present (C) | **Partial:** `before_value` holds status, provider, schedule, payment and terms. The after state is not stored on the operation (C) | Homeowner, provider and every admin notified (C; NM-1 N-CXL-02), **not linked** | **Partial:** payment state copied into `before_value.commercial` and `policy_assessment.payment_at_operation`; no obligation reference (C) |
| P-05 | Present (C; E 102) | Present (C) | **Absent** (`kind='waiver'`) | Present (E 102) | Present: `before_value` (assessment, refund state), `revised` (C; E 102) | 1 homeowner notice (C; NM-1 N-CXL-06, untested), **not linked**. `job_events` names the adjustment, not the notice | **Partial:** revised refund percent or fee recorded. A later cancellation refund review names the operation, not the adjustment (C) |
| P-06 | Present: `opened_by`, `closed_by` (C; E 090) | Present: `opened_at`, `closed_at` (C) | **Absent** (`kind` is the exception type) | Present: `reason`, `resolution` (E 090) | Implied: open → closed, closing once (E 090 "exceptions immutable") | N/A: internal review, none sent (C) | N/A: no money record created (C) |
| P-07 | Present (T C3) | Present (T C3) | **Absent**. The dispute's `reason_category` is the homeowner's and is unchanged (T C3) | Present: `notes` (T C3) | Present: from/to status and version (T C3; E 103) | 1 homeowner notice, **not linked** (T C3). The provider gets none (T C3); the NM-1 N-FUL-10 drift is C1's (#224 O-series), not re-reported | **Absent:** payout eligibility reads dispute status (`money_payable` refuses until resolved, C), but the decision names no obligation or hold (D-2) |
| P-08 | Present (T C9) | Present (T C9) | **Present:** `criterion` (DEC-2026-010) when hiding; null when publishing, where no criterion applies (T C9; C) | Present (T C9) | Present: `before_value` is the whole prior review; from/to state (T C9) | 1 author notice, **not linked** (T C9) | N/A |
| P-09 | Present (T C4) | Present (T C4) | **Absent** | Present (T C4) | Present: `before_badges`, `after_badges` (T C4; E 108) | **None sent** (T C4) | N/A |
| P-10 | Present (C; E 035, 036) | Present (C) | **Absent** (`action` is the decision) | Present (C) | Present: `before_status`, `after_status` (C) | **None sent** (C) | N/A |
| P-11 | Present (C; E 034) | Present (C) | **Absent** | Present (C) | Present: released account on the link decision; status unchanged (C) | **None sent** (C) | N/A |
| P-12 | Present (T C5) | Present (T C5) | **Absent** | Present (T C5) | Implied: `excluded` is the new state; an unchanged call writes no event (C) | **None sent** (T C5). Exclusion also removes matching eligibility (DEC-2026-057 §12.4 item 2) | N/A |
| P-13 | Present (T C6) | Present (T C6) | **Absent** (`changes.kind` is the change) | Present, vendor-visible (T C6) | Implied: active → paused, stale-checked (T C6; C) | 1 provider notice, **not linked** (T C6) | N/A |
| P-14 | Present (T C7) | Present (T C7) | **Absent** | Present, vendor-visible (T C7) | Implied: `needs_review` true → false; the version read is stored (T C7) | N/A: no notice (T C7); vendor-visible correction history as DEC-2026-057 Q6 approved | N/A |
| P-15 | Present (T C8) | Present: `recorded_at` (T C8) | **Absent** | Present (T C8) | Implied: `allowed` is the new state; the prior state is the previous event for the cell. The admission row itself is overwritten (C) | **None sent** (T C8) | N/A |
| P-16 | — | — | — | — | — | — | — (no command; S10, S29) |
| P-17 | — | — | — | — | — | — | — (always refuses; C) |
| P-18 | Present: `changed_by`, `db_user` (S15; E 116) | Present (S15) | **Absent** | Present; required only for an `offer_terms` update (C) | Implied: `enabled` is the new state (C) | N/A: configuration, no user message | N/A: the gate is configuration, not a money event |
| P-19 | Present (T C11, C11r; E 043) | Present (T C11, C11r) | **Absent** | Present: reason and evidence (T C11, C11r) | Implied: hold placed, then released once (T; C) | **None sent** (T C11, C11r) | **Present:** `obligation_id`; the hold is the financial event (T C11) |
| P-20 | Present: requester, approver and executor, with a different-operator check (E 043, 044) | Present (S18–S20) | **Absent** (`operation` is the command) | Present: request reason, evidence and approval reason (S18, S19) | **Partial:** after = the stored `command` and `terms`; before is not stored. The blocker is evaluated at execution (C) | None from any money function (C). Customer refund and payout notices are NM-1 N-CXL-07/08, ABSENT while payments are inactive; not re-reported here | **Present:** `obligation_id` where one exists, plus the kernel row (C; E 043–050) |
| P-21 | Present: actor and approver (E 043) | Present (S21) | **Absent** | Present (S21) | Implied: observation open → resolved (C) | N/A: internal ledger correction | **Present:** `observation_id` → reconciliation → obligation (C) |
| P-22 | Present (S22, S23; E 048) | Present (S22, S23) | **Absent** (`how='manual'` is the method) | Present (S22, S23) | Implied: unmatched → matched to a named movement, or dismissed; each once (E 048) | N/A: internal ledger correction | **Present:** `line_id` and `movement` (E 048) |
| P-23 | Present (C; E 102, 116) | Present (S25) | **Absent** | Present (C) | Present: `original_start` → `starts_at`, provider, carried `terms` (S25; C) | 1 homeowner notice (C; NM-1 N-CXL-04 ALIGNED), **not linked** | N/A: terms carried, no money record created (C) |

**Field totals over the 21 paths with a record (P-01..P-15, P-18..P-23):**

| Field | Totals |
|---|---|
| Actor | 21 present |
| Timestamp | 21 present |
| Free text | 21 present |
| Reason code | 1 present (P-08); 20 absent |
| Before/after | 10 present; 9 implied (P-06, P-12..P-15, P-18, P-19, P-21, P-22); 2 partial (P-04, P-20) |
| Communication | <ul><li>8 write a message that is not linked: P-01 for some targets, P-03, P-04, P-05, P-07, P-08, P-13, P-23</li><li>7 send none: P-01 for other targets, P-09, P-10, P-11, P-12, P-15, P-19</li><li>6 N/A: P-02, P-06, P-14, P-18, P-21, P-22</li><li>P-20 is left to NM-1 N-CXL-07/08</li></ul> |
| Financial event | 4 present (P-19..P-22); 2 partial (P-04, P-05); 2 absent (P-01, P-07); 13 N/A |

P-01 is counted in both communication groups, because its behavior depends on the target status.

*M1-A (2026-12-07 ET):* the "not linked" communication cells above describe the characterized behaviour. After migration `20261215001000` the eight paths record their communication, including "none sent", in the private capture records ([M1-A](PHASE-7-AUDIT-COMPLETENESS-M1A.md) §1); the table is kept as characterized.

*M1-B (2026-12-07 ET):* P-07's "Financial event" cell above describes the characterized behaviour. After migration `20261216001000` (once merged) it reads: context: copied lifecycle blocker and money references, SQL 144 ([M1-B](PHASE-7-AUDIT-COMPLETENESS-M1B.md) §1). The table is kept as characterized.

## 5. Findings

Nothing here is repaired. IDs are stable.

### 5.1 Implementation defects (an approved requirement that applies is not met)

| ID | Finding | Paths | Evidence | Governing requirement |
|---|---|---|---|---|
| **D-1** | **No audit record identifies the communication it caused, and no message can identify its audit record.** `notifications` carries only a request ID and a provider ID (S26). No foreign key joins it to any audit table (S27). The audit rows' payload and result keys hold no message reference (T C1, C10). The only link is a weak one: the same request or provider, plus the transaction timestamp | P-01, P-03, P-04, P-05, P-07, P-08, P-13, P-23 | S26, S27; T C1b, C3, C6, C9, C10; C. *Repair implemented for review: [M1-A](PHASE-7-AUDIT-COMPLETENESS-M1A.md), 2026-12-07 ET* | MPS §9 ("affected user communication"); MPS §10 ("auditable"). Overlaps P8-1 (notification hardening; PD-10 proposes Phase 8). The form of the link (key on the message, or message IDs on the record) is a design choice for the repair package |
| **D-2** | **A dispute decision changes payout eligibility without naming the financial record.** `money_payable` refuses payout while a dispute on the job is not `resolved` (C), so moving a dispute to `resolved` releases the dispute hold on payout. `dispute_decisions` names no obligation, hold or money event | P-07 | T C3; C (`money_payable` lines 12–16) | MPS §9 ("related financial event"); AGENTS approved configuration ("disputes held") |

*D-2 (2026-12-07 ET):* implemented for Codex money review in [M1-B](PHASE-7-AUDIT-COMPLETENESS-M1B.md); the finding above is kept as written. Closed for admin decisions from migration `20261216001000` onward once it is merged; not before. The finance review comes first; retention is decided (DEC-2026-085).

### 5.2 Policy questions (the owner decides; M1 does not choose)

| ID | Question | Paths | Why it is the owner's |
|---|---|---|---|
| **Q-1** | **Reason codes.** Which reason-code sets apply, and to which paths? Only review moderation has an approved set (DEC-2026-010 criteria). The dispute category (DEC-2026-054 item 1) is the homeowner's report, not the operator's reason | All 21 paths with a record except P-08 | MPS §2 and §9 require reason codes but define none. AGENTS: reason and support semantics come from approved authorities, not page-local invention |
| **Q-2** | **Which overrides must tell the affected user**, where nothing is sent and no decision covers it: <ul><li>P-01: an admin moving a scheduled job back to `pending` (T C1a)</li><li>P-09: badges</li><li>P-10: provider activation, suspension or rejection</li><li>P-11: account release</li><li>P-12: listing exclusion, which also stops matching</li><li>P-15: trial access granted or revoked</li><li>P-19: payout hold and release</li></ul> | P-01, P-09, P-10, P-11, P-12, P-15, P-19 | NM-1 has no row for these. For P-19, MPS §9's payout-exception outcome says "communicate next action/date". The answer adds NM-1 rows; C1/C2 own the messages |
| **Q-3** | **"Preserves the pre-override result" (MPS §6.2).** The override keeps the request's prior state (provider, status, matching status). It does not keep what the matcher would have offered (candidate, rank or score). Which one is meant? | P-03 | The rule's wording allows both. The second needs a matcher read at override time (M2 territory) |
| **Q-4** | **Before values for finance commands.** A finance review stores the intended command and terms (after) but not the state it acted on. The blocker is re-evaluated at execution. Is the stored command plus the kernel ledger row enough for MPS §9 "before/after", or must the record capture the pre-execution state? | P-20 | MPS §6.5 asks for a reason and an immutable record, not a before value. MPS §9 asks for both |
| **Q-5** | **Scope of "admin override".** Should the borderline commands in §3.2 be characterized as overrides: plan pause, resume and stop; offer-terms retry; visit payment exception start; promotion restore; provider replacement decision? | §3.2 | The MPS does not list them. The answer extends this table (review item R-1) |

### 5.3 Evidence gaps (what may be true but is not shown)

| ID | Gap | How it closes |
|---|---|---|
| **E-1** | Ten paths are characterized from source and existing tests, not through a command in SQL 136: P-04, P-05, P-06, P-10, P-11, P-18, P-20, P-21, P-22, P-23. Existing tests assert actor, approver, replay and append-only. They do not assert the stored reason text or timestamp. P-20's request reason is not value-asserted anywhere | Extend SQL 136 with their fixtures (heavy for P-20..P-22, which need money kernel fixtures as in SQL 043/048) |
| **E-2** | **Hosted state is not examined.** M1 ran no hosted query. It does not know whether hosted functions match this replay, or whether the audit tables hold rows (hosted held 0 request actions on 2026-11-03, DEC-2026-057 record §12) | TV-5 / V3 current-release verification (owner-authorized) |
| **E-3** | Which P-01 target statuses can change a money record is not characterized. M1 shows only that a status correction names no financial event (T C1) | A targeted test per admin-allowed target, or a ruling that admin status changes never touch money |

## 6. Tests and evidence (local, synthetic, rolled back)

**SQL 136** [`supabase/tests/136_admin_audit_completeness.sql`](../supabase/tests/136_admin_audit_completeness.sql) runs in one transaction that rolls back. It uses synthetic `@example.invalid` users and no customer data.

**Part S:** S1–S25 pin the exact columns of each audit table. S26 pins `notifications`. S27–S29 check three facts:
- no foreign key joins a message to an audit record;
- no client command changes a money gate;
- nothing writes the catalog history.

**Part C:** C1–C11 run real commands as a signed-in synthetic admin or finance operator. Each step counts `notifications` before and after, so the communication is measured rather than assumed. Step C11x checks that an admin without finance authority is refused.

**Characterization only.** A failing S or C assertion means the audit shape changed on purpose or by accident. Either way §4 must be updated in the same change. Nothing asserts that an absent field is correct.

**Numbering:** SQL 135 is C1's (on `main` since #224 merged), so M1 takes 136. Rechecked on `85715cf` before commit; no open PR adds a SQL test.

Results:
- **Direct run** (psql against the `phase5-isolated` stack at `main`'s 242 migrations): **72/72**.
- **Full suite** (`prepare-phase5-local.mjs`, then `phase5-db.sh test`; SQL 136 appears in each run output):
  - On `85715cf`: **Files=129, Tests=9,576, Result: PASS**, which is 9,343 + SQL 135's 161 + SQL 136's 72.
  - Earlier, on `3988989`: Files=128, Tests=9,415, PASS.
- **Mutations:** each mutant was applied inside SQL 136's own rolled-back transaction, then the test ran. All **7/7 caught**; the unmutated control had 0 failures. Harness and outputs are in git-ignored `.phase5-local/m1/`.
- **Secret scan:** `npm run scan:secrets` passed.
- **Lint, typecheck, unit:** not run. This package changes no TypeScript.
- **Exact-head CI:** in the PR body.

### 6.1 Mutations

| Mutant | Change | Caught by |
|---|---|---|
| M1 | `admin_set_provider_badges` stores the new badges as the before value | C4 |
| M2 | `moderate_job_review` drops the criterion (reason code) | C9 |
| M3 | `admin_suspend_package` stops notifying the provider | C6 (two assertions) |
| M4 | `r0_set_public_listing_exclusion` stores a different reason | C5 |
| M5 | A communication column is added to `private.admin_request_actions` | S1 |
| M6 | `admin_transition_job_status_expected` drops the before status | C1 |
| M7 | `private.dispute_record_decision` drops the decision notes | C3 |

### 6.2 Local conditions

The host rebooted during the session and cleared the session scratchpad; no evidence was lost (SQL 136 and this record were in the working tree). Both local stacks came back on their own. The suite and the mutation runs were started after the reboot, against the same 242-migration database. No hosted system was contacted.

## 7. Not done and kept open

**Not done:**
- No application or database implementation change, migration, audit-record change or repair of D-1, D-2.
- No hosted query or traffic, merge, deploy, email activation, scheduler, booking or payment change.

**Kept open, untouched:**
- C1 defects D-1..D-7 and O-1..O-5 (#224).
- O1 review (I-1..I-11).
- TV-10 log readback and CFG-011 log retention.
- Every unapproved scope decision (PD-1..PD-11, FD-A..FD-J).

## 8. Review items for Codex

- **R-1:** the inventory rule (§2.3) and the §3.2 exclusions, especially the borderline rows.
- **R-2:** the status vocabulary. In particular: "Implied" for one-direction events, and "N/A" where an approved decision says nothing is sent (P-02, P-14).
- **R-3:** D-1 and D-2 as implementation defects rather than policy questions.
- **R-4:** whether SQL 136's absent-field assertions (S columns, C1/C10 key sets) are the right form of characterization.

## 9. Next

1. Codex reviews this record and SQL 136.
2. The owner answers Q-1..Q-5.
3. A later package repairs D-1 and D-2 or records a decision, which X-6 requires ("each MPS §9 gap fixed or explicitly decided").
