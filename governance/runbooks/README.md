# Mercurius operator runbooks (Phase 7 V2, TRACE-162)

**Status: PROPOSED FOR OWNER ADOPTION.** These are documentation only. They describe the controls that exist on `main` `85715cf` and the policy approved so far. They authorize nothing.
- They create no policy, channel, cadence, threshold, backup operator or new control.
- Scope-freeze proposal X-7 needs the owner to adopt them. Until then they are a reviewed description, not an adopted procedure.
- Package record: [PHASE-7-OPERATOR-RUNBOOKS-V2](../PHASE-7-OPERATOR-RUNBOOKS-V2.md).
- **Revised 2026-11-30 ET (O2, TRACE-162):** §4, §5, S-7, [QUEUES](QUEUES.md) Q-10 and [SCANS-AND-PURGES](SCANS-AND-PURGES.md) §2 now describe the in-app operator alerts ([O2 record](../PHASE-7-OPERATOR-ALERTS-O2.md); DEC-2026-071, DEC-2026-072). They are true on Production only after O2's separately authorized rollout steps (O2 record §5); until then Production has no alert tables, page or alerts.

| Runbook | Covers |
|---|---|
| [Operational queues](QUEUES.md) | OQ-1 Q-01..Q-14: the `/admin` overview and each queue page |
| [Owner-email recovery](OWNER-EMAIL-RECOVERY.md) | Contact-submission, renewal-document and vendor-application owner emails |
| [Email-evidence recovery and shutdown](EMAIL-EVIDENCE.md) | `/admin/email-evidence`: readback, coverage windows, probes, rollback, shutdown |
| [Manual scans and expired-record purges](SCANS-AND-PURGES.md) | SLA scans and purge (DEC-2026-069); provider-report purge (7.3D-2) |
| Alert response | §4 below: in-app alerts for the project owner (O2) |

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
- **O2 alert rollout steps** ([O2 record](../PHASE-7-OPERATOR-ALERTS-O2.md) §5 A–G), each separately: the hosted readback and dry run, the migration push, the alert-recipient configuration, the merge, the HQ-6 test alert, the first production SLA scan with alerts, and the first production webhook check (§4).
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

## 4. Alert response (O2)

**Decided:** DEC-2026-071 (FD-A channel and recipient, FD-B, FD-G) and DEC-2026-072 (retention and expiry E-1..E-7, webhook rules W-1..W-5). **Implemented:** migration `20261207001000` and `/admin/alerts` ([O2 record](../PHASE-7-OPERATOR-ALERTS-O2.md)). **On Production:** nothing below exists until O2's rollout steps run, each with its own SEPARATE AUTHORIZATION (O2 record §5; S-7).

**What an alert is.** A durable in-app record addressed to the **project owner only** (CFG-010 escalation owner). It is not an email, SMS, push or external message; it pages no one and is sent nowhere. Other admins see no alert content, count or check control. An alert points at work; **the work stays in its queue**.

**What creates one.** Only these manual producers. Nothing runs on a schedule and nothing checks automatically.
- **SLA scan** (Scan now on `/admin/sla-observations`, [SCANS-AND-PURGES](SCANS-AND-PURGES.md) §2): each **newly recorded** T-5 (completion confirmation overdue) or T-8 (first response overdue, including disputes and dispute appeals) observation creates one alert (FD-G). Other rules create none:
  - T-3 and T-4: the aged queue item is the alert (FD-B, CFG-015 SF-1..SF-5).
  - T-10: alerts undecided.
- **Check webhook failures** on `/admin/alerts`. Only the recipient can run it (W-4). It alerts:
  - a `failed` event with at least 2 attempts (W-1);
  - a dead-lettered event, once per attempt count;
  - never an excluded event.

  The alert stores the event type, status, attempt count and received time **as at the check**, not current values (W-3).
- **HQ-6 test alert:** a keyed database-owner step only (W-5). It is never run from a page.
- **Nothing else creates an alert.** No staged failure alerts at detection. SQL 128 still pins "alert: none" for SF-6, SF-8 and SF-11 as characterization (F1).

