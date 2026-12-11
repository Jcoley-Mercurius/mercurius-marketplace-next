# Runbook: manual SLA scans and expired-record purges

**Status: PROPOSED FOR OWNER ADOPTION.** It describes implemented behavior on `main` `85715cf`. It authorizes nothing.

**Read first:** [README](README.md) §1 and §2.

**Authorities and records:**
- [DEC-2026-069](../DECISION-LOG.md) (OD-1, OD-2, P-1..P-7);
- [7.5F plan](../PHASE-7-SLA-BREACH-OBSERVATION-PLAN-7-5F.md) §10.2, [7.5F-1](../PHASE-7-SLA-BREACH-OBSERVATION-7-5F-1.md), [7.5F-2](../PHASE-7-SLA-BREACH-OBSERVATION-7-5F-2.md);
- [7.3D-2](../PHASE-7-EMAIL-DELIVERY-EVIDENCE-7-3D-2.md) and the [activation checklist](../PHASE-7-EMAIL-DELIVERY-EVIDENCE-7-3D-ACTIVATION-CHECKLIST.md) §2 EO-2 and §3 step 30.

## 1. What is approved and what still needs authorization

| Item | State |
|---|---|
| Manual SLA scans by any admin; no scheduler, no cadence, no backfill | **APPROVED** (DEC-2026-069 OD-2, P-3, P-5, P-6) |
| 90-day logical retention of SLA records; deleted only by an operator purge | **APPROVED** (P-2) |
| Any admin may use the SLA purge control | **APPROVED, after separately authorized production activation** (P-7) |
| **First production SLA scan** | **SEPARATE AUTHORIZATION; not given.** 7.5F plan §10.2 D; proposal TV-8 / V5. Never run on hosted. *(Dated correction 2026-12-11 ET: an unrecorded scan ran on production on 2026-12-03 23:17:25 UTC, `complete`, every rule 0, 0 observations; no authorization is recorded for it. Josh then authorized step F as one further scan ([O2 record](../PHASE-7-OPERATOR-ALERTS-O2.md) §9.11). The earlier text is kept above.)* |
| **First production SLA purge** | **SEPARATE AUTHORIZATION; not given** (§10.2 E) |
| Production scans after the first | **OPEN.** No record says whether approval D activates scanning generally or covers one scan |
| Scan or purge cadence; who scans when | **OPEN.** None is set (P-6). Do not invent one |
| Provider-report purge (email evidence) | Control implemented (7.3D-2). There is nothing to purge until reports exist (H-4). Cadence, completion rule and backup are **EO-2, NOT APPROVED** |

**On Production:** do not press **Scan now** or **Purge expired records** until the owner's dated instruction names that action. On a local or CI stack, synthetic use is unrestricted.

## 2. SLA scan (`/admin/sla-observations`)

1. **Entry.** A scan records each item currently past one of the five approved rules (OD-1):
   - T-3 `proposal_missing` 24 h, `proposal_review` 4 h, `quote_decision` 12 h;
   - T-4 `payment_failed` 24 h;
   - T-5 `confirmation_overdue` 72 h;
   - T-8 support first reply (CFG-010), with disputes and dispute appeals once under T-8 (P-1);
   - T-10 `unanswered` offer terms 24 h.

   Each item is recorded once per rule, kind, subject and due time. **An observation is not a queue item and not a message.** It changes no business state (DEC-2026-069).
   - **Alerts (DEC-2026-071 FD-G):** each newly recorded T-5 or T-8 observation also creates one in-app alert for the project owner on `/admin/alerts` ([README §4](README.md)). Other rules' observations create none.
   - An item already recorded creates no new alert, even after its alert expires. It alerts again only after its observation is purged (§3.2) and a later scan records it again (DEC-2026-072 E-4).
   - The SLA purge deletes no alert. Alerts are hidden after 90 days and stay stored until the separately reviewed alert purge (E-5), which is not built.
2. **Where:** "SLA Observations":
   - Recent runs: 20 shown, with "Show up to 100 runs".
   - Observations, filtered by rule.
   - A summary for all retained records, the last 30 days or the last 7 days.
   - An explainer that links overdue-now work to its queue ([Queues](QUEUES.md)).
3. **Statuses:**
   - Run outcomes:
     - "Complete": "Every rule was read and recorded."
     - "Partial": "Some rules failed. They recorded nothing in this run; the other rules were recorded."
     - "Failed": "Every rule failed. Nothing was recorded in this run."
     - "Skipped": "Another scan or purge was running. Nothing was read or recorded."
   - Per rule: listed, newly recorded, already recorded, "over this run's limit, left for a later scan", conflicted; or "Failed (<sqlstate>)".
   - Counts are lower bounds. Lag is "how long past due the item was when a scan observed it, not how long the breach lasted."
4. **Control:** **Scan now**. It calls `admin_sla_new_run_key()`, then one `admin_detect_sla_breaches(key, 200)`. Recovery controls:
   - **Try again with the same key**: the same key and limit, until the key's `retry_until`, which is 24 h from issue;
   - **Check again**: `admin_sla_detector_run(key)`, a lookup only.

   Opening, refreshing, filtering or paging the page never scans.
5. **Permission:** admin (P-3). Scan now has no dialog. On Production, see §1.
6. **Verify:**
   - The run appears in Recent runs with its outcome.
   - An uncertain run settled by lookup reads "Confirmed by looking up the scan's run key".
   - New observations appear under their rule.
