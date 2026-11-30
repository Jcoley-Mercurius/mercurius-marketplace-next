# Phase 7 O2 — operator alerts: implementation record (TRACE-162)

**Status:** **IMPLEMENTED LOCALLY, FOR CODEX REVIEW.** Not merged, not pushed to hosted, not deployed, not configured. Not Phase 7 acceptance.
**Date:** 2026-11-29 (America/New_York).
**Base:** stacked on PR #227's head `28f85d1` (O2 design, revision 2), because #227 is still open. `main` `441edcc` (#225 merge) re-fetched before work; #227 open and mergeable at `28f85d1`, unchanged. Branch `claude/phase7-o2-alerts-impl`; the PR targets `claude/phase7-o2-alerts-design` and is retargeted to `main` after #227 merges (§7).
**Design:** [O2 design](PHASE-7-OPERATOR-ALERTS-O2-DESIGN.md), revision 2. **Owner decisions:** [DEC-2026-071](DECISION-LOG.md) (FD-A, FD-B, FD-G), [DEC-2026-072](DECISION-LOG.md) (AR-1 E-1..E-7, W-1..W-5), both verbatim in [OWNER-APPROVALS](OWNER-APPROVALS.md).

**Not done:** hosted query, dry run or push; recipient configuration; test alert; merge; deployment; production scan, check or purge; scheduler; email; booking or payment change. The alert purge (E-5) is not built.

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
| CX-1 | Serialize alert producers per episode, then recheck live rows and compute generation. Test overlapping checks after expiry, including commit and rollback | `operations_alert_produce` takes `pg_advisory_xact_lock` on the episode key, then reads `max(generation)` and liveness in a new statement (READ COMMITTED sees every commit made while it waited), then inserts. Both producers go through it; the check and acknowledgement refuse any isolation other than READ COMMITTED | concurrency: fresh and expired episodes, holder commits and rolls back (4 rounds); SQL 137 D |
| CX-2 | Role locks must block deletion and changing admin to another role | the caller's admin-role row is locked `FOR SHARE` (design said `FOR KEY SHARE`; §3 I-2) | concurrency: role delete and role change, both orders |
| CX-3 | Recipient configuration history must use the actual serialized change time | `operations_alert_set_recipient` takes a transaction lock for every change, then `FOR UPDATE` on the singleton (which waits for acknowledgements and checks holding it in share mode), and only then reads `clock_timestamp()`; the singleton and the history row carry that one time | concurrency: two changes (the waiting one's time is after the first commit) and acknowledgement-first (the change's time follows the acknowledgement); SQL 137 K-R |
| CX-4 | Lock-wait concurrency tests need bounded deadlines and reliable cleanup | every forced wait is observed in `pg_stat_activity` with a 15 s deadline; sessions run with `lock_timeout` and `statement_timeout`; each statement's answer has a 30 s deadline; a 10-minute watchdog; `finally` terminates sessions still in a statement, rolls back the rest, restores the admin role and puts the recipient back as it was (or removes it) | script header; cleanup verified after each run (§4.3) |
| CX-5 | Preserve the limits on SLA re-alerting and distinguish logical expiry from physical deletion throughout the record and UI | the trigger fires only on inserted observations (no re-alert from expiry alone, SQL 137 S-8a); page text and list fields say "hidden, not deleted", "Shown until … (then hidden, not deleted)", and state that an SLA alert alerts again only after its observation is purged and re-observed | SQL 137 S-8a/b/c, R-4; unit wording test; browser list test |

---

## 2. What was built

