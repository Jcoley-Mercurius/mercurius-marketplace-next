# Phase 8 S2b: notification table hardening, offline characterization and proposed migration scope (TRACE-170)

**Status:** for Codex review. §1–§6 are the offline characterization (records only). §7 records the implementation the owner authorized on 2026-12-15 ET (local implementation and a review PR only).
**Base:** `main` `a24b178` (#307 merge). **Prepared by:** Claude, 2026-12-15 ET, on branch `claude/phase8-s2a-closeout-s2b-characterize`.
**Governs:** roadmap Phase 8; inventory A-3 ([Phase 8 inventory](PHASE-8-SECURITY-RECOVERY-INVENTORY.md)); scope-freeze §3.6 P8-1; PD-10; MPS §10 ("auditable"); M1 F-2 ([M1 repair plan](PHASE-7-AUDIT-COMPLETENESS-M1-REPAIR-PLAN.md) §1.3). Builds on the [S0/S1 handoff](PHASE-8-S0-S1-CODEX-HANDOFF.md) §4 "S2b", which it updates.

**Method:** migrations, SQL tests, `src/`, `supabase/functions/` and `scripts/` at `a24b178`, read from source only. No local stack was started or reset, and nothing was queried. The only running local stack belongs to another project and was not touched. R3 (hosted, 2026-12-12 ET) found hosted `public.notifications` identical to the clean replay, and no migration has been added since `2fdf8a8`, so the source answer is expected to equal hosted. The proposed first test pins this on a replay before anything changes (§4, step 1).

## 1. Summary

1. **The open question in the handoff is settled from source: `authenticated` holds INSERT on `public.notifications`.** `20260903160000_phase2_client_grant_hardening.sql:7` grants `SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO authenticated`, and no later migration revokes any of them on this table. Together with the policy "Admins can insert notifications", any admin can insert any message for any user with a direct API call. That insert is not audited (§2.3).
2. **The application writes one column, `read_at`, and only through UPDATE.** `src/` has no client INSERT or DELETE on `notifications`, no Edge function writes it, and every producer in the database is `SECURITY DEFINER` (§2.4, §2.5).
3. **Nothing in the repository uses the direct admin INSERT.** No admin screen, route, Edge function or script inserts as an admin user. No existing audited command sends a free-form admin message (§2.3).
4. **The proposed migration is additive in effect:**
   - revoke INSERT and table-level UPDATE from `authenticated`;
   - grant UPDATE on `read_at` only;
   - drop the admin INSERT policy;
   - optionally add a nullable dedupe key.

   The live app keeps working between the push and the deploy (§4).
5. **Three existing SQL assertions change on purpose** (119 ×2, 135 ×1); the error text changes from an RLS violation to `permission denied`, with the same SQLSTATE `42501` (§5).

## 2. Findings

### 2.1 Table, RLS and policies

`public.notifications` (`20260427132942`), 11 columns: `id`, `user_id`, `type`, `severity`, `title`, `body`, `link`, `related_request_id`, `related_contractor_id`, `read_at`, `created_at`. RLS enabled, not forced. `REPLICA IDENTITY FULL` and the `supabase_realtime` publication (`20260729105050`). Severity check `info|warning|success|critical` (`20260730012329`). One trigger: M1-A's `audit_capture_communication`, AFTER INSERT (`20261215001000`).

| Policy | Command | Rule |
|---|---|---|
| Users can view own notifications | SELECT | `auth.uid() = user_id` |
| Users can mark own notifications read | UPDATE | USING and WITH CHECK `auth.uid() = user_id`: row-scoped only, every column |
| Users can delete own notifications | DELETE | `auth.uid() = user_id` (M1 F-2; kept, Q-S2-4) |
| Admins can view all notifications | SELECT | `has_role(auth.uid(), 'admin')` |
| Admins can insert notifications | INSERT | WITH CHECK `has_role(auth.uid(), 'admin')`: any `user_id`, any content |

### 2.2 Grants (from source)

| Role | Privileges on `public.notifications` | Source |
|---|---|---|
| `anon` | none | Phase 2 `REVOKE ALL ON ALL TABLES … FROM PUBLIC, anon, authenticated` (line 6); no later grant |
| `authenticated` | SELECT, **INSERT**, UPDATE, DELETE (table level) | Phase 2 line 7; `20260729105050` had granted SELECT, UPDATE, DELETE earlier |
| `service_role` | ALL | `20260729105050`; Phase 2 line 8 |

The handoff said that whether `authenticated` holds INSERT was not established offline. The Phase 2 grant settles it from source, and the M1 repair plan's F-2 already states it. Hosted equality rests on R3; the replay test in §4 step 1 pins it.

### 2.3 Admin INSERT and the audit path

- **Direct path:** with the INSERT grant and the admin policy, an admin session can `POST /rest/v1/notifications` with any `user_id`, `type`, `title`, `body` and `link`.
- **Audit:** M1-A's trigger copies a message into the innermost open capture of its transaction. With no capture open it returns without recording (`20261215001000`, line 143). A direct insert opens no capture, so it leaves no audit row, actor or reason.
- **Audited admin paths that exist:** M1-A captures the messages of eight commands: `admin_transition_job_status_expected`, `create_job_offer`, `record_job_operation`, `admin_record_waiver_adjustment`, `admin_decide_dispute`, `moderate_job_review`, `admin_suspend_package` and `admin_propose_replacement`. Each one sends messages only as a consequence of its own audited action. **None sends a free-form admin message.**
- **Use in the repository:** none. `src/` has no `.insert` on `notifications` (only `src/hooks/useNotifications.ts`, `src/lib/ownNotificationsController.ts` and `src/components/vendor/VendorNavCounts.tsx` touch the table; §2.4). No Edge function references notifications. Scripts touch the table only as `postgres` (fixture cleanup `delete from public.notifications …`).
- **Q-S2-2, offline answer:** no repository flow needs a direct admin insert, and no audited command carries one. The proposal therefore **removes** the direct path rather than routing it. A new "admin sends a message" command would be a product feature with its own MPS basis and is not proposed. **Codex decision:** is removing the direct path an acceptable reading of A-3's "audited admin insert" (Q-S2b-1)?
- **Observation, outside S2b:** other admin-invoked producers sit outside M1-A's capture set, for example `admin_send_itemized_quote`, `admin_return_quote_proposal`, `admin_publish_package_draft` and `admin_record_appointment`. Each is `SECURITY DEFINER` and is not affected by S2b. Whether their messages need capture is a question for M1's register (D-1), not this slice.

### 2.4 Current application writes (`src/` at `a24b178`)

| File | Operation | Columns written | Filter and return |
|---|---|---|---|
| `src/hooks/useNotifications.ts:128` (mark one) | UPDATE | `read_at` | `id`, `user_id = own`, `read_at is null` |
| `src/hooks/useNotifications.ts:153` (mark all) | UPDATE | `read_at` | `user_id = own`, `read_at is null` |
| `src/lib/ownNotificationsController.ts:249` (mark ids, chunked) | UPDATE | `read_at` | `user_id = own`, `id in (…)`, `read_at is null`; returns `id, read_at` |
| `src/lib/ownNotificationsController.ts:138, 158, 217`; `VendorNavCounts.tsx:29` | SELECT | none | own rows; `COLUMNS` = `id, type, severity, title, body, link, related_request_id, read_at, created_at` |

- No client sets `read_at` back to null, inserts or deletes.
- Every write needs UPDATE on `read_at` only, plus SELECT on the filter and returned columns (`id`, `user_id`, `read_at`), which the table-level SELECT grant keeps.
- Recheck this table before the migration is written.

### 2.5 Producers (all `SECURITY DEFINER`)

The latest definitions in `supabase/migrations/` that write the table were scanned. There are 32 functions: `notify_user` and 31 callers or direct inserters, five of them inserting directly (`private.create_job_offer_internal`, `private.record_matching_run`, `admin_send_package_draft`, `admin_send_promotion_for_vendor_approval`, `admin_suspend_package`).

**Every one is `SECURITY DEFINER`.** None depends on the `authenticated` INSERT grant or on the admin INSERT policy, so revoking them changes no producer. Caveats:
- this is a text scan of migration source, coarse on overloads;
- the replay test in §4 step 1 should assert, from `pg_proc`, that no function writing the table is `SECURITY INVOKER`.

### 2.6 Existing tests that touch these rules

| Test | Today | After S2b |
|---|---|---|
| `119_vendor_notification_readback.sql:136, 138` | a vendor's direct insert fails with `42501: new row violates row-level security policy for table "notifications"` | still refused, same SQLSTATE, text `42501: permission denied for table notifications`. Expected string changes |
| `135_notification_producer_acceptance.sql:698` | an UPDATE of `title` on other accounts' rows returns `ok` (0 rows under RLS) | refused `42501` (no column privilege). Expectation changes from `ok` to `42501`; the next assertion (no row titled `Changed`) stays |
| `119`, `130` mark-read and delete cases | recipient sets `read_at`, deletes own rows | unchanged |
| `143_audit_communication_capture.sql:1190` | `update … set title` inside a capture | runs as `postgres`; unchanged |
| `001_phase2_security_contract.sql` | no row for `notifications` | add nothing here; the new suite owns the pin |
| `scripts/*concurrency*.mjs` cleanup | `delete … ` as `postgres` | unchanged |

## 3. What S2b does not change

Recipient SELECT and DELETE (Q-S2-4). Admin SELECT. `service_role` ALL. Realtime publication and replica identity. Any producer function, `notify_user`, the money fingerprint or the matcher pin. The M1-A trigger and capture tables. `src/`.

## 4. Proposed migration scope (for Codex to bound; not authorized)

One additive migration, `supabase/migrations/20261218001000_phase8_s2b_notification_hardening.sql` (the next free slot after `20261217001000`), and one new SQL suite, `supabase/tests/146_phase8_s2b_notification_hardening.sql`. Two commits, so the change is reviewable against a pinned baseline:

1. **Characterize first (test only, passes on `a24b178`).** On a clean replay, pin:
   - the table grants of the three roles;
   - the five policies by name, command and expression;
   - RLS on;
   - the single trigger;
   - no `SECURITY INVOKER` function in `public` or `private` that writes `public.notifications`.
2. **Migration plus the flipped expectations**, sketched below:

   ```sql
   -- 1. Column-scoped recipient UPDATE (A-3; P8-1). Keeps the row policy.
   revoke update on table public.notifications from authenticated;
   grant update (read_at) on table public.notifications to authenticated;
   -- 2. No direct client INSERT (A-3: admin messages only through audited commands).
   revoke insert on table public.notifications from authenticated;
   drop policy "Admins can insert notifications" on public.notifications;
   -- 3. Dedupe key (Q-S2-3; optional, see Q-S2b-2). No producer writes it in S2b.
   alter table public.notifications add column event_key text
     check (event_key is null or length(event_key) between 1 and 200);
   create unique index notifications_user_event_key
     on public.notifications (user_id, event_key) where event_key is not null;
   ```

   - No `CONCURRENTLY`: branching and `db push` run each file in one transaction. The index is on a new column that is null on every row.
   - `event_key` is not added to the M1-A audit copy.
   - Clients cannot write it: no INSERT grant, and UPDATE is limited to `read_at`.

**New suite assertions:**
- A recipient can set and clear `read_at` on an own row.
- A recipient cannot change `title`, `body`, `link`, `type`, `severity`, `user_id`, the related ids or `event_key` on an own row (`42501`).
- A recipient cannot change another user's row.
- A direct INSERT by an admin, a provider, a homeowner and `anon` is refused (`42501`).
- One M1-A-captured command (for example `admin_suspend_package`) still inserts its message and captures it.
- `notify_user` and one non-captured producer still insert.
- If the key is included: two inserts with one `event_key` for one user, where the second is refused with `23505`, or ignored if Codex chooses ignore semantics (that would need a producer-side `on conflict`, which is not in S2b). The same key for two users is allowed.

**Acceptance (unchanged from the handoff, plus the two edits in §2.6):**
- the new suite;
- the full SQL suite with 119 and 135 updated;
- the concurrency suites;
- a clean replay;
- the money fingerprint and the matcher pin unchanged;
- the bell and notification browser specs green;
- CI green.

**Release (DEC-2026-037):** a dry run, then `db push` before merge, each separately authorized by the owner. The migration is safe on the live site before the deploy: the deployed app writes only `read_at` (§2.4).

**OV-1, answered 2026-12-15 ET:** Deploy to production is on, production branch `main` ([S2a packet](PHASE-8-S2A-REVIEW-PACKET.md) §10.2a). So:
- merging this PR applies `20261218001000` on production if it has not been pushed;
- a push before merge leaves nothing for the merge to apply;
- **a merge before the authorized dry run and push would apply it untested against production.**

The PR therefore carries "do not merge before the authorized push" in its description, until the owner and Codex decide the general rule (§10.2a, item 2).

## 5. Questions for Codex

| # | Question |
|---|---|
| Q-S2b-1 | A-3 says "audited admin insert". Is removing the direct admin INSERT (policy and grant), with admin-caused messages only through existing audited commands, acceptable? Or does Codex want an audited admin-message command, which would need an MPS basis first (Q-S2-2)? |
| Q-S2b-2 | Dedupe key: include it in S2b with no producer writing it, or defer it to the first producer slice that needs it? If included: refuse (`23505`) or ignore? Note that recipient DELETE (kept) lets a deleted key be inserted again, so the key dedupes delivery, not history |
| Q-S2b-3 | Accept the two-commit order (pin first, then migrate) and the expectation edits to tests 119 and 135 |
| Q-S2b-4 | Revoke table UPDATE and grant `UPDATE (read_at)`, rather than a policy-level column check (RLS cannot restrict columns). Confirm |
| Q-S2b-5 | Local evidence needs a clean replay on the `phase5-isolated` stack, which needs a reset. Earlier slices treated a local reset as a separate owner authorization (S1 Q4). Is that still required for S2b's implementation PR? |

## 6. Not done

- No hosted read, write, dry run, push or migration.
- No local stack started, reset or queried.
- No change to `src/`, `supabase/` or tests.
- Recipient DELETE stays out of scope (Q-S2-4).
- Booking, payment, scheduler and email stay closed.
- AG-1, K-10 and K-12 stay open.

## 7. Implementation for review (2026-12-15 ET)

**Authority:** the owner's instruction of 2026-12-15 ET: implement S2b under TRACE-170 from `main` `91c6905` (#308 merge), on a disposable local stack, and open a PR for Codex review. It settles Q-S2b-1 (remove the direct admin path), Q-S2b-2 (defer the dedupe key), Q-S2b-3 (pin first, then migrate), Q-S2b-4 (column grant) and Q-S2b-5 (a disposable local stack is authorized). No hosted read, dry run, push or merge is authorized.

**Branch:** `claude/phase8-s2b-notification-hardening`, worktree `../mm-phase8-s2b-impl`. The main checkout's uncommitted edits were not touched.

### 7.1 Commits

| Commit | Change |
|---|---|
| 1, pin | New suite `146_phase8_s2b_notification_hardening.sql`, test only, written against the unchanged schema: **64/64 on a clean replay of `91c6905`** (253 migrations, latest `20261217001000`) |
| 2, migrate | Migration `20261218001000_phase8_s2b_notification_hardening.sql`; suite 146's expectations moved to the new state (66/66); 119 ×2 and 135 ×1 as §2.6 |
| 3, deviation | Three more "unchanged" pins on `public.notifications`, which §2.6 missed and the full suite found (§7.4): 130 test 2 (policy count 5 → 4); 138 tests 93–94 (policy count 5 → 4; `relacl` `authenticated=arwd` → `authenticated=rd`) |

The migration, under `lock_timeout = '2s'`:
- `revoke update` from `authenticated` at table level, then `grant update (read_at)`. The table-level REVOKE also removes column grants, so it runs first.
- `revoke insert` from `authenticated`.
- `drop policy "Admins can insert notifications"`. Plain `DROP POLICY`, not `IF EXISTS`, so a hosted drift fails the push loudly instead of passing silently.

There is no dedupe key and no change to `src/`, producers, `notify_user`, the M1-A objects or realtime.

### 7.2 What suite 146 pins and exercises

- **P (pins):**
  - RLS on, not forced; replica identity FULL; in `supabase_realtime`.
  - The eleven columns.
  - Table and column privileges of `PUBLIC`, `anon`, `authenticated` and `service_role`.
  - The policies by name, command, roles and expressions; the one trigger.
  - Of the **34** functions in `public` and `private` that write the table, none is `SECURITY INVOKER`. Six insert directly (including `notify_user`) and 28 call `notify_user`; none updates or deletes. §2.5's text scan counted 32.
  - `notify_user`: one overload, no EXECUTE for `PUBLIC`, `anon` or `authenticated`.
- **B (behaviour as each role; every probe rolled back):**
  - The recipient's `read_at` writes exactly as `ownNotificationsController` and `useNotifications` issue them; clearing `read_at`.
  - Each other column on an own row.
  - Cross-account writes, including the admin's.
  - Direct INSERT by the admin, vendor, homeowner and anon.
  - `notify_user` called by each client role.
  - `notify_user` as its owner.
  - `admin_suspend_package` as the admin: one vendor message, captured in `private.audit_communications` and bound to its correction row with `communication_count` 1.
  - Recipient SELECT and DELETE; admin SELECT; anon refused.

### 7.3 Before and after

| Behaviour | Before (`91c6905`) | After (`20261218001000`) |
|---|---|---|
| `authenticated` table privileges | DELETE, INSERT, SELECT, UPDATE | DELETE, SELECT, plus UPDATE (`read_at`) |
| Policies | 5 | 4 (admin INSERT dropped) |
| Recipient sets or clears `read_at` on an own row | allowed | allowed (unchanged) |
| Recipient changes `id`, `user_id`, `type`, `severity`, `title`, `body`, `link`, the related ids or `created_at` on an own row | allowed (1 row) | refused, `42501 permission denied for table notifications` |
| Title update aimed at other accounts' rows | runs, 0 rows | refused, `42501` |
| Admin direct INSERT, to anyone | allowed, **no audit copy** | refused, `42501` |
| Vendor or homeowner direct INSERT | refused, `42501` RLS violation | refused, `42501` permission denied |
| anon direct INSERT | refused, `42501` permission denied | unchanged |
| `notify_user` called by admin, vendor, homeowner or anon | refused, `42501 permission denied for function notify_user` | unchanged |
| `notify_user` as owner; `admin_suspend_package` writes and captures | yes | yes (unchanged) |
| Recipient SELECT and DELETE of own rows; admin SELECT of all | yes | yes (unchanged) |

### 7.4 Evidence (local, `phase5-isolated` stack, synthetic data only)

The stack's project id is `mercurius-phase5-isolated`, on ports 5552x. It was started for this slice and reset only by it. The other running local stack belongs to another project and was not touched. CLI 2.116.0 (repository `node_modules`, linked into the ignored `.phase5-local/tools-linux`, as in S1 R1).

| Step | Head | Result |
|---|---|---|
| Clean replay of `main` | `91c6905` | 253 migrations, latest `20261217001000`, equal to the files |
| Suite 146 before the migration | commit 1 | **64/64** |
| Suite 146 after applying `20261218001000` | commit 1's suite | 27 failures, every one an intended flip (P-3 ×4, P-4, B-2 ×14, B-3 ×8). B-1, B-4, B-5, P-6 and P-7 unchanged |
| Suite 146 after the expectation edits | commit 2 | **66/66** |
| Reset, then full SQL suite (`phase5-db.sh test`) | commit 2 | 139 files, 10,515 tests; **3 failures**: 130 test 2 and 138 tests 93–94, the pins in D-1. Nothing else |
| All 47 CI concurrency scripts, in CI order | commit 2 + 138 edit | **46 exit 0**. `phase5-retention-hold-coordination` exit 1 at "The hold waits on the lock Storage's transaction holds": a 1.5 s lock-timing race under host load 8–16 that does not touch notifications. Rerun alone: exit 0 (below) |
| Reset, then full SQL suite (CI's "verify clean replay") | commit 2 + 138 edit | 1 failure: 130 test 2 (fixed in commit 3) |
| **Final:** prepare, clean reset, full SQL suite | `09eacd3` (commit 3) | 254 migrations, latest `20261218001000`; **139 files, 10,515 tests, PASS** |
| `phase5-retention-hold-coordination` rerun | `09eacd3` | **exit 0** |
| Notification unit tests (7 files) | commit 2 | **272/272** |
| Full unit suite (`npm run test:unit`) | `09eacd3` | **111 files, 1,995 tests, pass** |
| `npm run lint`; `npm run scan:secrets` | commit 2 | exit 0 (7 existing warnings in `prototypes/`); pass |

**Not run locally:**
- CI's lifecycle job (a second stack, which this 5.6 GB host cannot hold alongside the first). Suite 146 was run through plain `psql`, as that job runs it, and starts with `create extension if not exists pgtap`.
- Typecheck, build and the browser shards: there is no `src/` change. The three notification browser specs stub `/rest/v1/notifications` with an in-memory store and never reach the database.

CI on the PR head is the acceptance for those.

### 7.5 Release prerequisites (before merge)

Deploy to production is on, with production branch `main` (§4, OV-1). **Merging this PR applies `20261218001000` on production.** So before merge, each step separately authorized by the owner:

1. **Dry run:** `supabase db push --linked --dry-run`. It should list exactly `20261218001000`.
2. **Push:** `supabase db push --linked`.
3. **Migration-history readback:** a read-only check that hosted `supabase_migrations.schema_migrations` holds `20261218001000`. Ideally also a SELECT-only read of the hosted policies and `relacl`/`attacl` on `public.notifications`, to compare with suite 146's pins.

**7.5a Dry run, run 2026-12-15 ET (owner authorization of the dry run only):**
- **Pre-flight:**
  - PR #309 open at `ed41912`; `main` `91c6905` unchanged;
  - PR CI run 49638507994 success on `ed41912` (six jobs);
  - the CLI is 2.116.0 from the repository;
  - linked ref `vugqqyemuptlvcieihww` ("mercurius-marketplace") in both the worktree and the main checkout.
- **Run:** `supabase db push --linked --dry-run`, once, 2026-12-16T01:31:11Z–01:31:13Z UTC, exit 0. The output was "Would push these migrations: • 20261218001000_phase8_s2b_notification_hardening.sql", with JSON `upToDate:false`, `migrations` = exactly that file, and no seeds or roles.
- **What this shows:** hosted holds every migration through `20261217001000`, and nothing past it is unexpected.
- **Not done:** no push, no readback, no other hosted read.
- **Next:** the push (step 2) and the migration-history readback (step 3), each needing its own authorization.

**7.5b Push, run 2026-12-15 ET (owner authorization of the push only):**
- **Pre-flight:**
  - PR #309 open at `4083e16`; `main` `91c6905` unchanged;
  - nothing under `supabase/` changed since `ed41912`; migration sha256 `b2b46347…e9e006`;
  - CLI 2.116.0 from the repository; linked ref `vugqqyemuptlvcieihww`;
  - a fresh dry run, 2026-12-16T03:32:21Z–03:32:26Z UTC, exit 0, again listed exactly `20261218001000_phase8_s2b_notification_hardening.sql`, with no seeds or roles.
- **Run:** `supabase db push --linked --yes`, once, 2026-12-16T03:32:33Z–03:32:40Z UTC, exit 0. The output was "Applying migration 20261218001000_phase8_s2b_notification_hardening.sql...", with JSON `dryRun:false`, `migrations` = exactly that file, and no seeds or roles. The log has no secret-pattern lines.
- **Not done:** no migration-history readback, no other hosted read, no merge.
- **Next:** the migration-history readback (step 3), with its own authorization. Then Codex review and the owner's merge.

**7.5c Migration-history readback, run 2026-12-15 ET (owner authorization of the readback only):**
- **Run:** one SELECT on `supabase_migrations.schema_migrations` via `supabase db query --linked -f`, 2026-12-16T03:39:28Z–03:39:36Z UTC, exit 0. The log has no secret-pattern lines.
- **Result:**
  - `20261218001000` recorded once, named `phase8_s2b_notification_hardening`, with 6 statements: the migration's `set lock_timeout`, 3 grant changes, the policy drop and `reset lock_timeout`;
  - 254 recorded migrations, equal to the 254 files in `supabase/migrations/`; latest `20261218001000`; none later. The last three are `20261216001000`, `20261217001000`, `20261218001000`.
- **Not done:** no policy or grant comparison on hosted (Q-S2b-6 still open), no other hosted read, no merge.
- **Next:** Codex review, then the owner's merge. A merge applies nothing new.

**7.5d Hosted policy and grant comparison, run 2026-12-15 ET (owner authorization of this read only; answers Q-S2b-6):**
- **Run:** one SELECT via `supabase db query --linked -f`, 2026-12-16T03:41:16Z–03:41:20Z UTC, exit 0. It inlines suite 146's pins P-1..P-7 as catalog reads (no temp objects, no data rows read) and adds suite 138's `relacl` literal. The log has no secret-pattern lines.
- **Result: 18 of 18 match the suite's expected values:**
  - P-1: RLS on, not forced, replica identity FULL; in `supabase_realtime`;
  - P-2: the eleven columns, no dedupe key;
  - P-3: `authenticated=DELETE,SELECT`; `service_role` unchanged; one column grant, `authenticated.read_at=UPDATE`; `authenticated` may UPDATE only `read_at` and may not INSERT; `anon` holds nothing; `relacl` equals suite 138's literal;
  - P-4: the four policies, identical by name, command, roles, USING and WITH CHECK; "Admins can insert notifications" absent;
  - P-5: one trigger, `audit_capture_communication`;
  - P-6: 34 writers (as §7.2), none SECURITY INVOKER;
  - P-7: one `notify_user`; no EXECUTE for `anon`, `authenticated` or PUBLIC.
- **Not done:** no behavioural probe on hosted (B-1..B-5 run only locally), no data read, no merge.

Only then merge, which then applies nothing new. If the readback disagrees, stop and record it. Rollback, if ever needed, is a forward fix that restores the grants. The deployed app writes only `read_at`, so the push is safe before the deploy.

### 7.6 Open for Codex

- **D-1:** the suite 130 and 138 edits (§7.1 commit 3) go beyond the three assertions named in §2.6 and the owner's instruction. They are the same kind of intended change: one literal each.
- **D-2:** the writer count is 34, not 32 (§7.2).
- **Q-S2b-6 (answered):** the owner authorized the hosted comparison; it ran after the push and matched all 18 pins (§7.5d).
- The M1 D-1 observation (§2.3, admin producers outside M1-A's capture set) is unchanged and out of scope.


### 7.7 Merge and post-merge record (2026-12-15 ET; recorded on branch `claude/phase8-s3-security-headers`)

- **Merge:** the owner merged PR #309 at 2026-12-16T04:17:11Z UTC (23:17 ET on 12-15), head `1605082`, as `main` `bf8ec44`. `main` had not moved from `91c6905`, so `bf8ec44`'s tree equals `1605082`'s (`2905612…`). No GitHub review is recorded on #309; Codex review of the implementation (§7.6) is still outstanding.
- **Production readback on the PR:** the readbacks that #309 carries were made **before** the merge, each under its own owner authorization: migration history (§7.5c, 03:39:28Z) and the hosted policy and grant comparison, 18 of 18 equal to suite 146 and suite 138 (§7.5d, 03:41:16Z). The migration was already applied (§7.5b), so the merge applied nothing new. **No hosted read was made after the merge**; that the hosted state is unchanged since 03:41Z is expected, not observed.
- **GitHub checks on `bf8ec44` (read 04:28–04:47Z):**
  - CI run 49716992458 (push, attempt 1): `backend` success 04:27:54Z, `lifecycle` success 04:31:02Z, `application` success 04:33:09Z, `browser (1)` success 04:41:50Z, `browser (3)` success 04:41:59Z, `browser (2)` success 04:45:57Z; run success, completed 04:45:58Z;
  - "Supabase Preview" success, 04:18:18–04:18:28Z (no output read);
  - Vercel commit status "Deployment has completed", 04:17:40Z. Production READY and the serving deployment were **not** verified (no Vercel read).
- **Not done:** no post-merge hosted read, behavioural probe, Vercel read, rerun or deployment action.
