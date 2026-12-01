# Phase 7 O2 — operator alerts: implementation record (TRACE-162)

**Status:** **MERGED TO `main` (`d16b953`); MIGRATION `20261207001000` PRESENT ON HOSTED, MATCHING THE EXPECTED POST-PUSH READBACK; HOW IT WAS APPLIED IS UNCONFIRMED (§9.4).** Codex re-review at `a0c8070` cleared the review findings; it was given in conversation, not as a GitHub review (§9.1). `db push` was not run. Recipient configured 2026-11-30 20:23 UTC (§9.6). Production READY verification, test alert, first SLA scan and first webhook check are pending. Not Phase 7 acceptance; runbook adoption open.
**Date:** 2026-11-29 (America/New_York); review preparation 2026-11-30 ET (§4.3.1, §4.3.2, §5); Codex review corrections 2026-11-30 ET (§8); re-review, merge and hosted readback 2026-11-30 ET (§9).
**Base:** built on PR #227's head `28f85d1` (O2 design, revision 2). On 2026-11-30 ET #227's branch merged `main` `c52c92b` (#226 V2 runbooks, `c4484fc`) and recorded DEC-2026-072 with the design (`61d9757`); that head is merged into this branch. Branch `claude/phase7-o2-alerts-impl`; the PR still targets `claude/phase7-o2-alerts-design` and is retargeted to `main` after #227 merges (§7).
**Design:** [O2 design](PHASE-7-OPERATOR-ALERTS-O2-DESIGN.md), revision 2. **Owner decisions:** [DEC-2026-071](DECISION-LOG.md) (FD-A, FD-B, FD-G), [DEC-2026-072](DECISION-LOG.md) (AR-1 E-1..E-7, W-1..W-5), both verbatim in [OWNER-APPROVALS](OWNER-APPROVALS.md).

**Not done:** `db push` (nothing to push, §9.4); deployment verification; test alert; production scan, check or purge; scheduler; email; booking or payment change. The alert purge (E-5) is not built. (The merge and Vercel's automatic deployment happened on 2026-11-30, out of §5's order: §9.2.)

---

## 1. Decisions and conditions applied

### 1.1 Owner decisions (DEC-2026-072, 2026-11-29 ET)

| Term | Decision | Where it is implemented |
|---|---|---|
| E-1 | 90-day operational-record retention | `private.operations_alert_retention` row `90 days`, decision_ref names DEC-2026-072 |
| E-2 | Expiry from creation, unacknowledged alerts too | `private.operations_alert_live(created_at)`: one argument, no basis column |
| E-3 | Expired alerts leave lists and counts and cannot be acknowledged | the one predicate in the list, the status count, acknowledgement (`P0002`) and both producers |
| E-4 | Re-alert after expiry at the producer's next run; SLA needs purge then re-observation | `private.operations_alert_produce`: only-expired rows give `max(generation) + 1`. The SLA producer is an `AFTER INSERT` trigger on observations, so it runs only when an observation is newly inserted |
| E-5 | Physical deletion is a later, separately reviewed manual purge | **not built**; the guard refuses every `DELETE` on the three append-only tables (`55000`). The obligation stays open (§6) |
| E-6 | After deletion, alert again; no tombstones | no tombstone table; the next generation follows any remaining row, else 1 |
| E-7 | Recipient history kept for the life of the configuration | `private.operations_alert_recipient_history`, append-only, never deleted by O2 |
| W-1 | Repeated failure = `failed` with ≥ 2 attempts | check condition and the table's `operations_alerts_webhook_shape` check |
| W-2 | Manual checks while payments are inactive | `admin_check_webhook_alerts` runs only from its button; reassess before payment activation (§6) |
| W-3 | Minimal immutable at-check metadata | `event_type`, `event_status`, `attempt_count`, `event_received_at` stored at the check; the list returns `at_check` only |
| W-4 | Only the configured recipient may run the check | `admin_check_webhook_alerts` refuses every other caller with `42501` before reading anything |
| W-5 | Keyed, database-owner-only test alert | `private.operations_alert_send_test(uuid)`, no client grant. Running it in Production is a separate authorization |

### 1.2 Codex's revision-2 technical conditions (relayed by the owner, 2026-11-29 ET)

| # | Condition (as relayed) | How it is met | Evidence |
|---|---|---|---|
| CX-1 | Serialize alert producers per episode, then recheck live rows and compute generation. Test overlapping checks after expiry, including commit and rollback | `operations_alert_produce` takes `pg_advisory_xact_lock` on the episode key, then reads `max(generation)` and liveness in a new statement (READ COMMITTED sees every commit made while it waited), then inserts. Both producers go through it; the check and acknowledgement refuse any isolation other than READ COMMITTED | concurrency: fresh and expired episodes, holder commits and rolls back (4 rounds), the waiting check observed on the episode lock itself (`Lock:advisory`); SQL 137 D. Equivalence of M4/M5 and what distinguishes M5: §4.3.1 |
| CX-2 | Role locks must block deletion and changing admin to another role | the caller's admin-role row is locked `FOR SHARE` (design said `FOR KEY SHARE`; §3 I-2) | concurrency: role delete and role change, both orders, against an acknowledgement and against the webhook check; a role-row UPDATE that changes no key, both orders (I-2). M13: §4.3.1 |
| CX-3 | Recipient configuration history must use the actual serialized change time | `operations_alert_set_recipient` takes a transaction lock for every change, then `FOR UPDATE` on the singleton (which waits for acknowledgements and checks holding it in share mode), and only then reads `clock_timestamp()`; the singleton and the history row carry that one time | concurrency: two changes (the waiting one's time is after the first commit) and acknowledgement-first (the change's time follows the acknowledgement); SQL 137 K-R |
| CX-4 | Lock-wait concurrency tests need bounded deadlines and reliable cleanup | every forced wait is observed in `pg_stat_activity` with a 15 s deadline; sessions run with `lock_timeout` and `statement_timeout`; each statement's answer has a 30 s deadline; a 10-minute watchdog; `finally` terminates sessions still in a statement, rolls back the rest, restores the admin role and puts the recipient back as it was (or removes it) | script header; cleanup verified after each run (§4.3) |
| CX-5 | Preserve the limits on SLA re-alerting and distinguish logical expiry from physical deletion throughout the record and UI | the trigger fires only on inserted observations (no re-alert from expiry alone, SQL 137 S-8a); page text and list fields say "hidden, not deleted", "Shown until … (then hidden, not deleted)", and state that an SLA alert alerts again only after its observation is purged and re-observed | SQL 137 S-8a/b/c, R-4; unit wording test; browser list test |

---

## 2. What was built

| File | Change |
|---|---|
| `supabase/migrations/20261207001000_phase7_operator_alerts.sql` | new: 5 tables (RLS on, no policies, no client privilege), guard on 3, 1 trigger on `private.operations_sla_observations`, 8 private and 4 public functions |
| `supabase/tests/137_operator_alerts.sql` | new: groups C, A, A-N, S, W, W-S, K, K-R, N, R, D, T, Z |
| `scripts/operator-alerts-concurrency.mjs` | new: 27 multi-session cases; CI step in `backend` after the SLA scripts |
| `scripts/operator-alerts-readback.sql` | new (2026-11-30): read-only hosted readback for the rollout (§5): catalog shapes, definition hashes and counts only |
| `supabase/tests/131_sla_breach_observations.sql` | one predicate: its scan Z hash also excludes the one table `private.operations_alerts` (§3 D-1, §4.3.2) |
| `src/app/admin/alerts/page.tsx` | new page |
| `src/lib/operatorAlerts.ts`, `src/lib/operatorAlertsController.ts`, `src/hooks/useOperatorAlerts.ts` | parsers, wording, key rule, controller, hooks (page and sidebar badge) |
| `src/components/admin/AdminSidebar.tsx` | "Alerts" after "SLA Observations", open count for the recipient only |
| `src/app/admin/sla-observations/page.tsx` | corrected "Nothing here sends an alert" (now false); a completed scan links to Alerts |
| `src/lib/notificationDestination.ts`, `src/lib/adminOperations.test.ts` | `/admin/alerts` added to the admin route set and the navigation test |
| `tests/unit/operator-alerts.test.ts`, `tests/e2e/admin-alerts.spec.ts` | new |
| `tests/e2e/admin-sla-observations.spec.ts`, `tests/e2e/admin-sourcing.spec.ts`, `tests/fixtures/portal-server.mjs` | one assertion for the scan line; the sourcing spec's pinned call set includes the sidebar's status read; a non-recipient status by default (the sidebar reads it on every admin page) |
| `.github/workflows/ci.yml` | one step |
| `governance/*`, `docs/agent/HANDOFF.md` | decisions, this record, traceability, handoff |