| File | Change |
|---|---|
| `supabase/migrations/20261207001000_phase7_operator_alerts.sql` | new: 5 tables (RLS on, no policies, no client privilege), guard on 3, 1 trigger on `private.operations_sla_observations`, 8 private and 4 public functions |
| `supabase/tests/137_operator_alerts.sql` | new: groups C, A, A-N, S, W, W-S, K, K-R, N, R, D, T, Z |
| `scripts/operator-alerts-concurrency.mjs` | new: 19 multi-session cases; CI step in `backend` after the SLA scripts |
| `supabase/tests/131_sla_breach_observations.sql` | one predicate: its scan Z hash also excludes `operations_alert%` (§3 D-1) |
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
| I-2 | The role row is locked `FOR SHARE`, not `FOR KEY SHARE` | CX-2. `FOR SHARE` blocks every `UPDATE` and `DELETE` of the row regardless of which unique indexes exist. Mutation M13 shows `FOR KEY SHARE` is equivalent today, because `(user_id, role)` is a unique key, so a role change is a key update; `FOR SHARE` keeps that true if the index changes |
| I-3 | Setting the account that already holds the role writes nothing and returns `true` | a retry of the owner step after an unknown outcome changes nothing; history records changes only |
| I-4 | The check's response has no `already_alerted_expired` key; `created` includes re-alerts | under E-4 (a) the design's `already_alerted_expired` is always 0 |
| I-5 | The producer returns `created`, `realerted` or `already_alerted`; the `on conflict … do nothing` stays as defence in depth | mutations M4 and M5 show that the unique key alone already prevents duplicate generations in every tested order; the lock is what CX-1 asks for, and makes the recheck exact |
| I-6 | List items carry `generation` and `expires_at` (created + retention, null when undecided) | the page shows "Alerted again … (alert N)" and "Shown until … (then hidden, not deleted)" (CX-5) |
| I-7 | `subject_kind` is returned only for SLA alerts; a webhook alert's event type is only inside `at_check` | one place for at-check values (W-3) |
| I-8 | The client parser refuses unknown rules, missing or extra keys, and a non-recipient status with any third key | content the page was not reviewed to show is never rendered. A database field added later needs a client release first |
| I-9 | A webhook `event_id` longer than 255 characters would make the check fail (`23514`, nothing written) | `subject_ref` is bounded; Stripe event ids are about 30 characters. Not observed; reported |
| I-10 | The sidebar reads the status on mount, on navigation and after an acknowledgement or check (a window event); no polling | R-7; the fixture server answers it as a non-recipient by default |
| I-11 | The SLA page sentence "Nothing here sends an alert or notifies anyone." is replaced by "Scans send no email or message to anyone. T-5 and T-8 observations also create alerts for the project owner." with a link | the old sentence became false with FD-G |
| D-1 | **Deviation from the design: SQL 131 is changed.** The design (§6) said SQL 131 runs unmodified. Run unmodified on the migrated schema it fails exactly one assertion, test 24 "Z: a scan changes no business table" (174/175), because its hash covers every table except `operations_sla_%` and a scan now writes alerts. The predicate also excludes `operations_alert%`, with a comment. SQL 132 and both SLA concurrency scripts run unmodified | SQL 137 S-9 (identical detector answer and observations with the trigger off and on) and N (a scan changes only the 7.5F ledger and the alert table) carry the assertion 131 can no longer make |
| D-2 | SQL 137 hides other scripts' committed T-5/T-8 queue items inside its own transaction (replica-mode update, rolled back) | the 7.5F detector script commits a 5,008-item T-5 queue; the detector's 200-item cap would otherwise skip the staged items on a local rerun. CI runs the SQL suite before the scripts |
| D-3 | The 7.5F detector script now also leaves committed T-5 alerts (it already left committed observations) | alerts are append-only; affects only local reruns. No 7.5F script was changed |

---

## 4. Evidence

All runs local, on the synthetic `phase5-isolated` stack and the synthetic browser fixture. No hosted service was contacted. Logs kept in the git-ignored `.phase5-local/o2/`.

### 4.1 Database

