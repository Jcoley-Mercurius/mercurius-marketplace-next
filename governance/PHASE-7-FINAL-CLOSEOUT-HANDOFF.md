# Phase 7 final closeout and Phase 8 handoff (TRACE-162)

**Status: owner decision required. This document does not accept Phase 7, approve a deferral, waive finance review, or enable bookings.**
**Prepared by Codex, 2026-12-11 ET.**
**Update 2026-12-11 ET (Claude):** the owner approved §5 (DEC-2026-086). **The Phase 7 delivery milestone is closed with the named exceptions, and Phase 8 has started.** The original Phase 7 gate is **not** declared passed. The status line above is kept as written when this was proposed. The decision and final reconciliation are in §7.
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

## 7. Owner decision and final reconciliation (Claude, 2026-12-11 ET)

### 7.1 Decision, verbatim

Josh, 2026-12-11 ET ([OWNER-APPROVALS](OWNER-APPROVALS.md), [DEC-2026-086](DECISION-LOG.md)):

> I approve the Phase 7 boundary amendment in PR #286 §5:
> close the delivered Phase 7 milestone with the named exceptions
> and transition to Phase 8. All carried pre-booking gates remain
> mandatory. No finance sign-off or production activation is implied.

It approves the §5 statement as written at `5ad170a`. It gives no separate answer on K-10, K-12 or AG-1, so those stay open (§7.4). The original gate is not declared passed.

### 7.2 What was accepted

