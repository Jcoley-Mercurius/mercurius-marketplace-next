# Phase 7 follow-up register

**Status:** living inventory for review; not Phase 7 acceptance or booking authorization.  
**Latest repository check:** `main` `0f92835ffcda9905b68bd906f408238f22f7740f`, 2026-12-04 ET. #242 (O3b prerequisites) and #243 (this register) are merged. The original inventory baseline was `1e72e6c` on 2026-12-03 ET. This update is a repository/record reconciliation, not a fresh hosted readback.  
**Traceability:** TRACE-162, Phase 7 closeout. Owner: Josh. Maintainers: Codex review and Claude implementation.

## Purpose and owner direction

Josh asked on 2026-12-03 ET: “Please keep a running list of what we didnt complete for Phase 7 and we can circle back around and compelete at a later date once we get bookings live.”

This authorizes maintaining the inventory. It does not defer every listed requirement until after bookings. Required Phase 7, Phase 8 and R1 checks retain their existing gates until specifically decided.

Josh separately directed postponing O3b spending until income after launch and continuing on the current Hobby plan. Record that as an approved postponement of spending with the known log-retention gap, not implementation of CFG-011, provider permission, a paid upgrade, or an approved O3b architecture/budget.

## Maintenance rules

- Update this file during Phase 7 reviews, closeout, and relevant later slices. It is not an unattended watcher or a scheduled task.
- Preserve original requirement IDs. These rows group work; they are not a count of implementation slices.
- Keep completed evidence in the linked slice record. When closing a row, add the PR/commit, verification and date here.
- Record owner approval of any deferral or exception, its scope, risk, and revisit trigger. Do not infer approval from “later,” a proposal, or this inventory.
- Before booking activation, reconcile every “gate unresolved” row into completed evidence or an explicit, scoped owner disposition. Items designated pre-R1 remain pre-R1.
- Josh is the decision owner, not an assumed operator or implementer for every item. Assign the implementation/operator when its slice is authorized.
- New findings stay visible without silently enlarging the accepted phase scope; classify them against the existing authority first.

## Approved postponement

| ID | Unfinished work | Current disposition and risk | Revisit trigger | Closure evidence |
|---|---|---|---|---|
| O3b / CFG-011 | Allowlisted operational-log export, storage and 90-day retention | Owner postponed spending; archive not built. Current provider retention applies. Historical runtime evidence can expire before an incident is reported, and cannot be backfilled later. This is a requirement gap, not completed retention. O3b service/data/budget choices remain open. | Owner's stated trigger: income after launch. Exact funding threshold/date remains unspecified; review again at booking go/no-go. | Approved choices; reviewed implementation; authorized activation; redaction, ingestion and retention readbacks. Sources: [O3 card](PHASE-7-OBSERVABILITY-O3-DECISION-CARD.md), merged PR #242. |

## Unfinished verification and decisions — not approved post-booking deferrals

These rows are not claims that every linked record is current. Reconcile against new commits and approvals as work proceeds.