| Check | Result |
|---|---|
| Clean replay (`prepare-phase5-local.mjs`, then `phase5-db.sh reset`) | 243 migrations, latest `20261207001000`; alert and observation ledgers empty |
| Full SQL suite (`phase5-db.sh test`) on that replay | **130 files, 9,778 tests, PASS** |
| SQL 137 | 202/202, in the suite and directly. Also 202/202 directly against a ledger dirtied by the concurrency scripts (D-2) |
| SQL 131 unmodified, on the migrated schema | 174/175: only test 24 (scan Z) fails, as predicted (D-1). With the one predicate change: 175/175 |
| SQL 132 unmodified | 42/42 |
| Promotion-money fingerprint (`scripts/promotion-money-fingerprint.sql`) | `61 \| eb3f9702d45f9f22e61f6a7da17349c4`, unchanged |
| Pinned in SQL 137 Z | the fingerprint; md5 of the webhook and money functions, the four queue readers, `admin_operations_summary` (`5d98e849…`, as read back for 7.5G-2), `admin_detect_sla_breaches` (`8556973a…`), `admin_purge_sla_records`, `admin_sla_observations`, `run_lifecycle_batch`; one md5 over every trigger, policy and ACL on `public.money_*` |

### 4.2 Concurrency, in CI order on the clean replay

| Script | Result |
|---|---|
| `scripts/sla-detector-concurrency.mjs` (unchanged) | pass (K1–K4, U ×20, F, R, L, READ COMMITTED refusals) |
| `scripts/sla-replay-purge-concurrency.mjs` (unchanged) | pass (W ×10, H ×10, B ×3) |
| `scripts/operator-alerts-concurrency.mjs` (new) | **19/19 cases pass**, about 7 s; recipient restored to none afterwards. Repeated 3 times in total, all pass |

The 19 cases: same alert with different keys; same alert with one key; one key for two alerts with the holder committing and rolling back; 20 unforced key races; acknowledgement against a recipient change, both orders; acknowledgement against a role DELETE and a role change, both orders each; two recipient changes; webhook checks on fresh and expired episodes, with the holder committing and rolling back (4 rounds); SLA producer, check, acknowledgement and scan together; test-alert key in two sessions, commit and rollback.

### 4.3 Mutations

SQL (`.phase5-local/o2/mutate.py`: drop the O2 objects, apply a mutated migration, run SQL 137 and/or the script, restore). **27 of 30 caught.**

| Caught by SQL 137 | M1 WHEN includes T-3; M2 key without episode; M3 no live recheck; M6 FK to observations; M7 list recipient check removed; M8 null `open_count` to a non-recipient; M9 check not refusing a non-recipient; M10 acknowledgement not refusing; M14 key-reuse check removed (also K); M17 list reads current money status; M18 status uses its own strict expiry test; M19 acknowledgement ignores expiry; M22 acknowledgement writes a notice; M23 exclusion filter removed; M24 threshold ≥ 1; M25 check calls the finance reader; M26 `service_role` granted; M27 payload key in items; M28 trigger on `money_webhook_events`; M30 guard allows DELETE |
|---|---|
| Caught by the concurrency script | M11 recipient `FOR SHARE` removed; M12 role lock removed; M15 bare insert of the key (`23505`); M16 alert `FOR UPDATE` removed (`23505`); M29 change time read before serialization (CX-3) |
| Caught by both | M20 generation not incremented; M21 test alert without `on conflict` |
| **Not caught (equivalent)** | **M4** producer without `on conflict` and **M5** producer without the episode lock: the alert key's unique index already serializes same-generation inserts, and in every forced and unforced order tested the result is identical. The lock is kept because CX-1 asks for it and it makes the recheck exact, but **no test distinguishes it**. **M13** role lock `FOR KEY SHARE`: `(user_id, role)` is a unique key, so a role change is a key update and is blocked by it too (I-2) |

Client (`.phase5-local/o2/client-mutants.py` against `tests/unit/operator-alerts.test.ts`): **8 of 8 caught**: non-recipient status with a count accepted; one key for every alert; unknown acknowledgement reported as refused; `P0002` treated as unknown; list called for a non-recipient; key retired after an unknown outcome; extra item keys accepted; webhook snapshot not required.

### 4.4 Application

