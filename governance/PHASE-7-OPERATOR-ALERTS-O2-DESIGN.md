# Phase 7 O2 — operator alerts: implementation design (TRACE-162)

**Status:** **DESIGN, REVISION 2, FOR CODEX RE-REVIEW. DOCUMENTATION ONLY.** Nothing in this PR is built; the implementation is PR #228, stacked on this one. Approves no policy beyond the owner decisions recorded in §1 and §8.1. Not Phase 7 acceptance.
**Date:** 2026-11-29 (America/New_York).
**Base:** `main` `441edcc` (#225 merge), re-fetched before revision 2. PR #226 (V2 runbooks) was open and untouched then; it merged as `c52c92b` and `main` was merged into this branch (`c4484fc`). Branch `claude/phase7-o2-alerts-design`, PR #227.
**Revision 2:** applies Codex's review of revision 1 (`564d3ea`), as relayed by the owner on 2026-11-29 ET. R-1..R-8 are recorded as accepted subject to conditions (§8.2). Corrections C-1..C-6 are applied where marked; §8.3 maps each to its sections and tests. The six owner decisions are presented separately in §8.1, each with Codex's recommendation.
**Decision status (updated 2026-11-30 ET):** the owner answered all six on 2026-11-29 ET, each as recommended. They are recorded as [DEC-2026-072](DECISION-LOG.md), verbatim in [OWNER-APPROVALS](OWNER-APPROVALS.md) ("Phase 7 O2 alert retention and webhook terms — 2026-11-29"). §8.1 marks the chosen option for each. The branches not chosen are not built: E-2 (b) (an `acknowledged` basis), E-4 (b) (hold), E-6 (b) (tombstones), W-4 (a) and W-5 (b). Codex's technical conditions on revision 2 and the implementation's deviations from this design are recorded in the implementation record on PR #228 (§1.2, §3), not here.
**Scope:** package O2 as defined in the [scope-freeze proposal](PHASE-7-SCOPE-FREEZE-PROPOSAL.md) §7.2 ("MR-1: AO-1..AO-5 on the FD-A channel for SF-11 and the FD-G rules; FD-B outcome for CFG-015 scenarios"). No other package is changed or added.
**Authority:** owner O2 instruction 2026-11-29 ET (FD-A, FD-B, FD-G; [DEC-2026-071](DECISION-LOG.md)); proposal §4 (AO-1..AO-5, §4.3 staged-failure table); [DEC-2026-068](DECISION-LOG.md) (OD-5 limited); [DEC-2026-069](DECISION-LOG.md) (OD-1, OD-2, P-1..P-7); MTS §10 webhook step 7, §11; CFG-010 (escalation owner), CFG-011 (operational logs 90 days), CFG-015; [7.5F plan](PHASE-7-SLA-BREACH-OBSERVATION-PLAN-7-5F.md) and records [7.5F-1](PHASE-7-SLA-BREACH-OBSERVATION-7-5F-1.md), [7.5F-2](PHASE-7-SLA-BREACH-OBSERVATION-7-5F-2.md); `governance/runbooks/README.md` §4 (#226, now on `main`; still pending this package).

**What this design does not do:** no code, test, migration, hosted query or action, merge, deployment, email, external channel, scheduler, scan cadence, booking or payment change. It writes no runbook text (#226's §4 stays pending until O2 is implemented).

---

## 0. Summary

1. **A durable, private alert ledger**, not `public.notifications`. Under the current policies a notice's recipient can update or delete it, and every admin can read every notice. A durable alert addressed to one person cannot live there (§3.1, R-4).
2. **Addressed to the project-owner role and resolved to one account through a database configuration row.** That row is set by an owner-authorized hosted step that receives the email at run time. Neither an email nor a UUID appears in code, a migration or a test fixture (§3.4). Other admins are not addressed and receive no alert content or count from any function (§3.4, C-1).
3. **Recipient changes are synchronized with every recipient-only write.** Acknowledgement, the webhook check and the test alert lock the recipient row and the caller's admin-role row. An acknowledgement either commits before a recipient change or is refused after it (§3.4.1, C-2).
4. **Four producers, all at detection time, all manual:**
   - T-5 and T-8: one alert for each newly inserted SLA observation, inside the same per-rule savepoint as the observation (FD-G, R-1).
   - Repeated webhook failure and webhook dead letter, including SF-11: found by the webhook check (§3.3). Each call is a new check, not a replay of a stored result (R-3).
   - T-3, T-4 and T-10 produce no alert (FD-B covers T-3/T-4; T-10 is undecided).
5. **Webhook alerts store a snapshot taken at the check**: event type, status, attempt count and received time. The alert list never reads money tables and never shows current status (§3.3.1, C-5).
6. **Acknowledgement is its own explicit, keyed, append-only command.** Nothing records that an alert was read. One key acknowledges at most one alert. Reusing a key for a different alert is always refused, including under concurrency (§3.5, C-6, R-8).
7. **One expiry predicate for every read and every write path.** Physical deletion and deduplication after expiry or deletion are fixed as explicit AR-1 terms (§3.7, C-3).
8. **The test alert is keyed and retry-safe** (§3.8, C-4, W-5).
9. **No money-fingerprinted function, money table, trigger, grant or policy is changed.** The webhook check only reads `public.money_webhook_events` and `public.money_event_exclusions`. The at-detection alternative, a trigger on the webhook table, would run inside `money_process_payment_event`. It is isolated as **O2-M**, which is not proposed (§4).
10. **One additive migration, one SQL test file, one concurrency script and CI step, one admin page.** Exact tests in §6, rollout in §7.
11. **The six owner decisions in §8.1 are answered** (2026-11-29 ET, [DEC-2026-072](DECISION-LOG.md)): 90-day retention from creation, logical expiry on every path, re-alert after expiry, a later separately reviewed purge, no tombstones, recipient history kept; W-1 two failures, W-2 manual checks, W-3 minimal at-check metadata, W-4 recipient only, W-5 keyed database-owner test alert.

---

## 1. Owner decisions applied

Recorded verbatim in [OWNER-APPROVALS](OWNER-APPROVALS.md) ("Phase 7 O2 operator alerts — 2026-11-29") and as DEC-2026-071.

| Decision | Text (owner, 2026-11-29 ET) | Applied in this design |
|---|---|---|
| FD-A | Approve durable in-app business alerts, addressed to Josh as project owner. Do not automatically address every admin | §3.1 ledger; §3.4 single project-owner recipient; other admins neither addressed nor shown content or counts |
| FD-B | Existing aged/attention queue items are the correct alert for CFG-015 scenarios SF-1..SF-5. No additional messages | No producer for SF-1..SF-5. T-3/T-4 observations produce no alert (§6 S-4 asserts it) |
| FD-G | Scan-time alerts for newly observed T-5 completion and T-8 first-response breaches. T-3/T-4 remain covered by FD-B. T-10 alerts remain undecided | §3.2: producer on T-5/T-8 observation insert only. T-10: no alert, no placeholder |
| Scans | Preserve manual scans: no scheduler or scan cadence is approved | Every producer runs inside an operator-invoked call. No cron, worker, `service_role` grant or cadence text |
| Channel | These decisions authorize no email or external alert channel | In-app only. No Resend, HTTP or `net` call |

**Not decided by these answers:** AR-1 and W-1..W-5. They were answered separately, later the same day, as [DEC-2026-072](DECISION-LOG.md) (§8.1). Unchanged: DEC-2026-068's limit on `/admin/notifications`; NM-1 G3-03 (existing admin notices, which already address every admin in SF-6b and SF-8, stay as they are); AG-1.

---

## 2. Current state (verified on `main` `441edcc`)

| Item | Evidence |
|---|---|
| SLA detector | `public.admin_detect_sla_breaches(uuid, integer)` as replaced by [`20261204001000`](../supabase/migrations/20261204001000_phase7_sla_replay_pair_read.sql) (F208-1). Step 7 inserts into `private.operations_sla_observations` per rule inside `begin … exception when others`, `on conflict on constraint operations_sla_observations_episode_key do nothing`. A rule error is recorded by SQLSTATE in the run result, whose outcome can be `partial` |
| Observation episode key | unique `(rule_id, item_kind, subject_id, due_at)` ([`20261203001000`](../supabase/migrations/20261203001000_phase7_sla_breach_observations.sql) line 58). Expiry from `observed_at` via `private.operations_sla_cutoff()` (`now()` minus the retention row). Expired-but-unpurged episodes still count as recorded (F-3). An episode is re-recorded after purge (D-6, M-10) |
| 7.5F retention and guard | Retention singleton `private.operations_sla_retention` (null = undecided, nothing expires). The guard refuses UPDATE always and DELETE unless the transaction-local purge setting equals the current transaction id and the row is expired |
| T-5 / T-8 kinds | `('T-5','fulfillment','confirmation_overdue')`, `('T-8','support','first_reply_overdue')`, T-8 with `subject_kind` = ticket kind (P-1) |
| Webhook failure writes | `money_process_event` ([`20260923001000`](../supabase/migrations/20260923001000_money_late_reversals.sql) line 701) and `money_process_payment_event` ([`20261018005000`](../supabase/migrations/20261018005000_pricing_checkout_promotions.sql) line 541, **in the promotion-money fingerprint**). Both set `status = case when attempt_count >= 5 then 'dead_letter' else 'failed' end` in their exception handler. `attempt_count` is incremented when processing starts. Retries come from Stripe redelivery through `supabase/functions/stripe-webhook` |
| Other `dead_letter` writer | `money_exclude_event` ([`20260905007000`](../supabase/migrations/20260905007000_event_review.sql) line 20): a two-person reviewed exclusion, recorded in `public.money_event_exclusions`. Not a failure |
| Replay | `money_replay_event` resets `failed`/`dead_letter` to `received`. `attempt_count` is kept, so the next failure dead-letters again at a higher count |
| Finance reader | `money_finance_reconciliation()` lists `provider_event` exceptions but calls `money_require_finance(auth.uid())`. The owner admin may hold no money authority (OQ-1 Q-10: "0 hosted") |
| Admin role | `public.user_roles` rows, unique `(user_id, role)`; removing a role is a `DELETE` of that row; `public.has_role(uuid, app_role)` reads it |
| `public.notifications` policies | "Users can view own", "Users can mark own notifications read" (UPDATE), "Users can delete own", "Admins can view all" ([`20260427132942`](../supabase/migrations/20260427132942_eab3d799-a97e-41ee-acba-ff9e3b420183.sql) lines 20–30) |
| SQL 128 | Pins "alert: none" for SF-1..SF-11 by counting admin notices, owner-email rows, `net.http_request_queue` and `cron.job`. It does not run the detector or a webhook check. O2 changes none of its counted tables, so SQL 128 keeps passing as characterization. Flipping it to acceptance is F1 |
| SLA regression suite | SQL 131 and 132; `scripts/sla-detector-concurrency.mjs`, `scripts/sla-replay-purge-concurrency.mjs` |
| Numbering | latest migration `20261206001000`, latest SQL test `136`. Next: `20261207001000`, SQL `137` |

---

## 3. Design

### 3.1 Ledger (why not `public.notifications`) — R-4

FD-A asks for alerts that are durable, addressed to one person and acknowledged. `public.notifications` gives each of those away:
- the recipient can delete the row (not durable);
- the recipient can update it, and `is_read` is the only state (acknowledgement would be conflated with reading);
- every admin can read every row (not limited to the addressed person).

Changing those policies is P8-1 and G3-06b, outside O2. So alerts get their own tables in `private`, with RLS on, no policies, all privileges revoked, and access only through `security definer` functions with `search_path = ''`. This is the 7.5F pattern.

**`private.operations_alerts`** (append-only; guard in §3.7.3):

| Column | Type | Notes |
|---|---|---|
| `id` | `bigint` identity PK | |
| `rule_id` | `text` | check in `T-5`, `T-8`, `WH-REPEATED`, `WH-DEAD-LETTER` (+ `TEST` only if W-5 option (a)) |
| `source` | `text` | `sla_observation` \| `webhook_check` (\| `test`); check consistent with `rule_id` |
| `queue` | `text` | `fulfillment` (T-5), `support` (T-8), `finance` (webhook), `none` (TEST) |
| `item_kind` | `text` | `confirmation_overdue`, `first_reply_overdue`, `webhook_repeated_failure`, `webhook_dead_letter` (, `test_alert`) |
| `subject_ref` | `text` | T-5/T-8: the observation's `subject_id` as text; webhook: the Stripe `event_id`; TEST: `hq-6`. Length ≤ 255 |
| `subject_kind` | `text` null | T-8: ticket kind (P-1 label); webhook: `event_type` at the check; T-5 and TEST: null |
| `request_id` | `uuid` null | copied from the observation (T-5) |
| `due_at` | `timestamptz` null | SLA only, equal to the observation's `due_at` |
| `event_status` | `text` null | webhook only: the status **at the check**, `failed` for `WH-REPEATED`, `dead_letter` for `WH-DEAD-LETTER` (C-5) |
| `attempt_count` | `integer` null | webhook only: the count **at the check** |
| `event_received_at` | `timestamptz` null | webhook only: the event's `received_at`, copied at the check (C-5) |
| `episode` | `text` not null | dedupe discriminator (§3.2, §3.3, §3.8) |
| `generation` | `smallint` not null, default 1, ≥ 1 | re-alert counter for one episode; above 1 only under AR-1 term E-4 (a) (§3.7) |
| `observation_id`, `run_id` | `bigint` / `uuid` null | SLA provenance. **No foreign key**: the 7.5F purge must stay able to delete observations and runs (an FK would block it; `on delete set null` would be an UPDATE) |
| `recipient_role` | `text` not null | `project_owner` (check). The only addressing value |
| `created_at` | `timestamptz` not null | `clock_timestamp()` |
| unique | `(rule_id, item_kind, subject_ref, episode, generation)` | the alert key |

Row-shape checks tie columns to `source`: SLA rows have `due_at` and null webhook columns; webhook rows have `subject_kind`, `event_status`, `attempt_count` and `event_received_at` all non-null and null `due_at`; TEST rows have every optional column null.

Content rule: identifiers, kinds, times and counts only. Never a payload, error message, `last_error`, amount, name, email, address or free text. CFG-011 prohibits unnecessary personal data. The webhook `event_id` and `event_type` are provider identifiers, not personal data.

**`private.operations_alert_acknowledgements`** (append-only): `alert_id bigint primary key references operations_alerts(id)`, `ack_key uuid not null unique`, `actor uuid not null`, `acknowledged_at timestamptz not null` (`clock_timestamp()`, taken after the locks in §3.4.1). The primary key on `alert_id` means at most one acknowledgement per alert; the unique `ack_key` means one key belongs to at most one acknowledgement.

### 3.2 SLA producers: T-5 and T-8 (FD-G) — R-1

**Mechanism (R-1, accepted with conditions):** an `AFTER INSERT … FOR EACH ROW WHEN (new.rule_id in ('T-5','T-8'))` trigger on `private.operations_sla_observations`, function `private.operations_alert_from_sla_observation()`. It inserts one alert with `episode` = the observation's `due_at` as a fixed-format UTC string (`YYYY-MM-DD"T"HH24:MI:SS.US"Z"`) and `generation` from §3.7.4, `on conflict (rule_id, item_kind, subject_ref, episode, generation) do nothing`.

Properties:
- `admin_detect_sla_breaches` keeps its definition and md5. The F208-1 body and every Codex-reviewed step stay as reviewed.
- The alert insert runs in the same statement and the same per-rule savepoint as the observation. Either both commit or neither does.
- The trigger fires only for rows actually inserted. `on conflict do nothing` in step 7 means already-recorded episodes fire nothing.

**R-1 condition:** an unchanged hash does not prove unchanged behavior, because the trigger adds a write inside the detector's statement. §6 therefore requires behavioral regression tests (S-9, S-10, the unchanged 7.5F suite) and atomic and partial-failure tests (S-6, S-6b), not only the md5 check.

**Failure granularity is the rule, not the row.** Step 7 inserts all of one rule's observations in one statement inside one savepoint. If any alert insert for that rule fails, every observation and alert of that rule in that run rolls back, the rule is recorded with its SQLSTATE, the run outcome is `partial`, and the other rules complete. The next scan after the fault is removed records the rule's observations and their alerts together.

"Newly observed" means newly inserted into the observation ledger:

| Case | Observation | Alert |
|---|---|---|
| First scan that lists the episode | inserted | **one alert** |
| Later scan, same episode | `already_recorded` (anti-join) | none |
| Replay of a run key (`visible` or `expired`) | none (stored result returned) | none |
| Different-key contention (`skipped`) | none | none |
| Two concurrent scans | serialized by the scan try-lock; the loser is `skipped` | none from the loser |
| Alert insert fails for any row of a rule | the rule's whole insert rolls back | none for that rule; rule `error` with SQLSTATE, run `partial`; other rules complete |
| Cancellation `57014` | the whole attempt aborts | none; the existing run lookup resolves the unknown outcome |
| New `due_at` (new completion notice for T-5) | new episode | **new alert** |
| Reopened T-8 ticket (target unchanged, 7.5D R-7) | same episode | none |
| Observation purged, episode still qualifying, re-observed (M-10) | re-inserted | per §3.7.4: none while a live alert for the episode exists; otherwise as AR-1 E-4 decides |
| T-3, T-4, T-10 observations | inserted | none (FD-B, FD-G) |

**Invariant (tested):** every T-5/T-8 observation row has an alert with the same `(rule_id, item_kind, subject_ref, due_at)`, and every SLA alert came from such an observation, unless that observation has since been purged.

Recipient state does not affect this. An alert is written whether or not a recipient is configured, so a missing configuration never makes a rule fail or drops an observation. The trigger takes no recipient lock.

### 3.3 Webhook producers: repeated failure and dead letter (MTS §10 step 7, SF-11) — R-2, R-3

**`public.admin_check_webhook_alerts(p_limit integer default 200)`**: `volatile security definer`, execute for `authenticated` only. Who may call it is W-4 (§8.1); the non-recipient behavior under each option is in §3.4. It reads only `event_id`, `event_type`, `status`, `attempt_count` and `received_at` from `public.money_webhook_events`, plus the existence of a row in `public.money_event_exclusions`. It inserts alerts. It changes nothing else.

| Rule | Qualifying row at the check | `episode` | Meaning |
|---|---|---|---|
| `WH-REPEATED` | `status = 'failed'` and `attempt_count >= 2` (W-1) | `repeated` (once per event) | MTS "repeated failures" |
| `WH-DEAD-LETTER` | `status = 'dead_letter'`, **no** `money_event_exclusions` row | `attempt:<attempt_count>` | Processing gave up (SF-11). A replay that dead-letters again has a higher count, so it is a new episode and a new alert |

Further behavior:
- **Excluded events:** a dead letter produced by `money_exclude_event` is a reviewed decision, not a failure, so it raises no alert. An alert raised before an exclusion stays and is acknowledged normally.
- **Current state only:** the check sees each event's current state. An event that failed twice and then dead-lettered before any check yields only `WH-DEAD-LETTER`. SF-11 as staged in SQL 128 (five failures) therefore yields exactly one alert.
- **Bound and order:** episodes that already have an alert row, live or expired (§3.7.4), are excluded before the limit (the 7.5F F-3 rule). The rest are ordered by `received_at, event_id`, at most `p_limit` (normalized to 1..500).
- **Response (recipient only, C-1):** `{evaluated_at, listed, created, already_alerted, already_alerted_expired, over_limit, excluded}`. `already_alerted_expired` counts episodes held by an expired, unpurged alert and is non-zero only under E-4 (b). Under E-4 (a) those episodes are re-alerted and counted in `created`.
- **Each call is a new check (R-3, accepted with condition):** there is no run ledger and no stored-result replay. A repeated call re-reads current state and reports what it finds and writes then. The only write is a keyed `insert … on conflict do nothing`, so a retry after a timeout either finds the first call's alerts (`already_alerted`) or creates them, never twice. Two concurrent checks create one alert per episode, and their `created` counts sum to the rows written. The alert list is the source of truth, and the page tells the operator to reload it after an unknown outcome. The page and the runbook never describe a second call as a replay of the first.
- **Narrow read-only access (R-2, accepted):** the 7.5F D-1 direction was to call the existing reader as the invoking admin and restate none of its logic. For webhooks that reader is `money_finance_reconciliation`, which refuses an admin without money authority, possibly including the recipient. The check therefore restates a narrow condition (two statuses, a count and the exclusion anti-join) against the two tables, reads the five columns named above and nothing else, and does not call or change the finance reader.
- **Out of scope:** events stuck in `processing` or never processed in `received`. That is MTS step 8 reconciliation, under PD-1.

#### 3.3.1 Snapshot, not current state (C-5)

The alert row stores what the check saw: `subject_kind` (event type), `event_status`, `attempt_count` and `event_received_at`, plus `created_at` as the check time. These values never change (append-only).

- The alert list returns them as `at_check: {event_type, status, attempt_count, received_at, checked_at}`. It returns **no current status**.
- The list, status and acknowledgement functions **never read a money table**. Only `admin_check_webhook_alerts` does. §6 C-9 asserts that no other function body names `money_`.
- The page labels the values "At check time" and says that current state is on Finance (money authority required). An event replayed and processed after its alert still shows its at-check snapshot; acknowledging it is how the recipient records having dealt with it.
- Why not a current readback: it would put a second money-table reader into a function every recipient page load calls, and would need W-3's content rule to apply to live data. Neither is needed for AO-1..AO-5.
- Under W-3 (b), the same snapshot is stored, and the list omits the `at_check` values for webhook alerts (§8.1).

### 3.4 Addressing the project owner without an email or UUID in code — R-5, R-6

- **`private.operations_alert_recipient`**: a singleton row with `role text primary key check (role = 'project_owner')`, `user_id uuid not null`, `decision_ref text not null` (`CFG-010; DEC-2026-071 FD-A`) and `set_at`.
- **`private.operations_alert_recipient_history`**: append-only, one row per change: `user_id`, `set_at` (equal to the singleton's new `set_at`), `set_by_db_role` (`current_user`).
- **`private.operations_alert_set_recipient(p_email text) returns boolean`**: executable by the database owner only, with no grant to `anon`, `authenticated` or `service_role`. It resolves `p_email` against `auth.users` case-insensitively. It raises `22023` unless there is exactly one match, and `42501` unless that user holds `admin`. It then upserts the singleton (`insert … on conflict (role) do update`, which takes the row lock before `set_at = clock_timestamp()` is evaluated), appends history with the same `set_at` and returns `true`. **It never returns or prints the id.**
- **How it is run:** an owner-authorized hosted step (§7 step 5), `npx supabase db query --linked`, with the email supplied at run time by the owner. The email is not written into the repository, the runbook or the PR. The runbook says "the project owner's sign-in email".
- **Recipient test:** the caller is the recipient when `auth.uid() = recipient.user_id` and the caller holds `admin`.
- **Before configuration:** alerts are still written, nobody can read them, and every admin sees "No alert recipient is set" on `/admin/alerts`. The rollout sets the recipient before the release, so this state should not occur in production.
- **Changing the recipient** is the same owner-authorized step. Alerts are addressed to the role, so existing alerts move to the new recipient. The history table shows who held the role when. Acknowledgements keep their own `actor`, so evidence stays attributable.
- **AG-1** (two hosted admins) does not block this design and is not resolved by it.
- **Tested:** no function body created by the migration contains `@` or a UUID literal.

**What a non-recipient receives, by function (C-1, R-6):**

| Function | Recipient | Other admin | Non-admin |
|---|---|---|---|
| `admin_operations_alert_status()` | `{recipient_configured, is_recipient: true, open_count}` | `{recipient_configured, is_recipient: false}` only. No count key at all | `42501` |
| `admin_operations_alerts(...)` | items | `42501`, nothing returned | `42501` |
| `admin_acknowledge_operations_alert(...)` | result | `42501`, nothing written | `42501` |
| `admin_check_webhook_alerts(...)` under W-4 (b) recipient only (Codex) | counts (§3.3) | `42501`, nothing read or written | `42501` |
| `admin_check_webhook_alerts(...)` under W-4 (a) any admin | counts (§3.3) | the check runs and writes; the response is `{evaluated_at, completed: true}` only. No count, no event field, no key that differs with the data | `42501` |
| Sidebar badge | open count | no badge, no number | not shown |

Revision 1 returned webhook-check counts to every admin, which contradicted R-6. That is corrected here. The page hides "Check webhook failures" from a caller who may not run it (W-4 (b)), or shows it without results (W-4 (a)).

What stays visible regardless: every admin can already list SLA observations (P-3), so the number of T-5/T-8 observations, and hence of SLA alerts, is derivable by any admin. What is withheld is alert content, acknowledgement state, the open count and webhook alert counts. This is stated, not hidden.

#### 3.4.1 Synchronizing recipient changes with recipient-only writes (C-2, R-5)

Revision 1 checked the recipient and then wrote in a later statement. Under READ COMMITTED a recipient change could commit between the two, so an acknowledgement could commit from an account that was no longer the recipient. Revision 2 closes that window with row locks.

Every **write path** whose behavior depends on the recipient (acknowledgement and the webhook check) begins with the private recipient-lock helper, which takes:
1. `select user_id from private.operations_alert_recipient where role = 'project_owner' for share`;
2. `select 1 from public.user_roles where user_id = auth.uid() and role = 'admin' for key share`;

and returns whether the caller is the recipient: a recipient row exists, its `user_id` is the caller, and the role row exists. Acknowledgement, and the webhook check under W-4 (b), refuse with `42501` when it is false. Under W-4 (a) the check proceeds and returns the count-free response.

Both locks are held until commit. Consequences under READ COMMITTED:
- **Acknowledgement first:** the recipient change's upsert waits on the `for share` lock until the acknowledgement commits. Its `set_at` is then later than the acknowledgement's `acknowledged_at`. The acknowledgement was made by the recipient of record.
- **Recipient change first:** the acknowledgement's `for share` waits, then re-reads the committed row (the new `user_id`) and refuses with `42501`, writing nothing.
- **Admin role removed concurrently:** the `DELETE` on `user_roles` waits on `for key share`, or, if it committed first, the select finds no row and the acknowledgement refuses.
- **First configuration racing an acknowledgement:** no row exists, so the acknowledgement refuses. No lock is needed.
- **Lock order** is always recipient row, then role row, then alert row (§3.5). `set_recipient` takes only the recipient row, then reads `user_roles` without a lock. No cycle is possible.

**Read paths** (status, list) take no locks. Each performs the recipient check and the read in **one SQL statement**, so both use one snapshot. The result is exactly what that snapshot's recipient could see. A read that started before a recipient change and finishes after it returns what the old recipient could see at its start. It writes nothing and does not affect acknowledgement evidence.

**Invariant (tested):** every acknowledgement's `acknowledged_at` falls within its `actor`'s tenure in the recipient history: on or after the `set_at` that made the actor recipient, and before the next `set_at`.

`private.operations_alert_set_recipient` also takes the role check for the new recipient inside its own statement. A recipient whose admin role is later removed sees nothing until it is restored. That is read-time behavior, not a history entry.

### 3.5 Acknowledgement, distinct from reading — R-8, C-6

**`public.admin_acknowledge_operations_alert(p_alert_id bigint, p_ack_key uuid)`**. Order of operations, all in one transaction:
1. Argument checks: a null key or a null alert id is `22023`.
2. Recipient locks (§3.4.1): otherwise `42501`.
3. **Key-reuse check:** if a committed acknowledgement with `ack_key = p_ack_key` exists for a different `alert_id`, raise `22023` "acknowledgement key already used for another alert". Nothing is written.
4. `select … from private.operations_alerts where id = p_alert_id for update`, filtered by the live predicate (§3.7.2). Not found means `P0002`. An expired alert and an unknown alert are the same answer. This lock serializes every acknowledgement of one alert. It does not update the row, so the guard does not fire.
5. If this alert already has an acknowledgement: the same key returns it with `replayed: true`; a different key returns it with `replayed: true, already_acknowledged: true`. Nothing is written.
6. Otherwise `insert … (alert_id, ack_key, actor, acknowledged_at) on conflict (ack_key) do nothing returning …`. A returned row means `acknowledged`. **No returned row means the key was taken by a concurrent acknowledgement of a different alert.** It cannot be this alert, because step 4's lock is held and step 5 found none. The answer is the same `22023` as step 3. Nothing is written.

| Call | Result | Rows written |
|---|---|---|
| First acknowledgement | `{alert_id, state: 'acknowledged', acknowledged_at, by_you: true, replayed: false}` | 1 acknowledgement |
| Same alert, same key (retry after unknown outcome) | the stored acknowledgement, `replayed: true` | 0 |
| Same alert, different key (second tab, concurrent) | the existing acknowledgement, `replayed: true`, `already_acknowledged: true` | 0 |
| Key already used for a different alert, committed before the call | `22023` (step 3), even if this alert is itself already acknowledged | 0 |
| Key used concurrently for two different alerts | exactly one call acknowledges its alert; the other gets `22023` (step 6); never `23505`, never `replayed` for the wrong alert | 1 in total |
| Expired or unknown alert, including the retry of an acknowledgement made before expiry | `P0002` | 0 |

**Deterministic refusal (C-6).** For two different alerts and one key, which call wins depends on commit order. The outcome shape does not: one acknowledgement is written for one alert, the loser always receives `22023`, and every later call with that key for the loser's alert also receives `22023` (step 3). A key never acknowledges an alert it was not first used on. The `on conflict (ack_key)` target means the insert waits on a concurrent uncommitted holder of the same key and then either proceeds (the holder rolled back) or does nothing (the holder committed). A primary-key conflict on `alert_id` cannot occur while step 4's lock is held, so it is not handled and would surface as a defect.

**Client key rule:** the page generates one key per alert per acknowledgement intent, keeps it for retries of that alert only and never reuses it for another alert. The unit test asserts this.

Rules:
- **Reading records nothing.** No `read_at`, `seen_at` or last-viewed column exists anywhere. The list, status and page load write no row, and §6 asserts row counts before and after.
- **Acknowledgement records** who (`actor`), when (`acknowledged_at`, database clock after the locks) and which episode (the alert row). It is not a resolution. It changes no queue item, flag, ticket, request, notice or money row. The underlying item stays in its queue until its own source resolves it. Page copy says so in one sentence.
- **No note field:** no free text, so no personal data.
- An acknowledged alert cannot be un-acknowledged.

### 3.6 Readbacks, page and queue links — R-7

| Function | Caller | Returns |
|---|---|---|
| `public.admin_operations_alert_status()` | any admin | as in §3.4. `open_count` uses the live predicate |
| `public.admin_operations_alerts(p_state text default 'open', p_before_id bigint default null, p_limit integer default 50)` | recipient | live items only, newest first, keyset by `id`. `p_state` is `open`, `acknowledged` or `all`. Each item has its acknowledgement (actor shown as "you" or "another account", from `actor = auth.uid()`) and, for webhook alerts, the `at_check` snapshot (§3.3.1) |

**Page `/admin/alerts`** (MDS admin patterns, reusing `AdminPageState` and the 7.5F-2 page's states):
- The list with an Acknowledge button per open alert, with pending, success, unknown-outcome and "no longer shown" (`P0002` on retry) states.
- "Check webhook failures", which calls §3.3 and shows its counts to the recipient (visibility per W-4, §3.4).
- Text that an alert is addressed to the project owner and that acknowledging does not resolve anything.

Placement (R-7, accepted):
- a sidebar entry "Alerts" beside "Notifications" and "SLA Observations", with the open count for the recipient only;
- the overview summary (`admin_operations_summary`) is **unchanged**, so its md5 stays as read back;
- the SLA page gets one line after a completed scan: "T-5 and T-8 observations also create alerts for the project owner," linking to Alerts. Its API is unchanged.

Queue links follow the existing `observationDestination` mapping:

| Rule | Link |
|---|---|
| T-5 | `/admin/requests?request=<request_id>` when `request_id` is a UUID, else the fulfillment queue |
| T-8 | `/admin/tickets` |
| Webhook | `/admin/finance` (money authority required there). The alert itself carries the at-check snapshot, so it can be acted on or escalated without that page |
| TEST | none |

### 3.7 Expiry, physical deletion and deduplication (AR-1, owner decision) — C-3

Revision 1 offered retention options without fixing how expiry applies to each path, what deletion does, or how keys behave after either. Revision 2 fixes the mechanism and states every term the owner must decide (§8.1 AR-1, terms E-1..E-7).

**Decided (DEC-2026-072):** E-1 (a) 90 days; E-2 (a) from creation, so the `basis` column and the `acknowledged` branch below are not built; E-3 as stated; E-4 (a) re-alert; E-5 (a) a later purge package, none in O2; E-6 (a) no tombstones, so no tombstone table; E-7 (a) recipient history kept. The (b) branches below remain as the options that were presented.

#### 3.7.1 Retention row

`private.operations_alert_retention`: a singleton shaped like `private.operations_sla_retention` (`retention interval` null or ≥ 7 days, `decision_ref text`, `basis text not null check in ('created','acknowledged')`). Basis `acknowledged` means E-2 (b): an unacknowledged alert never expires. Null `retention` means undecided: nothing expires, and every path treats every alert as live. The migration inserts the row from the AR-1 answer. It is changed only by a reviewed migration naming the owner's decision.

#### 3.7.2 One predicate for every path

`private.operations_alert_cutoff()` returns `now() - retention`, or null when undecided, as `private.operations_sla_cutoff()` does. `now()` is the transaction start, so **one call sees one cutoff**.

`private.operations_alert_live(p_created_at timestamptz, p_acknowledged_at timestamptz) returns boolean` is the only definition of "live":
- undecided retention: true;
- basis `created`: `p_created_at >= cutoff`;
- basis `acknowledged`: true while unacknowledged, otherwise `p_acknowledged_at >= cutoff`.

Every caller-facing path uses it, and no other expiry test exists anywhere:

| Path | Effect of an expired alert |
|---|---|
| `admin_operations_alerts` (every `p_state`) | not listed |
| `admin_operations_alert_status` `open_count` and the sidebar badge | not counted |
| `admin_acknowledge_operations_alert`, first call or retry | `P0002`, nothing written |
| `admin_check_webhook_alerts` | counted in `already_alerted_expired` (E-4 (b)) or re-alerted (E-4 (a)) |
| SLA trigger | per §3.7.4 |
| `operations_alert_send_test` replay | `{created: false, replayed: true, live: false}` |

§6 R-5 asserts that, for one fixture straddling the cutoff, the list count, the status `open_count` and the set of ids that can be acknowledged are the same set.

#### 3.7.3 Physical deletion

- **O2 builds no deletion.** The guard on both alert tables refuses UPDATE always and DELETE always (`55000`). There is no purge setting to honour, unlike 7.5F, because no purge exists yet.
- **A later purge package** (manual, no scheduler, E-5) must meet these requirements, which this schema does not prevent:
  - it deletes only rows the live predicate calls expired, evaluated with its own single cutoff;
  - it deletes an alert's acknowledgement and the alert in the same transaction, acknowledgement first (FK);
  - it never deletes an unexpired row, and the guard enforces that with the 7.5F transaction-id setting;
  - it records counts only;
  - it does not delete recipient history unless E-7 says so;
  - it shares no lock with acknowledgement beyond the row locks above, so an acknowledgement racing a purge either commits first (and the purge then sees an acknowledged alert, expired or not by its own predicate) or finds the alert gone (`P0002`).
- **SLA observations are purged by 7.5F independently.** No FK links them, so either can be purged first (§6 S-8).

#### 3.7.4 Deduplication after expiry and after deletion

Producers (the SLA trigger and the webhook check) decide the `generation` to insert under one rule. For the episode key `(rule_id, item_kind, subject_ref, episode)`:
- **No row exists** (never alerted, or every row physically deleted): insert generation 1, or `max + 1` if E-6 keeps tombstones (below).
- **A live row exists:** insert nothing.
- **Only expired rows exist:**
  - E-4 (a) re-alert: insert generation `max(generation) + 1`;
  - E-4 (b) hold: insert nothing, and count it as `already_alerted_expired`.

Concurrent producers computing the same generation conflict on the unique key, so one row is written. The SLA trigger is already serialized by the scan lock. Webhook checks race only on `on conflict do nothing`.

When a producer next runs, which decides when a re-alert can appear:
- **Webhook:** at the next check while the event still qualifies.
- **SLA:** only when the observation is newly inserted again. With F-3 that is after the 7.5F purge deletes the old observation and a later scan re-observes it (M-10). An expired alert therefore does not re-alert on its own; it re-alerts when its source re-detects.

**After physical deletion** (E-6): (a) the deleted key no longer exists, so the next producer run for a still-qualifying episode creates generation 1 again; or (b) the purge leaves a key-only tombstone (`rule_id, item_kind, subject_ref, episode, generation, deleted_at`), and producers treat tombstones as "only expired rows exist". Under (a) no tombstone table exists. Under (b) O2 creates the tombstone table now, empty and append-only, and the producers read it; only the later purge package writes it. That is decided now so O2's producer logic does not change later.

The previous revision's statement "If AR-1 ever deletes alerts, a re-observation after both purges would alert again" is now term E-6, not a side effect.

### 3.8 HQ-6 test alert (W-5, owner decision) — C-4

Under W-5 (a), **`private.operations_alert_send_test(p_test_key uuid) returns jsonb`**: executable by the database owner only, with no client grant.
- A null key is `22023`.
- It inserts `(rule_id 'TEST', source 'test', queue 'none', item_kind 'test_alert', subject_ref 'hq-6', episode p_test_key::text, generation 1)` with `on conflict … do nothing`.
- The first call returns `{created: true, replayed: false, live: true}`. A retry with the same key returns `{created: false, replayed: true, live: <predicate>}` and writes nothing. A different key creates a different test alert.
- It returns no recipient id and no email, and it does not require a recipient to be configured. The readback in §7 step 7 checks `recipient_configured` separately.
- **Run procedure:** the operator generates the key at run time (for example `select gen_random_uuid()` in the same session) and keeps it in the session until the readback is done. After an unknown outcome (timeout, lost connection) the operator reruns the same call with the same key and never with a new one. The readback counts `TEST` alerts with that episode: exactly 1. The key is not secret but is not written into the repository, the runbook or the PR.
- It writes only `private.operations_alerts`. It stages no failure, writes no business state and sends nothing (PD-2 respected).
- A `TEST` alert follows the same live predicate, list, acknowledgement and recipient rules as any other alert.

Under W-5 (b), the function, the `TEST` rule and the `test` source do not exist, and HQ-6 waits for a real alert.

### 3.9 No business state, no customer communication (AO-3, AO-4)

Write set, in full:
- `private.operations_alerts` (from the trigger, the webhook check and, under W-5 (a), the test function);
- `private.operations_alert_acknowledgements` (from acknowledgement);
- `private.operations_alert_recipient` and its history (from the database-owner step only);
- `private.operations_alert_retention` (from the migration only).

Nothing writes `public.notifications`, `messages`, `support_ticket_messages`, owner-email or other email ledgers, `job_events`, `money_*`, `net.http_request_queue` or `cron`. No function is granted to `service_role` or `anon`, and no Edge Function or route sends anything. The row locks in §3.4.1 lock `public.user_roles` rows without writing them. The tests assert all of this with a full-schema row-count delta (§6 N).

---

## 4. Money-fingerprint isolation

**Answer: the design touches no money-fingerprinted function.**

| Surface | O2 effect | Check |
|---|---|---|
| `scripts/promotion-money-fingerprint.sql` (61 functions, `61 \| eb3f9702d45f9f22e61f6a7da17349c4`) | none | SQL 137 Z and rollout readback: value unchanged |
| `money_process_event`, `money_process_payment_event`, `money_replay_event`, `money_exclude_event`, `money_receive_event`, `money_finance_reconciliation` | not called, not replaced | md5 of each unchanged (Z) |
| `public.money_webhook_events`, `public.money_event_exclusions` | read only, five columns and an existence test, from one definer function (R-2) | no trigger, policy, grant, column or index added (Z compares the `pg_trigger`, `pg_policy` and ACL lists before and after); no other O2 function names `money_` (C-9) |
| `stripe-webhook` Edge Function | unchanged | diff |

**O2-M (isolated, not proposed): an alert at detection inside webhook processing.** An `AFTER UPDATE OF status` trigger on `public.money_webhook_events` would alert at the moment of failure instead of at the next check. It is isolated because:
- it runs inside the exception handlers of `money_process_payment_event` (fingerprinted) and `money_process_event`;
- an error in the trigger would abort the failure-recording update, so the webhook would return 500 and Stripe would retry;
- **the fingerprint would not detect it**, because it covers function definitions, not triggers on money tables. A reviewer would have to check `pg_trigger` explicitly.

If W-2 rejects check-time latency, O2-M becomes its own package with the money review the proposal requires (§7 "money-function work isolated"). It is not part of this design.

---

## 5. Migration (implementation PR)

One additive migration, `supabase/migrations/20261207001000_phase7_operator_alerts.sql`:
- the five tables in §3.1, §3.4 and §3.7.1 (six with the tombstone table under E-6 (b)), RLS on, no policies, privileges revoked from `public`, `anon`, `authenticated` and `service_role`; the retention row inserted from AR-1;
- the guard trigger on the alert and acknowledgement tables (UPDATE and DELETE refused) and on the history table (UPDATE and DELETE refused);
- the SLA trigger on `private.operations_sla_observations`. This adds an object to an existing 7.5F table and alters nothing existing;
- `private` helpers: `operations_alert_from_sla_observation()`, `operations_alert_set_recipient(text)`, `operations_alert_cutoff()`, `operations_alert_live(timestamptz, timestamptz)`, the generation helper, the recipient-lock helper (and `operations_alert_send_test(uuid)` under W-5 (a));
- the public functions `admin_operations_alert_status`, `admin_operations_alerts`, `admin_acknowledge_operations_alert` and `admin_check_webhook_alerts`, executing for `authenticated` only.

There are no `alter`, `drop` or `create or replace` statements on existing functions (R-1). It introduces no data backfill (P-5 spirit: no alert for episodes observed before release).

**Backfill note:** observations that exist on hosted when the migration is pushed get no alert. Hosted has had no production scan (V5 not run), so the set is expected to be empty. The readback in §7 step 4 counts it.

---

## 6. Acceptance tests (implementation PR)

**SQL 137 `supabase/tests/137_operator_alerts.sql`** (one rolled-back transaction; synthetic accounts and events only):

| Group | Assertions |
|---|---|
| **C** contract | C-1..C-8: tables exist with RLS on, no policies and no grants. Each function: `security definer`, `search_path = ''`, volatility, owner, execute for `authenticated` only (public) or for no client role (private), no overload. The trigger exists only on `operations_sla_observations` with the T-5/T-8 `WHEN`. UPDATE and DELETE on alerts, acknowledgements and history refused `55000`. Row-shape checks refuse an SLA row with webhook columns, a webhook row missing any snapshot column, and a TEST row with any optional column. C-9: no function body other than `admin_check_webhook_alerts` contains `money_` |
| **A** addressing | Unset recipient: status `recipient_configured = false`; list and acknowledgement refused for every admin; alerts still written. Set by email as DB owner: `true`, no id returned; zero matches and two matches `22023`; non-admin match `42501`; nothing written on refusal. After setting: recipient lists; homeowner and vendor `42501`; recipient without admin role sees nothing. Recipient change: history has 2 rows with `set_at` equal to the singleton's; old alerts visible to the new recipient; old acknowledgement keeps its actor. No function body contains `@` or a UUID literal |
| **A-N** non-recipient (C-1) | Second admin: status returns exactly the keys `recipient_configured` and `is_recipient` (no `open_count` key, checked with `jsonb_object_keys`); list and acknowledgement `42501`, nothing written. Webhook check under the implemented W-4 answer: (b) `42501` and zero alerts written, for a fixture whose check would otherwise create one; or (a) the response's key set is exactly `evaluated_at, completed`, and apart from `evaluated_at` it is identical for a fixture with 0 and with 3 qualifying events |
| **S** SLA | S-1: a T-5 scan creates exactly one alert per inserted T-5 observation, with equal key and provenance. S-2: the same for T-8, `subject_kind` = ticket kind, including a dispute ticket (P-1). S-3: a second scan and a replay (`visible`, `expired`) create none. S-4: T-3, T-4 and T-10 observations create none (FD-B, FD-G). S-5: new T-5 `due_at` creates a new alert; reopened T-8 creates none. S-6 (atomic): a fault forced on the second of three T-5 subjects (a `not valid` check constraint added inside the test transaction) leaves zero T-5 observations and zero T-5 alerts from that run, T-5 recorded as `error` `23514`, the run `partial`, and T-8 complete with its alerts. S-6b (recovery): after the fault is dropped, the next scan records all three T-5 observations and three alerts. S-7: invariant observation ⇔ alert for T-5/T-8. S-8: after expiry and the 7.5F purge of the observation, the purge succeeds (no FK) and re-observation follows §3.7.4 under the implemented E-4 answer. S-9 (behavioral regression): the same fixture scanned in a savepoint with the trigger disabled and again with it enabled gives identical detector JSON (run ids and times normalized) and identical observation rows; only the alert table differs. S-10: the detector's md5 is unchanged |
| **W** webhook | Fixtures in `money_webhook_events` (synthetic `evt_o2_*`). `failed`/1 none; `failed`/2 `WH-REPEATED`; `failed`/3 no new alert; `dead_letter`/5 `WH-DEAD-LETTER`; replayed and re-dead-lettered at 6 is a new alert; excluded dead letter (with a `money_event_exclusions` row) none; `processed`, `received`, `processing` none. SF-11 driven through `money_process_event` five times as SQL 128 does, then a check: exactly one `WH-DEAD-LETTER`. A second check: `created 0`, `already_alerted` equals the first. Limit with F-3 exclusion. The recipient with **no** money authority can run it |
| **W-S** snapshot (C-5) | The alert stores `event_type`, `event_status`, `attempt_count` and `event_received_at` equal to the row at the check. After `money_replay_event` and successful processing, the list still returns the at-check snapshot, returns no current-status key, and the money row's later state is not reflected anywhere in the alert or list |
| **K** acknowledgement | First acknowledgement writes one row (actor, time). Same key `replayed`; different key `already_acknowledged`, no second row; key used on alert A then presented for alert B `22023`, also when B is already acknowledged by another key; unknown alert `P0002`; non-recipient `42501`. List, status and page-load calls repeated 3× write no row (counts of the alert tables unchanged) |
| **K-R** recipient tenure (C-2) | For every acknowledgement row, `acknowledged_at` lies within the actor's tenure in history. A recipient changed and then an acknowledgement by the old recipient: `42501`, no row |
| **N** no side effects | Row counts of every table in `public` and `private`, `net.http_request_queue` and `cron.job`, before and after each producer and acknowledgement: only the alert tables (and, for scans, the 7.5F tables) change. `public.notifications` and `public.user_roles` are unchanged. No `service_role` or `anon` execute |
| **R** readback and expiry (C-3) | R-1: order, keyset pagination, `open` / `acknowledged` / `all`, `open_count`. R-2: content fields only (no payload, `last_error` or amount keys in any item). R-3: undecided retention (null row) makes every alert live on every path. R-4: under the implemented AR-1 terms, with retention shortened inside the test transaction, an alert just past the cutoff is absent from the list in every state, absent from `open_count`, `P0002` on acknowledgement and on the retry of an earlier acknowledgement, and handled by the webhook check per E-4. R-5: for one fixture straddling the cutoff, the listed ids, `open_count` and the acknowledgeable ids are the same set. R-6: basis `acknowledged` (if chosen) keeps an unacknowledged alert live past the cutoff |
| **D** deduplication (C-3) | Live alert: producers insert nothing. Expired only: E-4 (a) inserts generation 2, once, under two webhook checks; E-4 (b) inserts nothing and counts `already_alerted_expired`. Physical deletion simulated as the DB owner with the guard disabled inside the rolled-back test transaction (acknowledgement then alert): the next producer run follows E-6 |
| **T** test alert (C-4) | Under W-5 (a): no client role can execute it; null key `22023`; first call `created: true`; same key again `created: false, replayed: true`, still one row; a different key a second row; a TEST alert lists, counts and acknowledges like any alert; it writes nothing outside `operations_alerts` |
| **Z** unchanged | Promotion-money fingerprint `61 \| eb3f9702…`; md5 of the money functions in §4, the four queue readers, `admin_operations_summary`, `admin_detect_sla_breaches` and `run_lifecycle_batch`; `pg_trigger`, `pg_policy` and ACL lists on `money_*` tables equal to a list captured before the migration (fixture in the test) |

**Unchanged 7.5F regression (R-1 condition):** SQL 131 and 132, `scripts/sla-detector-concurrency.mjs` and `scripts/sla-replay-purge-concurrency.mjs` run without modification and pass on the migrated schema.

**Concurrency `scripts/operator-alerts-concurrency.mjs`** (multi-session, like `sla-detector-concurrency.mjs`), with a CI step in `backend` after the SLA step. Ordering is forced by holding one session's transaction open and polling `pg_stat_activity` until the other session's `wait_event_type = 'Lock'`, never by sleeps:
- **Same alert, different keys:** one row; both callers get the same acknowledgement; one reports `already_acknowledged` (R-8).
- **Same alert, same key:** one row; the second reports `replayed` (R-8).
- **One key, two alerts (C-6):** session 1 acknowledges A with key K and holds its transaction open; session 2 acknowledges B with K and is observed waiting; session 1 commits; session 2 gets `22023`. Then the same with session 1 rolling back: session 2 acknowledges B. In both orders, exactly one row holds K, and B is never acknowledged with K while A holds it. Repeated 20 times with random start order: never `23505`, never two rows.
- **Acknowledgement versus recipient change (C-2):** (i) acknowledgement holds its transaction, the change is observed waiting, the acknowledgement commits, then the change commits with a later `set_at`; (ii) the change holds its transaction, the acknowledgement is observed waiting, the change commits, the acknowledgement gets `42501` and writes nothing. The K-R tenure invariant holds after each.
- **Acknowledgement versus admin-role removal:** the same two orders against a `DELETE` on the recipient's `user_roles` row: commit-first or `42501`.
- **Two concurrent webhook checks:** one alert per episode, with `created` summing to the rows. Also under E-4 (a) with only expired rows: one generation-2 row.
- **A scan concurrent with a webhook check, and with an acknowledgement:** no deadlock; all complete.
- **Test alert, same key, two sessions:** one row (C-4).

**Unit** `tests/unit/operatorAlerts.test.ts`: parser (refuses unknown rules and extra keys; accepts a non-recipient status only with exactly its two keys); labels, including "At check time"; destinations; the acknowledgement controller mapping a timeout to "unknown, reload", never to "failed" or "acknowledged", and `P0002` on retry to "no longer shown"; the key rule (one key per alert per intent, reused only for that alert's retries, never for another alert).

**Browser** `tests/e2e/admin-alerts.spec.ts` at 320 and 1440 px:
- recipient: list, acknowledge success, pending, unknown outcome then reload, empty, load error and retry; webhook alert shows "At check time" values;
- non-recipient: message, no count, no badge, and the webhook control per W-4; unset recipient: message;
- webhook check result for the recipient;
- sidebar badge for the recipient only;
- keyboard and focus after acknowledgement, axe.

**Mutations** (each must fail a named test):

| Mutation | Fails |
|---|---|
| `WHEN` includes T-3 | S-4 |
| Key without `episode` | S-5, W |
| `on conflict` removed | S-3, W |
| FK from alerts to observations | S-8 |
| Recipient check removed from the list or acknowledgement | A, A-N |
| Status returns `open_count` (even null) to a non-recipient | A-N |
| Webhook check returns counts to a non-recipient | A-N |
| Recipient `for share` lock removed from acknowledgement | concurrency C-2 (ii) |
| Role `for key share` lock removed | concurrency role removal |
| Key-reuse check (step 3) removed | K |
| `on conflict (ack_key)` replaced by a bare insert | concurrency C-6 (`23505`) |
| Alert `for update` removed | concurrency same alert |
| List reads `money_webhook_events` for current status | C-9, W-S |
| Snapshot columns not stored (filled from the event at read) | W-S |
| One path tests expiry with its own expression instead of the predicate | R-5 |
| Acknowledgement ignores expiry | R-4 |
| Generation not incremented after expiry under E-4 (a) | D |
| Test alert without `on conflict` | T, concurrency test alert |
| Acknowledgement writes a notice | N |
| Readback writes a read marker | K |
| Exclusion filter removed | W |
| Threshold `>= 1` | W |
| Webhook check calls the finance reader | W |
| `service_role` granted | C |
| Payload or `last_error` stored | R-2 |
| Trigger on `money_webhook_events` added | Z |

**Runs before the implementation PR is opened:**
- the full SQL suite on a clean replay, including SQL 131 and 132 unchanged;
- both SLA concurrency scripts unchanged, and the new concurrency script;
- the new spec, repeated;
- the neighbors: SLA page, notifications and admin operations specs;
- unit, lint, typecheck, secret scan;
- build with the synthetic environment;
- exact-head CI.

---

## 7. Rollout and dependencies

Each hosted step needs its own owner authorization. None is requested by this PR.

1. **Before implementation:**
   - Codex re-reviews revision 2 against its conditions (§8.2, §8.3).
   - The owner answers AR-1 (every term E-1..E-7) and W-1..W-5 (§8.1). **Done:** answered 2026-11-29 ET as DEC-2026-072.
   - Implementation then goes in a separate PR (PR #228, stacked on this one until it merges).
2. **Implementation PR:** local and CI evidence per §6.
3. **Hosted dry run, then push, before merge** (DEC-2026-037):
   - `npx supabase db push --linked --dry-run` must list exactly `20261207001000`. Stop otherwise.
   - Then `npx supabase db push --linked`.
4. **Read-only readback**, counting schema, privileges and counts only, never row content:
   - the objects and grants;
   - the alert, acknowledgement, recipient and history tables empty; the retention row equal to the AR-1 answer (`90 days`, DEC-2026-072);
   - existing T-5/T-8 observations counted (expected 0, no backfill);
   - the §6 Z values.
5. **Recipient configuration:** an owner-authorized hosted step, run by the database owner with the email supplied at run time, then a readback of `recipient_configured = true` (a boolean only). It needs `20261207001000` pushed, and it must come before the merge so that the release never runs without a recipient.
6. **Merge**: Vercel deploys `main`. Read back READY for the deployment.
7. **HQ-6 test alert:** owner-authorized; W-5 (a) was chosen, so the function exists, but running it in Production still needs its own authorization. The operator runs `operations_alert_send_test` with a run-time key, reruns with the same key after any unknown outcome, and reads back exactly one `TEST` alert for that key. The owner sees it on `/admin/alerts` and acknowledges it, and the readback counts one acknowledgement for it.
8. **First production SLA scan (V5) and first webhook check:** separate authorizations. They are not part of this package.
9. **Runbook alert response:** the #226 README §4 is written after the implementation merges, as a V2 follow-up. Not in this PR.

**Release hazard:** once step 3 runs, any hosted T-5/T-8 scan writes alerts even before the page ships. None is authorized between steps 3 and 6.

**Rollback (forward only):**
- A reviewed migration can revoke execute on the webhook check and acknowledgement, and drop the SLA trigger, to stop new alerts. Retained rows stay; deleting them needs the later purge package (§3.7.3).
- The application rolls back with `vercel promote <previous dpl_id>`.
- No business data is written, so nothing needs repair.

**Dependencies:** none on #226 for code. F1 (gate acceptance) later flips SQL 128's SF-6, SF-8 and SF-11 alert columns against this package. O3 (uptime and errors) is independent. The purge (E-5 (a), chosen) is a later package; it must exist before the first alert reaches the retention period only if the owner wants rows physically removed then, since hiding is already enforced by the predicate.

---

## 8. Decisions and rulings

### 8.1 Owner decisions (answered 2026-11-29 ET: DEC-2026-072)

Each decision is separate. Codex's recommendation, relayed by the owner on 2026-11-29 ET, is shown with each; so is Claude's where it differs or adds detail. **The owner answered every term as recommended**, recorded verbatim in [OWNER-APPROVALS](OWNER-APPROVALS.md) and as [DEC-2026-072](DECISION-LOG.md). The options are kept as they were presented; the chosen one is marked **Decided** under each. Branches not chosen are not built. DEC-2026-072 authorizes no hosted action, recipient configuration, test alert, merge or deployment.

#### AR-1 — Alert retention, expiry and deletion terms

Codex: AR-1 needs explicit expiry and deletion terms. The terms to decide:

| Term | Question | Options | Claude's recommendation |
|---|---|---|---|
| E-1 | Retention class and period | (a) CFG-011 operational record, 90 days; (b) another period; (c) undecided (null row: nothing expires) | (a), matching DEC-2026-069 P-2 for observations |
| E-2 | Expiry clock | (a) from `created_at`, for every alert; (b) unacknowledged alerts never expire, acknowledged ones expire from `acknowledged_at` | (a). (b) is a new rule not in CFG-011 |
| E-3 | What expiry does | Hidden from every read and acknowledgement through one predicate (§3.7.2). This is the only option consistent with F-8; it is listed so the owner sees it | as stated |
| E-4 | A condition still qualifying after its alert expired | (a) re-alert at the next producer run as a new generation (webhook: next check; SLA: next new observation, i.e. after the 7.5F purge and re-observation); (b) hold: the expired row blocks until deleted | (a). Under (b) a dead letter still open after 90 days stays silent until someone purges |
| E-5 | Physical deletion | (a) a later manual purge package, expired rows only, acknowledgement with its alert, counts-only log, no scheduler; (b) never delete | (a) |
| E-6 | Deduplication after deletion | (a) a deleted key no longer exists; a still-qualifying episode alerts again at the next producer run; (b) key-only tombstones keep blocking | (a). With E-4 (a) the visible behavior is the same as after expiry, and no tombstone needs its own retention rule |
| E-7 | Recipient history | (a) retained for the life of the configuration, as configuration evidence, never purged with alerts; (b) the same 90 days | (a). It shows who could acknowledge when, which the tenure invariant relies on |

**Decided:** E-1 (a), E-2 (a), E-3 as stated, E-4 (a), E-5 (a), E-6 (a), E-7 (a). The owner's E-5 text adds: "O2 does not implement deletion; that obligation remains open."

Effect: the migration's retention row and the producers' generation rule follow E-1, E-2 and E-4. Tests R-3..R-6, D and S-8 run the chosen branch.

#### W-1 — Meaning of "repeated failures" (MTS §10 step 7)

| Options | Codex | Claude |
|---|---|---|
| (a) `failed` with ≥ 2 attempts; (b) ≥ 3; (c) dead letter only | (a) two failures | (a) |

**Decided:** (a), failed with at least two attempts.

Effect: the `WH-REPEATED` condition; test W and the `>= 1` mutation.

#### W-2 — Webhook alert latency

| Options | Codex | Claude |
|---|---|---|
| (a) at a manual check, no cadence (consistent with DEC-2026-069 and the scan instruction); (b) at detection, which needs O2-M as a separate money-reviewed package | (a) manual checks while payments are inactive | (a); revisit at R1 readiness |

**Decided:** (a), manual checks while payments remain inactive; detection latency is reassessed before payment activation.

Effect: under (b), O2 still ships (a), and O2-M is proposed separately (§4).

#### W-3 — Webhook alert content for a recipient who may hold no money authority

| Options | Codex | Claude |
|---|---|---|
| (a) minimal metadata: `event_id`, `event_type`, status, attempt count and received time, all as at the check (§3.3.1); (b) a count only | (a) minimal metadata | (a) |

**Decided:** (a), the minimal immutable at-check metadata.

Effect: what `at_check` the list returns. The snapshot is stored under either option (C-5).

#### W-4 — Who may run the webhook check

| Options | Codex | Claude |
|---|---|---|
| (a) any admin, with a count-free response for a non-recipient (§3.4); (b) the recipient only | (b) recipient only | (b). Revision 1 recommended (a); with C-1 applied, (b) is simpler and gives no non-recipient a money-adjacent write |

**Decided:** (b), only the configured recipient may run the check.

Effect: the check's caller rule, the page control and tests A-N.

#### W-5 — HQ-6 test-alert mechanism (X-2 needs one test alert reaching the recipient)

| Options | Codex | Claude |
|---|---|---|
| (a) the keyed, database-owner-only `private.operations_alert_send_test(uuid)` run as an owner-authorized hosted step (§3.8); (b) none in O2; HQ-6 waits for a real alert | (a) keyed DB-owner test | (a) |

**Decided:** (a), implement the keyed, database-owner-only function. Running it in Production still needs separate authorization.

Effect: whether the `TEST` rule, the function, test group T and rollout step 7 exist.

T-10 alerts stay undecided (FD-G). O2 builds no T-10 path. Adding one later is a one-line `WHEN` change plus tests.

### 8.2 Codex rulings on revision 1 (accepted subject to conditions)

Recorded from Codex's review of `564d3ea`, as relayed by the owner on 2026-11-29 ET. These are review rulings, not owner approvals.

| ID | Ruling | Condition | Where applied |
|---|---|---|---|
| R-1 | Observation trigger accepted | Behavioral regression and atomic/partial-failure tests despite the unchanged detector hash | §3.2; §6 S-6, S-6b, S-9, S-10, unchanged 7.5F suite |
| R-2 | Narrow read-only webhook access accepted | — | §3.3, §4 (five columns, one function, C-9) |
| R-3 | No webhook run ledger accepted | A repeated invocation is a new check, not a stored-result replay | §3.3 |
| R-4 | Private ledger accepted | — | §3.1 |
| R-5 | Role addressing accepted | Recipient changes synchronized | §3.4.1; §6 K-R; concurrency C-2 |
| R-6 | Recipient-only list and acknowledgement accepted | — (with C-1 applied to the webhook check) | §3.4 table |
| R-7 | Navigation and unchanged summary accepted | — | §3.6 |
| R-8 | Acknowledgement semantics accepted | With concurrency tests | §3.5; concurrency same alert, same key, one key two alerts |

### 8.3 Corrections applied in revision 2

| ID | Correction (Codex) | Change | Tests |
|---|---|---|---|
| C-1 | Non-recipient access to webhook-check counts | Counts returned to the recipient only; a non-recipient gets `42501` (W-4 (b)) or a count-free response (W-4 (a)); status returns no count key to a non-recipient | A-N; mutations |
| C-2 | Acknowledgement racing recipient configuration changes | `for share` on the recipient row and `for key share` on the caller's admin-role row, held to commit; reads in one statement | K-R; concurrency (i), (ii), role removal |
| C-3 | Consistent retention expiry across every read and acknowledgement, physical-deletion handling and post-deletion deduplication | One cutoff per call and one live predicate on every path; guard refuses all deletes in O2; requirements for a later purge; `generation` and the producer rule; AR-1 terms E-1..E-7 | R-3..R-6, D, S-8 |
| C-4 | Keyed, retry-safe test-alert creation | `operations_alert_send_test(p_test_key uuid)` with the key as the episode and `on conflict do nothing`; run procedure reuses the key after an unknown outcome | T; concurrency test alert |
| C-5 | Webhook status and received-time storage versus current readback | `event_status` and `event_received_at` stored with `attempt_count` and event type as an at-check snapshot; no current readback; no other function reads money tables | W-S, C-9 |
| C-6 | Concurrent reuse of one acknowledgement key for different alerts | Key-reuse check, per-alert `for update`, `on conflict (ack_key)`; the loser always gets `22023` | K; concurrency one key two alerts |

---

## 9. Not done

- No code, test, migration, hosted query or action, merge, deployment, email, external channel, scheduler, cadence, booking or payment change.
- No change to SQL 128, the proposal's package list, PR #226 or any runbook.
- Revision 2 recorded no owner decision beyond DEC-2026-071. The §8.1 decisions were answered afterwards as DEC-2026-072, which is recorded with this PR and authorizes no hosted action.
- Not Phase 7 acceptance. HQ-6 stays unmet until §7 step 7 runs under W-5.
