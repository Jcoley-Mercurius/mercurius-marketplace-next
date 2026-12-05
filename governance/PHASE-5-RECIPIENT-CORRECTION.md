# Operator correction of the reviewed invitation recipient (TRACE-163, DEC-2026-075)

**Status:** IMPLEMENTED on branch `claude/admin-recipient-correction` (from `main` `1e72e6c`).
Committed and opened as PR #245 (owner instruction 2026-12-03). The owner merged #245 at
2026-12-04 00:16 UTC (merge `cfccdd3`; no review recorded on GitHub), which deployed the
panel. Migration `20261209001000` is on hosted (pushed 2026-12-03, §5.1). Forward fix
`20261210001000` is in follow-up PR #251 and is on hosted (pushed 2026-12-04 01:04 UTC,
§5.3). The same migration and SQL tests reached `main` first through #252 (the earlier
branch commit `d195b73`), merged by the owner 2026-12-04 12:43 UTC (merge `2137c46`);
#251 now carries only this record.
Owner instruction 2026-12-03 ET (verbatim in [OWNER-APPROVALS](OWNER-APPROVALS.md)).

## 1. Problem, characterized before change (`main` `1e72e6c`)

- The invitation recipient is `lower(btrim(application->>'email'))` of the
  `vendor_application_versions` row bound to `vendor_onboarding` (TRACE-063). Five functions
  read it: `private.vendor_account_link_recipient` (used by account linking, invitation
  binding, binding while suspended, binding on acceptance and the activation role grant),
  `vendor_prepare_invitation`, `vendor_claim_invitation`, `vendor_invitation_overview` and
  `vendor_account_link_overview`.
- A misspelled address could not be fixed in place. Editing `vendor_applications` records a
  new application version (`vendor_record_application_version`). Rebinding to it
  (`vendor_begin_review`) resets onboarding to `review`, advances its revision, and leaves
  every accepted checklist item on the superseded version (`vendor_evidence_current`).
  Owner item 7 forbids that.
- The provider record is created with a name only (`vendor_start_onboarding_review`).
  `contractors.email` is not derived from the application on this path. Only the
  existing-provider path (TRACE-105) writes it. So owner item 2's provider contact email
  has nothing to update.
- The panel's expiry help said "The emailed link itself lasts 24 hours". TRACE-107 already
  replaces that link with `/invitation/open`, valid until the invitation expires, for every
  dispatch that stores a key. Its hosted rollout is recorded as incomplete (TRACEABILITY
  TRACE-107: IN PROGRESS).

## 2. Contract

**Migration `20261209001000_vendor_recipient_correction.sql`**

- `public.vendor_recipient_corrections`: append-only (the `money_immutable` trigger); row
  level security on; every privilege revoked from `public`, `anon`, `authenticated` and
  `service_role`. Columns:
  - contractor, application version and onboarding revision;
  - submitted, previous and corrected address;
  - superseded attempt, reason, actor and timestamp;
  - unique idempotency key.

  The corrected address is stored normalized. It is at most 254 characters and must match
  the same pattern every invitation command applies.
- `private.vendor_reviewed_recipient(contractor, version)`: the newest correction for that
  version, else the snapshot address. The five functions above now read the recipient from
  it, and are otherwise unchanged. A later application version starts from its own
  submitted address.
- `public.vendor_correct_recipient(contractor, expected_recipient, recipient, reason, key) returns jsonb`:
  - **Access:** admin only (`vendor_require_operator`, 42501). `authenticated` may execute
    it; `anon` and `service_role` may not.
  - **Replays:** an exact replay returns the original result. Any other reuse of the key
    is a conflict.
  - **Lock:** the onboarding row first, the same lock the invitation and linking commands
    take.
  - **Refusals:**
    - a missing reason or key;
    - a malformed address;
    - a rejected onboarding;
    - a linked account;
    - a superseded or closed application version;
    - an `expected_recipient` other than the current one (stale screen);
    - the current address itself;
    - a live attempt whose dispatch is `started` or `unknown`.
  - **Writes:** the live attempt (prepared, Auth-accepted or legacy delivered) is closed as
    `revoked`, with a `vendor_invitation_events` row "Superseded by recipient correction:
    <reason>". Then the correction row.
  - **Never touches:** `vendor_applications`, application versions, onboarding status or
    revision, evidence, `contractors`, roles, Auth or email.