1. **Entry:** an open alert on `/admin/alerts`.
2. **Where:** "Alerts" in the admin sidebar, after "SLA Observations". It shows "Alerts (N open)" to the recipient only.
3. **Statuses:**
   - "Open", or "Acknowledged by you" / "Acknowledged by another account". The open count is read from the database.
   - "Shown until … (then hidden, not deleted)". Each alert is shown for 90 days from creation, acknowledged or not (E-1, E-2). After that it is hidden and can't be acknowledged (logical expiry, E-3). It is **not deleted** (E-5).
   - "Alerted again after an earlier alert for the same item expired (alert N)":
     - A still-failing webhook event can alert again at the next check after its alert expires.
     - An SLA item alerts again only after its observation is purged and a later scan records it again (E-4).
   - A webhook alert's "At check time" values; current state is on Finance reconciliation (money authority required).
4. **Control:**
   - **Acknowledge**: records that the recipient has seen the alert, and when. It resolves nothing. Opening, refreshing, filtering or paging records nothing.
   - **Check webhook failures**: a new check of current webhook state each time it is pressed.
   - Each alert links to where its item is worked:
     - T-5: the service request ([Q-06](QUEUES.md));
     - T-8: Support tickets ([Q-08](QUEUES.md), [Q-09](QUEUES.md) for disputes);
     - webhook alerts: Finance reconciliation ([Q-10](QUEUES.md)).

     Work the item there, under that runbook.
5. **Permission:** admin and the configured alert recipient. The recipient is set by a database-owner step (SEPARATE AUTHORIZATION, O2 record §5 C). Never change a role or the recipient to get past a refusal (§1).
6. **Verify:**
   - The row shows "Acknowledged" and the time.
   - The open count is re-read after an acknowledgement. If that read fails, the page says the count may be out of date: press Refresh.
   - The work itself is verified in its queue (S-5), not here.
7. **Unknown outcome:**
   - **Acknowledge** is keyed per alert on the open page (S-4). "Try acknowledging again" reuses the key and can't record it twice; "Your earlier acknowledgement was recorded" settles it. Reloading discards the key; the reloaded list then shows whether it was recorded.
   - If a retry finds the alert "no longer shown" (it expired meanwhile), the retry recorded nothing, but the earlier attempt may have been recorded. Expired alerts aren't listed, so the page can't show which. Record it as unsettled; acknowledging is not required for the work.
   - **Check webhook failures:** its alerts may have been recorded. Read the list once the page says it was reloaded after the check. Running the check again is a new check and never duplicates an alert.
8. **Stop:**
   - **On Production:** do not press **Check webhook failures**, and do not Scan now (which now also alerts), until the owner's dated instruction names that action ([SCANS-AND-PURGES](SCANS-AND-PURGES.md) §1; O2 record §5 F–G).
   - **Never delete an alert or acknowledgement**, by query or otherwise. The tables refuse deletion. Physical deletion needs the separately reviewed alert purge (DEC-2026-072 E-5), which is **not built**. The SLA purge deletes no alert.
   - A webhook alert while payments are inactive is unexpected: stop and escalate (Q-10). Webhook-alert latency is reassessed before payment activation (W-2).
   - **Do not contact a customer or provider because of an alert.** Work the queue item.

**Existing behavior that stays:**
- Admin in-app notices on `/admin/notifications` (DEC-2026-068) are not alerts.
- DEC-2026-025's "daily `/admin/recruiting` check" is part of a requested exception, not an alert cadence.

This runbook defines **no cadence, no external channel and no backup operator.** Alerts reach only the project owner. While R0 has no backup (§1), nobody else sees them.

## 5. Unresolved policy carried by these runbooks

OPEN; each runbook names where it applies:
- OD-3 eligible pool; OD-4b "sourced"; OD-6 thresholds for queues with none.
- OD-7 delegated owner; AG-1 admin accounts.
- EO-1..EO-8, and the EO-2 purge cadence and backup operator.
- Alerts: T-10 alerts (FD-G); the alert purge (DEC-2026-072 E-5, not built); webhook-alert latency before payment activation (W-2); any email or external alert channel (MTS §15 item 6). FD-A, FD-B and FD-G themselves are decided (DEC-2026-071).
- 7.5F-2 D-1 (SLA page gaps G-1..G-4 as known limits).
- 7.2C-2 §3.2 renewal label; #225 Q-1..Q-5.