| ID | Remaining work | Current state / dependency | Revisit or resolve by | Evidence needed |
|---|---|---|---|---|
| O3a Stage S / O3-13 | Sentry retention and continuous reactivation | Reporting dormant. Geo-removal test accepted for one event; null fields/removal notes accepted. Trial retention conflicts with approved 30-day error copies. | Written provider clarification or trial end, then readback; disposition at Phase 7 closeout. | Effective error retention; owner activation instruction; reviewed deployment and stored-event checks. [O3a §§10.11–10.13](PHASE-7-OBSERVABILITY-O3A.md). |
| O3a frame / A-8 | Production application-frame recognition and server error readback | Console tests produced only anonymous frames; no server event verified. | Before claiming these capabilities verified. | Real build-frame and server stored-event evidence, with separately reviewed/authorized test method if needed. |
| O3a account cleanup | Revoke later CLI authorizations; default workflow 6446065; new-project Seer defaults; original test issue | Local logout is recorded; later server-side revocations and owner decisions remain open in the record. Deleting the issue is cleanup, not future-event retention. | Next owner account review; before any new project/AI use. | Owner confirmations or scoped readbacks; explicit instructions for deletes/configuration changes. |
| O3-14 | Hosting-plan/provider-terms disposition | Owner chose to remain on Hobby until flagged. No upgrade authorized. This does not establish provider approval. | Booking go/no-go and any provider notice. | Accurate owner decision and provider/plan evidence; no assumption that revenue timing settles eligibility. |
| CI time budget | Application job timeout | Recurred on current `main`: run 47465785830 (`0f92835`) cancelled at 30 min in the browser step; the last green `main` run 47336949742 (`2137c46`) took 29m56s (browser 26.9 min, 1,067 tests, one worker). Root cause: the serial browser suite grew from 846 tests (timeout raised 20→30, `11f459f`) to 1,074; no test failed in either cancellation. **Correction in review (2026-12-04 ET):** branch `claude/phase7-ci-browser-shards` moves the browser step to a `browser` job sharded 1/3..3/3 by spec file, same configuration; `application` keeps lint, secrets, types, unit, audit and build (limit 15 min). Shard lists verified locally to partition the full 1,074-test list. First sharded CI run 47471947748 on `ee5c65f`: success; `application` 2m28s; shards 358 / 373 / 343 tests passed in 6.5 / 6.7 / 7.8 min (jobs 7m40s / 7m52s / 9m01s); whole run 25m10s. **Merged 2026-12-05 ET** as #258 (`5003e43`). Next `main` run 47557743659 on `5003e43`: success; `backend`, `lifecycle` and `application` (2m34s) passed; shards 1/2/3 passed 373 / 365 / 343 tests in 7.0 / 7.2 / 8.1 min (jobs 8m15s / 8m35s / 9m22s); whole run 26m33s. **Closed 2026-12-05 ET:** Codex's review of PR #259 accepted #258 (`5003e43`) and `main` run 47557743659 as the closure evidence. | Exact-head CI on the PR, then the next `main` run. | All three shards and `application` complete, including cleanup, on the final head; shard durations recorded. |
| O2 / HQ-6 / V5 | Recipient page checks, test alert, first production SLA scan, first webhook check | Existing record lists these pending; each production write needs its applicable authorization. | Phase 7 operational acceptance unless explicitly dispositioned. | Operator evidence and corresponding database readbacks. [O2 record](PHASE-7-OPERATOR-ALERTS-O2.md). |
| O2 E-5 | Physical deletion of expired alert records | Logical expiry exists; physical purge not built. Future purge must preserve episode-lock/concurrency requirements. | Before first records require physical deletion; settle delivery obligation at closeout. | Reviewed purge and permissions, bounded accounting, concurrency and authorized deletion evidence. |
| V4 / EO-1..EO-8 | Email delivery-evidence activation, provider/domain checks, automatic retry re-signing, rotation and retention evidence | Receiver built but activation/checklist incomplete. Individual approvals remain distinct. T-6 separately below. | Phase 7 email acceptance unless explicitly dispositioned. | Mandatory checklist evidence and truthful inbox/provider distinctions. [Activation checklist](PHASE-7-EMAIL-DELIVERY-EVIDENCE-7-3D-ACTIVATION-CHECKLIST.md). |
| C2 / FD-C | Remaining notification channels/fallback and required producers; homeowner free-text/privacy fixes | Support acknowledgement and inaccessible-ticket reply repair implemented (C2a, merged `fe63602`; production verification not recorded); this does not decide the remaining groups or resolve every notice defect. **2026-12-04 ET check:** no owner decision after DEC-2026-073 covers Part B groups 1–10, homeowner G3-05, G3-04/G2-03 or C1 O-4, so no further C2 code is authorized. The open choices are [C2a plan](PHASE-7-SUPPORT-NOTICES-C2A-PLAN.md) §2.2 and NM-1 §7.3. The homeowner free-text producers named in C1 O-3 (`record_job_operation`, `admin_resolve_dispute`, `admin_record_waiver_adjustment`, `admin_close_plan_stop_request`) are outside the money fingerprint; `submit_service_requests` (group 2) and `vendor_accept_job` (N-REQ-03) are inside it. **C2b in review, not complete (2026-12-05 ET):** owner approved rows 6, 7 and 9 and "Show on detail pages" (DEC-2026-076), which settles homeowner G3-05 and C1 O-4 only. PR #259 (branch `claude/phase7-c2b-homeowner-notice-text`) shows homeowners controlled notice copy, stops new homeowner/provider rows copying free-text reasons (six producers, all outside the money fingerprint; admin rows keep them), titles a resolution "Dispute resolved", and puts each removed reason on a detail page. Merged as #259 (see below); Codex review answered on a follow-up branch. Still open: Part B groups 1–10, G3-04, G2-03. Two C2b items stay unresolved and separate: (a) N-REC-01 stored reason in `create_recurring_visit_core`, money-fingerprinted, waits for PD-4; (b) vendor pricing reasons in `admin_publish_package_draft` / `admin_suspend_package`, scope ruling needed. G3-05 is therefore not completely resolved. **PR #259 merged** by the owner 2026-12-05 23:09 UTC (`9ea5340`); hosted state of `20261211001000` not checked in this record. **Codex review of `6e13cea` answered on follow-up branch `claude/phase7-c2b-review-fixes` with forward-fix migration `20261212001000` (2026-12-05 ET, [C2b record](PHASE-7-HOMEOWNER-NOTICES-C2B.md) §10):** historical-safe acceptance/replacement copy, the provider's `record_job_operation` row promises a reason only where the provider can read it, and tests (with mutation checks) for the five new detail-page reason displays. Hosted: `20261211001000` found applied; `20261212001000` pushed 2026-12-06 01:30 UTC on the owner's instruction, readback clean (§10.6–10.7); #260 not merged. New finding for decision (§10.4): after a provider withdrawal the homeowner cannot reach the withdrawal reason until a replacement is scheduled. In re-review. | Phase 7 communications/gate acceptance; money/matcher changes isolated. | Owner matrix decisions, required code and behavior/privacy tests. [Notification contract](PHASE-7-NOTIFICATION-CONTRACT.md), [C2a](PHASE-7-SUPPORT-NOTICES-C2A.md), [C2b](PHASE-7-HOMEOWNER-NOTICES-C2B.md). |
| M2 / MR-8 / MR-9 / OD-3 | Exhaustion audit event, eligible-pool definition, matching-version disposition | Characterization identifies missing evidence; required decisions/implementation not shown complete. | Phase 7 measurement disposition; any pre-R1 items before cohort activation. | Defined semantics, isolated matcher review, tests and fingerprints. [Scope proposal](PHASE-7-SCOPE-FREEZE-PROPOSAL.md). |
| M1 / TV-4 | Audit completeness findings | Inventory exists; each required audit gap still needs repair or explicit disposition. | Phase 7 closeout / pre-booking where relevant. | Requirement-by-requirement dispositions and regression evidence. [M1](PHASE-7-AUDIT-COMPLETENESS-M1.md). |
| V1 / V3 / C2a | Review backlog and current-release verification | Historical reviews/readbacks are not substitutes for final-code dispositions and current serving-state evidence. | Phase 7 acceptance. | Reviewed-code dispositions, current deployment/schema/grants/fingerprints, queue parity, surviving rollout-window reconciliation and manual checks. |
| V2 / X-7 / AG-1 | Runbook adoption and second-admin disposition | Runbooks implemented; adoption and account/role questions remain unresolved in records. Do not remove any account by inference. | Operational acceptance / booking staffing review. | Owner adoption, identified accountable roles and authorized access disposition. [Runbooks](runbooks/README.md). |
| F1 / F2 / A2 | Staged-failure acceptance, human checks, evidence index and owner acceptance | Characterization of a missing outcome is not gate acceptance. Phase 7 remains unaccepted. | Before Phase 7 closure. | Passing approved outcomes, honest exceptions, required human checks and dated owner acceptance. |