- The overviews add `submitted_email`. The invitation overview also adds
  `recipient_corrections` (with operator email), and per attempt `dispatch_recipient`,
  `dispatched_at` and `open_link` (a TRACE-107 key is stored).

**Admin panel** (`/admin/applications`, the Provider invitation section)

- "Edit recipient" opens a "Corrected email" field. It checks the format, refuses the
  current address and allows 254 characters at most.
- "Save recipient" confirms with a required "Reason for change". The confirmation names
  old → new and states that a live invitation is revoked and no email is sent.
- The readback must show the new recipient and no live attempt. The Provider account panel
  then re-reads.
- Both panels show "Submitted by applicant" when it differs from the recipient. The
  invitation panel lists the corrections.
- The control is hidden once an account is linked, on a superseded version and when
  onboarding is rejected. It is disabled, with the reason shown, while a dispatch is
  unreconciled.
- **Expiry help** now reads: "The invitation email's link works until this expiry; a sent
  invitation shows its own link's validity."
- **Each Auth-accepted attempt** shows "Sent to" and "Email link". The link is either
  "Valid until the invitation expires (…)" or "Auth link, valid 24 hours: lapses/lapsed …". `open_link`
  is true only for a key stored at or after the verified hosted template time (§5.2).

## 3. Decisions taken while building (for owner and Codex review)

1. **Correction is a separate record, keyed to the application version.** The snapshot,
   and with it the submitted address, stays immutable. This is the only shape that keeps
   item 7, because a new version reopens review and strands the checklist.
2. **"Superseded" is recorded as `revoked`** with that evidence text, not as a new attempt
   status. A new status would change the check constraint, the one-live index, the queues
   and both panels.
3. **Refused while an account is linked.** Linking proved the account against the
   recipient, and activation proves it again
   (`private.vendor_grant_activation_role`). Changing the recipient underneath would block
   activation. The path is release, correct, then link.
4. **Refused while a dispatch result is unknown.** Auth may have invited the old address.
   Reconcile or record the refusal first (unchanged commands).
5. **An unconfirmed Auth user** created by an earlier invite of the misspelled address is
   left in Auth. Deleting Auth users is a hosted action outside this slice. It cannot accept
   the revoked attempt or open its link (SQL 139).