- **Delivered engineering:** `main` `1c44709` (#283 merged by the owner 2026-12-11 16:09:30 UTC).
  - `main` CI 48821739708 succeeded on attempt 1, all six jobs: backend, lifecycle, application and browser shards 1–3. Not rerun.
  - The deployment serving `www` is `dpl_3sCSRAELno9772KJFjVrsgE3Sp91`, READY, at that commit ([O2 record](PHASE-7-OPERATOR-ALERTS-O2.md) §9.10).
- **Records-only PRs landing after it change no code:** #284, #285, #286 and this closeout. Their exact-head CI is reported in the closeout PR.
- **Historical failures stay failures:** `main` 48664412984 on `a11cd73` (repaired by #283), 48365120888 on `1a75812`, 48222183765 on `488222b`, none rerun. Later green runs do not prove those suspected flakes fixed (§2).
- **Production migration provenance:** who applied which migration, and when, stays unestablished (§2).

### 7.3 Codex review dispositions, as now recorded

- **#285 at `8d077a4`:** no blocking finding (§3.1). The O2 record §9.12 records it.
  - Since then the head moved to `2df2469`, a merge of #284 that preserves both records.
  - That intervening diff touches only the register and the handoff. **It still needs Codex's look** (§3.1: "If the head changes, review the intervening diff").
- **M1-B full source review at `1c44709`:** no blocking finding. B-1 and B-5 accepted; isolation guard and context semantics accepted; V-3 ruling (§3.2). The M1-B record §13 records it, and the register's M1 row and item 6 now carry it.
  - It is a source review only: no SQL or concurrency rerun, and no new hosted read.
  - It is not M1-A, the historical review backlog, Q-1..Q-5 or the finance sign-off.
- **Finance:** neither Josh's nor the bookkeeper's F-1..F-9 statement exists. That is a hard blocker before booking or payment activation (§3.3).

### 7.4 Still unresolved, kept explicit

| Decision | Register | State |
|---|---|---|
| K-10: does DEC-2026-069 approval D cover ongoing manual production scans? | item 8; card K-10 | **Open.** Two production scans exist: 2026-12-03 (Josh, not recorded at the time) and 2026-12-11 (step F, authorized). Until K-10 is answered, each further production scan needs its own dated instruction (runbook §1) |
| K-12 / X-7: adopt, amend or reject each runbook | item 10; row "V2 / X-7 / AG-1"; card K-12 | **Open.** Merged runbooks are not adopted |
| AG-1: the second hosted admin | item 10; card K-12 | **Open.** Two admin accounts. The alert recipient moved to Josh's usual account on 2026-12-10. That did not decide whether the other account keeps admin. Phase 8 slice S1 (access review) prepares an identified-account decision; no account is changed by inference |
| K-1: the scope-freeze exit scope X-1..X-8 | item 13; card K-1 | **Not approved.** Superseded for the boundary by DEC-2026-086. X-1..X-8 evidence is carried, not waived |
| K-4 wording; K-9 T-10 alerts; K-11 email-activation card; PD-9 purge policy | items 4, 7, 9; PD-9 | **Open.** DEC-2026-086 times them (§4); it does not decide them |

### 7.5 Carryovers, each linked to the [register](PHASE-7-FOLLOW-UP-REGISTER.md)

Destination and deadline are §4's, now approved as boundary timing. "Pre-booking" means before any controlled booking or payment activation. Each row keeps the register's original IDs and closure evidence.

| Carryover | Register entry | Destination / deadline | State at closeout |
|---|---|---|---|
| Current-release verification (V3, X-8, C2a/C2b production checks, schema/grants/fingerprints, completion integrity, renewal-window reconciliation, TV-5/6/9/10/11/13) | item 11; rows "V1 / V3 / C2a"; PD-7 | Phase 8 release readiness, pre-booking; batched read-only checks, each hosted read authorized | Not run as a batch. O2 step 4 READY check done (`44ed5c6`, then `1c44709`) |
| Gate acceptance tests (F1, SF-1..SF-13, FD-F) | item 12; row "F1 / F2 / A2"; PD-2 | Acceptance debt, pre-booking. Hosted staged failures only under separately approved fixtures (PD-2) | Open. SQL characterization is not acceptance |
| Codex final-code dispositions (DR-1..DR-9, TV-12) | item 1 | Acceptance debt, pre-booking | #285 and M1-B dispositions recorded (§7.3). The rest of item 1's list is still outstanding (#261, #260 re-review, M1 #225, M2 #266, K-2 #263, others) |
| Audit findings (M1 Q-1..Q-5, E-1..E-3; M1-A) | item 6; row "M1 / TV-4"; card K-8 | Acceptance debt, pre-booking | D-1 (M1-A) and D-2 (M1-B) implemented and released. M1-B Codex review done. Q-1..Q-5 open |
| M1-B finance sign-off F-1..F-9 (Josh; the bookkeeper) | item 6; row "M1 / TV-4" | Phase 8, pre-booking/payment | Designated, not given. Each statement must name the reviewed commit |
| Email delivery evidence (V4, EO-1..EO-8, checklist steps 1–32); T-6 | item 9; row "V4 / EO-1..EO-8"; PD-8; card K-11 | Pre-booking readiness. Receiver stays unarmed | Open; no endpoint, secret, probe or send approved |
| Required communications: group 5 producers; money-fingerprinted notices (PD-4: N-REQ-03, N-REC-01, G3-04, G2-03); payment/refund/payout notices (PD-3) | items 3, 4; row "C2 / FD-C"; PD-3, PD-4; card K-4 | Pre-booking readiness, money-reviewed where fingerprinted | Open. C2a/C2b delivered; remaining groups open |
| Vendor pricing reasons (K-2) | item 2 | As recorded in item 2 | Approved and implemented for review (#263); final-code ruling is item 1's |
| Matching measurement / eligible pool (PD-5) | item 5; row "M2 / MR-8 / MR-9 / OD-3" | Review and verification under items 1, 5 and 11; no reimplementation | Implemented (M2); review and verification open |
| Alert verification (O2) | item 7; row "O2 / HQ-6 / V5" | Done for the O2 rollout | Steps 4, E, G and F complete (O2 §9.7–§9.11). Real failure and T-5/T-8 alert paths not exercised in production. K-9 open |
| First production SLA scan (V5) | item 8 | Done | Complete (O2 §9.11). K-10 open (§7.4) |
| Runbooks and admin accounts | item 10; row "V2 / X-7 / AG-1"; card K-12 | Phase 8 access review, pre-booking | Open (§7.4) |
| Notification table hardening (P8-1); legacy `vendor-application-notify` Edge decommission (P8-2) | PD-10 | Phase 8 security work, pre-booking | Open; in the [Phase 8 inventory](PHASE-8-SECURITY-RECOVERY-INVENTORY.md) |
| Lifecycle scheduler, expiries, scheduled payment reconciliation | PD-1 | Pre-booking activation gate, with its own rehearsal and activation authority | Open; manual scans do not run the worker |
| Dashboards; thresholds and priority | PD-6; PD-11 | Phase 9 setup; thresholds from pilot data | Open; current queues and manual operations remain required |
| Superseded deployments | PD-7 | Unperformed checks stay unperformed; verify the current release instead (item 11) | Recorded |
| Notice-retention purge; alert physical purge (E-5) | PD-9; row "O2 E-5" | Before records require deletion | Open; logical expiry only |
| O3b log export and 90-day retention (CFG-011) | "Approved postponement" row O3b / CFG-011 | Revisit at booking go/no-go and the income trigger | Postponed; historical logs that expire cannot be recovered |
| Sentry error reporting; server-event verification | rows "O3a Stage S / O3-13", "O3a frame / A-8", "O3a account cleanup", "O3-14" | Settle retention and reactivation before booking activation | Dormant |
| CI time budget; intermittent browser failures (P8-6) | row "CI time budget"; scope-freeze §3.6 P8-6 | Phase 8 CI gates | Open; in the Phase 8 inventory |
| Closeout record and human checks (F2, TV-14, X-4) | item 13; row "F1 / F2 / A2" | This section closes the milestone record. F2/TV-14 human checks carried pre-booking | Milestone closed (DEC-2026-086); gate not passed |

The original pre-R1 gates are unchanged hard blockers before bookings: security, database **and** storage restoration, payment replay, alert, rollback and incident drills, reconciliation, and support and operations ownership. They are Phase 8's own work (roadmap Phase 8 gate; [Phase 8 inventory](PHASE-8-SECURITY-RECOVERY-INVENTORY.md)).

### 7.6 Not done by this closeout

No Phase 7 enhancement. No hosted read or write was made for this section. No scan, purge, acknowledgement, email, merge, deployment or activation. The closeout PR's merge is the owner's release decision under DEC-2026-037; it deploys records only.
