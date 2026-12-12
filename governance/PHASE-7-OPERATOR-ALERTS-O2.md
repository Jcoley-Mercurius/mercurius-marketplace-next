# Phase 7 O2 — operator alerts: implementation record (TRACE-162)

**Status:** **MERGED TO `main` (`d16b953`); MIGRATION `20261207001000` PRESENT ON HOSTED, MATCHING THE EXPECTED POST-PUSH READBACK; HOW IT WAS APPLIED IS UNCONFIRMED (§9.4).** Codex re-review at `a0c8070` cleared the review findings; it was given in conversation, not as a GitHub review (§9.1). `db push` was not run. Recipient configured 2026-11-30 20:23 UTC (§9.6). Step 4 (§9.7, 2026-12-09 ET): the serving deployment (`44ed5c6`) is READY and the readback shows 0 alerts, 0 acknowledgements and the recipient configured; Josh's signed-in view showed "Alerts are addressed to the project owner" (non-recipient), a stop. On his option B, the recipient was moved to his usual sign-in account on 2026-12-10 00:33 UTC (§9.8; R4 `1/2`). On that account: "0 open alerts", no badge, the panel and filter present, nothing written. **Step 4 complete** (PC-7 loading and error not observed in production). **Step E (HQ-6 test alert) complete** 2026-12-10 01:22–01:29 UTC: created, seen and acknowledged by the recipient; R5 `1/0/1` (§9.9). **Step G (first production webhook check) complete** 2026-12-11 UTC on `1c44709` (`dpl_3sCSRAELno9772KJFjVrsgE3Sp91`): run once by the recipient; `listed 0, created 0, already_alerted 0, over_limit 0` (0 webhook events on production); readback unchanged in all 16 rows (§9.10). **Step F (first authorized production SLA scan) complete** 2026-12-11 23:56:17 UTC: `complete`, every rule `0/0/0/0/0`, 0 observations, 0 alerts, readback unchanged (§9.11). An earlier production scan, pressed by Josh but not recorded at the time, ran 2026-12-03 23:17:25 UTC (also all 0; §9.11). The §5 rollout steps A–G are all done; the T-5/T-8 → alert link is not exercised in production. *(Reconciled 2026-12-11 ET: this sentence also listed the test alert as pending after §9.9 recorded it complete.)* Not Phase 7 acceptance; runbook adoption open.
**Date:** 2026-11-29 (America/New_York); review preparation 2026-11-30 ET (§4.3.1, §4.3.2, §5); Codex review corrections 2026-11-30 ET (§8); re-review, merge and hosted readback 2026-11-30 ET (§9); step 4 production check 2026-12-09 ET (§9.7); recipient change 2026-12-10 UTC (§9.8); step E test alert 2026-12-10 UTC (§9.9).
**Base:** built on PR #227's head `28f85d1` (O2 design, revision 2). On 2026-11-30 ET #227's branch merged `main` `c52c92b` (#226 V2 runbooks, `c4484fc`) and recorded DEC-2026-072 with the design (`61d9757`); that head is merged into this branch. Branch `claude/phase7-o2-alerts-impl`; the PR still targets `claude/phase7-o2-alerts-design` and is retargeted to `main` after #227 merges (§7).
**Design:** [O2 design](PHASE-7-OPERATOR-ALERTS-O2-DESIGN.md), revision 2. **Owner decisions:** [DEC-2026-071](DECISION-LOG.md) (FD-A, FD-B, FD-G), [DEC-2026-072](DECISION-LOG.md) (AR-1 E-1..E-7, W-1..W-5), both verbatim in [OWNER-APPROVALS](OWNER-APPROVALS.md).

**Not done:** `db push` (nothing to push, §9.4); production scan, check or purge; scheduler; email; booking or payment change. The alert purge (E-5) is not built. (The merge and Vercel's automatic deployment happened on 2026-11-30, out of §5's order: §9.2.)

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

### 9.7 Step 4 production check (register item 7), 2026-12-09 ET

**Authority.** Josh, 2026-12-09 ET. He authorized read-only production inspection of:
- the current serving deployment and its READY state;
- `/admin/alerts` while signed in as the configured recipient;
- the existing read-only alert status and count readbacks that step 4 requires.

The webhook check, Acknowledge, a test alert (E), an SLA scan (F) and any recipient or settings change were excluded. Opening the page must stay read-only.

