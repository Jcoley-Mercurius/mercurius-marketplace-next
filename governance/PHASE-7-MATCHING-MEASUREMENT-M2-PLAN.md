# Phase 7 M2 — matching measurement plan (TRACE-162, closeout checklist item 5)

**Status:** plan for Codex review. **Owner decisions given 2026-12-06 ET:** K-3 (a), K-5, K-6 and K-7 approved (DEC-2026-078..081; §13). **Implemented for review 2026-12-07 ET** after Codex ruled S-1 and Josh instructed it: [M2 record](PHASE-7-MATCHING-MEASUREMENT-M2.md) (one change from §5: `created_at` defaults to `clock_timestamp()`). Not Phase 7 acceptance.
**Base:** `main` `40d1544` (#263 merged by the owner 2026-12-07 02:24:02 UTC; Codex verified the merge). Branch `claude/phase7-m2-plan`. Documentation only: no application or database change, no hosted query or push, no CI rerun, merge, deployment, email, scheduler, booking or payment activation. Sentry reporting stays dormant; O3b stays postponed.
**Governs:** MPS §5.2 (match state), §6.2 (matching; "logged with a version"), §9 (Sourcing queue), §10 (match decline/exhaustion), §11 (liquidity: eligible pool count, exhausted, sourced; dimension "matching version"); CFG-002, CFG-009; DEC-2026-076 row 6 (homeowner notices show standard wording and a checked link). Requirement IDs: MR-8 (AC-1 L-4), MR-9 (AC-1 L-1, E-9), OD-3, OD-4b, PD-5, N-REQ-04, X-6.
**Read:** [AGENTS.md](../AGENTS.md); [follow-up register](PHASE-7-FOLLOW-UP-REGISTER.md) item 5 and card K-3, K-5, K-6, K-7; [operations-queues contract](PHASE-7-OPERATIONS-QUEUES-CONTRACT.md) (OQ-1) §5, §6.2, §6.3, §9; [notification contract](PHASE-7-NOTIFICATION-CONTRACT.md) (NM-1) §4.1, §5.2; [C2a plan](PHASE-7-SUPPORT-NOTICES-C2A-PLAN.md) §2.2 group 4; [scope-freeze proposal](PHASE-7-SCOPE-FREEZE-PROPOSAL.md) MR-8, MR-9, M2, PD-5; the live matcher definitions listed in §1.

## 0. Summary

M2 is one additive migration that restates **one** function, `private.offer_next_for_request_internal`, which is outside the money fingerprint. It adds:

1. an append-only private record of each matching run that changes state (offer made, consent needed, exhausted), which is the **exhaustion event** (MR-8);
2. **provider counts** on that record, taken once per run under the request lock (MR-9, OD-3), and a **code-defined matching version** (MPS §6.2);
3. **if Josh approves K-3 option (a):** one homeowner in-app notice on the transition into "consent needed" or "exhausted" (N-REQ-04).

It changes no eligibility, ranking, offer, gate, consent or money rule. It restates no function in the money fingerprint (61 functions, `eb3f9702…`), adds no page, reader, PostHog event or scheduler, and records no "sourced" outcome. The four owner decisions it needs are in §13, together.

## 1. Current behavior (characterized at `40d1544`)

### 1.1 Entry points

The matcher is `private.offer_next_for_request_internal` ([20261117001000:645](../supabase/migrations/20261117001000_phase6_o10_offer_bound_terms.sql#L645)). Its live callers (last definition of each function, found by replaying `create`/`drop function` across all migrations in order):

| Caller | Who calls it |
|---|---|
| `start_request_matching`, `offer_next_for_request` (Phase 1 wrappers) | Homeowner after submission (`/request`), operator "offer next" (`/admin/requests`) |
| `expire_stale_matches` (via `run_lifecycle_batch` too) | Homeowner dashboard, vendor jobs and `/admin/requests` page loads; the inactive batch |
| `vendor_decline_job`, `release_job_match` | Provider decline; operator release |
| `consent_to_provider_fallback` | Homeowner "allow another provider" |
| `record_job_operation`, `record_provider_replacement_decision` | Provider cancel / no-show replacement; homeowner replacement answer |
| `admin_retry_offer_terms_matching`, `private.offer_terms_rematch` | O-10 retry and re-match |

All take the request advisory lock `pg_advisory_xact_lock(hashtextextended(request_id::text, 0))`; the matcher takes it again (re-entrant in the transaction).

### 1.2 What one run does

1. Lock; read the request. **Return early** (no run) if the request is not `pending`/`matched`, or `matching_status` is `matched`, `awaiting_homeowner` or `awaiting_terms`.
2. Expire this request's overdue `pending` attempts.
3. **Return early** if a `pending` attempt remains.
4. T-7: if `replacement_search_closed(r)`, set `exhausted`, `needs_admin_review = true`; return. No candidate is evaluated.
5. Read the O-10 gate once (`offer_terms_active(true)`, share-locked).
6. Select **one** candidate row from `find_eligible_packages_core(request)`:
   - not a contractor with an earlier attempt on this request whose outcome is `accepted`, `declined`, `expired` or `withdrawn`;
   - a plan visit (`recurrence_parent_id` set) only the plan's provider (TRACE-132 E7);
   - `one_time_offer_basis(...)` not `blocked`;
   - ordered by `preferred DESC, rank_order`.
7. Candidate found but `fallback_permitted` false → `awaiting_consent`, `needs_admin_review = true`; return.
8. No candidate → if the gate is off and the request is one-time, insert `private.offer_terms_blocks` (candidates skipped only because of the gate); set `exhausted`, `needs_admin_review = true`; return.
9. Otherwise `create_job_offer_internal` creates the offer, writes `match_offered` (with `ranking_version: 'balanced-v2'`) and the provider's notice.

**Eligibility** (inside `find_eligible_packages_core` → `find_eligible_packages_with_answers`, [20261105001000:178](../supabase/migrations/20261105001000_phase6_vendor_listing.sql#L178)): active service; active package not `needs_review`; active, `marketing_enabled` contractor; fixed tier at the request's frequency with an exact price above zero and matching level rules (TRACE-112), or a quote package at that frequency; active coverage ZIP that the contractor serves; `vendor_matching_eligible` (R0 exclusions, cutover or onboarding eligibility); and the bound-terms restriction for add-on or promotion requests. Rows are **per package**, so one provider can appear several times.

**Ranking** (same function): `is_selected_package DESC, is_preferred DESC, score_total DESC, effective_price ASC NULLS LAST, lower(name), contractor_id, package_id`; score = fixed 40 + profile × 0.20 + verification 15 + price band 15 + response × 10 + freshness 5 ("balanced-v2", TRACE-134).

### 1.3 What is recorded today

| Outcome | Record | Gap |
|---|---|---|
| Offer | `job_match_attempts` row; `job_events` `match_offered` with `rank`, `ranking_version: 'balanced-v2'`; provider notice | No count; the label is ranking only |
| Decline / expiry | Attempt outcome; `match_declined` / `match_expired` events | — |
| Consent needed | State columns only (`awaiting_consent`, `needs_admin_review`, `updated_at`) | No event, no notice (N-REQ-04) |
| Exhausted | State columns only; `offer_terms_blocks` row when gate-blocked | No event (MR-8, AC-1 L-4), no count, no notice |

### 1.4 Facts that shape the design (new in this plan)

- **F-1 Money fingerprint.** `create_job_offer_internal`, `find_eligible_packages_core` and `one_time_offer_basis` are in the 61-function money fingerprint ([scripts/promotion-money-fingerprint.sql](../scripts/promotion-money-fingerprint.sql); SQL 141 Z pins `61|eb3f9702d45f9f22e61f6a7da17349c4`). `offer_next_for_request_internal` is not. M2 must call those three, never restate them.
- **F-2 A ranking label already exists.** OQ-1 §6.2 says no matching version is logged. In fact `match_offered` has carried `ranking_version` since Phase 4 (`balanced-v1`, [20260904000100:169](../supabase/migrations/20260904000100_phase4_matching_consent.sql#L169); `balanced-v2` from [20261105001000:548](../supabase/migrations/20261105001000_phase6_vendor_listing.sql#L548)). It is a hard-coded ranking label on offers only; eligibility changes (R0 cutover, O-10 gate) did not change it, and nothing carries it on consent or exhaustion. This plan corrects OQ-1 §6.2 here; it does not edit OQ-1.
- **F-3 `job_events` is readable by the homeowner and the assigned provider** (policy "Job parties view events"). Counts must not go there.
- **F-4 Re-runs are frequent.** An exhausted or consent-needed request is not excluded at step 1, so the homeowner's own `start_request_matching`, page-load expiry and operator actions re-run the matcher. Today each gate-off re-run inserts another `offer_terms_blocks` row (existing; unchanged by M2).
- **F-5 One direct writer of `exhausted` outside the matcher:** `record_job_operation` sets `exhausted` without calling the matcher for a plan visit or a provider withdrawal inside the 24-hour window ([20261212001000](../supabase/migrations/20261212001000_phase7_c2b_provider_notice_body.sql)). That transition is already audited by its `job_operations` row and notified by C2b's provider-cancel notice.

## 2. Scope

**In M2:** one additive migration; SQL test 142; a concurrency script case; if K-3 (a), two recognized titles in `homeownerNotificationPresentation.ts` with unit and browser tests; the M2 record.

**Not in M2:** any change to eligibility, ranking, exclusions, offer creation, the gate, consent, quotes or money; the three money-fingerprinted functions (F-1); `record_job_operation` (F-5, Codex Q4); the sourcing queue (it keeps its "related event" basis; using the run time there is a later change); any page, reader or dashboard (PD-6); PostHog (K-7 D-1); "sourced" (K-7 OD-4b); provider lists; the `offer_terms_blocks` re-run duplication (F-4) and observation §12 O-1; money-notice repairs (PD-4); M1 audit fixes (item 6).

## 3. Counting semantics

### 3.1 When a count is taken

- **Once per run that reaches step 6** (§1.2), in the same transaction, under the request lock, after step 2 (so an attempt that just expired counts as previously offered), using the gate value read at step 5.
- Candidate rows are read **once** into a local set; both the counts and the selection come from that set (one statement snapshot). Today the selection is one statement; reading the set once keeps counts and the chosen candidate consistent if a provider changes concurrently. The selection's filter and order are unchanged.
- A run that stops at step 1 or 3 takes no count and writes nothing. Step 4 (T-7) writes a run with **no counts** (null), because the matcher evaluates no candidates there and M2 does not add that work (Codex Q3).
- Counts describe that instant only. MPS §5.2 `eligible_pool_created` is the request's first run record; it is derived, not stored separately.

### 3.2 What is counted

Counts are of **distinct providers** (`contractor_id`), not package rows (Codex Q2). For the run's request R and gate value g:

| Field | Definition |
|---|---|
| `eligible_providers` | Distinct contractors in `find_eligible_packages_core(R)`, after the plan-visit restriction (plan visit: only the plan's provider) |
| `previously_offered` | Of those, contractors with an attempt on R whose outcome is `accepted`, `declined`, `expired` or `withdrawn` (the matcher's own exclusion) |
| `gate_blocked` | Of the rest, contractors with no offerable row and at least one row whose `one_time_offer_basis(R, row, g)` is `blocked` with reason `inactive` (offers at other terms are off). Always 0 while the gate is on |
| `other_blocked` | Of the rest, contractors with no offerable row and no `inactive` row (promotion, declined terms, unpriceable scope) |
| `offerable_providers` | Of the rest, contractors with at least one row whose basis is not `blocked` |

Identity, asserted in a check constraint: `eligible_providers = previously_offered + gate_blocked + other_blocked + offerable_providers`.

**Headline count (OD-3):** `offerable_providers`, the providers who could receive an offer at that run after earlier attempts are excluded, with gate-blocked providers counted separately. The other fields let any other reading be computed without a second definition.

**Ranking is not an input to any count.** It decides only which offerable provider is offered; the offered candidate's `rank_order` and score are already on the attempt.

### 3.3 Outcome and exhaustion kind

| Outcome | When | Exhaustion kind |
|---|---|---|
| `offered` | An offerable candidate is permitted; the offer is created | — |
| `consent_needed` | The top offerable candidate is not the preferred provider and no consent is recorded | — |
| `exhausted` | Step 4 | `replacement_window_closed` (counts null) |
| `exhausted` | `offerable_providers = 0` and `gate_blocked > 0` | `gate_blocked` (the same population `offer_terms_blocks` lists) |
| `exhausted` | `offerable_providers = 0`, `gate_blocked = 0`, `previously_offered > 0` | `offers_exhausted` |
| `exhausted` | `eligible_providers = 0` | `no_eligible_providers` |
| `exhausted` | `eligible_providers > 0`, all `other_blocked` | `not_offerable` |

The rows are applied in this order. **No eligible candidates** (`no_eligible_providers`, `not_offerable`) means no provider could ever be offered this request as it stands. **Exhausted offers** (`offers_exhausted`) means providers were offered and every one closed its offer. They are distinct kinds and are derivable from the stored counts, so a test can check the kind against the counts.

## 4. Matching version

- `private.matching_version()` returns a constant (proposed `'matching-v1'`). It is stored on every run record.
- `private.ranking_version()` returns `'balanced-v2'`, the label `create_job_offer_internal` already writes (F-2). SQL 142 asserts that function's definition contains the same literal, so the two cannot drift; `create_job_offer_internal` is not changed.
- **When it changes:** a migration that changes eligibility, exclusion, gating, consent or ranking rules bumps `matching_version` (and `ranking_version` and the `match_offered` literal if ranking changes; that is a money-fingerprint change and needs money review).
- **How a change is caught:** SQL 142 pins one md5 over `pg_get_functiondef` of the matcher set: `offer_next_for_request_internal`, `create_job_offer_internal`, `find_eligible_packages_core`, `find_eligible_packages_with_answers`, `find_eligible_packages_without_onboarding`, `vendor_matching_eligible`, `one_time_offer_basis`, `fallback_permitted`, `replacement_search_closed`, `matching_version`, `ranking_version` (Codex Q6). Any change to one fails SQL 142 until the pin is updated; the PR then states whether rules changed and the version moved. Deeper functions (`vendor_is_eligible`, evidence checks, pricing rules) are not pinned; that is a stated limit.
- Score inputs that change over time (profile, response history, freshness) are data, not rules; they do not change the version.

## 5. Event shape (needs a Codex ruling)

**Recommended, S-1:** one private append-only table, `private.matching_runs`:

| Column | Type / rule |
|---|---|
| `id` | uuid primary key |
| `request_id` | uuid, references `service_requests(id)` with the same delete behavior as `job_match_attempts` |
| `created_at` | timestamptz, `now()` (the run's transaction time). *Implemented as `clock_timestamp()`, so records made in one transaction keep their order ([record](PHASE-7-MATCHING-MEASUREMENT-M2.md) §1.2)* |
| `actor_id` | uuid, `auth.uid()` (null for service role) |
| `previous_matching_status` | text, the status read under the lock at step 1 |
| `outcome` | text, check `offered` / `consent_needed` / `exhausted` |
| `exhaustion_kind` | text, required when and only when `outcome = 'exhausted'`; §3.3 values |
| `offer_id` | uuid, unique, references `job_match_attempts(id)`; required when and only when `offered` |
| `plan_visit` | boolean |
| `matching_version`, `ranking_version` | text, not null |
| `eligible_providers`, `previously_offered`, `gate_blocked`, `other_blocked`, `offerable_providers` | integer ≥ 0; all null only for `replacement_window_closed`; identity check |

- No provider IDs, names, prices or scores (counts only; the offered provider is reachable through `offer_id` for operators).
- Revoked from `public`, `anon`, `authenticated`; no policy; no reader in M2. Append-only by privilege: the helper below is the only writer and inserts only; no API role can update or delete. (A delete-refusing trigger is not proposed, because it would also block the cascade from a request deletion.)
- One helper, `private.record_matching_run(...)`, not executable by `anon` or `authenticated`.

**Alternative, S-2:** S-1 plus a `job_events` `status_changed` row with `action` `provider_choice_needed` or `match_exhausted`, `from`, `to`, `matching_version`, `run_id`, and **no counts** (F-3), so the request's event log has the transition like other actions. Costs: a second homeowner-readable record. No enum change is needed for either option.

**Rejected, S-3:** counts in `job_events` (F-3), or a new `job_event_type` value (needs its own migration file before use, as in `20260903225900`).

## 6. Replay and concurrency

- **Transition rule.** A run writes a `consent_needed` or `exhausted` record (and any notice) only when the outcome's state differs from `previous_matching_status`. A re-run that leaves `exhausted` as `exhausted`, or `awaiting_consent` as `awaiting_consent`, writes nothing. `awaiting_consent → exhausted` is a transition. Callers that reset to `awaiting_match` first (`expire_stale_matches`, `record_job_operation`) produce a transition because the state really changed.
- **Offers.** Every `offered` run writes one record after `create_job_offer_internal` returns; `offer_id` is unique.
- **Atomicity.** Record, state change and notice are in the caller's transaction. If `create_job_offer_internal` raises, the run record rolls back with it.
- **Concurrency.** The request advisory lock serializes runs; the second run reads the first's committed state, so N concurrent callers on one request write at most one exhaustion record and one notice. Existing keyed replays (`record_job_operation`, `admin_retry_offer_terms_matching`) return before the matcher, so they write nothing new.
- **Growth.** Records are bounded by offers plus state transitions per request; homeowner re-runs do not add rows (unlike F-4).

## 7. Homeowner notice (only if K-3 option (a) is approved)

| Item | Rule |
|---|---|
| Trigger | The transition write of §6 for `consent_needed` or `exhausted`, in the same transaction |
| Excluded | Plan visits (`plan_visit`): operations reviews them, and the plan view already says "Provider didn't accept · Mercurius is reviewing". `offered` runs (the provider is notified; the homeowner sees the offer state) |
| Recipient | `service_requests.customer_id` of the locked row; none if null. Never a provider or an admin (operators have the sourcing queue) |
| Row | `type 'job_status'`; `related_request_id` = the request; `related_contractor_id` null; `link '/dashboard'`, which the homeowner page turns into `/dashboard?job=<id>` (`notificationDestination.ts`); severity `warning` (consent) or `info` (exhausted) |
| Stored title / body | Consent: "Provider choice needed" / "Your preferred provider can't take this request. Open it on your dashboard to allow another eligible provider or cancel it." Exhausted: "Not available yet in your area" / "No eligible provider accepted this request. Open it on your dashboard for its status." No provider name, count, reason or time |
| Shown to the homeowner (DEC-2026-076 row 6) | Recognized by type and exact title in `homeownerNotificationPresentation.ts`. Consent: **"Provider choice requested"**, "Your preferred provider couldn't take one of your requests. Open your dashboard to see whether your choice is still needed." Exhausted: **"Request not available yet"**, "No eligible provider accepted one of your requests, so it is not available yet in your area. Open your dashboard for its current status." Neither claims a current state or active sourcing (CFG-009) |
| Not covered | F-5's direct exhaustion (already notified by C2b); existing exhausted or consent-needed requests (no backfill) |

The copy is part of K-3 (a) and needs Josh's approval with it.

## 8. Behavior preservation

- Restate `offer_next_for_request_internal` from its live body; the only changes are reading candidates once (§3.1), computing counts, inserting the run record and the notice, and returning the offer ID after recording. Every state column, `needs_admin_review`, the `offer_terms_blocks` insert, early returns and the call to `create_job_offer_internal` stay as they are.
- Existing suites must pass **unchanged** except expectations that count a homeowner's notifications after a consent or exhaustion transition (each change listed in the record): SQL 006, 012, 087, 095, 096, 098, 102, 109, 116, 117, 119, 140; `scripts/phase6-matching-offers.mjs`; browser specs touching consent and exhaustion.

## 9. Tests (SQL 142, synthetic `example.invalid` users, rolled back)

| Part | Asserts |
|---|---|
| A Counts | Each eligibility exclusion (inactive, marketing off, ZIP, service, cutover); per-package rows counted once per provider; each earlier outcome; gate off vs on; declined terms and promotion as `other_blocked`; plan-visit scope; the identity |
| B Outcomes | `offered` with `offer_id` = the attempt; `consent_needed`; each exhaustion kind including `replacement_window_closed` with null counts; kind matches counts |
| C Preservation | Same offered contractor, package, tier, rank and state columns as before for selected package, preferred, score tie broken by price, name and ID; same `match_offered` metadata; same `offer_terms_blocks` rows |
| D Replay | Re-running on exhausted / consent-needed writes no record or notice; repeated `start_request_matching` by the homeowner; consent `ON CONFLICT` path |
| E Concurrency | Script case: parallel expiry, start and decline on one request → one exhaustion record, one notice, at most one pending offer |
| F Notice (K-3 a) | Recipient is the homeowner only; none for plan visits or offers; exact title, body, link, null contractor; no name or count in text |
| G Access | `matching_runs` and the helper refused to `anon`, homeowner, provider and admin sessions through the API roles; no API role holds insert, update or delete |
| H Pins | `matching_version()`, `ranking_version()` = `create_job_offer_internal`'s literal; matcher-set md5; restated function md5; grants; money fingerprint `61|eb3f9702…` unchanged |

Unit: the two presentation entries (recognized, nothing interpolated) and the destination. Browser: the homeowner notifications page shows the presented copy and opens `/dashboard?job=<id>`. Mutation checks, each expected to fail SQL 142: drop the transition rule (D, F); count package rows (A); count before excluding attempts (A); restore `main`'s matcher (B); grant `matching_runs` to `authenticated` (G).

## 10. Fingerprints

- **Money fingerprint:** unchanged by design (F-1); asserted in SQL 142 H and read back on hosted.
- **Matcher pin (new):** introduced by SQL 142 (§4). From M2 on, any matcher-set change is visible in review.
- **Restated function:** `offer_next_for_request_internal` md5 pinned in SQL 142 and recorded for the hosted readback.

## 11. Rollout and evidence (kept separate)

| Step | Evidence | Authorization |
|---|---|---|
| 1 Decisions | K-3, K-5, K-6, K-7 recorded (DEC entries); Codex ruling on §5 and Q1–Q6 | Josh; Codex |
| 2 Implementation | Branch from `main`; migration `202612140010xx` (after `20261213001000`); SQL 142; local clean replay, full SQL suite, concurrency script, unit, lint, types, browser; mutation results | Owner instruction to implement M2 |
| 3 Review | PR; Codex review; exact-head CI run IDs | — |
| 4 Hosted migration | Readback, `supabase db push --linked --dry-run`, push, readback: table and helper present with zero rows, grants, function md5, matcher pin, money fingerprint | Josh, before merge (DEC-2026-037) |
| 5 Merge | Merge commit; `main` CI run ID and result (recorded, not rerun) | Josh |
| 6 Production verification | Read-only: deployment READY at the merge commit; definitions match. No production request is expected to reach the matcher before R1 (OQ-1 X-7; not queried) | Josh, read-only |

**Rollback:** a forward-fix migration restating the previous matcher body; the table stays (additive). Payments, scheduler, booking activation and email activation stay off throughout.

## 12. Questions for Codex

1. Event shape: S-1 (recommended) or S-2 (§5).
2. Counts per provider rather than per package row (recommended).
3. `replacement_window_closed` with null counts (recommended) or evaluate candidates there too.
4. F-5: leave `record_job_operation`'s direct exhaustion outside M2's record (recommended; audited by `job_operations`), so the M2 measure is "exhaustion decided by the matcher".
5. Reading candidates once (§3.1) as behavior-preserving.
6. Membership of the matcher pin (§4).

**Observations, not in M2 (for classification):** **O-1** the homeowner, and later an assigned provider, can read every `match_offered` event of the request, including other providers' `contractor_id`, rank and terms basis (F-3); **O-2** F-4's repeated `offer_terms_blocks` rows; **O-3** OQ-1 §6.2's "no matching version is logged" is superseded by F-2.

## 13. Owner decisions — K-3, K-5, K-6, K-7 together

**Approved 2026-12-06 ET:** Josh, "I approve K-3 (a), K-5, K-6 and K-7" — recorded as DEC-2026-078 (K-3), DEC-2026-079 (K-5), DEC-2026-080 (K-6), DEC-2026-081 (K-7). The table is kept as presented. *As first written:* Codex recommends each line as stated in "Recommendation". **These are recommendations, not owner approvals.** Answer each by ID with approve, reject or amend; an unanswered line is not decided. The exact texts below refine the register's card lines to what M2 would implement.

| ID | Decision to approve | Recommendation | If approved | If not |
|---|---|---|---|---|
| **K-3** | MPS §10 groups 1–10 channel and fallback as written in the C2a plan §2.2, with **group 4 = (a)**: an in-app notice to the homeowner when a request enters "consent needed" or "exhausted" (not for plan visits), with the stored and shown copy in this plan §7. Reminders (groups 3, 5, 7) stay none under DEC-2026-010 | Approve with (a) | M2 carries the N-REQ-04 producer and SF-7's communication is a notice. Groups 2, 6, 7, 9 need no producer; 8 and 10 wait for PD-3; group 5 "accepted" and "declined to provider" need a fingerprint check first | (b) dashboard state only: M2 drops §7 and the presentation work; SF-7's communication is the on-screen state |
| **K-5** | OD-3 and the matching version as in this plan §3–§4: per-run counts of distinct providers, taken under the request lock at each run that changes state; headline = offerable providers after excluding earlier attempts, with gate-blocked, other-blocked and previously offered counted separately; counts only, no provider list; a code-defined `matching_version` stored with every run record and changed whenever eligibility, exclusion, gating, consent or ranking rules change | Approve | M2 implements §3–§4 | M2 cannot record counts or a version until OD-3 is decided |
| **K-6** | PD-5: build the K-5 record in M2 now, rather than before the Phase 9 cohort | Build now | One matcher change and one review; MR-9 closes in Phase 7 | M2 stores outcome, exhaustion kind (from attempts and the gate check) and version without counts; a second matcher change is needed before the cohort |
| **K-7** | OD-4b option (a): no "sourced" outcome in beta (measure exhaustion and operator re-match only). AC-1 D-1 confirmed: lifecycle measures come from operational records and none is sent to PostHog | Approve both | No sourced measure; CFG-002 and CFG-009 copy unchanged; M2 sends nothing to PostHog | A sourced definition (OD-4b (b) or (c)) and its copy review are needed before X-6 closes |

Approving these authorizes nothing by itself: implementing M2 needs a separate owner instruction, and its hosted push needs authorization before merge (DEC-2026-037).
