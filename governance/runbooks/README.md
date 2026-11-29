# Mercurius operator runbooks (Phase 7 V2, TRACE-162)

**Status: PROPOSED FOR OWNER ADOPTION.** These are documentation only. They describe the controls that exist on `main` `85715cf` and the policy approved so far. They authorize nothing.
- They create no policy, channel, cadence, threshold, backup operator or new control.
- Scope-freeze proposal X-7 needs the owner to adopt them. Until then they are a reviewed description, not an adopted procedure.
- Package record: [PHASE-7-OPERATOR-RUNBOOKS-V2](../PHASE-7-OPERATOR-RUNBOOKS-V2.md).

| Runbook | Covers |
|---|---|
| [Operational queues](QUEUES.md) | OQ-1 Q-01..Q-14: the `/admin` overview and each queue page |
| [Owner-email recovery](OWNER-EMAIL-RECOVERY.md) | Contact-submission, renewal-document and vendor-application owner emails |
| [Email-evidence recovery and shutdown](EMAIL-EVIDENCE.md) | `/admin/email-evidence`: readback, coverage windows, probes, rollback, shutdown |
| [Manual scans and expired-record purges](SCANS-AND-PURGES.md) | SLA scans and purge (DEC-2026-069); provider-report purge (7.3D-2) |
| Alert response | **Pending** (§4 below) |

**Labels used in every runbook:**
- **APPROVED**: the cited authority states the rule.
- **IMPLEMENTED**: the source does it today.
- **NOT APPROVED**: a proposal. Do not follow it as policy.
- **OPEN**: no authority decides it yet.
- **SEPARATE AUTHORIZATION**: needs a dated, written owner instruction for that one action.

---

## 1. Roles and permissions (shared)