## Proposed carryovers requiring individual disposition

The [scope-freeze proposal §9.2](PHASE-7-SCOPE-FREEZE-PROPOSAL.md) contains the governing details and risks. These are candidates, not approved deferrals merely because they appear here. Recheck actual owner decisions before changing any status.

| Original ID | Work / proposed destination | Current register disposition |
|---|---|---|
| PD-1 | Lifecycle scheduler and scheduled reconciliation → booking-activation readiness | Approval not established by this register; no activation authorized. |
| PD-2 | Production-writing staged business failures → controlled Phase 9 beta | Approval not established; local/CI evidence remains separate. |
| PD-3 | Payment/refund/payout notification producers → R1 readiness | Preserve the pre-R1 dependency; channels still require decisions. |
| PD-4 | Money-fingerprinted/unreachable notice fixes → independent R1-readiness package | Preserve money review and pre-R1 disposition. |
| PD-5 | Eligible-pool record and matching version → before the Phase 9 cohort | OD-3 still needs a definition; no silent deferral. |
| PD-6 | Additional operator measurement dashboards → Phase 9 setup | Proposed enhancement/carryover; existing overview is distinct. |
| PD-7 | Superseded deployment checks → explicit not-performed history plus current-release verification | No retrospective claim of checks never performed. |
| PD-8 | T-6 renewal inbox check → when its existing preconditions hold | Do not modify the synthetic provider simply to pass the check. |
| PD-9 | Notification retention purge → before earliest applicable expiry | Notification retention classification and early-deletion policy remain separate choices. |
| PD-10 | Notification-table hardening and legacy Edge decommission → Phase 8 security | Reconcile in Phase 8 inventory; verify approved transfer. |
| PD-11 | New thresholds, sourcing deadline and queue priorities → pilot baseline | No invented threshold or alert policy. |

