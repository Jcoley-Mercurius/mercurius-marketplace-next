# Phase 8 S2b: notification table hardening, offline characterization and proposed migration scope (TRACE-170)

**Status:** for Codex review. Records only. No migration, test or `src/` change is made here, and none is authorized.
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
