# Phase 7 C2a — support acknowledgement and reply-notice plan (TRACE-162)

> **Update 2026-11-30 ET:** the owner approved Part A (A-1..A-7) as written at `9217600`, including Codex's conditions 1–4, as [DEC-2026-073](DECISION-LOG.md). Part B stays open. Implementation for review: [C2a record](PHASE-7-SUPPORT-NOTICES-C2A.md). The text below is unchanged from the reviewed plan.

**Status: plan only, 2026-11-30 ET.** Nothing here is approved or built. Codex's technical review is clear subject to conditions (§1.2); the owner's decisions are pending. No code, test, migration, hosted query, push, merge or deploy is part of it.

- **Part A (A-1..A-7) awaits the owner's approval.**
- The owner's instruction to commit this plan and open the PR is **not** a policy approval.
- Part B's ten groups are separate choices, and none is approved.

- **Base:** `main` `3c69802` (#229 merged). PR #230 (O2 step C evidence) is open and untouched.
- **Package:** C2 of the [scope-freeze proposal](PHASE-7-SCOPE-FREEZE-PROPOSAL.md) §7.1, narrowed to C2a by Codex (§1).
- **Inputs:**
  - [NM-1](PHASE-7-NOTIFICATION-CONTRACT.md) §4.1, §5.5 (N-SUP-01..03), §6, §7;
  - [7.5D](PHASE-7-SUPPORT-FIRST-REPLY-7-5D.md) R-2, F-1, D-1;
  - [C1](PHASE-7-NOTIFICATION-EVIDENCE-C1.md);
  - DEC-2026-010, DEC-2026-054, DEC-2026-063, DEC-2026-065, DEC-2026-068.

## 1. Codex technical directions (2026-11-30 ET, relayed by the owner)

These are Codex's technical directions. **They are not owner approvals.**

1. Preserve all eleven NM-1 §6 groups, with payment events separate from payout events. Replace the blanket in-app rule with an explicit channel and fallback for each group.
2. Keep C2a limited to:
   - the support acknowledgement;
   - the inaccessible-ticket reply notice (7.5D F-1).
3. Proposed acknowledgement:
   - Title: "Support request received".
   - Body: "Your support request has been saved. You can view its status and any replies in Support."
4. Notify only an authorized participant who can access the linked ticket.
   - Do not broaden ticket access.
   - Map homeowner-filed, vendor-filed, operator-filed and schedule-exception tickets explicitly.
5. The acknowledgement is a notification, never a support message. It must not set `first_response_at` or stop the T-8 clock.
6. Prove atomicity, rollback, existing replay behavior, recipient isolation, valid destinations and unchanged fingerprints. Do not claim idempotency beyond what the command supports.
7. Treat display templates as presentation only. G3-05's stored and API exposure stays unresolved until separately decided.
8. Preserve every migration, hosted-push and release authorization gate.

### 1.1 Preliminary Codex directions on §6 (conversation review, 2026-11-30 ET, relayed by the owner)

These are a conversation review, not a GitHub review. They are technical directions, not owner approvals.
- **Q-1:** change SQL 128 SF-8b in C2a, because its expected behavior changes. This does not complete F1 and does not accept the Phase 7 gate.
- **Q-3:** include truthful wording for the admin reply result in C2a. It must distinguish the saved reply from whether a participant notification was created, and never imply inbox delivery or that somebody read it. This plan therefore adds A-7 and §4.2.
- **Q-2 and Q-4:** these stay open for source review. §4.1 documents the exact proposed predicate and the additive result field, with compatibility for existing callers.

### 1.2 Codex plan review at `129b51a` (conversation review, 2026-11-30 ET, relayed by the owner)

Codex reviewed this plan at `129b51a` against `main` `3c69802`. This is a conversation review, not a GitHub review. It is a technical review, **not an owner approval**. Codex's recommendation on Part A is not recorded as approval.

- **Q-1 accepted:** SQL 128 SF-8b changes within C2a. F1 stays open.
- **Q-2 accepted:** the proposed helper (§4.1) keeps requester access and additionally requires the `homeowner` or `vendor` role.
- **Q-3 accepted:** C2a includes truthful admin reply-result and help wording (§4.2).
- **Q-4 accepted:** `participant_notification_created` reports only this call's notification insertion. It is `false` for a replay and for a requester's message. The admin screen checks `replayed` before it interprets the boolean.

**Implementation conditions:**
1. Test eligibility against the actual `my_support_tickets` and `support_ticket_detail` functions, including legacy, admin-only and mixed-role accounts (§4.3).
2. Document that eligibility is decided when the notice is created. A later role change does not change stored notices (§4.1).
3. Preserve replay, transaction rollback, T-8 behavior, existing grants, ticket access and both fingerprints.
4. A result without the notification field shows the neutral "Reply saved." fallback, with no inference about whether a notification was created (§4.2).

**State:** the technical plan review is clear, subject to these conditions and the final head's CI. Owner policy A-1..A-7 stays pending until the owner approves it. Implementation and merge wait for that approval and the owner's plan-release authorization. No hosted action, and no O2 test, scan or check, is authorized.

## 2. Owner decision card

Recommendations only. Part A is the C2a decision. Part B is the rest of FD-C (G3-01) and authorizes no work.

### 2.1 Part A — C2a policy choices for approval (group 11: support acknowledgement and response)

**Awaiting the owner's approval.** None of A-1..A-7 is approved.

| ID | Choice | Recommendation |
|---|---|---|
| A-1 | Acknowledgement channel and fallback | **Channel:** one in-app notice to the requester when they open a request through Support. **Fallback:** the Support page itself. It already confirms "Request <number> sent. Replies appear below." and lists the request with its status. No email. |
| A-2 | Wording | Codex's proposal (§1 item 3). Link `/support`, which the vendor reader already maps to `/vendor/support`. No ticket number, subject or free text, so G3-05 does not arise. Type `support`, severity `info`. |
| A-3 | Which requests are acknowledged | **Only requests opened through Support** (`open_support_ticket`). None for the tickets that commands create (§3.1 rows 5–10). Each of those already confirms on its own screen, and a dispute already sends "Dispute received" (N-FUL-09). |
| A-4 | Who may receive an acknowledgement | The requester, **only if** the account holds the `homeowner` or `vendor` role. Those roles can open `/support` or `/vendor/support`. An admin-only account gets none: `/support` sends it away and its notifications reader maps `/support` to the overview. It already receives the queue notice N-SUP-01. |
| A-5 | Reply notice (F-1) | An operator reply notifies the ticket's user **only when that user can open the ticket**. That means they opened it themselves, or it predates `opened_by` (the existing `private.support_is_requester` predicate, evaluated for the recipient), and they hold a role from A-4. Provider- and operator-filed schedule exceptions then notify **no one**. Ticket access is unchanged. |
| A-6 | Classification | Transactional, in-app. Retention follows every other notice (G3-06 open). |
| A-7 | Admin reply-result wording (Codex Q-3) | Replace "Reply sent to the requester" and "A reply is visible to the requester" ([page.tsx:154](../src/app/admin/tickets/page.tsx#L154), [:158](../src/app/admin/tickets/page.tsx#L158)). Those statements are false on items no participant can open. The proposed wording is in §4.2. It reports only what this attempt saved and created, never delivery or reading. |

### 2.1.1 Why A-7 is needed

Today the admin screen confirms every reply with "Reply sent to the requester". On provider- and operator-filed items, no participant can open the reply. After A-5, no notification is created for them either.

### 2.2 Part B — the other ten groups (FD-C, for a later decision)

"Exists" and "absent" are from NM-1 at `main`. Every row is a recommendation. **Approved 2026-12-06 ET as written, with group 4's notice (option (a)), by [DEC-2026-078](DECISION-LOG.md) (closeout K-3); the group 4 copy is in the [M2 plan](PHASE-7-MATCHING-MEASUREMENT-M2-PLAN.md) §7. Approval builds nothing.**

| # | MPS §10 group | Channel | Fallback | Producer state and where any work goes |
|---|---|---|---|---|
| 1 | Account/invite verification | Email: Supabase Auth verification and recovery; provider invitation (custom SMTP) | User resend from sign-in or "forgot password"; operator re-invite (invitation operations) | Exists. No change |
| 2 | Request submission and coverage outcome | On-screen confirmation and the coverage message | The dashboard's request list and its state | No message. A notice would sit in `submit_service_requests`, which is money-fingerprinted |
| 3 | Provider offer and expiry reminder | Offer: in-app to the provider, read on `/vendor/notifications` (DEC-2026-065). Reminder: none | The offer and its expiry in Jobs & Requests | Offer exists. Reminder: G3-02 (DEC-2026-010 keeps timing inactive) |
| 4 | Match acceptance/decline/exhaustion | Acceptance: in-app to the homeowner. Decline/exhaustion: in-app to the homeowner when their consent or a new search is needed | The dashboard state (awaiting consent, still searching) | Acceptance exists; its wording defect is PD-4. Decline/exhaustion are absent; the producer is in the matcher, so M2. Alternative: dashboard state only, which removes M2's producer |
| 5 | Quote received/revised/expiring/accepted/declined | In-app to the other party. "Expiring": none | The request on the homeowner dashboard; the job in vendor Jobs & Requests | Received exists; declined goes to admins only; accepted absent; expiring absent. Accepted and declined-to-provider need a fingerprint check first. Expiring is G3-02 |
| 6 | Schedule confirmation/change/cancellation | In-app to both parties | Appointment details on the dashboard and in vendor Jobs | Exists. G3-05 homeowner free text: presentation only (§1 item 7). G3-04 and G2-03 → PD-4 |
| 7 | Job started/completed/confirmation reminder | In-app to the homeowner. Reminder: none | The dashboard's completion confirmation and the 48-hour window | Exists. Reminder inactive |
| 8 | Payment success/failure/refund | In-app to the homeowner. Email decided with FD-H at R1 | The booking's payment state | Absent. PD-3, money package; unreachable before R1 |
| 9 | Dispute opened/updated/resolved | In-app to the homeowner. Provider not notified (DEC-2026-054) | Dispute details on the dashboard | Exists. One title for update and resolution (C1 O-4); operator notes verbatim (G3-05) |
| 10 | Payout scheduled/paid/failed | In-app to the provider. Email decided with FD-H at R1 | Earnings & Payouts | Absent. PD-3; payouts inactive |
| 11 | Support acknowledgement and response | Part A | Part A | C2a |

## 3. Behavior today (characterized at `3c69802`)

- **Access:** `private.support_is_requester(t)` is `t.user_id = auth.uid() and (t.opened_by is null or t.opened_by = auth.uid())` ([20261103001000:180](../supabase/migrations/20261103001000_phase6_support_disputes.sql#L180)).
  - `my_support_tickets` and `support_ticket_detail` use it.
  - `/support` (homeowner) and `/vendor/support` (vendor) both render `SupportCenter`.
  - `opened_by` defaults to `auth.uid()` through the `support_ticket_stamp` trigger.
- **`open_support_ticket`** ([:192](../supabase/migrations/20261103001000_phase6_support_disputes.sql#L192)):
  - any signed-in caller;
  - advisory lock on caller and key;
  - same key with the same content: returns `replayed: true` before any notice;
  - same key with different content: `22023`, no write;
  - a new key is a new ticket;
  - writes one N-SUP-01 row per admin; nothing to the requester.
- **`post_support_message`** ([:245](../supabase/migrations/20261103001000_phase6_support_disputes.sql#L245)):
  - the message is keyed by author and key; a replay returns before any notice;
  - a requester's message notifies every admin;
  - an operator's message notifies `t.user_id` "Mercurius replied on <number>" with `/support`, **whatever the ticket's origin** (F-1).
- **First reply:** `private.support_first_response_at` is computed from `support_ticket_messages` (`author_role = 'operations'`, `visibility = 'participant'`). There is no stored column; a notification cannot change it.
- **Notifications:** no dedupe key or unique constraint (NM-1 §4.1). Duplicate prevention is each command's own guard.

### 3.1 Ticket sources and who is notified

| # | Source (live function) | `user_id` | `opened_by` | Who can open it | Acknowledgement after C2a | Operator-reply notice after C2a |
|---|---|---|---|---|---|---|
| 1 | Homeowner via Support (`open_support_ticket`) | homeowner | homeowner | homeowner | **new:** homeowner | homeowner (unchanged) |
| 2 | Vendor via Support (`open_support_ticket`) | vendor | vendor | vendor | **new:** vendor (shown at `/vendor/support`) | vendor (unchanged) |
| 3 | Admin-only account via Support | admin | admin | admin, requester view | none (A-4) | **changed:** none (A-4); was the admin with a `/support` link it cannot open |
| 4 | Legacy, before 6.10 (`opened_by` null) | requester | null | requester | — | requester if A-4 holds (unchanged otherwise) |
| 5 | Schedule exception by the homeowner (`record_job_operation`, `respond_to_reschedule_request`) | homeowner | homeowner | homeowner | none (A-3) | homeowner (unchanged) |
| 6 | Schedule exception by the provider (`record_job_operation`) | homeowner | provider | **no one** | none | **changed:** none (F-1); was the homeowner |
| 7 | Schedule exception by an operator (`record_job_operation`) | homeowner | admin | **no one** | none | **changed:** none (F-1); was the homeowner |
| 8 | Dispute (`homeowner_raise_dispute`), dispute appeal (`appeal_dispute_resolution`) | homeowner | homeowner | homeowner | none (A-3; "Dispute received" exists) | homeowner (unchanged) |
| 9 | Review appeal (`appeal_job_review`) | homeowner | homeowner | homeowner | none (A-3) | homeowner (unchanged) |
| 10 | Plan stop request (`homeowner_request_plan_stop`) | homeowner | homeowner | homeowner | none (A-3) | homeowner (unchanged) |

The implementation confirms every row against the live function bodies before writing. A source found to differ goes back to Codex.

## 4. Implementation scope (after approval)

### 4.1 Database

One migration, provisionally `20261208001000_phase7_c2a_support_notices.sql`:
- **New helper: the proposed predicate (Q-2, accepted by Codex, §1.2).**

  ```sql
  create function private.support_notice_recipient(t public.support_tickets) returns uuid
  language sql stable set search_path = '' as $$
    select t.user_id
    where t.user_id is not null
      and (t.opened_by is null or t.opened_by = t.user_id)
      and (coalesce(public.has_role(t.user_id, 'homeowner'), false)
           or coalesce(public.has_role(t.user_id, 'vendor'), false))
  $$;
  revoke all on function private.support_notice_recipient(public.support_tickets) from public, anon, authenticated;
  ```

  - **Ticket access:** the second clause is `private.support_is_requester(t)` with the viewer set to `t.user_id`. It is true exactly when the recipient could list and open the ticket through `my_support_tickets` and `support_ticket_detail`. The helper only reads. It changes no predicate, policy or grant, so no access is broadened.
  - **Route access:** the role clause matches the two guards that render `SupportCenter`.
    - `(homeowner)/layout.tsx` admits `homeowner`.
    - `vendor/layout.tsx` admits `has_role(…, 'vendor')`.
    - An admin-only account passes neither and receives nothing (A-4).
  - **Timing (condition 2):** eligibility is decided when the notice is created, under the ticket's row lock in `post_support_message` and the key's advisory lock in `open_support_ticket`. A role granted or removed later does not retroactively add, change or remove a stored notice.
  - **Privileges:** `stable`, not `security definer`. It runs inside the two definer functions and is revoked from every client role.
  - `has_role` is in the Z definition list. Calling it changes nothing about it.
- **`open_support_ticket`, `create or replace`:**
  - after the ticket insert, on the non-replay path only, `notify_user(recipient, 'support', 'info', 'Support request received', <A-2 body>, '/support', null, null)` when the helper returns a recipient;
  - here `t.user_id = t.opened_by = auth.uid()`, so the helper reduces to the role check;
  - related request and contractor ids are null, so the destination is Support;
  - signature, grants, return shape, the replay branch and the admin loop are unchanged.
- **`post_support_message`, `create or replace`:**
  - The operator branch notifies the helper's recipient instead of `t.user_id`, and nobody when it returns null.
  - **Additive result field (Q-4, accepted by Codex, §1.2):** `participant_notification_created` (boolean).
    - It reports only **this call's** notification insertion: `true` only when this call inserted an in-app notification for a participant.
    - It is `false` for an operator reply with no eligible recipient, for any replay (the replay returns before any notice), and for a requester's message (that notifies admins, not a participant).
    - It describes the row this call wrote, not delivery or reading.
    - The existing keys `message_id` and `replayed` are unchanged.

    ```sql
    -- sketch: the result of private.support_message_insert, plus one key
    return result || jsonb_build_object('participant_notification_created', notified);
    ```

  - **Compatibility of the field with existing callers** (checked at `3c69802`):
    - `SupportCenter.tsx:157` reads only `error`.
    - `admin/tickets/page.tsx:150` reads only `error`; it changes in §4.2.
    - `scripts/support-concurrency.mjs:79` reads `->>'message_id'`.
    - SQL 103, 128, 129 and 135 read `replayed`, `message_id` or refusals.
    - `support.spec.ts` matches the request arguments.
    - The generated type is `Returns: Json`, so no type regeneration is needed.
    - No caller compares the whole result object.
    - An old client on the new database ignores the key.
    - A new client on an old database cannot occur in the planned order (push before merge). If the key is ever absent, the admin screen shows the neutral "Reply saved." with no inference about notification creation (§4.2, condition 4).
  - Everything else is unchanged.
- **Not changed:**
  - `support_is_requester`, `my_support_tickets`, `support_ticket_detail`, `admin_support_queue`;
  - `support_first_response_at`, `admin_detect_sla_breaches`, routing and deadlines;
  - RLS, grants, `notify_user`, the notifications table;
  - every other ticket source, both fingerprints.
- Forward-only: a rollback is a reviewed migration restoring the previous bodies.

### 4.2 Application

- `src/lib/vendorNotificationPresentation.ts`: an exact-title entry for "Support request received". **Presentation only** (§1 item 7).
- The homeowner reader already shows the stored text, and the A-2 text holds no free text.
- No admin notifications-reader change; admins receive no acknowledgement.
- **`src/app/admin/tickets/page.tsx` (A-7, Codex Q-3).** The proposed wording awaits the owner's approval. The screen checks `replayed` first; only a non-replayed result has its `participant_notification_created` value interpreted (Q-4).

| Result | Proposed confirmation |
|---|---|
| New reply, `participant_notification_created: true` | "Reply saved. An in-app notification was created for the requester." |
| New reply, `false` | "Reply saved. No in-app notification was created, because no participant can open this request." |
| `replayed: true` (checked first, whatever the boolean) | "This reply was already saved by an earlier attempt. This attempt created no notification." |
| Not replayed, notification key absent | "Reply saved." (neutral; no inference about notifications, condition 4) |
| Internal note (unchanged) | "Internal note saved" |

  - **Help text:** "A reply is visible to a participant who can open this request. An internal note is visible to operations only."
  - No wording says "sent", "delivered", "emailed", "seen" or "read".
- The requester's `SupportCenter` is unchanged; it ignores the new key.
- No other UI change.

### 4.3 Tests and evidence

New **SQL 138** (`supabase/tests/138_support_notices_c2a.sql`):

| Area | Assertions |
|---|---|
| Rows and recipients | Homeowner and vendor opens write exactly one acknowledgement each: exact type, severity, title, body and `/support`; null related ids. N-SUP-01 still writes one row per admin. No row reaches the linked job's provider or another homeowner. An admin-only opener gets none; an admin who also holds `homeowner` gets one |
| Replay (only what exists) | Same key and content: `replayed: true`, no second acknowledgement. Same key, different content: `22023`, no row. A different key creates a second ticket and a second acknowledgement; this is characterized, not called deduplication. A replayed operator reply writes no second notice |
| Atomicity and rollback | A test-local trigger on `public.notifications` that raises for the acknowledgement title makes `open_support_ticket` fail and leaves no ticket, event, message or admin row. The same failure on the reply notice leaves no message |
| Isolation | The recipient reads the row through RLS; other accounts read 0; `anon` gets `42501` |
| T-8 | After an acknowledged open: no `support_ticket_messages` row; `support_first_response_at` null; the queue's first-reply and overdue values equal an unacknowledged control ticket's; `admin_detect_sla_breaches` still records T-8 for an overdue acknowledged ticket |
| F-1 mapping | §3.1 rows 1–10, one operator reply each: a notice exactly where the table says. Rows 6 and 7 write no participant row, while the message is still recorded and still sets `first_response_at` (R-2 unchanged) |
| Eligibility against real access (condition 1) | For each account kind — homeowner, vendor, legacy (`opened_by` null), admin-only, admin + `homeowner`, admin + `vendor`, homeowner + `vendor` — the helper returns a recipient exactly when that account, signed in, lists the ticket through `my_support_tickets` **and** opens it through `support_ticket_detail` **and** holds `homeowner` or `vendor`. Checked by calling the real functions as the account, not a copy of the predicate |
| Eligibility at creation (condition 2) | Granting or removing a role after a notice is written leaves the stored notice unchanged; the next eligible event uses the new roles |
| Access unchanged | SQL 129 R14b refusals, and `my_support_tickets` membership, identical |
| Fingerprints | Money `61\|eb3f9702d45f9f22e61f6a7da17349c4` unchanged. The md5 of every function in §4.1 "Not changed" equals `main`. Grants on the two replaced functions are unchanged; notifications still has its five policies |
| Destinations | The homeowner destination of the row is `/support`; the vendor destination is `/vendor/support` (unit test on `notificationDestination`) |
| Result field | `participant_notification_created` is `true`/`false` exactly as in §4.1 for each §3.1 row; `false` for a replay and for a requester message. `message_id` and `replayed` are unchanged |

**Deliberate updates to existing tests**, each named in the PR:
- SQL 128 SF-8b "communication: none" becomes one participant row, in C2a, because its expected behavior changes (Codex Q-1). This does not complete F1 or accept the Phase 7 gate.
- SQL 128 SF-9 is **not** changed. It is a reply on a homeowner-opened ticket (§3.1 row 1), so it stays as unchanged-behavior evidence.
- SQL 129 R14b, lines 302–306: the homeowner notice on provider- and operator-filed items becomes none.
- SQL 103, 109 and 135 wherever a notification count after an open or a reply changes.
- SQL 119 and 130 seed their rows directly and should not change.

**Other evidence:**
- `scripts/support-concurrency.mjs`: concurrent same-key opens give one ticket and one acknowledgement; concurrent same-key operator replies give one notice.
- Unit: the presentation and destination tests above.
- Browser `support.spec.ts`:
  - a homeowner opens a request, sees "Support request received", and its link opens `/support`;
  - a vendor sees it on `/vendor/notifications`, and it opens `/vendor/support`;
  - on `/admin/tickets`, each §4.2 result shows its exact confirmation, with mocked results for `true`, `false`, a replay (including a replay carrying `true`) and an absent key; the help text appears; no banned word appears;
  - at 320 and 1440 px.
- Mutations, each must be caught:
  - drop the role check;
  - drop the requester predicate;
  - notify before the replay return;
  - set a related request id;
  - write a support message instead of a notice.
- Evidence set: clean replay, full SQL suite, concurrency scripts, unit, lint, typecheck, secret scan, build with the synthetic env, and the changed browser specs. Exact-head CI goes in the PR body.

## 5. Gates (unchanged)

1. Codex reviews this plan. **Done at `129b51a` (§1.2): clear, subject to conditions 1–4 and final-head CI.**
2. The owner approves Part A (A-1..A-7) or amends it.
3. Implementation PR, then Codex's implementation review and exact-head CI.
4. A hosted dry run and push **before merge** (DEC-2026-037), each under its own owner authorization. Readback:
   - the migration is recorded;
   - the two function md5s match the PR;
   - the money fingerprint and the "Not changed" md5s are unchanged.
5. Merge is the release. Then Production READY and a look-only check, separately authorized.

No email, scheduler, reminder, booking, payment or matcher change is part of C2a.

## 6. Questions for Codex

| ID | Question | State |
|---|---|---|
| Q-1 | Change SQL 128 SF-8b in C2a? | Accepted (§1.2); F1 stays open |
| Q-2 | The role and ticket-access predicate | Accepted (§1.2): requester access kept, `homeowner` or `vendor` role additionally required |
| Q-3 | Admin reply-result wording in C2a? | Accepted (§1.2). Wording in §4.2 as A-7, awaiting the owner |
| Q-4 | The additive `participant_notification_created` field | Accepted (§1.2): this call's insertion only; `false` for replay and requester messages; `replayed` checked first |

## 7. Not decided here

- Part B (FD-C for groups 1–10).
- G3-05: homeowner stored and API exposure.
- G3-02 reminders.
- G3-04, G2-03 and N-REQ-03 (PD-4).
- PD-3.
- FD-H email.
- O2's pending owner-session check, HQ-6 test alert, first SLA scan and first webhook check: each separately authorized, none run.
