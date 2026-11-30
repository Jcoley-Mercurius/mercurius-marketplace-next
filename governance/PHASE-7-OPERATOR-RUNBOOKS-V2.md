# Phase 7 V2 — operator runbooks (TRACE-162, MR-10)

**Status:** **DOCUMENTATION FOR REVIEW (Codex) AND OWNER ADOPTION.** No application, test, database or configuration change. No hosted query or action; not merged or deployed. No email activation, scheduler, booking or payment change. Not Phase 7 acceptance. It approves no policy or deferral.
**Date:** 2026-11-29 (America/New_York).
**Dated note (2026-11-30 ET, O2, PR #228):** the alert section is now written. README §4 describes the in-app alerts O2 implements. README §5 and S-7, QUEUES Q-10 and SCANS-AND-PURGES §2 were corrected where O2 made them false ([O2 record](PHASE-7-OPERATOR-ALERTS-O2.md) §6, §8). The statements below about §4 being pending describe this package as delivered. Owner adoption (X-7) is still open for every runbook, including §4.
**Base:** `main` `85715cf` (#224 merge), fetched before work. Open PRs at start: #225 (M1) only. Branch `claude/phase7-v2-operator-runbooks`.
**Authority:**
- The owner's V2 instruction (2026-11-29 ET).
- Roadmap Phase 7: "Create operator runbooks and audit logs."
- MPS §12: "Operational queues have owners, hours, SLAs, alerts, and runbooks."
- [Scope-freeze proposal](PHASE-7-SCOPE-FREEZE-PROPOSAL.md): MR-10, package V2 (§7.4), exit item X-7 ("V2 runbooks adopted by the owner").

## 1. What was produced

| File | Content |
|---|---|
| [runbooks/README.md](runbooks/README.md) | Index; roles and permissions; shared procedures S-1..S-7; #225 note; alert response **pending**; open policy |
| [runbooks/QUEUES.md](runbooks/QUEUES.md) | OQ-1 Q-01..Q-14, eight items each. Q-04 inside Q-03; Q-13 points to owner-email recovery; Q-14 is an aggregate |
| [runbooks/OWNER-EMAIL-RECOVERY.md](runbooks/OWNER-EMAIL-RECOVERY.md) | Contact, renewal and application owner emails: states, attestations, lost responses |
| [runbooks/EMAIL-EVIDENCE.md](runbooks/EMAIL-EVIDENCE.md) | Coverage windows, probes, deployment recovery, stop list, shutdown (checklist step 31 and review fixes §2.5) |
| [runbooks/SCANS-AND-PURGES.md](runbooks/SCANS-AND-PURGES.md) | SLA scan; shared purge rules; SLA purge; provider-report purge |

**Consolidation:**
- The shared steps are written once (S-1..S-7): where to start, refusal codes, unknown outcomes, verification, stop and escalate, and the actions not authorized.
- Each runbook points to them rather than repeating them.
- Both purges share §3.1 of the scans-and-purges runbook.

**Coverage:** every procedure gives the eight items the instruction requires.
1. Entry.
2. Where to look.
3. Statuses.
4. Control or command.
5. Permission and confirmation.
6. Verification.
7. Unknown outcome.
8. Stop and escalate.

## 2. Marked unapproved or open (not decided here)

| Item | Where marked |
|---|---|
| Alert channel, recipient, cadence, thresholds (FD-A, FD-B, FD-G; O2) | README §4: pending, nothing defined |
| Backup operator; delegated operations owner (OD-7); admin accounts (AG-1) | README §1 |
| First production SLA scan and first production SLA purge | Scans and purges §1: SEPARATE AUTHORIZATION, not given |
| Whether approval D covers one scan or activates production scanning | Scans and purges §1: OPEN (observation O-4) |
| Scan and purge cadence | Scans and purges §1: OPEN (DEC-2026-069 P-6) |
| EO-1..EO-8. The EO-2 retention values, D = 14 days, the weekly purge, the accountable person and time, the completion rule and the backup operator | Email evidence §9; scans and purges §3.3: NOT APPROVED |
| Email activation steps H-1..H-11, T-1..T-6 | Email evidence header; README S-7: each separately authorized |
| Thresholds for queues with none (OD-6); OD-3; OD-4b | Queues header; Q-01 |
| Missing communications N-REQ-04, N-SUP-01 (FD-C) | Queues header; Q-01; Q-08 |
| SD-1 (TV-12); 7.5D F-1; 7.2C-2 §3.2; 7.5F-2 G-1..G-4 (D-1) | Q-02; Q-08; owner-email §8; scans and purges §3.2 |
| #225 D-1, D-2, Q-1..Q-5, E-1..E-3 | README §3: pending review, not approved defects, not repaired |

DEC-2026-025's "daily `/admin/recruiting` check" is cited with its status: a compensating arrangement of a requested exception. It is not an alert cadence.

## 3. Observations for Codex (reported, not changed)

| ID | Observation | Runbook handling |
|---|---|---|
| O-1 | Recruiting still labels `missed` "Never sent". The 7.2C-1 review changed only the owner-email label, to "No recorded attempt" | Both labels documented. No change |
| O-2 | `r0_request_application_notification_resend` needs no confirmation from `missed`, only from `unknown` and `untracked`. Owner emails need an attestation from `missed` and `unknown` | Each rule documented as enforced. Owner-email §5 asks for the inbox check the dialog text names |
| O-3 | Unkeyed commands whose lost response cannot be replayed: Offer next, Force offer, Release match (Q-01); Record review, Close exception (Q-03) | Marked unkeyed. Read back before repeating (S-4) |
| O-4 | 7.5F plan §10.2 D reads "One operator scan writing to the 7.5F tables in production". No record says whether later production scans need further authorization | OPEN in scans and purges §1 |
| O-5 | `/admin/requests` settles expired offers on every load (`expire_stale_matches`; OQ-1 X-3) | README S-1 warns that this page is not read-only when opened |

## 4. Verification

| Check | Result |
|---|---|
| Source reads | Every control, command name, state, label and refusal message was read from source on `85715cf`. That covers the admin pages and components named, `src/lib` helpers, both resend routes, and the migrations: owner-email ledger `20261122001000`, R0 readiness `20260929003000`, arming `20261128001000`, SLA `20261203001000`. Authority text came from CFG-010/011/015, DEC-2026-025/068/069/070, the OQ-1 contract, the activation checklist and the 7.2C, 7.3D and 7.5F/7.5G records |
| Link and identifier check (scratch script, not committed) | The 5 runbooks and this record were checked. Every relative link resolves, and every `#L` anchor is within its file. Every backticked function, parameter or environment name occurs in `src`, `supabase/migrations`, `scripts`, `tests` or `governance`. Every backticked admin page or API route path has its page or route file. Every quoted string of 12 or more characters occurs in source or governance (curly and straight quotes normalized). Result in the PR body |
| `git diff --check` | PR body |
| `npm run scan:secrets` | PR body |
| Not run | Application tests (no code changed), hosted reads, browser checks of the pages. Statements about hosted state are recorded history, not re-read |

## 5. Not done

- No application, test, migration or configuration change.
- No hosted query or action, merge, deployment, email, probe, scan, purge, scheduler, booking or payment change.
- The #225 findings are not repaired or reinterpreted.
- The alert section is not written.

## 6. Review items and next

- **R-1 (Codex):** the placement under `governance/runbooks/`, and the consolidation (shared S-1..S-7; Q-04 inside Q-03; one purge section for both ledgers).
- **R-2 (Codex):** O-1..O-5.
- **Owner:** adopt, amend or reject each runbook (X-7); decide O-4. The alert section follows FD-A and O2.