| Check | Result |
|---|---|
| Unit (`vitest run --exclude '.phase5-local/**'`) | 92 files, 1,539 passed |
| Lint (`npm run lint`), typecheck, secret scan | pass |
| Build, CI's synthetic env (`NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:55831`), `MERCURIUS_BUILD_WORKERS=1` | `EXIT=0`; `/admin/alerts` built; the `.env.local` project host appears in 0 files under `.next/server` and `.next/static` |
| `tests/e2e/admin-alerts.spec.ts` (14 tests, 320 and 1440 px, axe) | 14/14; repeated (`--repeat-each=2`) 28/28 |
| Neighbors: SLA observations, notifications, operations, sourcing, portals | 77/78, then 78/78. The one failure was `admin-sourcing` pinning the exact set of RPCs an admin page makes; the sidebar now adds `admin_operations_alert_status` (a readback). Updated on purpose, then 9/9 |
| The other 30 specs that open an admin page (399 tests) | 397/399; the 2 failures (`account-linking` 320 px light, `email-evidence-purge` confirmation) were element-not-found timeouts in a 20-minute run and passed on rerun, 33/33. Recorded as load flakes, not fixed |
| Full browser suite (1,061 tests) | **not run locally** (well over an hour on this host). CI's `application` job runs it (`test:a11y`); see the PR body |

Two browser-test errors were mine and fixed: the homeowner case expected the layout's refusal, but the server proxy sends a non-admin home first (as the SLA spec asserts); the status-error case let the sidebar take the one aborted answer.

### 4.5 CI

Exact-head CI is in the PR body.

---

## 5. Rollout (not authorized; design §7)

Each step needs its own owner authorization; none was run.
1. Codex reviews this PR. #227 (design) merges first; this PR is then retargeted to `main` (§7).
2. Hosted dry run must list exactly `20261207001000`; then the push (DEC-2026-037), before merge.
3. Read-only readback: objects and grants; the five tables (alert, acknowledgement, recipient, history empty; retention `90 days`); existing T-5/T-8 observations counted (no backfill); fingerprint `61 | eb3f9702…` and the §4 Z md5 values.
4. Recipient: `select private.operations_alert_set_recipient('<the project owner''s sign-in email>')` as the database owner, the email supplied at run time and written nowhere; readback `recipient_configured = true` only. Before the merge.
5. Merge; READY readback.
6. HQ-6: `private.operations_alert_send_test(<run-time key>)`, the same key reused after an unknown outcome; readback of exactly one `TEST` alert for it; the owner acknowledges it on `/admin/alerts`.
7. First production SLA scan (V5) and webhook check: separate authorizations.
8. Runbook alert response (#226 README §4): after merge, as a V2 follow-up.

**Release hazard:** after step 2, any hosted T-5/T-8 scan writes alerts before the page ships. None is authorized between steps 2 and 5.

---

## 6. Open items and limitations

- **E-5 purge not built.** Expired alerts are hidden but stay stored. The purge package must delete only rows the live predicate calls expired (acknowledgement first), log counts only, keep recipient history (E-7), and need its own review.
- **W-2:** detection latency is reassessed before payment activation; O2-M (an at-detection trigger inside webhook processing) stays isolated and unproposed.
- **T-10** alerts undecided (FD-G); no path built.
- **F1:** SQL 128 still pins "alert: none" for SF-6, SF-8 and SF-11 as characterization; flipping it is F1.
- **AG-1:** two hosted admins; not affected or resolved here.
- **Visible to every admin regardless:** the number of T-5/T-8 observations (P-3), hence of SLA alerts, is derivable by any admin from the SLA page (design §3.4).
- **Hosted state not examined.** No hosted query was run, so the hosted observation count (expected 0) is unverified.
- **Advisory-lock hash collisions:** two episodes with the same 64-bit lock hash are serialized together. Same-order acquisition in the check prevents a cycle; the effect is extra waiting, not a wrong result.

---

## 7. PR base

The PR targets `claude/phase7-o2-alerts-design` (PR #227), so its diff shows only this implementation. After #227 merges into `main`, the PR is retargeted to `main` and `main` merged in if needed; the exact-head CI is then re-read.
