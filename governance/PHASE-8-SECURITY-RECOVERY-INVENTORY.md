# Phase 8 security and recovery: inventory and implementation sequence (TRACE-170)

**Status:** PLAN FOR CODEX REVIEW. It authorizes nothing: no slice, hosted read or write, merge, deployment or activation. Each slice below needs its own owner authorization, and every hosted action its own dated instruction.
**Authority:** the owner's instruction of 2026-12-11 ET ([OWNER-APPROVALS](OWNER-APPROVALS.md), [DEC-2026-086](DECISION-LOG.md)): "Then prepare one bounded Phase 8 security/recovery inventory and implementation sequence. No hosted writes, merge or activation."
**Base:** `main` `1c44709`, with #284, #285 and #286 merged into the closeout branch (records only). **Prepared by:** Claude, 2026-12-11 ET.
**Evidence used:** repository files only. **No hosted fact was read for this document.** Every "hosted state unknown" below needs an authorized read-only check.
**Corrections applied 2026-12-12 ET** (S1 preparation, [PHASE-8-S1-READ-ONLY-READBACK.md](PHASE-8-S1-READ-ONLY-READBACK.md) §5): factual corrections to rows A-1, A-2, A-4, A-5, A-6, B-2, D-5, F-1 and F-2, from repository files and Supabase documentation, after Codex review of the S1 preparation. They change no state to Present and approve nothing. The slice sequence (§3), its order and every owner decision (§4) remain unapproved.
**State update 2026-12-15 ET:** A-4 moves to Present (retired) on the S2a merge and the G3-09 undeploy and readback, each under the owner's authorization ([S2a packet](PHASE-8-S2A-REVIEW-PACKET.md) §10.1, §10.4a). No other row changes.

## 1. Scope and boundary

**In scope:** roadmap Phase 8 ("Security, recovery, and release automation") and its gate, "security suite, CI, restore drill, alert drill, and rollback drill pass". Also the Phase 8 items that Phase 7 handed over:
- scope-freeze §3.6 P8-1..P8-6;
- PD-10;
- AG-1's access review, which DEC-2026-086 placed in Phase 8 ([closeout](PHASE-7-FINAL-CLOSEOUT-HANDOFF.md) §4).

**Out of scope:** Phase 7's carried gates (gate tests, notices, email evidence, release verification, finance sign-off). They keep their own [register](PHASE-7-FOLLOW-UP-REGISTER.md) rows and run beside this phase, before booking activation. Also out of scope: any new product feature, Phase 9 dashboards and thresholds (PD-6, PD-11), and O3b, whose spending stays postponed.

**Governing requirements:**
- [roadmap](../roadmap/MERCURIUS-REBUILD-ROADMAP.md) Phase 8;
- [MTS](../mts/TECHNOLOGY-BLUEPRINT.md): §9 environment contract, §11 security architecture (preventive, detective and recovery controls), §12 delivery architecture, §13 testing, §15 ADRs 7–10, §16 implementation-ready;
- [CFG-011](CONFIGURATION-DECISIONS.md): **RTO 8 hours, RPO 24 hours during beta**; "Backup and restore drills must demonstrate the targets";
- DEC-2026-013/014 (intake protection in place of Turnstile at launch);
- DEC-2026-025 (sole administrator) and AG-1;
- DEC-2026-037 (only `main` deploys; previews share the production database and email keys).

## 2. Inventory

State key:
- **Present**: in the repository, with the evidence named.
- **Partial**: some of the requirement exists.
- **Absent**: not found in the repository.
- **Unknown**: a hosted fact not read.