| Item | State | Source |
|---|---|---|
| Operator | Any signed-in account with the `admin` role. The admin layout checks it, and every command checks it again in the database (`42501` if not) | `has_role(…, 'admin')`; `vendor_require_operator()` ([20260905002000](../../supabase/migrations/20260905002000_vendor_evidence.sql#L83)) |
| Finance authority | Separate from admin. Without it the finance row shows "Finance authority required" and finance commands are refused. Some finance commands need a **different** finance operator to approve. History records 0 hosted holders (TRACE-136); this was not re-verified | [PHASE-5-FINANCE-COMMANDS](../PHASE-5-FINANCE-COMMANDS.md) G2–G3 |
| Escalation owner | **APPROVED:** the project owner, until a delegated operations owner is recorded | CFG-010 |
| Delegated operations owner | **OPEN** (OD-7, R1 gate) | OQ-1 §9 |
| Backup operator | **None.** Josh is sole admin for R0. This is a requested exception, and no duplicate account may imply backup cover | DEC-2026-025 |
| Admin accounts on hosted | **OPEN (AG-1).** Hosted had 2 admin users on 2026-11-28, against DEC-2026-025. Nothing was identified or changed | 7.5G-2 record; proposal §3.4 |
| Assignment | Only support tickets store an owner (`project_owner`) and an optional assignee. Any admin can work any other queue | OQ-1 X-1 |
| Hours | Support: Monday–Friday, 9:00 a.m.–5:00 p.m. ET. Response within one business day, with same-day priority for a same-day appointment (CFG-010). **No other queue has approved hours or a cadence** | CFG-010; OQ-1 §4 |

Never grant or change a role to get past a refusal. Role changes are production changes (SEPARATE AUTHORIZATION).

## 2. Shared procedures

### S-1 Where to start

1. Open **`/admin` (Overview)**. It calls `admin_operations_summary` and writes nothing.
   - A row shows a count, plus an aged count where an approved rule exists; otherwise "—".
   - "Finance authority required" is `restricted`.
   - "Couldn't load — open the queue" is `error`. Open the queue page itself.
2. Open **`/admin/notifications`** for the in-app notices addressed to you (DEC-2026-068). A listed or read notice is **not** an alert, and not proof that anyone was told.
3. Open each queue from its overview row. Each runbook names the page.
4. **Pages that are not read-only when opened:**
   - `/admin/requests` calls `expire_stale_matches` on every load. That settles expired offers (a write). Open it only when you mean to work requests.
   - Every other page named in these runbooks reads on open and on Refresh. It writes only when you act. On `/admin/notifications`, opening a notice or using "Mark visible as read" records it as read.

### S-2 Before any command

- Press **Refresh** and work from what it shows. Each list is computed when it is read (OQ-1 X-2). A number from earlier can be out of date.
- Act on one item at a time. No control performs a bulk action.
- Write a reason that says what you checked and why. The reason goes into the item's history. Do not paste customer contact details into a reason unless the action needs them.

### S-3 What a refusal means

| Code or message | Meaning | Do |
|---|---|---|
| `42501`, "You don't have access to this action." | Not permitted for your account | Stop. Do not seek a role change to get past it (§1) |
| `40001`, "This request changed since you opened it — review the current state." | Someone or something changed the record first. Nothing was applied | Refresh, read the new state, then decide again |
| `55000`, `P0002`, `22023` with a database message | Refused: wrong state, not found, or invalid input. Nothing was applied | Read the message and the current state. Do not repeat unchanged |
| Any other error, a timeout, no answer, or an answer the page cannot read | **Unknown outcome.** The command may have committed | S-4 |

### S-4 Unknown outcome: never do the work twice

1. **Do not press the action again yet.**
2. **Read back.** Refresh the page, then open the item's history: the request record history, ticket history, or the ledger row. Most pages re-read on their own after a command.
3. If the intended change is there, it is done. Record nothing more.
4. If it is absent:
   - **Keyed commands, same open page:** repeating the same action with the same reason reuses the key the page already sent, so the database replays the first result and does not act twice. Keys are held by the open page (`createKeyStore`, per-component key maps). **Reloading the page discards them.**
   - **After a reload, or for unkeyed commands:** run the action again only once the readback shows the item still needs it. Each runbook marks which commands are keyed.
5. If the readback cannot settle it, **stop and escalate** (S-6). Each runbook says what is safe to repeat.

### S-5 Verifying an outcome

- A success toast or a 2xx response shows the command was accepted. **It does not show the effect.** Confirm the effect on the refreshed page, in the item's history, and in the overview count.
- "Accepted by Resend" means Resend accepted the email, not that it arrived.
- An observation, a listed notice or a closed queue item is not a message to the customer.

### S-6 Stop and escalate

**Stop** when any of these happens:
- a refusal you do not understand;
- an outcome S-4 cannot settle;
- a state that contradicts the page's own rules (for example "State mismatch — still disputed");
- an action that would need a production change outside these controls;
- anything that suggests exposed customer data or a secret.

**Escalate:**
- To the project owner (CFG-010). In R0 that is the operator, so record a dated finding.
- Technical defects go to Codex review as a finding against the slice record.
- **No paging, email or external alert channel exists.** Escalation is not automatic, and nothing is sent (§4).

**Record** the date and time (ET), the page, the item reference (the first 8 characters of an ID, never contact details), what you saw and what you did.

### S-7 Actions these runbooks do not authorize

Each of these keeps its own SEPARATE AUTHORIZATION requirement:
- Hosted database reads or writes outside the admin pages, including privileged `npx supabase db query --linked` readbacks. A privileged query is never used to change data or to purge.
- Migrations (`supabase db push --linked`), merges, deployments, `vercel promote` and Vercel variable changes (AGENTS.md, DEC-2026-037).
- **Email activation:** every H- and T-step of the [activation checklist](../PHASE-7-EMAIL-DELIVERY-EVIDENCE-7-3D-ACTIVATION-CHECKLIST.md), each named in a dated approval (EO-1).
- **Scheduler activation** of any kind: `run_lifecycle_batch`, Cron, purge or scan schedules (DEC-2026-003, DEC-2026-069 OD-2).
- **The first production SLA scan and the first production SLA purge** (DEC-2026-069 "What it is not"; [7.5F plan](../PHASE-7-SLA-BREACH-OBSERVATION-PLAN-7-5F.md) §10.2 D–E; proposal V5).
- Hosted staged failures, synthetic production records, data cleanup, role changes, Resend or DNS changes.
- Booking, payment, payout, the `offer_terms` gate and the promotions gate.

## 3. Pending review that affects these runbooks

[PR #225](https://github.com/Jcoley-Mercurius/mercurius-marketplace-next/pull/225) (M1, audit completeness) is **open and pending Codex review**. Its findings are not approved defects, and this package does not repair or work around them:
- D-1: no audit record names the message it caused;
- D-2: a dispute decision does not name the financial record it releases;
- Q-1..Q-5: reason codes, which overrides notify, the pre-override result, finance before-values, override scope;
- E-1..E-3: evidence gaps.

Until they are decided, the runbooks say what each command records today. They add no reason-code set and no notification rule.

## 4. Alert response — PENDING

**Not written.** It waits for the alert-channel decision:
- FD-A: channel, named recipient, and extending DEC-2026-068 to a new producer;
- FD-B: CFG-015 scenarios;
- FD-G: which DEC-2026-069 rules alert;
- package O2 (proposal §4, §7.2).

**Existing behavior only:**
- No staged failure or SLA breach produces an alert. SQL 128 pins "alert: none"; SF-11 is MISSING under MTS §10.
- Admin in-app notices can be read by their own recipient on `/admin/notifications` (DEC-2026-068). That is not an alert.
- DEC-2026-025 lists "a daily `/admin/recruiting` check" among its compensating arrangements. It is part of a requested exception, not an alert cadence.

This runbook defines **no channel, cadence, threshold, acknowledgement rule or backup operator**.

## 5. Unresolved policy carried by these runbooks

OPEN; each runbook names where it applies:
- OD-3 eligible pool; OD-4b "sourced"; OD-6 thresholds for queues with none.
- OD-7 delegated owner; AG-1 admin accounts.
- EO-1..EO-8, and the EO-2 purge cadence and backup operator.
- FD-A/FD-B/FD-G alerts.
- 7.5F-2 D-1 (SLA page gaps G-1..G-4 as known limits).
- 7.2C-2 §3.2 renewal label; #225 Q-1..Q-5.