### 2.1 Functions

| Function | Caller | Writes |
|---|---|---|
| `admin_operations_alert_status()` | any admin; a non-recipient gets exactly `{recipient_configured, is_recipient}` | nothing |
| `admin_operations_alerts(state, before_id, limit)` | recipient; live alerts, newest first, keyset, at most 200 per page | nothing |
| `admin_acknowledge_operations_alert(alert_id, ack_key)` | recipient | one acknowledgement row at most |
| `admin_check_webhook_alerts(limit)` | recipient (W-4) | alerts, through the per-episode producer |
| `private.operations_alert_set_recipient(email)` | database owner | the singleton and one history row, or nothing when unchanged |
| `private.operations_alert_send_test(key)` | database owner | one `TEST` alert per key |
| trigger `operations_alerts_from_sla_observation` | fires on T-5/T-8 observation inserts | one alert per new episode |

---

## 3. Implementation choices and deviations (for review)

| ID | Choice | Why |
|---|---|---|
| I-1 | `operations_alert_live(created_at)` takes one argument and the retention row has no `basis` column | E-2 (a) was chosen; the design's E-2 (b) branch (`acknowledged` basis) is not built |
| I-2 | The role row is locked `FOR SHARE`, not `FOR KEY SHARE` | CX-2. `FOR SHARE` blocks every `UPDATE` and `DELETE` of the row regardless of which unique indexes exist. For the tenure invariant `FOR KEY SHARE` is equivalent today (§4.3.1 M13: every column of `user_roles` is a key column); `FOR SHARE` keeps that true if the table or index changes. A concurrency case now pins `FOR SHARE` (M13 caught) and SQL 137 pins the schema facts the equivalence rests on |
| I-3 | Setting the account that already holds the role writes nothing and returns `true` | a retry of the owner step after an unknown outcome changes nothing; history records changes only |
| I-4 | The check's response has no `already_alerted_expired` key; `created` includes re-alerts | under E-4 (a) the design's `already_alerted_expired` is always 0 |
| I-5 | The producer returns `created`, `realerted` or `already_alerted`; the `on conflict … do nothing` stays as defence in depth | §4.3.1: under the episode lock the clause is unreachable (M4 is equivalent; its preconditions are pinned). The lock is what CX-1 asks for; without it (M5) rows and answers are the same today, the waiting point differs (now asserted), and the purge package will need it (§6) |
| I-6 | List items carry `generation` and `expires_at` (created + retention, null when undecided) | the page shows "Alerted again … (alert N)" and "Shown until … (then hidden, not deleted)" (CX-5) |
| I-7 | `subject_kind` is returned only for SLA alerts; a webhook alert's event type is only inside `at_check` | one place for at-check values (W-3) |
| I-8 | The client parser refuses unknown rules, missing or extra keys, and a non-recipient status with any third key | content the page was not reviewed to show is never rendered. A database field added later needs a client release first |
| I-9 | A webhook `event_id` longer than 255 characters would make the check fail (`23514`, nothing written) | `subject_ref` is bounded; Stripe event ids are about 30 characters. Not observed; reported |
| I-10 | The sidebar reads the status on mount, on navigation and after an acknowledgement or check (a window event); no polling | R-7; the fixture server answers it as a non-recipient by default |
| I-11 | The SLA page sentence "Nothing here sends an alert or notifies anyone." is replaced by "Scans send no email or message to anyone. T-5 and T-8 observations also create alerts for the project owner." with a link | the old sentence became false with FD-G |
| D-1 | **Deviation from the design: SQL 131 is changed.** The design (§6) said SQL 131 runs unmodified. Run unmodified on the migrated schema it fails exactly one assertion, test 24 "Z: a scan changes no business table" (174/175), because its hash covers every table except `operations_sla_%` and a scan now writes alerts. The predicate now also excludes the one table `private.operations_alerts`, with a comment. (The first version, `5520381`, excluded every `operations_alert%` table; corrected 2026-11-30, §4.3.2.) SQL 132 and both SLA concurrency scripts run unmodified | §4.3.2 maps each part of the original guarantee to the assertion that now carries it |
| D-2 | SQL 137 hides other scripts' committed T-5/T-8 queue items inside its own transaction (replica-mode update, rolled back) | the 7.5F detector script commits a 5,008-item T-5 queue; the detector's 200-item cap would otherwise skip the staged items on a local rerun. CI runs the SQL suite before the scripts |
| D-3 | The 7.5F detector script now also leaves committed T-5 alerts (it already left committed observations) | alerts are append-only; affects only local reruns. No 7.5F script was changed |

---

## 4. Evidence

All runs local, on the synthetic `phase5-isolated` stack and the synthetic browser fixture. No hosted service was contacted. Logs kept in the git-ignored `.phase5-local/o2/`.

### 4.1 Database

| Check | Result |
|---|---|
| Clean replay (`prepare-phase5-local.mjs`, then `phase5-db.sh reset`) | 243 migrations, latest `20261207001000`; alert and observation ledgers empty |
| Full SQL suite (`phase5-db.sh test`) on that replay | **130 files, 9,778 tests, PASS** (2026-11-29). **Rerun 2026-11-30 on a new clean replay at `31880fa`: 130 files, 9,785 tests, PASS** (SQL 137 +7) |
| SQL 137 | 202/202, in the suite and directly. Also 202/202 directly against a ledger dirtied by the concurrency scripts (D-2). 2026-11-30: **209/209** (five precondition pins, two scan-content assertions), in the suite and directly |
| SQL 131 unmodified, on the migrated schema | 174/175: only test 24 (scan Z) fails, as predicted (D-1). With the one predicate change: 175/175. With the narrowed predicate (2026-11-30): passes in the suite on the clean replay |
| SQL 132 unmodified | 42/42 |
| Promotion-money fingerprint (`scripts/promotion-money-fingerprint.sql`) | `61 \| eb3f9702d45f9f22e61f6a7da17349c4`, unchanged |
| Pinned in SQL 137 Z | the fingerprint; md5 of the webhook and money functions, the four queue readers, `admin_operations_summary` (`5d98e849…`, as read back for 7.5G-2), `admin_detect_sla_breaches` (`8556973a…`), `admin_purge_sla_records`, `admin_sla_observations`, `run_lifecycle_batch`; one md5 over every trigger, policy and ACL on `public.money_*` |

### 4.2 Concurrency, in CI order on the clean replay

| Script | Result |
|---|---|
| `scripts/sla-detector-concurrency.mjs` (unchanged) | pass (K1–K4, U ×20, F, R, L, READ COMMITTED refusals) |
| `scripts/sla-replay-purge-concurrency.mjs` (unchanged) | pass (W ×10, H ×10, B ×3) |
| `scripts/operator-alerts-concurrency.mjs` (new) | **19/19 cases pass**, about 7 s; recipient restored to none afterwards. Repeated 3 times in total, all pass. 2026-11-30: **27/27** on the clean replay after both SLA scripts, and 27/27 on the earlier stack |
| Readback `scripts/operator-alerts-readback.sql` on the fresh replay (before any test) | the §5 step 2 expected values |