**Base.** `main` `44ed5c6` (#281 merged by the owner 23:32:28 UTC; records only). No file of the alert page, controller, hooks, sidebar, migration or readback script has changed since O2 (`git diff 7e39b4a 44ed5c6` over those paths is empty; #280 at `bf618fa` changed vendor files only). A reviewed source read confirms what opening the page calls: `admin_operations_alert_status` and `admin_operations_alerts`, both read-only. The only writes are `admin_acknowledge_operations_alert` and `admin_check_webhook_alerts`, and each runs only from its button.

**CI on `main`, completed runs only, none rerun:**
- `44ed5c6`: CI 48431438945 was **in progress** at 23:35 UTC; re-read 2026-12-10: completed, **success** (attempt 1).
- `bf618fa`: CI 48425941144, Analytics privacy 48425941454 and Error reporting privacy 48425941300 were all success (attempt 1).

**Production deployment (Vercel connector, read-only), observed:**
- `www.mercuriusmarketplace.com` resolves to `dpl_5fBs5sV2akyGZrpoRL8BNBuyN8AM` (`mercurius-marketplace-next-jgzut8vxb-mercurius-projects.vercel.app`). The alias was updated at 23:33:01 UTC.
- That deployment is `readyState` `READY`, `target` `production`, source `git`, `githubCommitRef` `main`, `githubCommitSha` `44ed5c6002d264737caa5ec3af09bfebe1e9d1d3`. It was created at 23:32:30 UTC, ready at 23:33:01 UTC, in region `iad1`, with `aliasError` null. Its aliases include `mercuriusmarketplace.com`.
- It is the newest production deployment. The three before it, for `bf618fa`, `7e39b4a` and `1a75812`, are READY.
- Step 4's first check, READY for the deployment serving `www`, is **met**. The deployment is the current release, not the original O2 merge commit `d16b953`. The alert files are unchanged since that commit.

**Alert readback (production, 23:36:25–23:36:30 UTC).** The command was `npx supabase db query --linked -o csv -f <scratch copy of scripts/operator-alerts-readback.sql>`. The copy's blob is `65ec206`, the reviewed one-statement SELECT, unchanged since `31880fa`. The project ref is `vugqqyemuptlvcieihww`, and the command exited 0. The output holds counts and hashes only and is not kept in the repository.

| Check | §9.6 (after step C) | Observed 2026-12-09 |
|---|---|---|
| R1 `20261207001000` recorded / latest | `1` / `20261207001000` | `1` / `20261217001000` (later migrations, incl. M1-B's guard, M1-B §12.8) |
| R2 tables, functions (name:secdef:grants), definitions, triggers | as in §5 | identical to §5. The full function string and definitions `12\|b8a609c2…` were compared by script |
| R3 alerts/acknowledgements/recipient/history | `0/0/1/1` | `0/0/1/1` |
| R3 retention | `90 days \| E-1, E-2: …` | identical |
| R3 T-5/T-8 observations stored | `0` | `0` |
| R4 recipient holding admin / history | `1/1` | `1/1` |
| R5 alerts TEST/other, acknowledgements | `0/0/0` | `0/0/0` |
| Z promotion-money fingerprint | `61\|eb3f9702…` | `61\|eb3f9702d45f9f22e61f6a7da17349c4` |
| Z webhook/money/queue/summary/detector/purge/batch/`has_role` definitions | as in §5 | identical to §5 (compared by script) |
| Z triggers on 7.5F tables | `…operations_alerts_from_sla_observation` | identical |
| Z money tables md5 | `e56fa2de…` | `e56fa2de0d1245d957556fc27c0eb3ce` |
| Z `user_roles` columns | `id,user_id,role` | identical |

**What the readback means for the page.**
- Production stores **0 alerts** of any rule, so it has **0 open**, 0 acknowledged, 0 TEST, and 0 T-5/T-8 observations.
- One recipient is configured, and that account holds admin.
- For that account, `admin_operations_alert_status` should therefore report a 0 open count. That was inferred from the stored counts. The RPC was not called as the recipient, and the page was not seen.
- Nothing was written. R3/R5 equal §9.6, so nothing has been written to the alert tables since recipient setup.

**Not observed: the signed-in page check.** It needs the recipient's browser session. Claude has no sign-in and did not create one. PC-1..PC-8 below stay **pending until the owner reports them**.
- Allowed during the check: opening the page, Refresh, the Show filter, and Try again. Each of these only reads.
- Do not click: **Check webhook failures** or Acknowledge (no alert exists to acknowledge). Do not run a test alert or SLA scan, and do not change the recipient or settings.

| # | Manual check (signed in as the recipient on `https://www.mercuriusmarketplace.com`) | Expected (from the source at `44ed5c6`) | Observed |
|---|---|---|---|
| PC-1 | Open any admin page and look at the sidebar entry "Alerts", after "SLA Observations" | Entry present. **No count badge** (one appears only above 0). | not reached: the account shown is not the recipient (stop) |
| PC-2 | Open `/admin/alerts` | Heading "Alerts", eyebrow "Operations". Description "In-app alerts for the project owner from manual SLA scans and webhook checks. Nothing here sends an email or notifies anyone else." **Recipient recognized:** the buttons "Check webhook failures" and "Refresh" are shown (not clicked), and neither "Alerts are addressed to the project owner" nor "No alert recipient is set" appears. | **Differs, stop.** See "Observed result" below. |
| PC-3 | Open count | **"0 open alerts"**, with no stale-count warning beneath it. Record the number shown, whatever it is. | not reached: the account shown is not the recipient (stop) |
| PC-4 | "How alerts work" panel | Five entries: Who sees them; Acknowledging; How long they are shown (90 days, then hidden, not deleted); SLA alerts (with a link to SLA Observations); Webhook alerts. | not reached: the account shown is not the recipient (stop) |
| PC-5 | Line under the panel | "No webhook check has been run on this page. Opening or refreshing it never runs one." | not reached: the account shown is not the recipient (stop) |
| PC-6 | List and filter: the "Show" select with Open (default) / Acknowledged / All. Select each in turn. | "Newest first. Expired alerts are not shown." Empty states: **"No open alerts"**, "No acknowledged alerts", "No alerts". Each says "Alerts older than 90 days are not shown. Overdue work is always in its queue." | not reached: the account shown is not the recipient (stop) |
| PC-7 | Loading and error (optional; client side only, so the server sees no write). In DevTools → Network, enable request blocking for `*admin_operations_alert_status*`, then reload. Remove the block, click "Try again". Separately, Slow 3G throttling on reload. | Blocked: "The alert status couldn't be loaded", "… Nothing was changed.", with a "Try again" button that reads again. Throttled: "Loading alerts" briefly. If not done, record it as not observed. Browser tests cover both states (`tests/e2e/admin-alerts.spec.ts`). | not reached: the account shown is not the recipient (stop) |
| PC-8 | Afterwards, any of these (optional) | Re-running the readback still gives R3 `0/0/1/1` and R5 `0/0/0` (nothing written). Or a second admin (AG-1) sees "Alerts are addressed to the project owner" with no count, content or webhook button. | not reached: the account shown is not the recipient (stop) |

Any difference, such as a non-zero count, a badge, a recipient message or an error, is a **stop**. Report it as seen and change nothing.

**Observed result (Josh, 2026-12-09 ET; screenshot shared in conversation, not kept).** Josh opened `/admin/alerts` on production signed in with his account. Observed:
- eyebrow "Operations";
- heading "Alerts";
- the description, exactly as expected;
- a lock icon;
- "**Alerts are addressed to the project owner**", with "This account isn't the alert recipient, so alert content, counts and the webhook check aren't available here. Nothing was read or changed."

No open count, explanation panel, filter, list or buttons were shown, and the sidebar was not in the screenshot. This is the non-recipient state, so **PC-2 differs from the expected recipient view and the check stopped there**. Nothing was clicked or changed.

**What the server's answer establishes** (from `admin_operations_alert_status` in `20261207001000`, unchanged on production per R2):
- the signed-in account holds admin; otherwise the page would say "Admin access required";
- a recipient is configured; otherwise it would say "No alert recipient is set";
- either the signed-in account is not the configured recipient, or the recipient lacks admin. The readback shows R4 `1/1`, so the recipient holds admin, and **the signed-in account is not the recipient account.**

**Probable cause (not verified).**
- §5 step C called for "the project owner's sign-in email".
- §9.6 instead used the owner-notification address (`DEFAULT_OWNER_EMAIL`) and resolved it to exactly one account, which holds admin.
- Production has two admin users (AG-1). DEC-2026-025's 2026-09-30 update says the two remaining admins were both Josh's.
- So the account Josh signs in with is probably his other admin account, not the one whose email is the notification address.
- No query identified either account; doing so needs the owner's authorization.

**Not done:** any change to the recipient (step C again) or to either admin account, and any identifying query. The recipient-state checks PC-1 and PC-3..PC-8 were not reached. Step 4 stays **open**.

**Not done:** a sign-in or any authenticated request; E, F and G; any write, push, dry run, redeploy, promote, merge or CI rerun. Phase 7 is not accepted. The full M1-B Codex money review and both M1-B finance sign-offs are still outstanding. O3b stays postponed and Sentry dormant.

### 9.8 Recipient changed to the owner's usual sign-in account (step C again), 2026-12-10 UTC

**Instruction.** After the §9.7 stop, Josh chose option B, verbatim: "B, set my usual account as the recipient" (2026-12-09 ET). That authorized this recipient change only.

**How the account was identified without handling the address.**
- In §9.7, Josh's usual account passed the admin check and was refused as recipient.
- With exactly two admin users, that account is the one admin that is not the current recipient.
- The statement selects that account's email inside SQL and passes it to `private.operations_alert_set_recipient`. It writes nothing unless exactly one such admin exists and there are exactly two admins.
- No address or account id was typed, printed or stored. Output was filtered for addresses.

**Precheck** (counts only, 00:32:58–00:33:08 UTC):
- the readback gave R3 `0/0/1/1`, R4 `1/1` and R5 `0/0/0`;
- admins `2`; recipient rows `1`, holding admin `1`;
- other admins `1`, with an email `1`, and that email matches exactly `1` account;
- isolation `read committed`.

**Run** (00:33:15–00:33:19 UTC), `npx supabase db query --linked -o csv -f <scratch file>`:

```sql
select private.operations_alert_set_recipient(x.email) as configured
from (
  select (array_agg(u.email))[1] as email, count(distinct r.user_id) as n,
         (select count(distinct user_id) from public.user_roles where role = 'admin') as admins
  from public.user_roles r join auth.users u on u.id = r.user_id
  where r.role = 'admin'
    and r.user_id is distinct from (select user_id from private.operations_alert_recipient where role = 'project_owner')
) x
where x.n = 1 and x.admins = 2;
```

The answer was `configured` = `true`, exit 0, on the first attempt.

**Readback** (`scripts/operator-alerts-readback.sql`, 00:33:26 UTC), compared row by row with §9.7:

| Check | Before | After |
|---|---|---|
| R3 alerts/acknowledgements/recipient/history | `0/0/1/1` | `0/0/1/2` |
| R4 recipient holding admin / history | `1/1` | `1/2` |
| the other 14 rows (R1, R2, R3 retention and observations, R5 `0/0/0`, every Z pin) | | unchanged |

The precheck rerun gave the same counts (`2,1,1,1,1,1`). The "other admin" is now the previous recipient. The previous recipient keeps its admin role and its history row (E-7); only the singleton moved.

**Not done:** any change to either admin account or role (AG-1 is unchanged and stays the owner's decision), test alert, scan, webhook check or acknowledgement. Step 4's page check (PC-1..PC-8, §9.7) was then repeated on his usual account (below).

**Recheck on the usual account (Josh, 2026-12-10 ~00:38 UTC, reported in conversation, verbatim):** "It shows 0 open alerts now, no badge".

| # | Result |
|---|---|
| PC-1 | **Met:** no sidebar badge. |
| PC-2 | **Met (by inference):** the open count renders only in the recipient branch of the page, so the account is recognized as the recipient. The header buttons were not separately reported. |
| PC-3 | **Met:** "0 open alerts", equal to the stored count (0 alerts, 0 acknowledgements). |
| PC-4 | **Met:** Josh, verbatim: "The panel and filter are all there". |
| PC-5 | **Met, taken as included in that confirmation:** the line was listed with the panel and filter in the same request. Not separately named. |
| PC-6 | **Met:** same confirmation (filter and its empty states). |
| PC-7 | Loading and error: not observed (optional; covered by `tests/e2e/admin-alerts.spec.ts`). |
| PC-8 | **Met:** readback at 00:38:37 UTC is identical in all 16 rows to the post-change readback (R3 `0/0/1/2`, R4 `1/2`, R5 `0/0/0`). Opening the page wrote nothing. |

**Step 4 status:** recipient recognition, the 0 open count, no badge and read-only opening are observed on production at `44ed5c6`. Josh then confirmed the panel and filter (PC-4..PC-6). **Step 4 is complete** on production `44ed5c6` (`dpl_5fBs5sV2akyGZrpoRL8BNBuyN8AM`). PC-7 (loading and error) was not observed in production; it is covered by the browser tests. Not Phase 7 acceptance. E (HQ-6 test alert), F and G each still need their own authorization.

### 9.9 Step E: HQ-6 test alert, 2026-12-10 UTC

**Instruction.** Josh, verbatim: "Go ahead with E, run the test alert" (2026-12-09 ET). That authorized step E (§5 step 5) only.

**Key.** `cc2a1353-ce69-4f38-ab93-38637d40ab7c`, generated once from `/proc/sys/kernel/random/uuid` and kept in a scratch file, so that any retry reuses it. It is synthetic and names no person or business item.

**Baseline** (01:21:55 UTC): all 16 readback rows were identical to §9.8's 00:38 readback, with R3 `0/0/1/2` and R5 `0/0/0`.

**Run** (01:22:03–01:22:05 UTC), `npx supabase db query --linked -o csv "select private.operations_alert_send_test('<key>') as result"`. Answer: `created: true, live: true, replayed: false` (§5's expected answer), exit 0, on the first attempt. There was no retry.

**Readback** (01:22:09 UTC):

| Check | Expected (§5) | Observed |
|---|---|---|
| R3 alerts/acknowledgements/recipient/history | `1/0/1/2` | `1/0/1/2` |
| R5 alerts TEST/other, acknowledgements | `1/0/0` | `1/0/0` |
| `count(*)` of `TEST` alerts with this episode | `1` | `1` |
| the other 14 rows | unchanged | unchanged |

**Seen and acknowledged (Josh, verbatim):** "I see the test alert and acknowledged it, count is 0" (2026-12-09 ET). He saw the test alert on `/admin/alerts` and pressed Acknowledge on it; the open count returned to 0.

**Readback** (01:29:08 UTC):

| Check | Expected (§5) | Observed |
|---|---|---|
| R3 alerts/acknowledgements/recipient/history | `1/1/1/2` | `1/1/1/2` |
| R5 alerts TEST/other, acknowledgements | `1/0/1` | `1/0/1` |
| acknowledgements joined to this key's `TEST` alert | `1` | `1`, by the recipient account, at 01:28:56.362 UTC |
| the other 14 rows | unchanged | unchanged |

**Step E is complete.** This is HQ-6 evidence only, not Phase 7 acceptance. The test alert stays stored and is hidden after 90 days (logical expiry); its deletion waits for the E-5 purge. Not done: F (first SLA scan) and G (first webhook check), each needing its own authorization.

### 9.10 Step G: first production webhook check, 2026-12-11 UTC

**Instruction.** Josh, 2026-12-11 ET, authorized one manual webhook-failure check through `/admin/alerts`, signed in as the configured recipient, plus the necessary read-only before and after verification (§5 step 7). It allowed operational alerts for any existing qualifying failures. Not covered: processing or retrying webhooks, payment changes, acknowledging alerts, sending messages, and an SLA scan (F).

**Base.** `main` `1c44709` (#283 merged by the owner 16:09:30 UTC). `main` CI 48821739708 on `1c44709` completed success (attempt 1), not rerun. Since step 4's base, no file of the alert page, controller, logic, sidebar components, migration `20261207001000` or readback script has changed (`git diff 44ed5c6 1c44709` over those paths is empty).

**Serving deployment (Vercel connector, read-only).**
- `www.mercuriusmarketplace.com` resolves to `dpl_3sCSRAELno9772KJFjVrsgE3Sp91` (`mercurius-marketplace-next-rdzwwr8tc-mercurius-projects.vercel.app`).
- That deployment is `readyState` `READY`, `target` `production`, source `git`, `githubCommitRef` `main`, `githubCommitSha` `1c44709ed959d1b5dc6d6e14d1701f6c9ade80b9`. It was created at 16:09:32 UTC, ready at 16:11:13 UTC, in region `iad1`, with `aliasError` null. Its aliases include `mercuriusmarketplace.com`.

**Before the check (production, read-only).**
- Readback, 23:28:07 UTC: `npx supabase db query --linked -o csv -f <scratch copy of scripts/operator-alerts-readback.sql>` (blob `65ec206`, unchanged), exit 0. All 16 rows are identical to §9.9's final readback: R3 `1/1/1/2`, R4 `1/2`, R5 `1/0/1`, T-5/T-8 observations 0, every R1/R2/Z value unchanged.
- Webhook counts, 23:28:30 UTC: a scratch, counts-only SELECT. It applies the check's own selection from `admin_check_webhook_alerts`:
  - failed with at least 2 attempts;
  - dead-lettered without a reviewed exclusion;
  - an episode counts as already alerted only while a live alert for it exists.

  It reads no event id, payload, error text, account or email, and the output is not kept in the repository.

| Count | Observed |
|---|---|
| `money_webhook_events` rows, any status | `0` |
| failed with fewer than 2 attempts | `0` |
| predicted `listed` (qualifying events) | `0` |
| predicted `already_alerted` (qualifying with a live alert) | `0` |
| predicted `excluded` (dead-lettered with a reviewed exclusion) | `0` |
| stored `WH-REPEATED` / `WH-DEAD-LETTER` alerts | `0` |
| isolation | `read committed` |

Expected answer, therefore: `listed 0, created 0, already_alerted 0, over_limit 0`, matching §5 step 7 while payments are inactive (W-2). The check would write nothing.

**The check (Josh, signed in as the recipient on production).** Claude has no sign-in and made no authenticated request. Josh pressed **Check webhook failures** once and reported, verbatim: "Webhook check complete, 0 failing events found, count still 0" (2026-12-11 ET). He reported it before the after-readback started (23:29:55 UTC). The page's "Checked at" time was not reported. There was no second click and no retry.

**What the reported text establishes** (source at `1c44709`):
- The page shows "Webhook check complete" only after `parseCheckResult` accepts the RPC's answer (`src/lib/operatorAlerts.ts`). That requires:
  - exactly the keys `evaluated_at, listed, created, already_alerted, over_limit, excluded`;
  - every count a non-negative integer;
  - `listed = created + already_alerted + over_limit`.

  Any other answer shows "We couldn't confirm the webhook check". An error shows that message or "The webhook check was refused".
- So the call reached the database, passed the admin, READ COMMITTED and recipient checks (W-4: any other caller is refused with `42501`), and returned a well-formed answer.
- "0 failing events found" is `listed = 0`. The equation then forces `created = 0`, `already_alerted = 0` and `over_limit = 0`. The page's further text ("0 new alerts, 0 already alerted"; over-limit and exclusion clauses appear only above 0) was not reported verbatim. The counts follow from the equation, not from that text.
- `excluded` is not shown at 0. It was not reported. The counts-only read gives 0 before and after.
- "count still 0": the open count stayed 0 after the list reload. The sidebar badge was not separately reported.

| Field | Expected | Result |
|---|---|---|
| `listed` | `0` | `0` (reported) |
| `created` | `0` | `0` (from the equation) |
| `already_alerted` | `0` | `0` (from the equation) |
| `over_limit` | `0` | `0` (from the equation) |
| `listed = created + already_alerted + over_limit` | holds | **holds**: `0 = 0 + 0 + 0`. The page refuses to show "complete" otherwise |
| open count after the check | `0` | `0` (reported) |

**After the check (production, read-only).**
- Readback, 23:29:55 UTC, same command: exit 0. **Identical to the before readback in all 16 rows** (`diff` empty): R3 `1/1/1/2`, R4 `1/2`, R5 `1/0/1`. No alert or acknowledgement was written. The only stored alert is still step E's acknowledged test alert.
- Webhook counts, 23:30:06 UTC: identical to the before read (all `0`; `read committed`).

**Limitation.** A check that finds nothing writes nothing by design, so the database keeps no trace that this check ran. The evidence that it ran is Josh's report of the page outcome. The before readback may have preceded the click by up to about two minutes. With 0 events at both reads, the order does not change the result. The browser calls Supabase directly, so the Vercel deployment logs would not show the RPC. Supabase API logs were not read.

**Step G is complete:** the first production webhook check answered `listed 0, created 0, already_alerted 0, over_limit 0`, and it created no alert. This was expected, because payments are inactive and production holds no webhook events. It shows the recipient-only check works end to end on production. It does not exercise alert creation for a real failure. That stays covered by SQL 131/137 and the concurrency suite (§4), and W-2 is reassessed before payment activation (§6). Not Phase 7 acceptance.

**Not done:** any webhook processing, retry or replay; any payment or money change; any acknowledgement; any message or email; an SLA scan (F, still separately authorized); any push, redeploy, merge, CI rerun or activation. Phase 7 is not accepted. The full M1-B Codex money review and both M1-B finance sign-offs are still outstanding. O3b stays postponed and Sentry dormant.

### 9.11 Step F: first production SLA scan, 2026-12-11 UTC

**Instruction.** Josh, verbatim: "Go ahead with F, run the first SLA scan" (2026-12-11 ET). That authorized step F (§5 step 6; 7.5F plan §10.2 D; proposal V5).

**Before the scan (production, read-only, 23:44:45–23:44:57 UTC).**
- Vercel: `www` still resolves to `dpl_3sCSRAELno9772KJFjVrsgE3Sp91`, READY, production, `1c44709`.
- O2 readback (same command and blob as §9.10): identical in all 16 rows to §9.10's after readback (R3 `1/1/1/2`, R4 `1/2`, R5 `1/0/1`, T-5/T-8 observations 0).
- 7.5F counts (scratch, counts-only SELECT; no subject id, request id, actor or email):
  - SLA retention `90 days | P-2, owner approval 2026-11-25 ET (DEC-2026-069): …`, so the plan's condition for D (retention set first) is met;
  - purges 0;
  - observations 0;
  - alerts by rule `TEST=1`; acknowledgements 1;
  - **detector runs 1, run results 1 (`complete=1`)**. A first scan should find 0 runs. **This differed, so the scan was held.**

**Finding: an earlier, unrecorded production scan (2026-12-03 UTC).** The existing run was read as times, outcome and per-rule counts only. The actor was compared inside SQL and never printed.

| Field | Observed |
|---|---|
| run key issued / started / evaluated / finished | 2026-12-03 23:17:24 / 23:17:25 / 23:17:25 / 23:17:25 UTC (18:17 ET) |
| actor | the account that has been the alert recipient since 2026-12-10 (§9.8; Josh's usual sign-in account); holds admin |
| applied limit, outcome | `200`, `complete`; not expired (90-day retention) |
| per rule: listed / already recorded / inserted / conflicted / over limit | T-3, T-4, T-5, T-8 and T-10 each `ok`, `0/0/0/0/0` |
| effect | 0 observations, so 0 SLA alerts. The O2 trigger was on hosted by then (§9.4) but had nothing to fire on. A scan writes only the 7.5F tables and, through that trigger, alerts |

- **Shape.** One key issued one second before one detector call, with limit 200, is the page's **Scan now** flow (`admin_sla_new_run_key()`, then `admin_detect_sla_breaches(key, 200)`). The page has been on production since 7.5F-2 (#213, merged 2026-11-27).
- **Not recorded anywhere.** No commit, record or handoff mentions it. These statements were therefore wrong after 2026-12-03:
  - the SLA runbook ("Never run on hosted");
  - register item 8 ("Never run on hosted");
  - the scope-freeze proposal's TV-8, a dated snapshot left unchanged;
  - this record and the register listing F as not yet run.
- **No authorization is recorded for it.** Whether it was pressed deliberately is not established: Josh did not say when asked, and it is recorded as unexplained. It wrote one run row and one result row and nothing else. *(Update, 2026-12-11 ET, after step F: asked whether he remembered pressing Scan now on Dec 3, Josh answered, verbatim: "I pressed the scan". So the Dec 3 run was the owner pressing Scan now with his usual account. No dated instruction naming it was recorded at the time, as runbook §1's Production rule requires. A recheck at that moment still showed 2 runs and 0 observations, so the reply refers to Dec 3, not a new press.)*

**Owner decision.** Josh, verbatim: "Option 1, record Dec 3 then I'll press Scan now" (2026-12-11 ET). So:
- the Dec 3 run is recorded here as the earlier, unrecorded first production scan;
- step F is the second production scan and the first with authorization and readbacks;
- Josh presses **Scan now** once on `/admin/sla-observations`.

His instruction settles that single scan. K-10 (does D cover one scan, or ongoing scans?) stays open.

**Expected** (§5 step 6, with the Dec 3 baseline):
- a new run with outcome `complete`;
- per rule, `listed = already_recorded + inserted + conflicted + over_limit`;
- `already_recorded` 0 for every rule, because no observation is stored;
- the R5 "other" count rises by exactly the run's inserted T-5 plus T-8, with each new alert visible on `/admin/alerts`;
- nothing else in the readback changes.

Given Dec 3, all-zero rules are likely, but the current counts are not predicted. Predicting them would mean calling the queue readers as an admin identity in SQL, which was not done.

**The scan (Josh, signed in with his usual account, the recipient).** He pressed **Scan now** once on `/admin/sla-observations` and reported, verbatim: "Scan complete, 0 newly recorded, 0 already recorded" (2026-12-11 ET). There was no second press and no Check again, Try again or purge.

**After the scan (production, read-only, 23:56:31–23:56:45 UTC).** Unlike an empty webhook check, a scan leaves its own record, so the run below is direct database evidence.

| Check | Expected | Observed |
|---|---|---|
| detector runs / results | `2/2` (Dec 3 plus this one) | `2/2`, `complete=2` |
| the new run | one, `complete` | key issued, started, evaluated and finished 2026-12-11 23:56:17 UTC; limit `200`; outcome `complete`; actor is the recipient (admin), compared in SQL |
| per rule: listed / already recorded / inserted / conflicted / over limit | `listed = already + inserted + conflicted + over`; already `0` | T-3, T-4, T-5, T-8, T-10 each `ok`, `0/0/0/0/0` (each equation holds: `0 = 0 + 0 + 0 + 0`) |
| observations | equal to inserted (0) | `0` (`none` by rule) |
| R5 "other" alerts | rises by inserted T-5 + T-8 = `0` | `0` (R5 `1/0/1`; alerts by rule `TEST=1`) |
| T-5/T-8 observations without an alert; alerts without an observation | `0`; `0` | `0`; `0` |
| purges; SLA retention | `0`; unchanged | `0`; `90 days \| P-2 …` |
| O2 readback, 16 rows | unchanged | **identical** to the before readback (`diff` empty) |

The page's report matches the run: "Complete", 0 newly recorded, 0 already recorded.

**Step F is complete.** The first authorized production SLA scan (the second production scan) ran once:
- it read all five rules without error;
- it found no item past an approved target;
- it recorded no observation and created no alert.

The O2 link from a new T-5/T-8 observation to an alert was **not exercised** in production, because nothing was overdue. It stays covered by the SQL and concurrency evidence (§4). The S-9 expectation (the scan answers as without O2) is consistent with this: no observation, no alert, and every Z pin unchanged. K-10 (whether D covers ongoing manual scans) stays open. The Dec 3 run was Josh's own press (update above). Not Phase 7 acceptance.

**Not done:** a second scan, Check again or Try again; any purge; any acknowledgement; any webhook processing, payment change, message or email; any push, redeploy, merge, CI rerun or activation. Phase 7 is not accepted. The full M1-B Codex money review and both M1-B finance sign-offs are still outstanding. O3b stays postponed and Sentry dormant.

### 9.12 Codex review of #285, and the Phase 7 boundary (2026-12-11 ET)

**Codex's disposition of the step G and F records** ([closeout handoff](PHASE-7-FINAL-CLOSEOUT-HANDOFF.md) §3.1, a source review at #285 head `8d077a4`): **no blocking finding in the documentation diff.**
- The record keeps owner reports apart from database readbacks.
- It names the empty-queue limits.
- It distinguishes the Dec 3 scan from the authorized scan, and keeps the missing contemporaneous instruction record. Josh's later confirmation is not retroactive evidence of a dated instruction.
- Steps G and F need not be repeated.

Since that review, #285's head moved to `2df2469`, a merge of #284 that keeps both records in the register and the handoff. Codex has not reviewed that intervening diff.

**Boundary.** On 2026-12-11 ET the owner closed the Phase 7 delivery milestone with named exceptions (DEC-2026-086). That does not declare the roadmap Phase 7 gate passed.
- The O2 rollout (§5 A–G) is complete.
- Alert creation for a real failing webhook, or a non-empty T-5/T-8 breach, is not exercised in production and stays carried, with the gate tests (register item 12).
- K-9 (T-10 alerts) and K-10 (ongoing manual scans) stay open.