| ID | Control (requirement) | State | Repository evidence | Gap / evidence needed |
|---|---|---|---|---|
| **A. Access and identity** |||||
| A-1 | Admin accounts match the approved model (DEC-2026-025; AG-1) | Unknown / open | Two hosted admin users read 2026-11-28 (7.5G-2 record) and 2026-12-10 (O2 §9.8). The alert recipient is Josh's usual account | An identified-account read, then the owner's AG-1 decision. No change by inference. **Scope (corrected):** application admins (`user_roles`) only. Platform access (Supabase organization, Vercel team, GitHub, Stripe, Resend, registrar, Google Workspace), where DEC-2026-025's compensating MFA controls apply, is not covered by this row or by S1 |
| A-2 | Least-privilege grants and RLS on every public object; fixed `search_path` (MTS §11) | Partial | SQL/RLS suites and grant pins run in CI `backend` on a clean replay | No hosted grant/RLS drift check against `main`. Release-wide readback (register item 11). **Corrected:** the S1 readback checks a fixed `search_path` on SECURITY DEFINER functions only; whether MTS §11 requires it of every function is an open Codex question |
| A-3 | Notification table hardening (P8-1, PD-10): recipients may UPDATE any column; admins INSERT without audit; no dedupe key | Absent | Scope-freeze §3.6 P8-1 | Column-scoped policy, audited admin insert, dedupe key, with SQL tests |
| A-4 | Legacy `vendor-application-notify` Edge function decommissioned (P8-2): accepts any valid project JWT and mails the team inbox | **Present: retired** (2026-12-15 ET) | Removed from source by S2a: #307, merged as `main` `a24b178`, and listed in [EDGE-FUNCTION-RETIREMENTS.json](EDGE-FUNCTION-RETIREMENTS.json). Undeployed from production by G3-09: the delete ended 2026-12-15 16:05:49Z, exit 0. The readback at 16:05:53Z shows it absent and the other 10 functions unchanged from G3-R1 ([S2a packet](PHASE-8-S2A-REVIEW-PACKET.md) §10.4a). Earlier reads: [inventory JSON](EDGE-FUNCTION-INVENTORY.json), 2026-09-03 (v11, ACTIVE, `verify_jwt=true`); R4, 2026-12-12, and G3-R1, 2026-12-15 13:10:55Z (ACTIVE v101) | None for the control. The S1 probes for it were retired on 2026-12-15 ET (Q-S2a-4; R2 now tests webhooks and cron jobs for any `/functions/v1/` call). Separate follow-up: the owner decides OV-5 (past logs). Recovery source is at `afd96d4` ([EDGE-FUNCTION-RECOVERY.md](EDGE-FUNCTION-RECOVERY.md)); redeploying needs its own authorization |
| A-5 | `record_match_offer` stays detached (P8-3) | Unknown | Scope-freeze §3.6 P8-3; also [G2-06](PHASE-7-NOTIFICATION-CONTRACT.md) and TV-5 ([scope freeze](PHASE-7-SCOPE-FREEZE-PROPOSAL.md)). Created as a SECURITY DEFINER trigger function in `20260729104728`; trigger dropped in `20260903231500` | Hosted trigger readback. G2-06 also asks for hosted grants, policies and the realtime publication |
| A-6 | Server-only secrets; dedicated HMAC secret (MTS §9) | Partial | `VENDOR_UPLOAD_HMAC_SECRET` is separate (`src/lib/env/server.ts`); `npm run scan:secrets` in CI | Names-only secret inventory per environment, with owners and dependent deployments and webhooks. **Corrected:** sources are Vercel (per environment), Supabase Edge secrets and GitHub Actions, not Vercel alone. Edge function code reads five names absent from `.env.example`: `BETA_ACCESS_CODE`, `BETA_TOKEN_SECRET`, `LOVABLE_API_KEY` (legacy; `loyalty-recommend`, `vendor-application-notify`), `TEAM_NOTIFICATION_EMAIL`, `TEAM_NOTIFICATION_FROM` |
| A-7 | Secret compromise and rotation runbook (MTS §9, §11) | Absent | None in `governance/runbooks/` | Runbook, plus one rotation rehearsal on a non-production secret |
| **B. Public abuse and uploads** |||||
| B-1 | Rate limits on public writes (MTS §11; DEC-2026-013/014) | Present for intake | `src/lib/intakeProtection.ts`: honeypot, 3 s minimum fill time, per-email and per-network limits; concurrency test in CI | Confirm every public write and upload-grant path is covered (route sweep) |
| B-2 | Upload constraints: size/type, randomized paths, private buckets, retention (MTS §11) | Partial | **Corrected:** six buckets in migrations, not four: `job-photos` (private, 8 MB, images), `vendor-documents` (private, 10 MB, PDF and images), `vendor-documents-quarantine` (private, 10 MB, PDF and images), `vendor-media` (private, 10 MB, images), `vendor-gallery` and `vendor-logos` (public, **no size or MIME limit in any migration**); retention concurrency tests | Sweep every bucket's limits and paths; record why the two public buckets are public |
| B-3 | Malware handling decision (MTS §11; ADR 8) | Absent (decision) | A quarantine bucket exists; no scanning decision recorded | Owner decision: scan service, manual review or accepted risk |
| B-4 | Abuse and upload-volume alerts; auth-failure metrics (P8-4; MTS §11 detective) | Absent | O1 structured logs exist; O2 alerts cover SLA and webhook rules only | Decide the signal and its channel inside the approved stack (O2 alert rule or logs); no new vendor by inference |
| **C. Browser security headers** |||||
| C-1 | CSP, HSTS, frame protection, referrer policy, permissions policy, MIME protection (MTS §11; roadmap) | Absent | `next.config.ts` and `src/proxy.ts` set no security headers | Report-only CSP first, then enforcing, with tests asserting headers on representative routes. Check PostHog, Supabase and Stripe origins |
| **D. CI gates** (MTS §12 sequence; roadmap) |||||
| D-1 | Lint, secret scan, typecheck, unit, production dependency audit, build | Present | CI `application` job | None |
| D-2 | Clean database reset, SQL/RLS, concurrency, clean replay, Edge checks | Present | CI `backend`, `lifecycle` | None |
| D-3 | E2E/axe | Present | CI `browser`, three shards, `test:a11y` | Flaky tests (P8-6; `mds.spec.ts:96` repaired by #283; `admin-notifications.spec.ts:580` vendor bell read in runs 48903217479 and 48908500985, repaired by #288 and closed in the register CI row); CI time budget (register row) |
| D-4 | Visual regression | Partial | `@visual` tests exist (`npm run test:visual`); CI runs `--grep-invert @visual` | Decide baselines and runner, then add to CI |
| D-5 | Migration drift against hosted | Absent | Local clean replay only; hosted provenance is unestablished (closeout §2) | Read-only schema comparison of hosted against `main`'s replay, authorized per run. **Corrected:** the S1 fingerprint does not cover Supabase-managed schema internals, extension versions, Edge function code, default privileges or PostgREST's exposed schemas; state stays Absent until a comparison has run |
| D-6 | Preview deployment after CI (MTS §12) | Absent by decision | `vercel.json` disables non-`main` deploys because previews share production data (DEC-2026-037) | Depends on E-1 |
| **E. Environments** |||||
| E-1 | Preview and production isolated: data and provider modes (MTS §9, §12, §16) | Absent | DEC-2026-037 | Owner decision on a separate Supabase project for preview or staging, its cost and its sanitized data. Until then previews stay off |
| **F. Recovery** (MTS §11 recovery controls; CFG-011) |||||
| F-1 | Database backup or point-in-time recovery matching RPO 24 h | Unknown | No record of the hosted plan's backup or PITR setting | Read the Supabase plan and backup settings. Owner decision if the plan cannot meet RPO 24 h. **Corrected (Supabase documentation, read 2026-12-12):** the Free plan has no automatic backups; Pro keeps daily backups for 7 days (Team 14, Enterprise up to 30); PITR is a paid add-on for Pro and above (worst-case RPO 2 minutes, about $100/month for 7 days, outside the spend cap), and enabling it replaces daily backups. A plan or add-on alone does not show RPO 24 h is met: that needs backup capability, freshness and recovery coverage read on the project, and a restore drill (F-3) |
| F-2 | Independent storage-object backup or documented recovery | Absent | None recorded. **Corrected:** Supabase documentation states that database backups do not include objects stored through the Storage API | Mechanism decision, then a separate restore drill (the roadmap requires database and storage drills separately) |
| F-3 | Restore drill with measured RPO/RTO | Absent | None recorded | Database restore into a non-production target, timed against RTO 8 h. Storage restore separately. Data stays out of the repository and chat |
| F-4 | Vercel rollback plus forward-fix database strategy | Partial | Documented in AGENTS (DEC-2026-037: `vercel promote <dpl_id>`, additive migrations); never drilled | Rollback drill on a target the owner approves |
| F-5 | Stripe webhook replay and ledger reconciliation | Partial | `money_replay_event`, `money_finance_reconciliation`; replay and recovery concurrency in CI; QUEUES runbook entry | Replay drill in local or test mode with recorded results; live replay only under payment activation |
| F-6 | Alert drill | Partial | O2 HQ-6 test alert seen and acknowledged on production (O2 §9.9); G and F empty-queue checks (§9.10, §9.11) | Drill on a non-production stack covering a failing webhook and a T-5/T-8 breach through to alert and acknowledgement |
| F-7 | Incident runbook and ownership; RPO/RTO record (ADR 10) | Absent | Runbook README has alert response (§4); no incident procedure or owner | Incident runbook and ADR naming the owner (CFG-010: the project owner until delegated) |
| F-8 | Operational log retention for incident review (CFG-011, 90 days) | Gap (approved postponement) | O3b postponed; provider retention applies | None in Phase 8 beyond recording the gap in the incident runbook |
| **G. Architecture decisions** (MTS §15) |||||
| G-1 | ADRs 7–10: Turnstile/privacy, malware/retention/backup, environment topology, RPO/RTO and incident ownership | Absent as files | Only `governance/ADR-006-ERROR-MONITORING-AND-UPTIME.md` exists; some choices sit in DEC entries | S0 maps each ADR to an existing DEC or marks it missing; missing ADRs are written in their slices |

## 3. Implementation sequence

Rules for every slice:
- One bounded slice at a time, each linked to TRACE-170.
- Repository-only work comes first.
- Hosted reads are batched and separately authorized.
- Hosted writes (migration push, function undeploy, settings) need their own instruction and follow DEC-2026-037.
- No production data in the repository, logs or chat.

| Slice | Scope (inventory IDs) | Kind | Acceptance evidence | Authorization needed |
|---|---|---|---|---|
| **S0** | Codex review of this inventory. ADR mapping (G-1). Owner decision list (§4) | Records | Codex disposition; corrected inventory | Codex review; none hosted |
| **S1** | Read-only security and recovery readback: admin accounts and roles (A-1), grants/RLS drift (A-2, D-5), Edge function deployed state (A-4), `record_match_offer` (A-5), secret names per environment (A-6), bucket settings (B-2), Supabase plan and backup/PITR (F-1) | Hosted read | A reviewed SELECT-only script and read-only Vercel/Supabase inspections; counts, names and hashes only; an identified-account AG-1 decision prepared for the owner | Owner: hosted read-only authorization naming each read |
| **S2** | Notification hardening (A-3) and legacy Edge removal from source (A-4) | Code and migration | SQL tests for column-scoped update, audited insert and dedupe; Edge source removed; CI green | Codex review. Migration push before merge and hosted undeploy, each separately |
| **S3** | Security headers and CSP (C-1): report-only, then enforce | Code | Header tests on representative routes; no CSP violation in browser tests; analytics and payment origins listed | Codex review; enforce step after report-only evidence |
| **S4** | Abuse and uploads (B-1, B-2, B-4), with the malware decision (B-3) | Code and decision | Route sweep of public writes; bucket constraint tests; the chosen alert signal tested synthetically | Owner: B-3 and B-4 decisions; Codex review |
| **S5** | CI gates (D-3, D-4, D-5): flake repair (P8-6), CI time budget, visual regression in CI, drift-check script | Code and CI | CI green within budget; drift script run read-only against hosted under S1's authorization pattern | Codex review |
| **S6** | Environment isolation (E-1, D-6) | Decision, then configuration | Owner decision on a preview/staging project and cost; if approved, isolated data and test provider modes verified before previews return | Owner decision; each hosted configuration step separately |
| **S7** | Recovery runbooks and ADRs (A-7, F-7, F-8; ADRs 8–10) | Records | Incident, rotation and restore runbooks; ADRs accepted by the owner | Owner adoption (as K-12 for the existing runbooks) |
| **S8** | Drills: database restore (F-3), storage restore (F-2), payment replay (F-5), rollback (F-4), alert (F-6), secret rotation (A-7) | Hosted and local exercises | Each drill's measured times against RTO 8 h / RPO 24 h, its result and its evidence limits | Owner: one instruction per drill naming its target; none against production data without explicit approval |
| **S9** | Phase 8 gate record | Records | Security suite, CI, restore, alert and rollback drills pass, or each exception owner-dispositioned | Owner acceptance |

**Order.** S0 → S1 first, because F-1, A-1, A-4 and A-5 are unknown and they change S2, S6 and S8. S2, S3 and S5 are repository-only and can follow in any order after S0. S4, S6 and S7 wait on owner decisions. S8 needs S1's backup facts, S6's non-production target and S7's runbooks. S9 is last.

## 4. Owner decisions this phase needs (none made here)

| ID | Decision | Needed by |
|---|---|---|
| P8-D1 | AG-1: keep the second hosted admin as an approved exception to DEC-2026-025, or remove its admin role, on S1's identified-account evidence | S1 → S2 |
| P8-D2 | If the Supabase plan cannot meet RPO 24 h: upgrade, add an export, or accept a scoped risk | S1 → S8 |
| P8-D3 | Storage-object backup mechanism | S8 |
| P8-D4 | Malware handling for uploads (scan, manual review or accepted risk) | S4 |
| P8-D5 | Abuse/upload and auth-failure signals and their channel, within the approved stack | S4 |
| P8-D6 | Preview/staging isolation and its cost | S6 |
| P8-D7 | Rollback-drill target (staging, or a promote on production at an approved time) | S8 |
| P8-D8 | Incident owner and adoption of the new runbooks and ADRs | S7 |
| K-10, K-12 (carried, open) | Ongoing manual production scans; runbook adoption | Before controlled booking operation |

## 5. What this is not

This is not Phase 8 acceptance or a frozen plan until Codex has reviewed it. It is not authorization for any slice or hosted action. It is not a change to Phase 7's carried gates, which stay pre-booking in the register. It is not a booking, payment, scheduler, email or Sentry activation. O3b stays postponed.
