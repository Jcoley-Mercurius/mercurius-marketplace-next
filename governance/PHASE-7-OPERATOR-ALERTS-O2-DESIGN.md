# Phase 7 O2 — operator alerts: implementation design (TRACE-162)

**Status:** **DESIGN FOR CODEX REVIEW. DOCUMENTATION ONLY.** Nothing here is built. Approves no policy beyond the owner decisions recorded in §1. Not Phase 7 acceptance.
**Date:** 2026-11-29 (America/New_York).
**Base:** `main` `441edcc` (#225 merge), fetched before work. Open: PR #226 (V2 runbooks, documentation only), untouched. Branch `claude/phase7-o2-alerts-design`.
**Scope:** package O2 as defined in the [scope-freeze proposal](PHASE-7-SCOPE-FREEZE-PROPOSAL.md) §7.2 ("MR-1: AO-1..AO-5 on the FD-A channel for SF-11 and the FD-G rules; FD-B outcome for CFG-015 scenarios"). No other package is changed or added.
**Authority:** owner O2 instruction 2026-11-29 ET (FD-A, FD-B, FD-G; [DEC-2026-071](DECISION-LOG.md)); proposal §4 (AO-1..AO-5, §4.3 staged-failure table); [DEC-2026-068](DECISION-LOG.md) (OD-5 limited); [DEC-2026-069](DECISION-LOG.md) (OD-1, OD-2, P-1..P-7); MTS §10 webhook step 7, §11; CFG-010 (escalation owner), CFG-011 (operational logs 90 days), CFG-015; [7.5F plan](PHASE-7-SLA-BREACH-OBSERVATION-PLAN-7-5F.md) and records [7.5F-1](PHASE-7-SLA-BREACH-OBSERVATION-7-5F-1.md), [7.5F-2](PHASE-7-SLA-BREACH-OBSERVATION-7-5F-2.md); `governance/runbooks/README.md` §4 on PR #226, not yet on `main` (pending this package).

**What this design does not do:** no code, test, migration, hosted query or action, merge, deployment, email, external channel, scheduler, scan cadence, booking or payment change. It writes no runbook text (#226's §4 stays pending until O2 is implemented).

---

## 0. Summary

1. **A durable, private alert ledger**, not `public.notifications`. Under the current policies a notice's recipient can update or delete it, and every admin can read every notice. A durable alert addressed to one person cannot live there (§3.1).
2. **Addressed to the project-owner role and resolved to one account through a database configuration row.** That row is set by an owner-authorized hosted step that receives the email at run time. Neither an email nor a UUID appears in code, a migration or a test fixture (§3.4). Other admins are not addressed and cannot list or acknowledge alerts.
3. **Four producers, all at detection time, all manual:**
   - T-5 and T-8: one alert for each newly inserted SLA observation, inside the same per-rule savepoint as the observation (FD-G).
   - Repeated webhook failure and webhook dead letter, including SF-11: found by an admin-run webhook check (§3.3).
   - T-3, T-4 and T-10 produce no alert (FD-B covers T-3/T-4; T-10 is undecided).
4. **Acknowledgement is its own explicit, keyed, append-only command.** Nothing records that an alert was read. Opening, listing or refreshing writes nothing (§3.5).
5. **No money-fingerprinted function, money table, trigger, grant or policy is changed.** The webhook check only reads `public.money_webhook_events` and `public.money_event_exclusions`. The at-detection alternative, a trigger on the webhook table, would run inside `money_process_payment_event`. It is isolated as **O2-M**, which is not proposed (§4).
6. **One additive migration, one SQL test file, one concurrency script and CI step, one admin page.** Exact tests in §6, rollout in §7.
7. **Six owner decisions and eight Codex rulings are needed before implementation** (§8). They are marked where they occur in the text.

---

## 1. Owner decisions applied

Recorded verbatim in [OWNER-APPROVALS](OWNER-APPROVALS.md) ("Phase 7 O2 operator alerts — 2026-11-29") and as DEC-2026-071.

| Decision | Text (owner, 2026-11-29 ET) | Applied in this design |
|---|---|---|
| FD-A | Approve durable in-app business alerts, addressed to Josh as project owner. Do not automatically address every admin | §3.1 ledger; §3.4 single project-owner recipient; other admins neither addressed nor able to read |
| FD-B | Existing aged/attention queue items are the correct alert for CFG-015 scenarios SF-1..SF-5. No additional messages | No producer for SF-1..SF-5. T-3/T-4 observations produce no alert (§6 S-4 asserts it) |
| FD-G | Scan-time alerts for newly observed T-5 completion and T-8 first-response breaches. T-3/T-4 remain covered by FD-B. T-10 alerts remain undecided | §3.2: producer on T-5/T-8 observation insert only. T-10: no alert, no placeholder |
| Scans | Preserve manual scans: no scheduler or scan cadence is approved | Every producer runs inside an admin-invoked call. No cron, worker, `service_role` grant or cadence text |
| Channel | These decisions authorize no email or external alert channel | In-app only. No Resend, HTTP or `net` call |

**Not decided by these answers** (and so not assumed here): alert retention (AR-1), the webhook "repeated" threshold (W-1), webhook detection latency (W-2), webhook alert content (W-3), who may run the webhook check (W-4), the HQ-6 test-alert mechanism (W-5) (§8.1). Unchanged: DEC-2026-068's limit on `/admin/notifications`; NM-1 G3-03 (existing admin notices, which already address every admin in SF-6b and SF-8, stay as they are); AG-1.

---

## 2. Current state (verified on `main` `441edcc`)

| Item | Evidence |
|---|---|
| SLA detector | `public.admin_detect_sla_breaches(uuid, integer)` as replaced by [`20261204001000`](../supabase/migrations/20261204001000_phase7_sla_replay_pair_read.sql) (F208-1). Step 7 inserts into `private.operations_sla_observations` per rule inside `begin … exception when others`, `on conflict on constraint operations_sla_observations_episode_key do nothing` |
| Observation episode key | unique `(rule_id, item_kind, subject_id, due_at)` ([`20261203001000`](../supabase/migrations/20261203001000_phase7_sla_breach_observations.sql) line 58). Purged at 90 days. An episode is re-recorded after purge (D-6, M-10) |
| T-5 / T-8 kinds | `('T-5','fulfillment','confirmation_overdue')`, `('T-8','support','first_reply_overdue')`, T-8 with `subject_kind` = ticket kind (P-1) |
| Webhook failure writes | `money_process_event` ([`20260923001000`](../supabase/migrations/20260923001000_money_late_reversals.sql) line 701) and `money_process_payment_event` ([`20261018005000`](../supabase/migrations/20261018005000_pricing_checkout_promotions.sql) line 541, **in the promotion-money fingerprint**). Both set `status = case when attempt_count >= 5 then 'dead_letter' else 'failed' end` in their exception handler. `attempt_count` is incremented when processing starts. Retries come from Stripe redelivery through `supabase/functions/stripe-webhook` |
| Other `dead_letter` writer | `money_exclude_event` ([`20260905007000`](../supabase/migrations/20260905007000_event_review.sql) line 20): a two-person reviewed exclusion, recorded in `public.money_event_exclusions`. Not a failure |
| Replay | `money_replay_event` resets `failed`/`dead_letter` to `received`. `attempt_count` is kept, so the next failure dead-letters again at a higher count |
| Finance reader | `money_finance_reconciliation()` lists `provider_event` exceptions but calls `money_require_finance(auth.uid())`. The owner admin may hold no money authority (OQ-1 Q-10: "0 hosted") |
| `public.notifications` policies | "Users can view own", "Users can mark own notifications read" (UPDATE), "Users can delete own", "Admins can view all" ([`20260427132942`](../supabase/migrations/20260427132942_eab3d799-a97e-41ee-acba-ff9e3b420183.sql) lines 20–30) |
| SQL 128 | Pins "alert: none" for SF-1..SF-11 by counting admin notices, owner-email rows, `net.http_request_queue` and `cron.job`. It does not run the detector or a webhook check. O2 changes none of its counted tables, so SQL 128 keeps passing as characterization. Flipping it to acceptance is F1 |
| Numbering | latest migration `20261206001000`, latest SQL test `136`. Next: `20261207001000`, SQL `137` |

---

## 3. Design

### 3.1 Ledger (why not `public.notifications`)

FD-A asks for alerts that are durable, addressed to one person and acknowledged. `public.notifications` gives each of those away:
- the recipient can delete the row (not durable);
- the recipient can update it, and `is_read` is the only state (acknowledgement would be conflated with reading);
- every admin can read every row (not limited to the addressed person).

Changing those policies is P8-1 and G3-06b, outside O2. So alerts get their own tables in `private`, with RLS on, no policies, all privileges revoked, and access only through `security definer` functions with `search_path = ''`. This is the 7.5F pattern.

**`private.operations_alerts`** (append-only; a guard trigger refuses UPDATE and DELETE, as `operations_sla_guard` does):

| Column | Type | Notes |
|---|---|---|
| `id` | `bigint` identity PK | |
| `rule_id` | `text` | check in `T-5`, `T-8`, `WH-REPEATED`, `WH-DEAD-LETTER` (+ `TEST` only if W-5 option (a)) |
| `source` | `text` | `sla_observation` \| `webhook_check` (\| `test`); check consistent with `rule_id` |
| `queue` | `text` | `fulfillment` (T-5), `support` (T-8), `finance` (webhook) |
| `item_kind` | `text` | `confirmation_overdue`, `first_reply_overdue`, `webhook_repeated_failure`, `webhook_dead_letter` |
| `subject_ref` | `text` | T-5/T-8: the observation's `subject_id` as text; webhook: the Stripe `event_id`. Length ≤ 255 |
| `subject_kind` | `text` null | T-8: ticket kind (P-1 label); webhook: `event_type`; T-5: null |
| `request_id` | `uuid` null | copied from the observation (T-5) |
| `due_at` | `timestamptz` null | SLA only, equal to the observation's `due_at` |
| `attempt_count` | `integer` null | webhook only, the count at the check |
| `episode` | `text` not null | dedupe discriminator (§3.2, §3.3) |
| `observation_id`, `run_id` | `bigint` / `uuid` null | SLA provenance. **No foreign key**: the 7.5F purge must stay able to delete observations and runs (an FK would block it; `on delete set null` would be an UPDATE) |
| `recipient_role` | `text` not null | `project_owner` (check). The only addressing value |
| `created_at` | `timestamptz` not null | `clock_timestamp()` |
| unique | `(rule_id, item_kind, subject_ref, episode)` | the alert episode key |

Content rule: identifiers, kinds, times and counts only. Never a payload, error message, `last_error`, amount, name, email, address or free text. CFG-011 prohibits unnecessary personal data. The webhook `event_id` and `event_type` are provider identifiers, not personal data.

**`private.operations_alert_acknowledgements`** (append-only): `alert_id bigint primary key references operations_alerts(id)`, `ack_key uuid not null unique`, `actor uuid not null`, `acknowledged_at timestamptz not null` (`clock_timestamp()`). The primary key on `alert_id` means at most one acknowledgement per alert.

### 3.2 SLA producers: T-5 and T-8 (FD-G)

**Mechanism (Codex ruling R-1):** an `AFTER INSERT … FOR EACH ROW WHEN (new.rule_id in ('T-5','T-8'))` trigger on `private.operations_sla_observations`, function `private.operations_alert_from_sla_observation()`. It inserts one alert with `episode` = the observation's `due_at` as a fixed-format UTC string (`YYYY-MM-DD"T"HH24:MI:SS.US"Z"`), `on conflict (rule_id, item_kind, subject_ref, episode) do nothing`.

Why a trigger rather than editing step 7:
- `admin_detect_sla_breaches` keeps its definition and md5. The F208-1 body and every Codex-reviewed step stay as reviewed.
- The alert insert runs in the same statement and the same per-rule savepoint as the observation. Either both commit or neither does.
- The trigger fires only for rows actually inserted. `on conflict do nothing` in step 7 means already-recorded episodes fire nothing.

The cost is a write the detector's body does not show. The alternative is a `create or replace` of the detector adding an `alerted` CTE, which makes the write visible but re-opens a reviewed function. Codex chooses. The tests in §6 are the same either way.

"Newly observed" means newly inserted into the observation ledger. That maps onto the questions in item 4 of the instruction:

| Case | Observation | Alert |
|---|---|---|
| First scan that lists the episode | inserted | **one alert** |
| Later scan, same episode | `already_recorded` (anti-join) | none |
| Replay of a run key (`visible` or `expired`) | none (stored result returned) | none |
| Different-key contention (`skipped`) | none | none |
| Two concurrent scans | serialized by the scan try-lock; the loser is `skipped` | none from the loser |
| Rule errors inside its savepoint (including an alert insert error) | rolled back | rolled back; the rule is reported `error` with its SQLSTATE |
| Cancellation `57014` | the whole attempt aborts | none; the existing run lookup resolves the unknown outcome |
| New `due_at` (new completion notice for T-5) | new episode | **new alert** |
| Reopened T-8 ticket (target unchanged, 7.5D R-7) | same episode | none |
| Observation purged at 90 days, episode still qualifying, re-observed (M-10) | re-inserted | **none**: the alert row still exists and its key conflicts. If AR-1 ever deletes alerts, a re-observation after both purges would alert again. That is stated, not hidden |
| T-3, T-4, T-10 observations | inserted | none (FD-B, FD-G) |

**Invariant (tested):** every T-5/T-8 observation row has an alert with the same `(rule_id, item_kind, subject_ref, due_at)`, and every SLA alert came from such an observation, unless that observation has since been purged.

Recipient state does not affect this. An alert is written whether or not a recipient is configured, so a missing configuration never makes a rule fail or drops an observation.

### 3.3 Webhook producers: repeated failure and dead letter (MTS §10 step 7, SF-11)

**`public.admin_check_webhook_alerts(p_limit integer default 200)`**: `volatile security definer`. It is admin-checked on every call and executes for `authenticated` only (W-4). It reads only `event_id`, `event_type`, `status`, `attempt_count` and `received_at` from `public.money_webhook_events`, plus the existence of a row in `public.money_event_exclusions`. It inserts alerts. It changes nothing else.

| Rule | Qualifying row at the check | `episode` | Meaning |
|---|---|---|---|
| `WH-REPEATED` | `status = 'failed'` and `attempt_count >= 2` (W-1) | `repeated` (once per event) | MTS "repeated failures" |
| `WH-DEAD-LETTER` | `status = 'dead_letter'`, **no** `money_event_exclusions` row | `attempt:<attempt_count>` | Processing gave up (SF-11). A replay that dead-letters again has a higher count, so it is a new episode and a new alert |

Further behavior:
- **Excluded events:** a dead letter produced by `money_exclude_event` is a reviewed decision, not a failure, so it raises no alert. An alert raised before an exclusion stays and is acknowledged normally.
- **Current state only:** the check sees each event's current state. An event that failed twice and then dead-lettered before any check yields only `WH-DEAD-LETTER`. SF-11 as staged in SQL 128 (five failures) therefore yields exactly one alert.
- **Bound and order:** already-alerted episodes are excluded before the limit (the 7.5F F-3 rule). The rest are ordered by `received_at, event_id`, at most `p_limit` (normalized to 1..500). The response is `{evaluated_at, listed, already_alerted, created, over_limit, excluded}`.
- **Replay, concurrency and unknown outcome (Codex ruling R-3):** there is no run ledger. The only write is a keyed `insert … on conflict do nothing`, so calling again is the replay. A retry after a timeout either finds the first call's alerts or creates them, never twice. Two concurrent checks create one alert per episode, and their `created` counts sum to the rows written. The alert list is the source of truth, and the page tells the operator to reload it after an unknown outcome. This is weaker than the SLA detector's stored-result replay: a retried call reports `already_alerted` where the first call would have reported `created`. It is acceptable because the check records no observation of its own.
- **Why the table is read directly (Codex ruling R-2):** the 7.5F D-1 direction was to call the existing reader as the invoking admin and restate none of its logic. For webhooks that reader is `money_finance_reconciliation`, which refuses an admin without money authority, possibly including the recipient. The check therefore restates a narrow condition (two statuses and a count) against the table. It does not call or change the finance reader.
- **Out of scope:** events stuck in `processing` or never processed in `received`. That is MTS step 8 reconciliation, under PD-1.

### 3.4 Addressing the project owner without an email or UUID in code

- **`private.operations_alert_recipient`**: a singleton row with `role text primary key check (role = 'project_owner')`, `user_id uuid not null`, `decision_ref text not null` (`CFG-010; DEC-2026-071 FD-A`) and `set_at`.
- **`private.operations_alert_recipient_history`**: append-only, one row per change: `user_id`, `set_at`, `set_by_db_role` (`current_user`).
- **`private.operations_alert_set_recipient(p_email text) returns boolean`**: executable by the database owner only, with no grant to `anon`, `authenticated` or `service_role`. It resolves `p_email` against `auth.users` case-insensitively. It raises `22023` unless there is exactly one match, and `42501` unless that user holds `admin`. It then upserts the singleton, appends history and returns `true`. **It never returns or prints the id.**
- **How it is run:** an owner-authorized hosted step (§7 step 5), `npx supabase db query --linked`, with the email supplied at run time by the owner. The email is not written into the repository, the runbook or the PR. The runbook says "the project owner's sign-in email".
- **Who sees alerts:** resolved at read time. The caller is the recipient when `auth.uid() = recipient.user_id` and `has_role(auth.uid(), 'admin')`.
  - The recipient lists and acknowledges.
  - Any other admin gets `42501` from the list and acknowledgement functions, and on the status function sees only whether a recipient is configured. They get no count and no content. This is FD-A's "do not automatically address every admin".
  - A recipient who loses the admin role sees nothing until it is restored.
- **Changing the recipient** is the same owner-authorized step. Alerts are addressed to the role, so existing alerts move to the new recipient. The history table shows who held the role when. Acknowledgements keep their own `actor`, so evidence stays attributable (Codex ruling R-5).
- **Before configuration:** alerts are still written, nobody can read them, and every admin sees "No alert recipient is set" on `/admin/alerts`. The rollout sets the recipient before the release, so this state should not occur in production.
- **AG-1** (two hosted admins) does not block this design and is not resolved by it.
- **Tested:** no function body created by the migration contains `@` or a UUID literal.

### 3.5 Acknowledgement, distinct from reading

**`public.admin_acknowledge_operations_alert(p_alert_id bigint, p_ack_key uuid)`**: recipient only (`42501` otherwise); `22023` for a null key; `P0002` for an unknown alert.

| Call | Result | Rows written |
|---|---|---|
| First acknowledgement | `{alert_id, state: 'acknowledged', acknowledged_at, by_you: true, replayed: false}` | 1 acknowledgement |
| Same alert, same key (retry after unknown outcome) | the stored acknowledgement, `replayed: true` | 0 |
| Same alert, different key (second tab, concurrent) | the existing acknowledgement, `replayed: true`, `already_acknowledged: true` | 0 |
| Key already used for a different alert | `22023` | 0 |

Rules:
- **Reading records nothing.** No `read_at`, `seen_at` or last-viewed column exists anywhere. The list, status and page load write no row, and §6 asserts row counts before and after.
- **Acknowledgement records** who (`actor`), when (`acknowledged_at`, database clock) and which episode (the alert row). It is not a resolution. It changes no queue item, flag, ticket, request, notice or money row. The underlying item stays in its queue until its own source resolves it. Page copy says so in one sentence.
- **No note field:** no free text, so no personal data.
- An acknowledged alert cannot be un-acknowledged.

### 3.6 Readbacks, page and queue links

| Function | Caller | Returns |
|---|---|---|
| `public.admin_operations_alert_status()` | any admin | `{recipient_configured, is_recipient, open_count}`. `open_count` is null unless `is_recipient` |
| `public.admin_operations_alerts(p_state text default 'open', p_before_id bigint default null, p_limit integer default 50)` | recipient | items, newest first, keyset by `id`. `p_state` is `open`, `acknowledged` or `all`. Each item has its acknowledgement (actor shown as "you" or "another account", from `actor = auth.uid()`) |

**Page `/admin/alerts`** (MDS admin patterns, reusing `AdminPageState` and the 7.5F-2 page's states):
- The list with an Acknowledge button per open alert, with pending, success and unknown-outcome states.
- "Check webhook failures", which calls §3.3 and shows its counts.
- Text that an alert is addressed to the project owner and that acknowledging does not resolve anything.

Placement (Codex ruling R-7):
- a sidebar entry "Alerts" beside "Notifications" and "SLA Observations", with the open count for the recipient only;
- the overview summary (`admin_operations_summary`) is **unchanged**, so its md5 stays as read back;
- the SLA page gets one line after a completed scan: "T-5 and T-8 observations also create alerts for the project owner," linking to Alerts. Its API is unchanged.

Queue links follow the existing `observationDestination` mapping:

| Rule | Link |
|---|---|
| T-5 | `/admin/requests?request=<request_id>` when `request_id` is a UUID, else the fulfillment queue |
| T-8 | `/admin/tickets` |
| Webhook | `/admin/finance` (money authority required there). The alert itself carries the `event_id`, `event_type` and attempt count, so it can be acted on or escalated without that page |

### 3.7 Expiry and retention (AR-1, owner decision)

DEC-2026-069 P-2 classes observations, runs and purge logs as CFG-011 operational records with 90-day logical retention. It does not name alerts or acknowledgements. Options:

| Option | Behavior | Consequence |
|---|---|---|
| (a) **Recommended.** Alerts and acknowledgements are CFG-011 operational records with 90-day logical retention from `created_at`, hidden at read time (the F-8 pattern, own policy row). The purge is a later package, needed before the first alert can be 90 days old | An expired, unpurged alert still blocks a duplicate (its key holds), as F-3 does for observations | An unacknowledged alert disappears from view at 90 days. Its queue item, if still open, stays in its queue |
| (b) As (a), but an unacknowledged alert never expires; acknowledged alerts expire 90 days after acknowledgement | Unanswered alerts stay visible | A new retention rule, not in CFG-011 |
| (c) Undecided: O2 builds no expiry and no purge; everything is retained | Simplest | May conflict with CFG-011 if alerts are operational logs; needs a decision before the first alert reaches 90 days |

Whatever AR-1 says, O2 builds no purge job and no scheduler. A purge, if any, reuses the 7.5F manual pattern in a later package.

### 3.8 No business state, no customer communication (AO-3, AO-4)

Write set, in full:
- `private.operations_alerts` (from the trigger, the webhook check and, under W-5 (a), the test function);
- `private.operations_alert_acknowledgements` (from acknowledgement);
- `private.operations_alert_recipient` and its history (from the database-owner step only).

Nothing writes `public.notifications`, `messages`, `support_ticket_messages`, owner-email or other email ledgers, `job_events`, `money_*`, `net.http_request_queue` or `cron`. No function is granted to `service_role` or `anon`, and no Edge Function or route sends anything. The tests assert this with a full-schema row-count delta (§6 N).

---

## 4. Money-fingerprint isolation

**Answer: the recommended design touches no money-fingerprinted function.**

| Surface | O2 effect | Check |
|---|---|---|
| `scripts/promotion-money-fingerprint.sql` (61 functions, `61 \| eb3f9702d45f9f22e61f6a7da17349c4`) | none | SQL 137 Z and rollout readback: value unchanged |
| `money_process_event`, `money_process_payment_event`, `money_replay_event`, `money_exclude_event`, `money_receive_event`, `money_finance_reconciliation` | not called, not replaced | md5 of each unchanged (Z) |
| `public.money_webhook_events`, `public.money_event_exclusions` | read only, from one definer function | no trigger, policy, grant, column or index added (Z compares the `pg_trigger`, `pg_policy` and ACL lists before and after) |
| `stripe-webhook` Edge Function | unchanged | diff |

**O2-M (isolated, not proposed): an alert at detection inside webhook processing.** An `AFTER UPDATE OF status` trigger on `public.money_webhook_events` would alert at the moment of failure instead of at the next check. It is isolated because:
- it runs inside the exception handlers of `money_process_payment_event` (fingerprinted) and `money_process_event`;
- an error in the trigger would abort the failure-recording update, so the webhook would return 500 and Stripe would retry;
- **the fingerprint would not detect it**, because it covers function definitions, not triggers on money tables. A reviewer would have to check `pg_trigger` explicitly.

If W-2 rejects scan-time latency, O2-M becomes its own package with the money review the proposal requires (§7 "money-function work isolated"). It is not part of this design.

---

## 5. Migration (implementation PR)

One additive migration, `supabase/migrations/20261207001000_phase7_operator_alerts.sql`:
- the four tables in §3.1 and §3.4, RLS on, no policies, privileges revoked from `public`, `anon`, `authenticated` and `service_role`;
- the guard trigger;
- the SLA trigger on `private.operations_sla_observations`. This adds an object to an existing 7.5F table and alters nothing existing;
- `private.operations_alert_from_sla_observation()`, `private.operations_alert_set_recipient(text)`, the `private` episode and recipient helpers (and `private.operations_alert_send_test()` under W-5 (a));
- the public functions `admin_operations_alert_status`, `admin_operations_alerts`, `admin_acknowledge_operations_alert` and `admin_check_webhook_alerts`, executing for `authenticated` only;
- the AR-1 retention policy row, if (a) or (b).

There are no `alter`, `drop` or `create or replace` statements on existing functions (under R-1 = trigger). It introduces no data backfill (P-5 spirit: no alert for episodes observed before release).

**Backfill note:** observations that exist on hosted when the migration is pushed get no alert. Hosted has had no production scan (V5 not run), so the set is expected to be empty. The readback in §7 step 4 counts it.

---

## 6. Acceptance tests (implementation PR)

**SQL 137 `supabase/tests/137_operator_alerts.sql`** (one rolled-back transaction; synthetic accounts and events only):

| Group | Assertions |
|---|---|
| **C** contract | Tables exist with RLS on, no policies and no grants. Each function: `security definer`, `search_path = ''`, volatility, owner, execute for `authenticated` only (public) or for no client role (private), no overload. The trigger exists only on `operations_sla_observations` with the T-5/T-8 `WHEN`. UPDATE/DELETE on alerts and acknowledgements refused `55000` |
| **A** addressing | Unset recipient: status `recipient_configured = false`; list and acknowledgement refused for every admin; alerts still written. Set by email as DB owner: `true`, no id returned; zero matches and two matches `22023`; non-admin match `42501`; nothing written on refusal. After setting: recipient lists; second admin `42501` on list and acknowledgement, and status shows no count; homeowner and vendor `42501`; recipient without admin role sees nothing. Recipient change: history has 2 rows; old alerts visible to the new recipient; old acknowledgement keeps its actor. No function body contains `@` or a UUID literal |
| **S** SLA | S-1: a T-5 scan creates exactly one alert per inserted T-5 observation, with equal key and provenance. S-2: the same for T-8, `subject_kind` = ticket kind, including a dispute ticket (P-1). S-3: a second scan and a replay (`visible`, `expired`) create none. S-4: T-3, T-4 and T-10 observations create none (FD-B, FD-G). S-5: new T-5 `due_at` creates a new alert; reopened T-8 creates none. S-6: an alert-insert failure (forced in the test) makes that rule `error` with its SQLSTATE and no observation; other rules complete. S-7: invariant observation ⇔ alert for T-5/T-8. S-8: after expiry and the 7.5F purge of the observation, re-observation creates no second alert and the purge still succeeds (no FK). S-9: the detector's md5 is unchanged and its JSON shape is identical to before the migration |
| **W** webhook | Fixtures in `money_webhook_events` (synthetic `evt_o2_*`). `failed`/1 none; `failed`/2 `WH-REPEATED`; `failed`/3 no new alert; `dead_letter`/5 `WH-DEAD-LETTER`; replayed and re-dead-lettered at 6 is a new alert; excluded dead letter (with a `money_event_exclusions` row) none; `processed`, `received`, `processing` none. SF-11 driven through `money_process_event` five times as SQL 128 does, then a check: exactly one `WH-DEAD-LETTER`. A second check: `created 0`, `already_alerted` equals the first. Limit with F-3 exclusion. An admin with **no** money authority can run it (W-4) |
| **K** acknowledgement | First acknowledgement writes one row (actor, time). Same key `replayed`; different key `already_acknowledged`, no second row; key reused on another alert `22023`; unknown alert `P0002`; non-recipient `42501`. List, status and page-load calls repeated 3× write no row (counts of the 4 alert tables unchanged) |
| **N** no side effects | Row counts of every table in `public` and `private`, `net.http_request_queue` and `cron.job`, before and after each producer and acknowledgement: only the alert tables (and, for scans, the 7.5F tables) change. `public.notifications` is unchanged. No `service_role` or `anon` execute |
| **R** readback | Order, keyset pagination, `open` / `acknowledged` / `all`, `open_count`; content fields only (no payload, `last_error` or amount keys in any item); AR-1 expiry if (a)/(b) |
| **Z** unchanged | Promotion-money fingerprint `61 \| eb3f9702…`; md5 of the money functions in §4, the four queue readers, `admin_operations_summary` and `run_lifecycle_batch`; `pg_trigger`, `pg_policy` and ACL lists on `money_*` tables equal to a list captured before the migration (fixture in the test) |

**Concurrency `scripts/operator-alerts-concurrency.mjs`** (multi-session, like `sla-detector-concurrency.mjs`), with a CI step in `backend` after the SLA step:
- two concurrent acknowledgements with different keys produce one row, and both callers get the same acknowledgement;
- the same key concurrently produces one row;
- two concurrent webhook checks produce one alert per episode, with `created` summing to the rows;
- a scan concurrent with a webhook check: no deadlock, both complete;
- an acknowledgement racing a recipient change succeeds before the change or is refused after it, and never succeeds as a non-recipient.

**Unit** `tests/unit/operatorAlerts.test.ts`: parser (refuses unknown rules and extra keys), labels, destinations, and the acknowledgement controller mapping a timeout to "unknown, reload", never to "failed" or "acknowledged".

**Browser** `tests/e2e/admin-alerts.spec.ts` at 320 and 1440 px:
- recipient: list, acknowledge success, pending, unknown outcome then reload, empty, load error and retry;
- non-recipient: message and no count; unset recipient: message;
- webhook check result;
- sidebar badge for the recipient only;
- keyboard and focus after acknowledgement, axe.

**Mutations** (each must fail a named test):

| Mutation | Fails |
|---|---|
| `WHEN` includes T-3 | S-4 |
| Key without `episode` | S-5, W |
| `on conflict` removed | S-3, W |
| FK from alerts to observations | S-8 |
| Recipient check removed from the list or acknowledgement | A |
| Acknowledgement writes a notice | N |
| Readback writes a read marker | K |
| Exclusion filter removed | W |
| Threshold `>= 1` | W |
| Webhook check calls the finance reader | W (W-4) |
| `service_role` granted | C |
| Payload or `last_error` stored | R |
| Trigger on `money_webhook_events` added | Z |

**Runs before the implementation PR is opened:**
- the full SQL suite on a clean replay;
- the new spec, repeated;
- the neighbors: SLA page, notifications and admin operations specs;
- unit, lint, typecheck, secret scan;
- build with the synthetic environment;
- exact-head CI.

---

## 7. Rollout and dependencies

Each hosted step needs its own owner authorization. None is requested by this PR.

1. **Before implementation:**
   - Codex reviews this design (R-1..R-8).
   - The owner answers AR-1 and W-1..W-5 (§8).
   - Implementation then goes in a separate PR from `main`.
2. **Implementation PR:** local and CI evidence per §6.
3. **Hosted dry run, then push, before merge** (DEC-2026-037):
   - `npx supabase db push --linked --dry-run` must list exactly `20261207001000`. Stop otherwise.
   - Then `npx supabase db push --linked`.
4. **Read-only readback**, counting schema, privileges and counts only, never row content:
   - the objects and grants;
   - the four tables empty;
   - existing T-5/T-8 observations counted (expected 0, no backfill);
   - the §6 Z values.
5. **Recipient configuration:** an owner-authorized hosted step, run by the database owner with the email supplied at run time, then a readback of `recipient_configured = true` (a boolean only). It needs `20261207001000` pushed, and it must come before the merge so that the release never runs without a recipient.
6. **Merge**: Vercel deploys `main`. Read back READY for the deployment.
7. **HQ-6 test alert:** owner-authorized; depends on W-5. The owner sees it on `/admin/alerts` and acknowledges it, and the readback counts one acknowledgement.
8. **First production SLA scan (V5) and first webhook check:** separate authorizations. They are not part of this package.
9. **Runbook alert response:** the #226 README §4 is written after the implementation merges, as a V2 follow-up. Not in this PR.

**Release hazard:** once step 3 runs, any hosted T-5/T-8 scan writes alerts even before the page ships. None is authorized between steps 3 and 6.

**Rollback (forward only):**
- A reviewed migration can revoke execute on the webhook check and acknowledgement, and drop the SLA trigger, to stop new alerts. Retained rows stay; deleting them needs an owner decision (AR-1).
- The application rolls back with `vercel promote <previous dpl_id>`.
- No business data is written, so nothing needs repair.

**Dependencies:** none on #226 for code. F1 (gate acceptance) later flips SQL 128's SF-6, SF-8 and SF-11 alert columns against this package. O3 (uptime and errors) is independent.

---

## 8. Decisions needed

### 8.1 Owner

| ID | Question | Options | Recommendation |
|---|---|---|---|
| AR-1 | Retention of alerts and acknowledgements | (a), (b), (c) in §3.7 | (a), the CFG-011 class with the DEC-2026-069 mechanism |
| W-1 | What "repeated failures" (MTS §10 step 7) means | (a) `failed` with ≥ 2 attempts; (b) ≥ 3; (c) dead letter only | (a): the smallest count that is "repeated" |
| W-2 | Webhook alert latency | (a) at the admin-run check, no cadence (consistent with DEC-2026-069 and the scan instruction); (b) at detection, which needs O2-M as a separate money-reviewed package | (a) while payments are inactive. Revisit at R1 readiness |
| W-3 | Webhook alert content shown to a recipient who may hold no money authority | (a) `event_id`, `event_type`, status, attempt count, received time; (b) a count only | (a): provider identifiers, no amounts or payload |
| W-4 | Who may run the webhook check | (a) any admin (as P-3); (b) the recipient only | (a) |
| W-5 | HQ-6 test-alert mechanism (X-2 needs one test alert reaching the recipient) | (a) a DB-owner-only `private.operations_alert_send_test()` writing a `TEST` alert, run as an owner-authorized hosted step; (b) none in O2; HQ-6 waits for a real alert | (a): it writes no business state and stages no failure (PD-2 respected) |

T-10 alerts stay undecided (FD-G). O2 builds no T-10 path. Adding one later is a one-line `WHEN` change plus tests.

### 8.2 Codex

| ID | Ruling requested |
|---|---|
| R-1 | Trigger on the observation table (§3.2) versus `create or replace` of the detector with a visible alert CTE |
| R-2 | Direct read of `money_webhook_events` instead of the finance reader (D-1 exception, §3.3) |
| R-3 | No run ledger for the webhook check; a keyed insert as the replay (§3.3) |
| R-4 | A private ledger rather than `public.notifications` (§3.1) |
| R-5 | Role addressing resolved at read time, with append-only recipient history (§3.4) |
| R-6 | Recipient-only list and acknowledgement; other admins get configured status only (§3.4) |
| R-7 | Sidebar entry and badge; overview summary unchanged; one line on the SLA page (§3.6) |
| R-8 | Acknowledgement idempotency: a client-generated key, at most one acknowledgement per alert, `already_acknowledged` on a second key (§3.5) |

---

## 9. Not done

- No code, test, migration, hosted query or action, merge, deployment, email, external channel, scheduler, cadence, booking or payment change.
- No change to SQL 128, the proposal's package list, PR #226 or any runbook.
- Not Phase 7 acceptance. HQ-6 stays unmet until §7 step 7 runs under W-5.
