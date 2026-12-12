# Phase 7 final closeout and Phase 8 handoff (TRACE-162)

**Status: owner decision required. This document does not accept Phase 7, approve a deferral, waive finance review, or enable bookings.**
**Prepared by Codex, 2026-12-11 ET.**
**Repository baseline:** main `1c44709ed959d1b5dc6d6e14d1701f6c9ade80b9`.
**Purpose:** end rolling Phase 7 feature implementation and present one explicit decision about the remaining phase boundary. This is a proposed amendment, not a claim that the original Phase 7 gate passed.

## 1. Owner instruction and boundary

Josh: "We need to close phase 7. It's gone on way too long, and we need to get to phase 8."

That instruction authorizes preparing this closeout. It is not interpreted as the bookkeeper's sign-off, approval of all earlier proposals, authorization for production actions, or booking activation.

Recommended disposition: **close the Phase 7 delivery milestone with named exceptions, begin Phase 8, and keep booking/payment/automation activation blocked by the carried release gates.** The original roadmap's Phase 7 acceptance gate is not demonstrated in full. If the owner chooses this disposition, record it as an explicit amendment to the phase boundary and gate timing; do not relabel missing evidence as passed.

Alternative: retain the original Phase 7 gate unchanged and leave Phase 7 formally open until the remaining acceptance work is finished. Phase 8 read-only characterization can still be separately authorized.

No new Phase 7 enhancement is proposed.

## 2. Fresh observations and evidence limits

| Item | Observation |
|---|---|
| Current main | `1c44709`, merge of #283. All listed main CI jobs succeeded. |
| Open PRs | #284 (CI evidence reconciliation), #285 (O2 steps G/F records). |
| #285 reviewed head | `8d077a426af752502cc886374c10c1c570650627`; four Markdown files, no application/database/CI change. Latest-head backend CI was still running when checked. |
| O2 recipient page and HQ-6 | Completed in the merged O2 record: owner saw the page, saw the test alert and acknowledged it; corresponding readbacks recorded. Do not repeat. |
| O2 G | #285 records one owner-run webhook check, all zero counts, no webhook events before/after. The empty check leaves no durable run record; owner report is the execution evidence. |
| O2 F | #285 records the authorized scan and readback: complete, all five rules zero, no observations or alerts. The separate Dec 3 scan is owner-confirmed and retained as a historical instruction-recording deviation. |
| Limits of G/F | Neither exercised a real failing webhook or a nonempty T-5/T-8 breach in production. Synthetic SQL/concurrency evidence must not be described as a hosted business failure. |
| M1-B release | M1-B record §12.8 records 20/20 production readback matches and a READY deployment containing the guard. Codex read that evidence; no new hosted query was run for this handoff. |
| Historical CI failures | Remain failures. Later green runs do not prove every earlier suspected flake fixed. |
| Production migration provenance | Recorded migrations and matching definitions do not establish who applied them or when. That limitation remains. |

