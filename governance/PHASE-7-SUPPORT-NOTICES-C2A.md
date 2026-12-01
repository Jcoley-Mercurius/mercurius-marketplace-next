# Phase 7 C2a — support acknowledgement and reply notice (TRACE-162)

**Status: implemented 2026-11-30 ET; merged from the owner's account as `main` `fe63602` on 2026-12-01 (§8.3).** Migration pushed to hosted on the owner's instruction (§8.1). §8.2 and production verification are not recorded as run (§8.3). Not F1 completion or Phase 7 acceptance.

- **Authority:** owner approval of Part A, A-1..A-7, as written in PR #231 at `9217600`, including Codex's implementation conditions 1–4 ([DEC-2026-073](DECISION-LOG.md); text verbatim in [OWNER-APPROVALS](OWNER-APPROVALS.md)). Plan: [C2a plan](PHASE-7-SUPPORT-NOTICES-C2A-PLAN.md).
- **Base:** `main` `3e71bbd` (#231 merged; tree = PR head `9217600`).
- **Scope:** notification group 11 only. Part B's ten groups stay open.

## What this slice does not do

No hosted query, dry run or migration push. No merge of this PR. No production check, O2 test alert, scan or webhook check. No email, reminder, scheduler, booking or payment change. No change to ticket access, RLS, grants, `notify_user`, the notifications table, the first-reply rule, T-8, the queue readers, or any other ticket source. G3-05 (stored and API exposure of homeowner free text) is not touched.

## 1. What changed

| Area | Change |
|---|---|
| Migration `20261208001000_phase7_c2a_support_notices.sql` | New `private.support_notice_recipient(t)`: `t.user_id` when `t.opened_by is null or t.opened_by = t.user_id` and the user holds `homeowner` or `vendor`; otherwise null. `stable`, not definer, empty `search_path`, revoked from `public`, `anon`, `authenticated` (plan §4.1, verbatim). |
| | `open_support_ticket` (`create or replace`): after the ticket insert and the unchanged admin loop, on the non-replay path only, one `notify_user(recipient, 'support', 'info', 'Support request received', <A-2 body>, '/support', null, null)` when the helper returns a recipient. |
| | `post_support_message` (`create or replace`): the operator branch notifies the helper's recipient, or nobody. The result gains `participant_notification_created`: true only when this call inserted that notice. |
| `src/lib/support.ts` | `replyResultText(result)` and `MESSAGE_HELP` (A-7). `replayed` is read first; a missing or non-boolean field gives the neutral "Reply saved.". |
| `src/app/admin/tickets/page.tsx` | The reply toast and the help text use those strings. "Reply sent to the requester" and "A reply is visible to the requester" are gone. |
| `src/lib/vendorNotificationPresentation.ts` | Exact-title entry for "Support request received" (presentation only; §6 D-3). |
| Tests | SQL 138 (new); SQL 128, 129, 130 changed on purpose (§4); `support-concurrency.mjs` S1 and S8; unit and browser tests (§5). |

Everything else in both function bodies is byte-for-byte the `20261103001000` text: the body diff is the `create or replace` line, the declarations, the acknowledgement block, the recipient block and the final `return`.

## 2. Ticket sources, confirmed against the live functions

On a clean replay of `main` `3e71bbd` (243 migrations), every function whose definition inserts into `public.support_tickets` was listed from `pg_proc`. There are exactly seven, and each matches plan §3.1:

| Producer | `user_id` | Caller restriction | §3.1 rows |
|---|---|---|---|
| `open_support_ticket` | `auth.uid()`; `opened_by = auth.uid()` | any signed-in account | 1, 2, 3 |
| `record_job_operation` | `r.customer_id` | homeowner, provider or operator | 5, 6, 7 |
| `respond_to_reschedule_request` | `r.customer_id` | homeowner only | 5 |
| `homeowner_raise_dispute` | `auth.uid()` | homeowner only | 8 |
| `appeal_dispute_resolution` | `auth.uid()` | the dispute's homeowner | 8 |
| `appeal_job_review` | `auth.uid()` | the review's homeowner | 9 |
| `homeowner_request_plan_stop` | `r.customer_id` | homeowner only | 10 |

The overloads `homeowner_raise_dispute(uuid,text,text)` and `appeal_dispute_resolution(uuid,text,integer)` insert nothing themselves. `support_tickets` grants clients `SELECT` only and has one policy (admins read), so no client inserts a ticket directly. Row 4 (legacy, `opened_by` null) comes from tickets that predate 6.10. No source differs from the plan, so nothing went back to Codex. SQL 138 section G pins this inventory, so a changed producer fails the test.

## 3. Behavior after C2a

| # | Source | Acknowledgement | Operator-reply notice | `participant_notification_created` |
|---|---|---|---|---|
| 1 | Homeowner via Support | homeowner | homeowner | true |
| 2 | Vendor via Support | vendor (reader maps `/support` → `/vendor/support`) | vendor | true |
| 3 | Admin-only account via Support | none | none (was: the admin) | false |
| 4 | Legacy (`opened_by` null) | — | requester, if it holds an A-4 role | true |
| 5 | Schedule exception by the homeowner | none | homeowner | true |
| 6 | Schedule exception by the provider | none | none (was: the homeowner) | false |
| 7 | Schedule exception by an operator | none | none (was: the homeowner) | false |
| 8 | Dispute, dispute appeal | none | homeowner | true |
| 9 | Review appeal | none | homeowner | true |
| 10 | Plan stop request | none | homeowner | true |

A replay and a requester message always report `false`. Eligibility is decided when the notice is created (condition 2): a later role change neither adds, changes nor removes a stored notice, and the next event uses the roles at that time.

## 4. Existing tests changed on purpose

| Test | Was | Now | Why |
|---|---|---|---|
| SQL 128 SF-8b | communication `{}` ("no acknowledgement to the requester") | `{"participant_in_app": 1}`, plus the stored row's text and link | Codex Q-1. Not F1 or gate acceptance. |
| SQL 128 SF-8c | communication `{}` ("still none to the requester") | `{"participant_in_app": 3}` | Same mark as SF-8b, so it counts SF-8b's acknowledgement plus one for each of SF-8c's two requests. **Not named in the plan** (§6 D-1). |
| SQL 129 R14b | "F-1 (pinned, not repaired): the homeowner is still told…" | nobody is told; the homeowner's notice count is unchanged | A-5 repairs F-1. Access refusals unchanged. |
| SQL 130 section D | "no row goes to the requester or anyone else" | the only non-admin row is the requester's acknowledgement; the admin rows are unchanged | Plan §4.3 said SQL 130 "should not change"; its section D calls `open_support_ticket` (§6 D-2). |

SQL 128 SF-9 is unchanged (a reply on a homeowner-opened ticket). SQL 103, 109, 119 and 135 are unchanged and pass.

## 5. Tests

### 5.1 SQL 138 scenario map

| Section | What it proves (real commands and readers) |
|---|---|
| A | Helper shape (stable, not definer, empty `search_path`, no client execute); both commands keep signature, `jsonb` result, definer and grants. |
| B | Acknowledgement rows: exact type, severity, title, body, `/support`, null related ids, unread; N-SUP-01 one row per admin, unchanged; a vendor's request about a job does not reach the job's homeowner, nor a homeowner's reach the provider; admin-only and roleless openers get none; admin + homeowner gets its acknowledgement and its admin copy; homeowner + vendor exactly one. |
| C | Same key and content replays with no row; same key, different content `22023`, no row; a new key is a second ticket with a second acknowledgement (characterized, not deduplication). Reply result keys are exactly `message_id`, `replayed`, `participant_notification_created`; operator reply true; its replay same message, `replayed`, false, no row; requester message and its replay false, admins notified as before; internal-note result unchanged. |
| D | A test-local trigger refuses the acknowledgement: `open_support_ticket` fails and no ticket, event, message or admin row remains; control: an admin-only open still succeeds. The same for the reply notice: no message, no notice, `updated_at` unchanged. |
| E | The recipient reads its row under RLS; vendor, another homeowner, legacy, homeowner + vendor and roleless accounts read 0; anon `42501`. |
| F | T-8: an acknowledged ticket has no message and no first response; past target, its queue overdue, first reply, due time, message count and status equal a control ticket's; the operator detail shows no first reply; `admin_detect_sla_breaches` records T-8 once for each. |
| G | Source inventory (§2); then one operator reply per §3.1 row, with recipients and result as in §3; each notice is N-SUP-03's unchanged row; rows 3, 6, 7 still record the reply and set the first response (R-2). |
| H | Condition 1: for every ticket in the file × every one of the ten accounts, the helper names the account exactly when it lists the ticket through `my_support_tickets`, opens it through `support_ticket_detail` and holds `homeowner` or `vendor`. Per account kind (homeowner, vendor, legacy, admin-only, admin + homeowner, admin + vendor, homeowner + vendor, roleless) and for rows 6–7. Each opened ticket acknowledged exactly its named recipient, or nobody. |
| I | Condition 2: removing a role or granting one changes no stored notice; the next reply follows the roles at that time (false, then true after restoring; an admin-only opener granted `homeowner` is notified on the next reply). |
| J | Access unchanged: the R14b refusals; another homeowner cannot open H's request; `my_support_tickets` lists exactly the requester predicate's tickets for every non-operator account. |
| Z | Money fingerprint `61 \| eb3f9702…`; md5 of the plan's "Not changed" functions, the helpers both commands call and the six other producers equal `main` `3e71bbd`; notifications policies (5) and grants. |

### 5.2 Concurrency (`scripts/support-concurrency.mjs`)

- **S1 (extended):** eight concurrent opens with one key give one ticket and one acknowledgement.
- **S8 (new):** six concurrent operator replies with one key give one message and one notice; exactly one result is `false/true` (replayed/created), the other five `true/false`.

### 5.3 Application

- **Unit:** `support.test.ts` (each §4.2 result, replay checked first including a replay carrying `true`, absent and non-boolean field neutral, no "sent/delivered/emailed/seen/read" in any string, exact help text); `vendor-notification-presentation.test.ts` (exact-title entry, fixed copy, the existing injection and historical-safe sweeps now include it; a longer title is not recognized); `notification-destination.test.ts` (homeowner `/support`, vendor `/vendor/support`, label "Support").
- **Browser:** `support.spec.ts` operations reply results at 1440 light and 320 dark (`true`, `false`, replay with `true`, replay with `false`, absent key; exact help text; old wording absent; no banned word; axe); `homeowner-notifications.spec.ts` and `vendor-notifications.spec.ts` acknowledgement at 320 and 1440 (stored text for homeowners, controlled copy for vendors, own rows only, destination). The acknowledgement cases sit in the reader specs, which hold the notification fixtures, rather than in `support.spec.ts` (§6 D-4).

## 6. Decisions and deviations for Codex review

- **D-1.** SQL 128 SF-8c's expectation changes too. Its delta uses SF-8b's mark, and both of its requests are opened through Support. The plan named only SF-8b.
- **D-2.** SQL 130 section D changes. The plan said SQL 130 seeds its rows directly; sections A–C do, but section D drives `open_support_ticket`.
- **D-3.** The vendor reader never shows stored text (DEC-2026-065), so vendors see controlled copy: title "Support request received", description "Your support request was saved. Open Support to see its status and any replies." The stored row and the homeowner reader carry the approved A-2 text. The vendor description follows the reader's rule that every description says where to look ("Open …").
- **D-4.** The acknowledgement browser cases are in the two reader specs, not `support.spec.ts`.
- **D-5.** An account that is both operator and requester (admin + homeowner) replying on its own request runs the operator branch, as before, and is notified when it holds an A-4 role. Before C2a it was notified regardless of role.
- **D-6.** Mutation M3b (a reply notice on replay) and M6 (`participant_notification_created` true for every non-replayed call) were added to the plan's five.

## 7. Verification

### 7.1 Unchanged surfaces (local isolated stack `phase5-isolated`, clean replays)

Fingerprint query: the 7.5D record's Appendix A (functions = name, identity arguments, ACL, definition md5; relations; columns; triggers; indexes; policies).

| Measure | Base `3e71bbd` (243 migrations) | C2a (244, latest `20261208001000`) |
|---|---|---|
| Money (`scripts/promotion-money-fingerprint.sql`) | `61 \| eb3f9702d45f9f22e61f6a7da17349c4` | same |
| Functions excluding the two restated and the new helper | `875 \| 97c0995115b3fdecb202cf47b0efa8f4` | same |
| All functions | `877 \| 6d8d462b3ac4b2024fcdc85d5ecce2c2` | 878 (the helper added; two bodies restated) |
| Relations / columns / triggers / indexes / policies | `221 \| beee5243…` / `2130 \| abbfd679…` / `230 \| 59aecda0…` / `524 \| e547d705…` / `154 \| f31814e7…` | same |
| `open_support_ticket(uuid,text,text,uuid)` | `37da03e4…`, `{postgres, service_role, authenticated}` | `59edec1d6e971a6de631b9d401655d78`, same ACL |
| `post_support_message(uuid,uuid,text)` | `6fa634c8…`, same ACL | `efc268990cbdc46a7e5d6b0f73a93f8d`, same ACL |
| `private.support_notice_recipient(support_tickets)` | — | `b8efda041375f44dad929b0c64d80fca`, owner only |
| `support_is_requester`, `my_support_tickets`, `support_ticket_detail`, `admin_support_queue`, `support_first_response_at`, `admin_detect_sla_breaches`, `notify_user`, `has_role`, `support_message_insert`, `support_ticket_json`, `add_support_note`, `admin_update_support_ticket`, `support_is_operator`, `support_response_deadline`, `route_support_ticket`, `support_ticket_stamp` | recorded (SQL 138 Z) | same, same ACLs |
| `notifications` policies / grants | 5 / `{postgres=arwdDxtm, service_role=arwdDxtm, authenticated=arwd}` | same |

### 7.2 Results

| Check | Result |
|---|---|
| Clean replay (`stack.sh reset`, 244 migrations) | pass; latest `20261208001000` |
| SQL 138 | 94/94 |
| Full SQL suite (`supabase test db`, isolated stack) | 131 files / 9,881 tests, PASS |
| `scripts/support-concurrency.mjs` | pass (S1 one acknowledgement; S8 one message, one notice, one `false/true` result and five `true/false`) |
| Unit (`vitest run`) | 92 files / 1,554 tests pass |
| Typecheck (`tsc --noEmit`) | pass |
| ESLint (changed files) | pass |
| Secret scan (`scripts/scan-secrets.mjs`) | pass |
| `git diff --check` | pass |
| Build (synthetic `NEXT_PUBLIC_SUPABASE_*`, CI's values) | `EXIT=0`; the hosted project reference appears nowhere under `.next` |
| Browser (changed specs) | `support.spec.ts`, `homeowner-notifications.spec.ts`, `vendor-notifications.spec.ts`: 43/43, including the 6 new cases |

### 7.3 SQL mutations

Each mutant replaced the migration's functions on the isolated stack, SQL 138 ran, and the migration was restored (md5s back to `59edec1d…`, `efc26899…`, `b8efda04…`; SQL 138 94/94 again).

| Mutant | Caught by (first failures) |
|---|---|
| M1 drop the role check | B (A-4): admin-only and roleless openers acknowledged (3 failures, then the file stops on an error) |
| M2 drop the requester predicate | G (rows 6–7 notify the homeowner); H matrix; H rows 6–7 (3 failures) |
| M3 notify before the replay return | B: recipients and the acknowledgement shape (2 failures, then the file stops on an error) |
| M3b reply notice on a replayed operator reply | C: the replay returns `true` and writes a second notice (2 failures) |
| M4 acknowledgement carries the related request and provider | B: the vendor's and the homeowner's acknowledgements about a job (2 failures) |
| M5 a support message instead of a notice | B: no acknowledgement row, recipients (13 failures, then the file stops on an error) |
| M6 `participant_notification_created` true on every non-replay | C (requester message), G (rows 3, 6, 7), I (3 failures) |

7/7 caught.

## 8. Rollout and rollback (each hosted step needs the owner's separate authorization)

1. Codex reviews this PR; exact-head CI.
2. Before merge (DEC-2026-037): read-only readback, then `supabase db push --linked --dry-run` (expect only `20261208001000`), then `supabase db push --linked`. **Done 2026-11-30 ET on the owner's instruction (§8.1).**
3. Readback after the push (done, §8.1; repeat per §8.2 before merge): the migration is recorded; `open_support_ticket` `59edec1d…`, `post_support_message` `efc26899…`, the helper `b8efda04…` with no client execute; the money fingerprint `61 | eb3f9702…`; the "Not changed" md5s in SQL 138 Z.
4. Immediately before merge: the §8.2 verification, with its stop conditions.
5. Merge is the release. Then Production READY and a look-only check, separately authorized.

### 8.1 Hosted push (2026-11-30 ET, owner instruction "please push any migrations")

Run from this branch at `c16003f`, project linked to production. The owner's instruction came before Codex's implementation review and before exact-head CI finished (the PR run was in progress; the push-event run was cancelled as superseded).

| Step | Result |
|---|---|
| Read-only readback before | 243 migrations, latest `20261207001000`; `20261208001000` not recorded; `open_support_ticket` `37da03e4…` and `post_support_message` `6fa634c8…` (= base), grants `{postgres, service_role, authenticated}`; helper absent; "not changed" aggregate `d648b5ac68ba17bf3365db86b0ba3fb5` (equal to the local replay after C2a); notifications policies 5; money `61 \| eb3f9702…` |
| `supabase db push --linked --dry-run` | would push only `20261208001000_phase7_c2a_support_notices.sql` |
| `supabase db push --linked` | applied 01:05:30–01:05:37 UTC (2026-12-01 UTC; 2026-11-30 20:05 ET) |
| Readback after | 244 migrations, latest `20261208001000`; `open_support_ticket` `59edec1d…`, `post_support_message` `efc26899…`, same grants; helper `b8efda04…`, owner only (`anon`, `authenticated`, `service_role` cannot execute); "not changed" `d648b5ac…`; policies 5; money `61 \| eb3f9702…` — every value equal to the local replay |
| Dry run again | remote database is up to date |

From this point production writes acknowledgements and the narrowed reply notices. The deployed application ignores the new result key until this PR merges. Merge, Production READY and any production check remain separately authorized.

### 8.2 Before merge: verification commands (prepared 2026-11-30 ET; not run)

The migration is already on hosted (§8.1), so no push is expected. These steps confirm hosted still matches this PR immediately before the owner-authorized merge. Each needs the owner's authorization when it is run. All of them are read-only unless a stop condition is reached.

Run from this branch's worktree, linked to project `vugqqyemuptlvcieihww`, with the pinned CLI (`.phase5-local/tools-linux/node_modules/.bin/supabase`, 2.116.0):

1. `git rev-parse HEAD` → the head Codex reviewed, and `git status --short` empty.
2. `supabase db query --linked -f scripts/support-notices-readback.sql -o table`
3. `supabase db query --linked -f scripts/promotion-money-fingerprint.sql -o table`
4. `supabase db push --linked --dry-run`

**Expected values**

| Row (step 2) | Expected |
|---|---|
| `c2a_recorded` | `1` |
| `latest` | begins `20261208001000` (or a later migration merged and pushed since, named in its own record) |
| `migrations` | `244` (or more, by exactly the later migrations named above) |
| `open_support_ticket` | `59edec1d6e971a6de631b9d401655d78 {postgres=X/postgres,service_role=X/postgres,authenticated=X/postgres}` |
| `post_support_message` | `efc268990cbdc46a7e5d6b0f73a93f8d {postgres=X/postgres,service_role=X/postgres,authenticated=X/postgres}` |
| `helper` | `b8efda041375f44dad929b0c64d80fca {postgres=X/postgres}` |
| `helper_client_execute` | `none` |
| `not_changed` | `d648b5ac68ba17bf3365db86b0ba3fb5` |
| `notifications_policies` | `5` |
| Step 3 | `61 \| eb3f9702d45f9f22e61f6a7da17349c4` |
| Step 4 | "Remote database is up to date." |

**Stop conditions** (stop, do not merge, report to the owner and Codex):
- **S-1.** `c2a_recorded` is `0`, or the helper is `absent`. Hosted lost or never kept the migration. A push is then a new hosted write: it needs a fresh owner authorization, run as `--dry-run` first, which must list only `20261208001000`.
- **S-2.** Any md5, ACL, `helper_client_execute`, `not_changed` or policy count differs from the table. Something changed hosted outside this PR. Investigate before any write.
- **S-3.** Step 3 differs from `61 | eb3f9702…`. Money functions changed. Stop regardless of C2a.
- **S-4.** Step 4 lists any migration. Hosted is behind `main` or this branch. Do not push as part of the C2a merge.
- **S-5.** The head or tree differs from what Codex reviewed, or exact-head CI is not green.
- **S-6.** Any command needs a credential typed into chat, or prints one. Stop; credentials go only into the CLI's own prompt or the local secret store (CFG-013).

The migration is additive and compatible with the live application: the old admin screen ignores the new key, and the new screen shows the neutral "Reply saved." if the key is ever absent. **Rollback** is forward only: a reviewed migration that restores the two `20261103001000` bodies (and may leave the unused helper). Stored acknowledgements stay as ordinary notices.

### 8.3 Merge and release status (recorded 2026-12-01 ET, from GitHub only)

Observed read-only through GitHub at about 11:55 UTC; nothing hosted was queried:
- **Merged.** #232 was merged from the owner's account at 2026-12-01 11:48:02 UTC as `main` `fe63602`. The head at merge was `8cf721a` (the conflict resolution described in the handoff); its code, migration, tests and scripts equal the `0e0ff24` that Codex reviewed.
- **Deployment, as GitHub records it.** Vercel created Production deployment `8194647150` for `fe63602` at 11:48:48 UTC, with status `success` ("Deployment has completed"). This is Vercel's report to GitHub. Production READY was not checked in Vercel, and no production behavior was verified.
- **Post-merge CI on `fe63602`.** Analytics privacy run 46639930867 passed. CI run 46639930855 was still in progress when this was recorded.
- **Not recorded in the repository:** whether §8.2's pre-merge readback ran, and Codex's review of the conflict resolution at `8cf721a`. They are not marked as done here.
- **Still pending, each under its own owner authorization:** production verification of C2a, and a hosted readback if the owner wants §8.2's checks after the fact. No migration push is expected; §8.1 already applied it.

## 9. Still open

Part B (FD-C groups 1–10); G3-05; G3-02; PD-3; PD-4; FD-H; F1; the O2 owner-session check, HQ-6 test alert, first SLA scan and first webhook check; Phase 7 acceptance.