7. **Unknown outcome:** a cancellation (`57014`), a lost or unreadable answer, or any code other than a refusal. The page then looks up the key.
   - `visible` settles it.
   - `not_visible` stays unknown: "No result is visible yet". Use **Check again**, then **Try again with the same key**. A replay never records an item twice.
   - Past the key's lifetime: "This key can no longer be retried". Press Scan now for a new key: "if the earlier attempt did run, both runs are listed and no item is recorded twice."
8. **Stop and escalate:**
   - Partial or Failed with the same rule error twice: escalate with the sqlstate.
   - An unknown run that the lookup cannot settle within the key lifetime.
   - Skipped: wait for the other scan or purge, then scan again.
   - Over the run's limit: scan again; that is not an error.
   - **Do not contact a customer or provider because of an observation.** Work the queue item instead ([Queues](QUEUES.md)).

## 3. Expired-record purges

### 3.1 Rules shared by both purges

- Each confirmation makes **exactly one call**, and the page never repeats it.
- Only rows whose expiry has passed are deleted, oldest first. **Deletion is permanent.** No unexpired row can be deleted.
- Each confirmation is itself recorded, including when nothing was deleted:
  - an SLA purge-log entry (outcome `complete` or `skipped`);
  - an email-evidence purge run.
- Nothing schedules a purge. A privileged `supabase db query` is never used to purge.
- Open the dialog only when you mean to purge. The look-only check of email-activation step 3 never confirms it.

### 3.2 SLA records (`/admin/sla-observations`, "Retention and purge")

1. **Entry:** observations, runs and purge-log entries past 90-day retention (P-2). They are hidden from the page once expired.
2. **Where:** the "Retention and purge" section. It cannot show the expired backlog before a purge (G-3).
3. **Statuses:**
   - Complete: "Records deleted: …" and "Database rows deleted: …", then "No expired records remain." or "Expired and still stored: … Run the purge again to delete more." (the count is capped at 10,000).
   - Skipped: a scan or another purge was running.
   - Refused: "Nothing was deleted."
4. **Control:** **Purge expired records** → "Permanently delete expired SLA records?" → **Delete expired records**. It sends `admin_purge_sla_records(1000)`: up to 1,000 observations, 1,000 runs and 1,000 purge-log entries, so at most 4,000 rows. A run still referenced by an expired observation stays until that observation goes.
5. **Permission:** admin (P-7). On Production, see §1.
6. **Verify:** the result's remaining counts. Run again while it says expired records remain.
7. **Unknown outcome:** "We couldn't confirm whether the purge ran: … Expired records may have been deleted; no unexpired record can be. Refresh before running it again."
   - No purge-outcome lookup exists (G-2).
   - The next confirmed run reports what remains. Running again is safe: it can only delete expired rows.
8. **Stop:**
   - `55000` "SLA record retention is not decided; nothing can be purged": the retention row is missing. Stop and escalate.
   - `XX000` "SLA purge found a run without its start or result": a damaged ledger. Stop and escalate.

Gaps G-1..G-4 are open as 7.5F-2 D-1.

### 3.3 Provider reports (`/admin/email-evidence`, "Stored provider reports")

1. **Entry:** reports past their expiry (90 or 30 days, [Email evidence](EMAIL-EVIDENCE.md) §1). None exist until activation.
2. **Where:** "Expired, awaiting purge", and the last purge run.
3. **Statuses:** after each run, the page shows that call's deleted count and remaining backlog (capped at 10,000) and the oldest remaining expiry, then re-reads the counts.
4. **Control:** **Purge expired reports** → "Permanently delete expired provider reports?" → **Delete expired reports**. It sends `email_provider_events_purge(1000)`.
5. **Permission:** admin. Each run in Production is **H-9** under EO-2 (SEPARATE AUTHORIZATION, after the receiver is armed).
6. **Verify:** the **refreshed** "Expired, awaiting purge" count.
   - A call that deletes fewer than 1,000 can still leave expired rows behind: the purge skips rows that a concurrent purge-on-receipt has locked (`for update skip locked`).
7. **Unknown outcome:** a refusal is certain only for `42501`, `PGRST202`, `PGRST301` and `PGRST302`: "The purge was refused: … Nothing was deleted."
   - Anything else reads "The purge's result is unknown: … Reports may have been deleted. Refresh the counts before running it again."
   - Refresh. If the expired count is 0, stop. Otherwise confirm again.
8. **Stop: NOT APPROVED proposal (EO-2).** If EO-2 is approved as written:
   - A weekly run, at most 10 confirmations, is complete only when the refreshed count reads 0.
   - A count above 0 after the 10th confirmation is an incomplete run and a finding for Codex. No further confirmation is made that week without the owner's dated choice.
   - Any row more than 14 days past its expiry is a finding.
   - An absence that would leave more than 14 days between complete runs needs a backup operator named in advance. None exists (DEC-2026-025).
   - **Shutdown never replaces this purge duty.**

### 3.4 Not covered here

These keep their own records and are outside V2:
- R0 interest retention ([R0-INTEREST](../R0-INTEREST.md));
- application document retention ([PHASE-5-APPLICATION-RETENTION](../PHASE-5-APPLICATION-RETENTION.md));
- renewal document retention ([PHASE-5-RENEWAL-RETENTION](../PHASE-5-RENEWAL-RETENTION.md)).