6. **Link validity labelled per attempt, not changed.** The mechanism that makes the link
   match the expiry is TRACE-107. This slice states, from database facts, which link each
   sent email carried. "Valid until the invitation expires" assumes TRACE-107's hosted
   template is in place, the same assumption `r0_invitation_attention` already makes.
   **Owner confirmed** on 2026-12-03 ET that the template was pasted ("Yes, the template was
   pasted"). The hosted acceptance later that day showed the template in Auth was not the
   TRACE-107 one until a re-paste between 16:14 and 17:14 UTC. A stored key alone
   therefore overstated the link, and forward fix `20261210001000` (§5.2) replaces the
   key-presence rule with a verified cutoff.
   `ExistingProviderAccess` still shows the 24-hour text and is left as it was.

## 4. Evidence

Local evidence is in §4.1, still to come is in §4.2, and hosted steps are in §5.

### 4.1 Local evidence (`phase5-isolated`)

- **Migrations:** the stack reset applied all 245 migrations. The CLI then reported the
  known storage health-check timeout; `schema_migrations` showed `245 | 20261209001000`.
  The `dispatched_at` column fix was then applied to `vendor_invitation_overview`
  directly.
- **SQL 139** (new): 0 failures, 0 errors. It covers:
  - who may run the command, the table and function privileges, and row level security;
  - every refusal, and that a refusal records nothing;
  - the record's fields;
  - that onboarding, the provider record, evidence, events, versions and the application
    email are unchanged;
  - replay, key conflict, and no rewrite or delete;
  - linking at the submitted address refused and at the corrected address accepted;
  - prepared and sent invitations superseded; the old address cannot accept;
  - a new dispatch to the corrected address, reconciled;
  - a started or unknown dispatch blocks the correction; a linked account blocks it;
  - a second correction, and a new application version;
  - `open_link`, `dispatch_recipient` and `dispatched_at`.
- **Neighbouring SQL suites, 0 failures:** 001 (new table registered in both Phase 5
  lists), 031, 033, 034, 037, 038, 075, 076, 077, 088.
- **Unit:** `tests/unit/recipient-correction.test.ts` 12/12.
- **Lint and typecheck:** ESLint clean on the changed files. `tsc --noEmit` reports nothing
  in them.

### 4.2 Browser evidence

Production build (synthetic env, `EXIT=0`), `tests/e2e/invitation-operations.spec.ts`
20/20, including the four new tests and the updated help-text assertion. The first run
found two problems, both fixed:

- **Panel.** A refused correction showed only the generic confirmation error.
  `describeError` now shows the database's own reason.
- **Test.** The test address collided with the fixture applicant's email.

The two queue layout tests timed out under host load 8–12 on that run and passed on the
rerun. `account-linking` and `invitation-binding` 32/32.

### 4.3 Not run locally

The full SQL suite after a clean reset, the full browser suite, and the Edge suites
(`vendor-invite` is unchanged). CI runs them.

## 5. Rollout (each step owner-authorized)

Per DEC-2026-037, in this order:

1. Codex review.
2. Readback and dry run of `20261209001000` on hosted, then the push.
3. Merge, which deploys the panel.

The migration is additive and needs no `vendor-invite` change. The panels read the new
fields as optional, so the current site keeps working on the newer schema.

### 5.1 Hosted push (owner: "push the migration", 2026-12-03 ET)

Pushed before Codex review, on the owner's instruction. Any change Codex asks for in the
SQL is therefore a forward-fix migration, not an edit to `20261209001000`.

- **Readback before the push:**
  - 244 migrations applied, latest `20261208001000`; `20261209001000` absent.
  - No correction table or new functions.
  - Replaced-function definitions md5 `b4c7026d…`.
  - 20 onboarding rows, 1 live invitation attempt.
- **Dry run:** would push only `20261209001000_vendor_recipient_correction.sql`; no seeds or
  roles. The file was identical to commit `9ac033a` (blob `615a397b…`).
- **Push:** applied 15:48:09 UTC.
- **Readback after the push:**
  - 245 applied, latest `20261209001000`.
  - The table exists, with row level security on and the immutability trigger present.
  - 0 corrections. No privilege on the table for `anon`, `authenticated` or
    `service_role`.
  - `vendor_correct_recipient` executable by `authenticated` only.
  - The four readers still granted to `authenticated`; all five readers use the resolver;
    `dispatched_at` reads `started_at`.
  - 20 onboarding rows and 1 live attempt, unchanged.
- **Dry run after:** "Remote database is up to date".
- **Live site before merge:** it runs the pre-change panels against the new schema.
  Function signatures are unchanged and the readbacks only gain fields, so nothing
  changes for operators until the merge deploys the new panels.

### 5.2 Forward fix: verified open-link cutoff (`20261210001000`)

Owner instruction 2026-12-03 ET, verbatim: "yes, add the cutoff migration to #245".

**Why.** The TRACE-107 hosted acceptance ([PHASE-5-INVITATION-OPEN-LINK.md](PHASE-5-INVITATION-OPEN-LINK.md),
PR #246) showed that keyed emails sent before the owner's template re-paste carried the
24-hour Auth link:

- 11 keys stored from 2026-10-22 onward, and no opens;
- a keyed dispatch at 16:07:29 UTC, accepted with no open;
- the next keyed dispatch, whose key was stored 17:14:32.40 UTC, opened through
  `/invitation/open`.

Without the fix, three readers took a stored key to mean the email carried the open link:

- `open_link` in `vendor_invitation_overview` (this slice);
- the `link_lapsed` check in `r0_invitation_attention`;
- the `link_lapsed` check in `r0_provider_access_queue` (TRACE-107).

**Change.**

- `private.provider_invitation_open_link_since()` returns `2026-12-03 17:14:32+00`.
- `private.provider_invitation_open_link_sent(source, attempt)` is true only for a key
  stored at or after that time. Both helpers are revoked from every client role.
- The three readers use it and are otherwise unchanged.
- **Why the key's `created_at`:** it is written between the claim and the Auth invite,
  the moment closest to the template render.
- **Why this cutoff is safe:** any cutoff after 16:07:29 and at or before 17:14:32
  classifies every hosted dispatch identically.
- **Unchanged:** `provider_invitation_open`, the open path itself. A pre-cutoff key never
  appeared in an email.

**Hosted effect at readback.**

- No live keyed attempt predates the cutoff, so no queue item changes today.
- Closed pre-cutoff attempts are labelled with the Auth link in the panel, which is what
  their emails carried.

**Tests.**

- SQL 077, 3 new assertions. On both paths, a key stored before the cutoff reports
  `link_lapsed` again; a key stored exactly at the cutoff counts as an open link.
- SQL 139, 2 new assertions: a pre-cutoff key reports `open_link` false, and the cutoff
  value itself.

**Rollout.** #245 had already merged when this commit was pushed to its branch, so the
fix travels in follow-up PR branch `claude/trace-163-open-link-cutoff`. Per
DEC-2026-037, `20261210001000` is read back, dry-run and pushed to hosted before that PR
merges (done, §5.3).

**Before the push:**
- the deployed panel labels closed pre-cutoff attempts "Valid until the invitation
  expires", although their emails carried the Auth link;
- the queues would not flag a pre-cutoff attempt's lapsed link.

No live attempt is affected (§5.2, hosted effect).

### 5.3 Hosted push of `20261210001000` (owner: "yes, push the migration to hosted", 2026-12-03 ET)

- **Readback before:**
  - 245 applied, latest `20261209001000`; neither helper existed.
  - `r0_invitation_attention`, `r0_provider_access_queue` and `vendor_invitation_overview`
    still used the key-presence check. Combined definitions md5 `92fd955d…`.
  - 12 keys, 1 live attempt.
  - The file matched the committed blob `45d31e1f…`.
- **Dry run:** would push only `20261210001000_invitation_open_link_cutoff.sql`; no seeds or
  roles.
- **Push:** applied 2026-12-04 between 01:04:38 and 01:04:46 UTC.
- **Readback after:**
  - 246 applied, latest `20261210001000`.
  - The cutoff reads `2026-12-03 17:14:32+00`.
  - No client role (`anon`, `authenticated`, `service_role`) can execute either helper.
  - All three readers use the helper. They are still executable by `authenticated` and
    not by `anon`.
- **Effect:**
  - Of 12 keys, 1 now counts as an open link (the TRACE-107 acceptance test); the other
    11 count as the Auth link they carried.
  - The single live attempt (submitted, keyed, before the cutoff) is already past its
    expiry, so the queue reports it as expired either way.
  - No queue reason changed.
- **Dry run after:** "Remote database is up to date".
- **Deployed panel:** it reads `open_link` from the database. Its "Email link" labels
  were correct from the push, before #251 merges; #251 carries no code change.