The 2026-11-30 additions (8 cases): the waiting webhook check is asserted on the episode lock in the four rounds; the webhook check against a recipient change, a role deletion and a role change, both orders (6); a no-key role-row UPDATE, both orders (I-2); READ COMMITTED refusals of the check, acknowledgement, recipient setting and test alert at REPEATABLE READ and SERIALIZABLE. The original 19 cases: same alert with different keys; same alert with one key; one key for two alerts with the holder committing and rolling back; 20 unforced key races; acknowledgement against a recipient change, both orders; acknowledgement against a role DELETE and a role change, both orders each; two recipient changes; webhook checks on fresh and expired episodes, with the holder committing and rolling back (4 rounds); SLA producer, check, acknowledgement and scan together; test-alert key in two sessions, commit and rollback.

### 4.3 Mutations

SQL (`.phase5-local/o2/mutate.py`: drop the O2 objects, apply a mutated migration, run SQL 137 and/or the script, restore). First run (2026-11-29, `5520381`): 27 of 30 caught, M4, M5 and M13 surviving. **Rerun 2026-11-30 with the §4.3.1 cases: 29 of 30 caught; M4 survives and is equivalent (§4.3.1).**

| Caught by SQL 137 | M1 WHEN includes T-3; M2 key without episode; M3 no live recheck; M6 FK to observations; M7 list recipient check removed; M8 null `open_count` to a non-recipient; M9 check not refusing a non-recipient; M10 acknowledgement not refusing; M14 key-reuse check removed (also K); M17 list reads current money status; M18 status uses its own strict expiry test; M19 acknowledgement ignores expiry; M22 acknowledgement writes a notice; M23 exclusion filter removed; M24 threshold ≥ 1; M25 check calls the finance reader; M26 `service_role` granted; M27 payload key in items; M28 trigger on `money_webhook_events`; M30 guard allows DELETE |
|---|---|
| Caught by the concurrency script | M5 producer without the episode lock (the waiting check is on `Lock:transactionid`, not the episode lock; since 2026-11-30); M11 recipient `FOR SHARE` removed; M12 role lock removed; M13 role lock `FOR KEY SHARE` (the no-key role-row UPDATE does not wait; since 2026-11-30); M15 bare insert of the key (`23505`); M16 alert `FOR UPDATE` removed (`23505`); M29 change time read before serialization (CX-3) |
| Caught by both | M20 generation not incremented; M21 test alert without `on conflict` |
| **Not caught (equivalent)** | **M4** producer without `on conflict`, episode lock kept. Unreachable under the lock: §4.3.1 |

#### 4.3.1 M4, M5 and M13: equivalence arguments and distinguishing tests (2026-11-30)

Codex asked for a concrete equivalence argument or a distinguishing concurrency test for each, covering overlapping producer calls after expiry, commit and rollback, and recipient and admin-role changes. Result: **M4 is equivalent** (argument below). **M5 is equivalent in every stored row and every answer, and is distinguished** by where the second producer waits, which is the serialization Codex condition 1 requires. **M13 is equivalent for the tenure invariant, and is distinguished** by a statement that cannot end tenure. Each argument depends on facts that are now pinned by tests:

| Fact | Pinned by |
|---|---|
| F-1 Only `operations_alert_produce` and `operations_alert_send_test` insert alerts; the producer's only callers are the SLA trigger (T-5/T-8, its `WHEN`) and the webhook check (`WH-*`), so producer keys never meet `TEST` keys | SQL 137 "M4 precondition" (two assertions, new); C-1 (no client table privilege) |
| F-2 No alert row is updated or deleted | SQL 137 C-5 (guard refuses both, `55000`); M30 |
| F-3 `(rule_id, item_kind, subject_ref, episode, generation)` is unique | the constraint; M2 |
| F-4 Every entry that reaches the producer runs at READ COMMITTED, so each statement reads a fresh snapshot | script: the check, acknowledgement, recipient setting and test alert refuse REPEATABLE READ and SERIALIZABLE with `55000` and write nothing (new); `scripts/sla-detector-concurrency.mjs` (detector refusals) |
| F-5 Retention is at least 7 days, so an alert created by any concurrently running producer is live to every concurrent reader | the retention check constraint; SQL 137 E-1 |
| F-6 `public.user_roles` has exactly `id`, `user_id`, `role`; each is in a plain (non-partial, non-expression) unique index; `has_role` is unchanged | SQL 137 "M13 precondition" (three assertions, new) |

**M4: producer without `on conflict`, lock kept. Equivalent.** A producer P for episode E takes E's advisory lock before it reads, and holds it to the end of its transaction. Every other row for E was inserted by a producer (F-1) holding the same lock until its commit or rollback. So when P's read statement starts, every such transaction has ended, and P's fresh snapshot (F-4) sees every committed row for E; no uncommitted row for E exists. P inserts generation max + 1 (or 1), which no committed row has. No row for E can be inserted before P's insert (P holds the lock; `TEST` rows never share a key, F-1), and no row changes its key (F-2). The insert therefore never conflicts, and `do nothing` never fires. A second producer call for E in the same transaction finds its own row live (F-5) and returns before inserting. Outside F-4 (unreachable: every entry refuses it), the clause would only turn a `23505` into PostgreSQL's `40001` for a conflicting row invisible to the snapshot; both abort. The clause stays as defence in depth (I-5). Evidence: M4 passes SQL 137 and all 27 script cases, as the argument predicts.

**M5: producer without the episode lock, `on conflict` kept. Same rows and answers; distinguished by the waiting point.** Without the lock, P decides only from the committed rows of E visible to its read statement:
- A live row is visible: P writes nothing and returns `already_alerted`. With the lock P would wait, read again and find that row still live (F-2): same answer.
- No live row is visible: P targets generation m + 1 from the visible maximum m. A concurrent Q either sees the same rows and targets the same key, or sees a newer committed row, which is live to it (F-5), and writes nothing. So all concurrent inserters target one key (F-3). The second inserter waits on the first's uncommitted row. If the first commits, `do nothing` fires and the second returns `already_alerted`. If the first rolls back, the second inserts, labelled `created` or `realerted` from the same m. With the lock the second waits on the lock and then reads. If the first committed, it finds the live row and returns `already_alerted`. If the first rolled back, it inserts the same generation with the same label.
- Producers that started on either side of an expiry boundary have different cutoffs. That changes only which of the two cases above applies to generation m, and each case has the same result with or without the lock.

Overlapping checks after expiry, with the holder committing and rolling back, are the script's four webhook rounds. With the lock they pass. Under M5, a copy of the current script with only the wait-point assertion turned into a log line (`.phase5-local/o2/oneoff.py`) passed **every** case; its four rounds logged `Lock:transactionid`. The one observable difference is what the waiting producer waits on and when it reads. Codex condition 1 requires serialization per episode, so the rounds now assert that the waiting check is on the episode lock (`Lock:advisory`) before reading anything. Under M5 it waits on the row (`Lock:transactionid`), and the script fails. **When the equivalence ends:** a physical purge (E-5, not built) breaks F-2. A producer that read generation m before a purge commits and one that reads after it would insert m + 1 and 1: two live alerts for one episode. The episode lock prevents that only if the purge takes the same lock (§6).