## Booking-readiness boundary

This register does not transfer security, restoration, payment correctness, refunds/payouts, cross-account access, rollback, support coverage or critical transaction tests to post-launch maintenance. Phase 8 and R1 readiness must still prove the complete supervised booking loop. See the [rebuild roadmap](../roadmap/MERCURIUS-REBUILD-ROADMAP.md).


## Repository checkpoint — 2026-12-04 ET

- #242 and #243 are merged. O3b remains postponed, not implemented.
- #245 (recipient correction) and #246 (TRACE-107 hosted invitation acceptance record) are merged. These are vendor-onboarding work; they do not complete the Phase 7 Resend webhook activation checklist.
- The cutoff repair merged through #252. #251 remains open with overlapping cutoff work; reconcile its diff against current main before any further migration or merge. This checkpoint does not authorize a push or establish its hosted state.
- #254's dependency-audit lockfile repair is merged. This does not itself resolve the separate CI time-budget item.
- Current main is #250's merge, `0f92835`. Check runs observed: backend, lifecycle, Supabase Preview, gallery, Analytics privacy and Error reporting privacy succeeded; application was cancelled. The cancellation cause was not investigated in this checkpoint; do not call the whole release CI green.
- Open #255 and #256 concern profile presentation/admin contact wording. Keep them separate from Phase 7 exit scope.
- The remaining C2/FD-C, M2/audit, F1 acceptance-test and operational-verification rows above are still unresolved in the records read. Their inclusion is not a fresh implementation review or a claim that every historical status is up to date. Phase 7 is not accepted.

## Change log

- **2026-12-03 ET — initial inventory:** created on Josh's instruction. Seeded from current-main Phase 7 scope/records, merged O3a evidence, open #242 and the owner's current conversation directions. This is a documentation-only inventory, with no hosted action, new policy, accepted phase, or activation. Later verification belongs in the evidence column and change log; unresolved rows must not be discarded.

- **2026-12-04 ET — C2 and CI progress (Claude):** C2 confirmed blocked on owner choices (row above); no C2 code changed. CI time-budget correction opened for review (row above). No hosted action, rerun, merge or changed gate.
- **2026-12-04 ET — repository reconciliation:** updated merged status for #242/#243, distinguished #245/#246/#252 onboarding work from Phase 7 email activation, and recorded the current CI/PR boundary. No hosted action or changed gate.
- **2026-12-05 ET — C2b (Claude):** owner decisions recorded (DEC-2026-076); C2b implemented for review with local SQL, unit, lint and browser evidence in its record. No hosted action, migration push, merge, rerun or changed gate.
- **2026-12-05 ET — C2b review corrections (Claude):** #259 merged by the owner at `6e13cea`; Codex's review answered on a follow-up branch with forward-fix migration `20261212001000` (C2 row; C2b record §10). CI time-budget row closed on Codex's acceptance of #258 and `main` run 47557743659. N-REC-01 (PD-4) and the vendor pricing ruling stay open and separate; the withdrawal-reason reachability finding awaits a decision. O3b remains postponed; Sentry reporting remains dormant. No hosted action, migration push, merge, rerun or deployment.
- **2026-12-05 ET — C2b reconciled with `main` (Claude):** #258 merged as `5003e43`; the owner merged it into PR #259 (`ba59319`). That merge kept both versions of the C2 row; they are now one row with every fact from each side. CI row: merge and next `main` run recorded. PR #259 exact-head CI run 47559874041 on `ba59319`: success, including clean replay and all three browser shards ([C2b record](PHASE-7-HOMEOWNER-NOTICES-C2B.md) §7.2). C2b is in review, not complete. N-REC-01 (PD-4) and the vendor pricing ruling stay open and separate. O3b remains postponed; Sentry reporting remains dormant. No hosted action, migration push, email, activation, merge, rerun or deployment.