Sources: [roadmap](../roadmap/MERCURIUS-REBUILD-ROADMAP.md), [follow-up register](PHASE-7-FOLLOW-UP-REGISTER.md), [O2 record](PHASE-7-OPERATOR-ALERTS-O2.md), [M1-B record](PHASE-7-AUDIT-COMPLETENESS-M1B.md), [#284](https://github.com/Jcoley-Mercurius/mercurius-marketplace-next/pull/284), [#285](https://github.com/Jcoley-Mercurius/mercurius-marketplace-next/pull/285).

## 3. Codex review dispositions supplied here

These are Codex source reviews in this document, not GitHub approval submissions, owner policy approvals, finance sign-offs, fresh local test executions, or new hosted verification.

### 3.1 PR #285

**No blocking finding in the documentation diff at `8d077a4`.**

The record separates owner reports from database readbacks; identifies the empty-queue limits; distinguishes the Dec 3 scan from the later authorized scan; and preserves the missing contemporaneous instruction record. The later owner confirmation is not retroactive evidence of a dated instruction. Steps G and F need not be repeated for this evidence.

Merge/release remains the owner's decision, after exact-head checks finish successfully and any conflicts with #284 preserve both sets of evidence. If the head changes, review the intervening diff.

### 3.2 M1-B implementation including isolation guard

**No blocking finding in the M1-B source implementation reviewed at `1c44709`.**

Scope: migrations `20261216001000` and `20261217001000`; private context table and helper; restated `admin_decide_dispute`; SQL 144 and the guard's SQL 145 evidence; the M1-B concurrency script; the relevant money/dispute lock paths and unchanged definition pins. The prior guard review is supplemented by this broader source review.

- **B-1 accepted:** record context for admin decisions through `admin_decide_dispute`; do not extend this implementation to homeowner appeals. Appeals are not covered financial-context transitions; preserve that coverage limit and include them in the remaining audit disposition. A later admin decision includes the then-current appeal blocker.
- **B-5 accepted:** obligation `FOR SHARE` is appropriate for this read-only context capture. The inspected obligation writers take a conflicting update lock; lifecycle paths serialize on the request before the obligation. The concurrency tests cover both forced orders and races. A change to those writers requires revisiting the trace.
- **Isolation guard accepted:** authorization and request-key errors retain precedence. All isolation names other than READ COMMITTED, including READ UNCOMMITTED, are refused before dispute reads/locks/replay. S1/S3 cannot establish freshness under stronger snapshots without that guard.
- **Context semantics accepted:** the before/after booleans copy only the lifecycle dispute/completion blocker. They are not payout eligibility, a financial authorization, a release, a journal entry, or a payout.
- **Lock-trace correction accepted:** refund authorization/release may meet the recorder at the obligation lock rather than the plan's asserted request advisory lock. That documented deviation does not itself require another implementation.
- **Privacy/atomicity:** the table has no participant reader or API-role grant; the helper is private; no additional financial details are returned. The row is written with the decision and rolls back with it. Existing replay behavior under READ COMMITTED is retained.
- **Money behavior:** this package adds context; it does not authorize or change payout/refund rules. Unchanged money and matcher fingerprints remain required evidence, not a waiver of finance review.
- **Verification limit:** Codex inspected source and existing test/CI evidence; did not rerun SQL/concurrency tests or independently repeat hosted reads in this review.

**V-3 ruling:** the recorded server/role/database/function configuration plus the explicit guard are sufficient for this release's configuration evidence. Do not require another production RPC probe solely to close Phase 7. Effective PostgREST isolation has not been directly observed; retain that limit. The first controlled dispute-decision scenario before financial activation must exercise the real app/RPC path. A 55000 refusal is a stop condition, not an instruction to relax the guard.

This disposition does not clear M1-A, the entire historical review backlog, audit Q-1..Q-5, or earlier missing evidence by implication.

### 3.3 Finance review remains separate

Josh Coley and the bookkeeper are the designated M1-B finance reviewers. Each still supplies a separate verbatim F-1..F-9 confirmation or findings, naming the reviewed commit. **Neither sign-off exists in the evidence inspected here.** No waiver or substitute reviewer is proposed. If carried into Phase 8, this remains a hard blocker before booking/payment activation; any finding is fixed forward and re-reviewed.

## 4. Proposed disposition of outstanding work

Every row below is a recommendation awaiting the owner's explicit phase-boundary decision. The existing follow-up register remains the single running inventory; this table does not erase its subitems.

| Work / original IDs | Recommended destination and deadline | What is not claimed |
|---|---|---|
| Current-release verification: item 11 / V3 / X-8, C2a/C2b, schema/grants/fingerprints, completion integrity, renewal-window reconciliation, human checks | Finish as release-readiness verification during Phase 8, before any controlled booking activation. Batch compatible read-only checks; preserve operator evidence separately. Production reads still require their scoped authorization. | Prior per-slice checks are not all done; storage-window reconciliation is not waived. |
| Gate tests: item 12 / F1 / SF-1..SF-13; remaining review dispositions item 1; audit Q-1..Q-5 and E-1/E-3 | Carry as explicit acceptance debt into Phase 8, before booking activation. Review existing implementation and update only the acceptance assertions required by decided outcomes. Fix actual critical findings; do not invent additional features. | SQL characterization is not acceptance. Original Phase 7 gate is not fully passed. |
| M1-B finance F-1..F-9 | Josh and bookkeeper sign-off in Phase 8, before booking/payment activation. Codex source disposition is §3.2. | Review designation is not sign-off. No financial safety waiver. |
| Email evidence: item 9 / V4 / EO-1..EO-8 / K-11; T-6 / PD-8 | Keep receiver unarmed. Carry the full activation/verification decision into pre-booking readiness. No mandatory rehearsal is silently dropped. T-6 remains blocked until valid preconditions hold or the owner approves a specific exception. | Provider delivery, inbox delivery, signature retry/rotation and retention duties are not all verified. No endpoint/secret/probe/send approval. |
| Required communications: item 3 group 5; item 4 / PD-4 / N-REQ-03 / N-REC-01 / G3-04 / G2-03; payment/refund/payout notices PD-3 | Carry to pre-booking readiness with the existing channels/authority. Keep money-sensitive changes isolated and money-reviewed. Any undecided wording or producer still needs its explicit policy decision before implementation. | Incomplete notices are not complete or post-launch maintenance. |
| Routine manual scans: K-10 | Recommend adopt the documented manual-scan procedure for routine admin operation, no scheduler and no invented cadence. Each run retains its actor/time/run-key evidence. Owner adoption is needed; until then existing per-action authorization applies. | This document does not authorize a new scan or any purge. |
| Runbooks K-12 / X-7 | Owner adopts the current runbooks with the scoped exceptions in this handoff, or specifies changes. Finish before controlled booking operation. | Merely merging a runbook is not adoption. |
| Admin access AG-1 / P8-1/P8-2 / PD-10 | Identify and review both admin accounts during Phase 8 access review, before bookings. Resolve owner access disposition explicitly. Notification hardening and legacy Edge review belong to that security work. | Neither account is removed, trusted, or approved by inference. Recipient reassignment did not settle admin access. |
| T-10 alerts / K-9 | Recommend no new alert producer while offer_terms is off; reconsider before that gate opens. | No new threshold or T-10 alert is approved by this recommendation. |
| Lifecycle scheduler, expiries, scheduled payment reconciliation / PD-1 | Pre-booking activation gate, with independent implementation/rehearsal and activation authority. | Manual scans do not run the business worker or reconcile payments automatically. |
| Hosted staged business failures / PD-2 | Controlled beta verification only under separately approved safe fixtures and production actions. Local/CI failure evidence must still cover approved outcomes before booking activation. | Do not manufacture production failures merely to finish Phase 7. |
| Dashboards PD-6; thresholds/priority PD-11 | Dashboards in Phase 9 setup; thresholds based on pilot data. Required current queue visibility and manual operations remain. | No arbitrary SLA or sourced measure is invented. |
| Superseded deployments PD-7 | Retain unperformed historical checks as unperformed; verify the current release and regression evidence instead. | No retroactive verification of old releases. |
| Notice-retention purge PD-9; alert E-5 purge | Track delivery before records actually require deletion, preserving approved retention and episode-lock obligations. Resolve any unset policy explicitly. | Logical expiry is not physical deletion; no purge is run or invented here. |
| Eligible-pool record PD-5 | Already implemented by M2, not a new deferred build. Finish its outstanding review/verification under items 1/5/11. | Do not reimplement M2. |
| O3b / CFG-011 | Owner-approved spending postponement remains. Revisit at booking go/no-go and income trigger; record the retention gap and inability to recover expired historical logs. | No 90-day archive exists; current hosting plan is not provider permission. |
| Sentry / O3a Stage S | Remain dormant; settle effective retention and any reactivation decision before booking activation. | No continuous error telemetry or completed server-event verification. |

Security/recovery, restored database **and storage**, payment replay, alert/rollback drills, reconciliation, support/operations ownership and other original pre-R1 gates remain hard blockers before bookings. Phase 8 is not acceptance of Phase 9.

## 5. One final owner decision

Recommended statement, for Josh to approve explicitly or amend:

> I accept Phase 7's delivered engineering milestone with the exceptions in this handoff and authorize transition to Phase 8. I amend the phase-boundary timing as specified in §4; I am not declaring the original Phase 7 gate fully passed. The carried acceptance, security, finance, communications and operational gates remain mandatory before booking/payment activation. I approve no hosted action, service activation or financial sign-off through this statement. O3b stays postponed and Sentry dormant.

A separate answer is needed for K-10 routine-scan adoption and K-12 runbooks if not included explicitly in the owner's final statement. AG-1 requires an identified-account decision; do not bundle an unknown account into a general acceptance.

If approved, the final closeout edit records the statement verbatim in OWNER-APPROVALS; reconciles the roadmap boundary and register statuses; links each carried item to Phase 8/pre-booking; and records the final accepted SHA and CI. Phase 8 starts with one security/recovery inventory and a frozen plan; it does not restart communications feature discovery.

**Until that statement exists: Phase 7 is not accepted.**

## 6. Remaining finish sequence

1. Finish exact-head CI and owner release of #284/#285, preserving both evidence histories. Do not repeat the completed O2 checks.
2. Record §3's Codex dispositions; keep source review separate from CI, hosted reports and finance.
3. Obtain the owner's concrete §5 decision (and explicit scan/runbook choices). No broad inferred waiver.
4. Make the final closeout/status reconciliation and begin Phase 8 under the approved boundary. If the boundary amendment is rejected, complete the original Phase 7 gate first.
5. Keep every carried blocker visible until its evidence or explicit scoped disposition exists. Never enable booking, payment, scheduler or email collection merely because the phase label changes.

Validation of this handoff: documentation-only; relative Markdown links refer to existing repository paths inspected on current main. No tests, hosted actions, messages, merges, deployment changes, activation, new scan or purge were performed by Codex.