**M13: role row `FOR KEY SHARE` instead of `FOR SHARE`. Equivalent for tenure; distinguished.** `FOR KEY SHARE` conflicts only with `FOR UPDATE`. `FOR SHARE` also conflicts with `FOR NO KEY UPDATE`. `DELETE` takes `FOR UPDATE`. An `UPDATE` takes `FOR UPDATE` when it changes the value of a column in a non-partial, non-expression unique index, and `FOR NO KEY UPDATE` otherwise. `TRUNCATE`'s `ACCESS EXCLUSIVE` conflicts with the `ROW SHARE` either mode takes. Admin tenure is exactly "a `user_roles` row with this `user_id` and `role = 'admin'` exists" (F-6). It ends only through one of these:
- a `DELETE` of that row, directly or by the `ON DELETE CASCADE` from `auth.users`;
- an `UPDATE` that changes `user_id` or `role`, which is a key change;
- `TRUNCATE`.

Both modes block all three. The only statements the modes treat differently are `UPDATE`s that change no key value (today only one like `set role = role`, since every column is a key column), and those cannot end tenure. Under M13 a copy of the current script without the I-2 case passed every case, including every tenure case: role delete and role change, both orders, against an acknowledgement and against the webhook check (`.phase5-local/o2/oneoff.py`). The full script fails only at the I-2 case: a no-key `UPDATE` of the caller's role row waits for an acknowledgement, and an acknowledgement waits for it, in both orders. `FOR SHARE` is kept because the equivalence rests on F-6. If a non-key column were added, or the unique index became partial, a tenure-ending change could become a no-key update. The F-6 pins fail on such a schema change, and the I-2 case pins the stronger mode.

**Recipient changes** (the other lock both write paths take) were already distinguished: M11 (recipient `FOR SHARE` removed) and M29 (change time read before serialization) are caught. They are now also covered for the producer path. The webhook check against a recipient change, a role deletion and a role change, both orders:
- check first: the change waits for the check's commit, and for a recipient change its `set_at` follows the check's alerts;
- change first: the check waits, then gets `42501` and writes nothing.

#### 4.3.2 SQL 131's assertion change and what preserves its guarantee

**Original guarantee** (SQL 131 test 24, "Z: a scan changes no business table, HTTP request or cron job"): over a completed scan, the row count and content md5 of every `public` and `private` table except the 7.5F ledger (`operations_sla_%`), the outbound HTTP request count and the cron job count are unchanged.

**Why it changed:** FD-G requires a scan to write one alert per newly inserted T-5/T-8 observation. Unmodified on the migrated schema, test 24 fails exactly (174/175).

**Correction (2026-11-30):** the first version (`5520381`) excluded every `operations\_alert%` table, so all five O2 tables. That left the acknowledgement, recipient, recipient-history and retention tables outside any content check. SQL 137 N compares row counts only, and neither the recipient nor the retention singleton has an `UPDATE` guard, so a scan that updated either would have gone unseen. SQL 131 now excludes only `private.operations_alerts`, and SQL 137 gained two content assertions for that table.

| Part of the original guarantee | Asserted now by |
|---|---|
| Every `public`/`private` table except the 7.5F ledger and `private.operations_alerts`, including the other four O2 tables: count and content unchanged | SQL 131 test 24, same method |
| No outbound HTTP request and no cron job | SQL 131 test 24; SQL 137 N (counts include `net.http_request_queue` and `cron.job`) |
| `private.operations_alerts`: no row is inserted except the scan's own alerts | SQL 137 "N: the scan's only alert writes are one per inserted T-5/T-8 observation (no other alert anywhere)" (new): the total delta equals the run's inserted T-5 plus T-8 |
| `private.operations_alerts`: no existing row is changed or deleted | SQL 137 "N: every alert that existed before the scan is unchanged, by content" (new); C-5 (the guard refuses `UPDATE` and `DELETE`) |
| The alerts are exactly those of the run's T-5/T-8 observations, and the trigger changes nothing else in the scan | SQL 137 S-9 (same answer and observations with the trigger off and on; alerts equal the T-5/T-8 observations); S-1, S-2 (per rule); S-7 (every observation has its alert and every SLA alert its observation) |
| Every table touched by a scan, by name | SQL 137 N "a scan changes only the 7.5F ledger and the alert table" (row counts of every `public`/`private` table) |

Client (`.phase5-local/o2/client-mutants.py` against `tests/unit/operator-alerts.test.ts`): **8 of 8 caught**: non-recipient status with a count accepted; one key for every alert; unknown acknowledgement reported as refused; `P0002` treated as unknown; list called for a non-recipient; key retired after an unknown outcome; extra item keys accepted; webhook snapshot not required.

### 4.4 Application

| Check | Result |
|---|---|
| Unit (`vitest run --exclude '.phase5-local/**'`) | 92 files, 1,539 passed (review corrections: §8.6) |
| Lint (`npm run lint`), typecheck, secret scan | pass |
| Build, CI's synthetic env (`NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:55831`), `MERCURIUS_BUILD_WORKERS=1` | `EXIT=0`; `/admin/alerts` built; the `.env.local` project host appears in 0 files under `.next/server` and `.next/static` |
| `tests/e2e/admin-alerts.spec.ts` (14 tests, 320 and 1440 px, axe) | 14/14; repeated (`--repeat-each=2`) 28/28 |
| Neighbors: SLA observations, notifications, operations, sourcing, portals | 77/78, then 78/78. The one failure was `admin-sourcing` pinning the exact set of RPCs an admin page makes; the sidebar now adds `admin_operations_alert_status` (a readback). Updated on purpose, then 9/9 |
| The other 30 specs that open an admin page (399 tests) | 397/399; the 2 failures (`account-linking` 320 px light, `email-evidence-purge` confirmation) were element-not-found timeouts in a 20-minute run and passed on rerun, 33/33. Recorded as load flakes, not fixed |
| Full browser suite (1,061 tests) | **not run locally** (well over an hour on this host). CI's `application` job runs it (`test:a11y`); see the PR body |

Two browser-test errors were mine and fixed: the homeowner case expected the layout's refusal, but the server proxy sends a non-admin home first (as the SLA spec asserts); the status-error case let the sidebar take the one aborted answer.

### 4.5 CI

Exact-head CI is in the PR body. Completed and pending runs are reported separately. No run was rerun.

---

## 5. Hosted rollout checklist and expected readbacks (not authorized)

Each lettered authorization is a separate owner instruction. None has been given, and none was run. Every readback is `scripts/operator-alerts-readback.sql` (read-only: catalog shapes, definition hashes and counts; never a row's content, an account id or an email) unless stated. Run it with `npx supabase db query --linked -f scripts/operator-alerts-readback.sql`. Any value other than the expected one: **stop**, change nothing further, and report it.

**0. Before any hosted step (no authorization needed):**
- Codex's implementation review of this PR is complete.
- #227 has merged.
- This PR is retargeted to `main`, with `main` merged in if needed, and the full diff re-inspected.
- Exact-head CI on the final head is green (`backend`, `lifecycle`, `application`; `Analytics privacy` where it runs).

**1. Authorization A: hosted baseline readback and dry run (read-only).**
- `npx supabase db query --linked -f scripts/operator-alerts-readback.sql`. Expected:
  - R1: `0` recorded; latest `20261206001000`;
  - R2, R3 rows and retention, R4, R5: `absent`;
  - R3 T-5/T-8 observations: a count. 0 is expected; if it is not 0, record it. These observations get no alert, because there is no backfill.
  - Z: the values in the table below. Record the money-table md5 as this step's baseline.
- `npx supabase db push --linked --dry-run`. Expected: exactly `20261207001000`. Anything else: stop.

**2. Authorization B: push (DEC-2026-037, before merge).**
- `npx supabase db push --linked`, then the readback. Expected:

| Step | Check | Expected |
|---|---|---|
| R1 | migration recorded / latest | `1` / `20261207001000` |
| R2 | tables | `operations_alert_acknowledgements,operations_alert_recipient,operations_alert_recipient_history,operations_alert_retention,operations_alerts` |
| R2 | functions (`name:secdef:authenticated:anon:service_role`) | the eight `private.operations_alert_*` functions `:false:false:false:false`; the four `public` functions `:true:true:false:false`. In full: `private.operations_alert_cutoff:false:false:false:false,private.operations_alert_from_sla_observation:false:false:false:false,private.operations_alert_guard:false:false:false:false,private.operations_alert_live:false:false:false:false,private.operations_alert_lock_recipient:false:false:false:false,private.operations_alert_produce:false:false:false:false,private.operations_alert_send_test:false:false:false:false,private.operations_alert_set_recipient:false:false:false:false,public.admin_acknowledge_operations_alert:true:true:false:false,public.admin_check_webhook_alerts:true:true:false:false,public.admin_operations_alert_status:true:true:false:false,public.admin_operations_alerts:true:true:false:false` |
| R2 | definitions | `12\|b8a609c23fab83db545e598f40b2b406` |
| R2 | triggers | `private.operations_alert_acknowledgements operations_alert_acknowledgements_guard,private.operations_alert_recipient_history operations_alert_recipient_history_guard,private.operations_alerts operations_alerts_guard,private.operations_sla_observations operations_alerts_from_sla_observation` |
| R3 | rows alerts/acknowledgements/recipient/history | `0/0/0/0` |
| R3 | retention \| decision_ref | `90 days \| E-1, E-2: owner approval 2026-11-29 ET (DEC-2026-072): CFG-011 operational records, 90 days from alert creation` |
| R3 | T-5/T-8 observations | equal to step 1 |
| R4 | recipient rows holding admin / history rows | `0/0` |
| R5 | alerts TEST/other, acknowledgements | `0/0/0` |
| Z | promotion-money fingerprint | `61\|eb3f9702d45f9f22e61f6a7da17349c4` |
| Z | function definitions | `admin_detect_sla_breaches(uuid,integer)=8556973a4224090772e873997320367a,admin_fulfillment_queue()=d3e94c1f6a6963be9c52184a3615f786,admin_offer_terms_queue()=6d3fa5f539f35cbb599222e387db4f5a,admin_operations_summary()=5d98e8493d8ccbf6bbd561f3db003710,admin_purge_sla_records(integer)=94218deabea843502cd99dcd3aa2aea7,admin_quote_queue()=b56a6dc01644b2c1817da38729da5c08,admin_sla_observations(text,bigint,integer)=6e1a427cd4542ced29b60821bbf41f96,admin_support_queue(boolean)=c426ab1ab2dd1c79db02168e6e3fb752,has_role(uuid,app_role)=187a79a40c4f51499677e49b6aa4e456,money_exclude_event(text,uuid,uuid,text,text)=35fd21d1e0b0a68183ba9c4a23789ac9,money_finance_reconciliation()=970355af439541043ecb22f526f1f38b,money_process_event(text)=1901606ec030ae7510ece675584f5b5b,money_process_payment_event(text)=bd646edcd981068174acf300c5915f6c,money_receive_event(text,text,jsonb)=697f6804858922691a57a8e260662a7b,money_replay_event(text,uuid,text)=be1d24d1a5a0d66769497bd4536683ce,run_lifecycle_batch(uuid,uuid)=82818770ffd0ba38d53a2066df181877` (equal to step 1) |
| Z | triggers on 7.5F tables other than the guard | `private.operations_sla_observations operations_alerts_from_sla_observation` (step 1: `none`) |
| Z | money tables: triggers, policies, ACLs | equal to step 1's baseline (local: `e56fa2de0d1245d957556fc27c0eb3ce`) |
| Z | `user_roles` columns | `id,user_id,role` |

- **Release hazard:** from this step until step 4, any hosted T-5/T-8 scan writes alerts before the page ships. No hosted scan or webhook check is authorized in that window.

**3. Authorization C: recipient configuration (before merge).** Run by the database owner. The project owner's sign-in email is typed at run time into a hidden prompt; it is written to no file, log, record or chat:

```sh
read -rs O2_EMAIL
npx supabase db query --linked "select private.operations_alert_set_recipient('$O2_EMAIL') as configured"
unset O2_EMAIL
```

- Expected answer: `configured = true`.
- Refusals write nothing; stop and report:
  - `22023` "The email must match exactly one account";
  - `42501` "The alert recipient must hold the admin role".
- Unknown outcome: rerun the same statement. Setting the account that already holds the role writes nothing (I-3).
- Readback, expected:
  - R3 `0/0/1/1`;
  - R4 `1/1`: one recipient holding admin, one history row.
- AG-1 (two hosted admins) is unaffected. The owner names the account.

**4. Authorization D: merge this PR (the release, DEC-2026-037).** Vercel deploys `main`. Readback:
- the production deployment for the merge commit is READY;
- signed in as the recipient, `/admin/alerts` shows "0 open alerts" and "No open alerts", and the sidebar shows no badge (one appears only above 0);
- signed in as any other admin, it shows "Alerts are addressed to the project owner" with no content or count.

Rollback: `vercel promote <previous dpl_id>`. The schema stays: it is additive, and no client calls it without the page.

**5. Authorization E: HQ-6 test alert (W-5).** Run by the database owner. Generate the key once and record it, then reuse it after any unknown outcome:

```sh
O2_TEST_KEY=$(cat /proc/sys/kernel/random/uuid); echo "$O2_TEST_KEY"
npx supabase db query --linked "select private.operations_alert_send_test('$O2_TEST_KEY')"
```

- Expected answer: `{"live": true, "created": true, "replayed": false}`.
- A rerun with the same key gives `{"live": true, "created": false, "replayed": true}` and writes nothing.
- Readback, expected:
  - R5 `1/0/0`;
  - `npx supabase db query --linked "select count(*) from private.operations_alerts where rule_id = 'TEST' and episode = '$O2_TEST_KEY'"` gives `1`.
- The owner sees the test alert on `/admin/alerts` and acknowledges it. Readback, expected:
  - R5 `1/0/1`;
  - `select count(*) from private.operations_alert_acknowledgements k join private.operations_alerts a on a.id = k.alert_id where a.rule_id = 'TEST' and a.episode = '<the key>'` gives `1`.
- This is HQ-6 evidence only. It is not Phase 7 acceptance.

**6. Authorization F: first production SLA scan (V5).** Run from `/admin/sla-observations`, per the 7.5F runbook. Expected:
- the scan's answer and observations are as without O2 (S-9);
- the R5 "other" count rises by exactly the run's inserted T-5 plus T-8 observations;
- each new alert appears on `/admin/alerts`.

**7. Authorization G: first production webhook check.** Run by the recipient on `/admin/alerts`. While payments are inactive (W-2), the expected answer is `listed 0, created 0` unless a failed or dead-lettered event exists. `listed` always equals `created + already_alerted + over_limit`.

**8. Runbooks:** the five runbook statements O2 made false are corrected in this PR, and README §4 (alert response) describes the implemented alerts (§8.3). The design (§7 step 9) had kept runbook text out of O2; the owner's correction instruction of 2026-11-30 ET put it in. Owner adoption of the runbooks (X-7), including §4, is still open and authorizes none of the steps above.

**Rollback (forward only):** a reviewed migration can revoke execute on the webhook check and acknowledgement, and drop the SLA trigger, to stop new alerts. Stored rows stay until the E-5 purge exists.

## 6. Open items and limitations

- **E-5 purge not built; physical alert deletion stays open** (DEC-2026-072 E-5). Expired alerts are hidden but stay stored. The purge package must:
  - delete only rows the live predicate calls expired, acknowledgement first;
  - log counts only;
  - keep recipient history (E-7);
  - **take each purged episode's producer lock** (`pg_advisory_xact_lock` on the same episode key), because deletion ends the M5 equivalence (§4.3.1);
  - have its own review.
- **W-2:** detection latency is reassessed before payment activation; O2-M (an at-detection trigger inside webhook processing) stays isolated and unproposed.
- **T-10** alerts undecided (FD-G); no path built.
- **F1:** SQL 128 still pins "alert: none" for SF-6, SF-8 and SF-11 as characterization; flipping it is F1.
- **AG-1:** two hosted admins; not affected or resolved here.
- **Visible to every admin regardless:** the number of T-5/T-8 observations (P-3), hence of SLA alerts, is derivable by any admin from the SLA page (design §3.4).
- **Hosted state not examined.** No hosted query was run, so the hosted observation count (expected 0) is unverified.
- **Runbook statements O2 made false (#226, on `main`):** corrected in this PR (§8.3). README §4 is written; owner adoption (X-7) is open.
- **C2 communications and O3 monitoring and log retention** stay open; O2 does not touch them.
- **Advisory-lock hash collisions:** two episodes with the same 64-bit lock hash are serialized together. Same-order acquisition in the check prevents a cycle; the effect is extra waiting, not a wrong result.

---

## 7. PR base

Until 2026-11-30 the PR targeted `claude/phase7-o2-alerts-design` (#227). #227 merged as `main` `7890f51`, whose tree is identical to `61d9757`, which was already merged into this branch. After the review corrections (§8), `main` was merged in, which changed no file, and the PR was retargeted to `main`. Its diff against `main` was re-inspected: O2 only. Exact-head CI on the final head is in the PR body (§5 step 0).

---

## 8. Codex review corrections (2026-11-30 ET)

Codex reviewed #227 at `61d9757` and this PR at `4b15df2`. The owner relayed a bounded correction pass. No SQL, migration, script or hosted state changed in it.

### 8.1 Acknowledgement count reconciliation (finding 1)

- **Defect.** The page computed the open count itself: it subtracted one after an acknowledgement unless the answer was `replayed`. After a committed acknowledgement whose answer was lost, the retry returns `replayed: true`. Nothing was subtracted, so the count stayed one too high; the unit test pinned that (`openCount: 2`). The same arithmetic subtracted for an alert another tab had already acknowledged (`already_acknowledged: true`), whose effect on this page's count is unknown.
- **Fix.** The page no longer computes the count. After an acknowledgement settles as done (fresh, replayed or already acknowledged) or as no longer shown, the controller reads `admin_operations_alert_status` again (`refreshStatus`) and shows the server's count.
- **Response-order guard.** Every status read takes the next sequence number, and only the latest-issued read is applied, whenever it answers. A read issued before the acknowledgement and answered after it is discarded. A Refresh whose status read was superseded still reloads the list after the governing answer.
- **Account-change guard.** Every read is bound to the account epoch, so a sign-out or account change discards it. A sign-out issues no read of its own, so this guard is what discards a late answer there (CM-3, §8.6).
- **Feedback and focus.** The reconciling read changes only the status. The list, the row's outcome text and the focused outcome stay as they were. If the read fails, the count stays as shown with "The count couldn’t be read again after the acknowledgement, so it may be out of date. Refresh to update it." A refusal (`42501`) still shows the permission state.

### 8.2 Outcome wording (finding 2)

- **Unknown, then no longer shown.** "Nothing was recorded" is said only after a first attempt. After an attempt with an unknown outcome, a `P0002` retry says: "This alert is no longer shown (it expired or doesn’t exist), so this retry recorded nothing. Your earlier attempt may still have been recorded before then. This page can’t confirm it: alerts that are no longer shown aren’t listed." A definite refusal after an unknown attempt makes the same distinction: "This retry recorded nothing. Your earlier attempt may still have been recorded: reload the list to see." That case goes beyond the finding's wording; the reasoning is the same.
- **Webhook check reload.** The outcome no longer says the list was reloaded when the check answers. It reads:
  - "Reloading the list…" until a list read issued after the answer succeeds;
  - then "The list below was reloaded after the check; it is the record." (for a completed check, "The list below was reloaded after the check.");
  - if that list read, or the status read before it, fails: "The list couldn’t be reloaded after the check, so what the check recorded isn’t shown. Try loading it again."

  A later successful list read settles it. A list read issued before the check answered never counts. Focus moves only to a new check outcome; the reload settling updates the text in its live region.
- The wording is in `ackOutcomeText` and `checkOutcomeText` (`src/lib/operatorAlerts.ts`), and unit tests pin it.

### 8.3 Runbook corrections (finding 3)

The design (§7 step 9) had kept runbook text out of O2. The owner's instruction puts the five corrections in this PR:

| # | Was (on `main`, #226) | Now |
|---|---|---|
| 1 | `runbooks/README.md` §4 "Alert response — PENDING", and the index row "Pending" | §4 "Alert response (O2)": what an alert is (in-app, project owner only, never sent anywhere); its manual producers (scan-time T-5/T-8, Check webhook failures, the database-owner test alert); the eight procedure items; the stop rules |
| 2 | README §4 "No staged failure or SLA breach produces an alert. SQL 128 pins "alert: none"; SF-11 is MISSING under MTS §10." | T-5/T-8 scans and the manual webhook check alert. No staged failure alerts at detection, and SQL 128 still pins "alert: none" for SF-6, SF-8 and SF-11 (F1) |
| 3 | README §5 "FD-A/FD-B/FD-G alerts" listed OPEN | FD-A/B/G decided (DEC-2026-071). Still open: T-10 alerts, the E-5 purge, W-2 latency, any external channel |
| 4 | `QUEUES.md` Q-10 "A dead-letter webhook (SF-11) has **no alert**" | Alerts only when the recipient runs the check; no alert at detection; whether MTS §10 step 7 is met is not decided here; on Production the check needs its own authorization |
| 5 | `SCANS-AND-PURGES.md` §2 "**An observation is not an alert**" | A newly recorded T-5/T-8 observation also creates one alert. An already-recorded item alerts again only after purge and re-observation (E-4). The SLA purge deletes no alert |

**Preserved:**
- **Separate production authorizations.** A new README S-7 bullet names each O2 rollout step (§5 A–G). §4 adds the Production rule: no webhook check or scan until a dated instruction names it. SCANS-AND-PURGES §1 is unchanged.
- **The physical-deletion obligation.** §4: never delete an alert or acknowledgement; deletion needs the separately reviewed E-5 purge, which is not built.
- **Activation restrictions.** No cadence, external channel or backup operator is defined.

The README header and the [V2 record](PHASE-7-OPERATOR-RUNBOOKS-V2.md) carry dated notes. Owner adoption (X-7) stays open for every runbook.

### 8.4 Analytics privacy run 46440543810 (finding 4)

**Not rerun** (standing restriction). The test, its privacy assertions and its bot-signal override are unchanged.

- **What failed.** `tests/analytics/posthog.pw.ts:105` ("browser privacy signals keep tracking off and preferences are usable at 320px") on `4b15df2`. It loads `/faq` with Global Privacy Control on and a granted-consent cookie, then clicks "Analytics preferences". The region "Usage analytics preferences" was then not found within 5 s. The other 23 tests passed. The failure artifact's page snapshot shows the footer button present and no panel.
- **Mechanism (from the artifact trace).**
  - The lane runs `next dev`. The click was performed at 32,573–32,615 ms, after `load`. The page's mount effects ran later: the Vercel Analytics script injection, an effect, was requested at 32,676 ms.
  - The button only dispatches a window event (`PREFERENCES_EVENT`). `AnalyticsConsent` registers its listener in a mount effect (`src/components/analytics/AnalyticsConsent.tsx`).
  - A click before that effect runs, or before hydration, is lost, so the panel never opens. The test clicks right after `goto` resolves, with no wait for the page to be interactive. The earlier test at line 47 first waits for the panel, which needs the effect.
- **Reproduction.** The same test, unchanged config:
  - **this branch's working tree:** 1 failure in 10, with the same assertion and the same order in its trace (click at about 139,603 ms; the effect's script request at about 139,711 ms);
  - **`main` `7890f51`, without O2's code** (temporary worktree, removed afterwards): 0 in 10, then 2 in 30, with the same assertion.
- **Not caused by O2.** No file the lane depends on changed between `5520381` (passed, run 46348517124) and `4b15df2`, and O2 touches no public page. The test failed on `main` without O2.
- **Classification:** an intermittent, pre-existing timing race. The click can arrive before the page registers its preferences listener. The evidence is the trace order and the reproduction on `main` (2/30). It is not a privacy failure: the failing step is the panel opening. The trace shows no PostHog request; the one outside request, the Vercel Analytics script, was aborted by the test's isolation.
- **Not fixed here (outside O2).** Two options for review:
  - a test-only wait for interactivity before the click, which keeps every assertion;
  - or the product's listener could register before the button is usable. A real visitor's very early click is lost the same way.

  Either belongs to the analytics slice.

### 8.5 SQL 131 and SQL 137

Unchanged in this pass. SQL 131's exclusion stays narrowed to the one table `private.operations_alerts` (§4.3.2). SQL 137's replacement content assertions stay as they are. No database file changed, so the SQL suite and concurrency scripts were not rerun locally. CI's `backend` job runs them on the final head.

### 8.6 Evidence (local, synthetic)

| Check | Result |
|---|---|
| `tests/unit/operator-alerts.test.ts` | 22 passed. New: lost-answer retry (count read, not computed), another tab's acknowledgement, delayed reads in both answer orders, account change and sign-out during the read, failed reconciling read (error and unreadable), unknown-then-gone and unknown-then-refused, check reload pending, done, failed and settled later, a list read issued before the check answered, and outcome wording |
| Unit (`vitest run --exclude '.phase5-local/**'`) | 92 files, 1,547 passed |
| Lint, typecheck, secret scan, `git diff --check` | pass |
| Build, CI's synthetic env, `MERCURIUS_BUILD_WORKERS=1` | `EXIT=0`; the `.env.local` project host appears in 0 files under `.next/server` and `.next/static` |
| `tests/e2e/admin-alerts.spec.ts` (20 tests, 6 new) | 20/20; repeated (`--repeat-each=2`) 40/40. New: replayed retry shows the server's count, with focus kept and the badge updated; another tab; a delayed earlier read; a failed count read (stale note, focus kept, axe); first-attempt "no longer shown"; the check's reload held, then completed; the check's reload failing, then settled |
| Neighbors: admin notifications, operations, SLA observations, sourcing, portals | 78/78 |
| Client mutations (`.phase5-local/o2/client-mutants-review2.py`) | 12/12 caught. CM-3 (no account guard on status reads) first survived: an account change issues its own read, which the sequence guard already orders. A sign-out issues none, so a sign-out case was added; then caught |
| Runbook link check (scratch script; 7 changed documents) | 0 missing; a planted bad link is caught |

Exact-head CI is in the PR body.

---

## 9. Codex re-review, the merge, and the hosted readback (2026-11-30 ET)

### 9.1 Re-review of #228 at `a0c8070`

Codex re-reviewed #228 at `a0c8070`. The review was given in conversation and relayed by the owner. It is not a GitHub review.

- **Cleared:** the acknowledgement-count finding (§8.1) and the outcome-wording finding (§8.2).
- **Accepted:** the refusal-after-unknown wording (§8.2, the case beyond the finding) and the runbook README S-7 authorization bullet (§8.3).
- **Still open:** owner adoption of the runbooks (X-7), including README §4, and Phase 7 acceptance.

### 9.2 Merge and deployment (observed on GitHub)

| Fact | Observed |
|---|---|
| #228 | merged 2026-11-30 16:50:08 UTC (11:50 ET) from the owner's GitHub account; merge commit `d16b953` |
| `main` | `d16b953`; its tree is identical to the PR head `a0c8070` |
| Exact-head CI on `a0c8070` | CI run 46451311628 success (`backend`, `lifecycle`, `application`); Analytics privacy run 46451311502 success. Push-event CI run 46451301785 on the same head: cancelled, not rerun |
| CI on `d16b953` | Analytics privacy run 46466440896 success. CI run 46466441159: `backend` success (16:50:14–17:02:43), `lifecycle` success (17:02:47–17:07:53), `application` in progress at 17:08 UTC |
| GitHub commit status "Vercel" on `d16b953` | `pending` "Vercel is deploying your app" at 16:50:12 UTC; `success` "Deployment has completed" at 16:51:45 UTC. Not verified further: the Production deployment's READY state, its alias and what it serves are step 4's verification, still pending |
| Check run "Supabase Preview" on `d16b953` | app `supabase`; success, 16:50:37–16:50:44 UTC; its details link is the production project's dashboard; no title, summary or text |
| Migrations on `main` | `20261207001000` is the only migration after `20261206001000` |

**Order deviation.** §5 placed B (push) and C (recipient) before D (merge), as DEC-2026-037 requires for a PR with a migration. The merge came before any of them. No hosted query was run between the merge and §9.4, so hosted's state during 16:50–17:21 UTC was not observed.

### 9.3 Step A gate: commands, expected values and stop conditions

The checkout was `main` `d16b953`, with no change under `supabase/`. The CLI (v2.116.0) was linked to project ref `vugqqyemuptlvcieihww` (production).

1. `npx supabase db query --linked -f scripts/operator-alerts-readback.sql -o csv`. Expected: the §5 step 1 values.
2. `npx supabase db push --linked --dry-run`. Expected: exactly `20261207001000`.

**Stop** (change nothing, report) if any of these happen:
- the readback errors;
- R1 recorded is `1`, or the latest migration is not `20261206001000`;
- any R2, R3 (rows or retention), R4 or R5 value is not `absent`;
- a Z value differs from §5's table;
- the dry run lists anything other than exactly `20261207001000`.

### 9.4 Push instruction and hosted readback

**Instruction.** The owner wrote "Please push migration" (2026-11-30 ET). The step A gate ran first.

**Observed.** Both commands are read-only. The readback output is kept in the git-ignored `.phase5-local/o2/hosted-readback-A.txt`, last written 17:21:42 UTC. The dry run ran after it in the same session, before 17:37 UTC.

| Check | Expected before a push (§5 step 1) | Expected after a push (§5 step 2) | Actual |
|---|---|---|---|
| R1 `20261207001000` recorded / latest | `0` / `20261206001000` | `1` / `20261207001000` | `1` / `20261207001000` |
| R2 tables | `absent` | the five `operations_alert*` tables | the five tables, RLS on, no policy, no client privilege |
| R2 functions | `absent` | the eight private `:false:false:false:false`, the four public `:true:true:false:false` | identical to the expected list |
| R2 definitions | `absent` | `12\|b8a609c23fab83db545e598f40b2b406` | `12\|b8a609c23fab83db545e598f40b2b406` |
| R2 triggers | `absent` | the three guards and `operations_alerts_from_sla_observation` | identical |
| R3 alerts/acknowledgements/recipient/history | `absent` | `0/0/0/0` | `0/0/0/0` |
| R3 retention \| decision_ref | `absent` | `90 days \| E-1, E-2: …DEC-2026-072…` | identical |
| R3 T-5/T-8 observations | a count (0 expected) | equal to step 1 | `0` |
| R4 recipient holding admin / history | `absent` | `0/0` | `0/0` |
| R5 alerts TEST/other, acknowledgements | `absent` | `0/0/0` | `0/0/0` |
| Z promotion-money fingerprint | `61\|eb3f9702d45f9f22e61f6a7da17349c4` | same | `61\|eb3f9702d45f9f22e61f6a7da17349c4` |
| Z sixteen definition hashes | §5's list | same | identical to §5's list |
| Z triggers on 7.5F tables other than the guard | `none` | `private.operations_sla_observations operations_alerts_from_sla_observation` | the post-push value |
| Z money tables md5 | recorded as the baseline | equal to the baseline | `e56fa2de0d1245d957556fc27c0eb3ce`, equal to the local value. No pre-merge hosted baseline exists |
| Z `user_roles` columns | `id,user_id,role` | same | `id,user_id,role` |
| Dry run | exactly `20261207001000` | none pending | `{"upToDate":true,"dryRun":true,"migrations":[]}` |

- **The readback hit a stop condition.** R1 showed the migration already recorded. Every actual value equals the post-push expectation.
- **`supabase db push` was not run.** There was nothing to push. No hosted write was made.

**Not established.**
- **Who or what applied the migration, and when.** It was applied between 16:50:08 UTC (the merge) and 17:21:42 UTC (the readback).
- **The repository configures no mechanism for it.**
  - `vercel.json` controls only which branches Vercel deploys.
  - No workflow runs `supabase db push` or `supabase link`.
  - `supabase/config.toml` has no remote or branching section.
  - The Supabase GitHub integration's settings live in the Supabase dashboard, which was not inspected.
- **The candidates are unconfirmed.**
  - The "Supabase Preview" check run on `d16b953` is consistent with an integration deployment to production, but it records no migration output.
  - A manual push by someone with access is not excluded.
- **Earlier repository evidence points the other way.** On 2026-11-19, #179's merged migration `20261126001000` did not reach production and was pushed by hand ([7.3C-1 record](PHASE-7-EMAIL-DELIVERY-EVIDENCE-7-3C-1.md) §5.1a). `main`'s "Supabase Preview" was failing then on a version mismatch.
- **How to confirm.** Confirmation needs one of:
  - the integration's settings and its workflow log for `d16b953`;
  - the owner's account of any push in that window;
  - a separately authorized read of `supabase_migrations.schema_migrations` metadata.

  Until then, merging is **not** recorded as applying production migrations. DEC-2026-037's push-before-merge order stands.
- **Whether production ran O2's code without the schema.** With the apply time unknown, it is not known whether such a window occurred. If it did, the code (not observed in production) would have behaved like this:
  - the sidebar's status read failed quietly, with no badge;
  - `/admin/alerts` showed "The alert status couldn’t be loaded … Nothing was changed.";
  - the SLA page's alert sentence was not yet true.

**State at the readback.**
- The schema is present, and no alert, acknowledgement or recipient exists.
- `/admin/alerts` (from the code) tells every admin that alerts are kept but no one can read them until the recipient is configured.

**Pending, each needing its own owner authorization:**
- C, recipient configuration (§9.5);
- step 4's Production READY and page verification;
- E, the HQ-6 test alert;
- F, the first production SLA scan;
- G, the first webhook check.

D (merge) has already happened. Runbook adoption (X-7) and Phase 7 acceptance stay open.

### 9.5 Prepared: owner-run recipient configuration (step C, not run)

This is §5 step 3 as reviewed, with its preconditions spelled out. **Not executed. It needs the owner's authorization, and the owner runs it.**

**Before running:**
- Use a bash terminal at the repository root, on a checkout of `main`.
- `cat supabase/.temp/project-ref` prints `vugqqyemuptlvcieihww`.
- The Supabase CLI is logged in.
- `npx supabase db push --linked --dry-run` reports the remote database up to date.
- The owner decides which sign-in account receives alerts. AG-1 (two hosted admins) is unaffected, and the account must hold `admin`.
- The email must not contain a single quote (`'`), because the reviewed command places it inside a SQL string literal. If it does, stop and ask for a revised command.

**Run.** The email is typed into a hidden prompt. It is not echoed or written to any file, record or chat:

```sh
read -rs O2_EMAIL
npx supabase db query --linked "select private.operations_alert_set_recipient('$O2_EMAIL') as configured"
unset O2_EMAIL
```

Run `unset O2_EMAIL` even when the query fails. Do not add `--debug`. If the CLI prints the statement in an error, do not copy that output anywhere. Report only the SQLSTATE and the message.

**Expected answer:** `configured = true`.

**Stop conditions.** Refusals write nothing. Stop, change nothing, and report the code and message:
- `22023` "The email must match exactly one account" (no match, or more than one);
- `22023` "A sign-in email is required" (empty input);
- `42501` "The alert recipient must hold the admin role";
- `55000` (isolation other than READ COMMITTED);
- any other error;
- any readback value other than expected.

**Unknown outcome** (a timeout or lost connection): rerun the same three lines. Setting the account that already holds the role writes nothing and returns `true` (I-3).

**Non-sensitive verification:** `npx supabase db query --linked -f scripts/operator-alerts-readback.sql -o csv`. Expected:
- R3 rows `0/0/1/1`;
- R4 `1/1`, one recipient holding admin and one history row;
- R5 `0/0/0`;
- every other value as in §9.4.

The readback shows counts and hashes only, never the account id or email. The history row stores the database role that ran the change (`set_by_db_role`), not a person.

**Not included in step C** (each separately authorized):
- signing in to check `/admin/alerts` and the sidebar badge (step 4 verification);
- the test alert;
- any scan or webhook check.

### 9.6 Recipient configuration (step C), run 2026-11-30 ET

**Instruction.** The owner asked "can you handle recipient setup?" (2026-11-30 ET). That authorized step C only.

**Account.** The project owner's notification address, `DEFAULT_OWNER_EMAIL` in `src/lib/ownerNotifications.ts`. The owner confirmed it as their contact on 2026-09-30.

**Deviation from §9.5.** No interactive prompt was available, so the address was loaded into the shell variable from that source file, not typed into a hidden prompt.
- It was never printed, and any output was filtered to mask addresses.
- The variable was unset afterwards.
- The address is not in this record, the handoff, chat or the kept readback.

**Preconditions, observed:**
- the checkout's `supabase/` equals `main` `d16b953`;
- project ref `vugqqyemuptlvcieihww`;
- the address is non-empty, has one `@` and no quote;
- the dry run reported up to date.

**Run** (20:23:49–20:23:51 UTC): `npx supabase db query --linked -o csv "select private.operations_alert_set_recipient('$O2_EMAIL') as configured"`. Answer: `configured` = `true`, exit 0, on the first attempt.

**Readback** (`scripts/operator-alerts-readback.sql`, completed 20:23:58 UTC; output kept in the git-ignored `.phase5-local/o2/hosted-readback-C.txt`, which holds counts and hashes only):

| Check | Expected (§9.5) | Actual |
|---|---|---|
| R3 alerts/acknowledgements/recipient/history | `0/0/1/1` | `0/0/1/1` |
| R4 recipient holding admin / history | `1/1` | `1/1` |
| R5 alerts TEST/other, acknowledgements | `0/0/0` | `0/0/0` |
| Every other R1, R2, R3, Z value | as in §9.4 | identical to §9.4 (line-by-line comparison) |

**Not done:**
- the sign-in check of `/admin/alerts` and the sidebar (step 4: Production READY and page verification);
- E, the HQ-6 test alert;
- F, the first production SLA scan;
- G, the first webhook check.

Each needs its own owner authorization. The question of which admin holds the second admin role (AG-1) is unchanged. Phase 7 acceptance and runbook adoption (X-7) stay open.
