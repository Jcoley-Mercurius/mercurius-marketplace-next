# Provider invitation link valid for the whole invitation (TRACE-107, DEC-2026-029)

**Status:** COMPLETE. Hosted rollout finished and accepted with an owner mailbox on
2026-12-03 (see "Hosted rollout and acceptance" below). Implemented on branch
`claude/invitation-open-link` (stacked on `claude/invitation-link-7-days`); owner was the
reviewer. Owner instruction 2026-10-13: the link in the provider invitation email must work
for the whole invitation (7 days by default) through a Mercurius-owned link ("option 1").
Hosted Auth caps its own email link at 24 hours (DEC-2026-029).

## Characterized before change (`main` `283cfe5` plus DEC-2026-029)

- `vendor-invite` claims the attempt, then calls `auth.admin.inviteUserByEmail` with
  metadata `{ invitation_attempt, invitation_kind?, business_name? }`. Auth creates the
  unconfirmed user and sends the reviewed template through Resend SMTP. A 422
  `email_exists` is a definite refusal; any other error leaves the attempt `unknown`
  (never retried). Success records the receipt (`provider_accepted`).
- The template link was `/set-password?invitation=…[&kind=existing_provider]&token_hash=…&type=invite`,
  verified from the browser after load (scanner-safe), dying with the 24-hour Auth link.
- After the password is set the browser goes to `/invitation?attempt=…`, which re-verifies
  the attempt server-side and records acceptance. Both invitation paths (application,
  TRACE-063/066; existing-provider access, TRACE-105) share the template and flow.

## Contract

Auth's invite call, refusal contract and email stay. Only the link changes, and each use
mints a fresh Auth sign-in.

**Migration `20261014001000_invitation_open_link.sql`**

- `private.provider_invitation_open_keys (source, attempt_id, key_hash, created_at)`,
  primary key `(source, attempt_id)`, `key_hash` 64 lowercase hex; and
  `private.provider_invitation_opens (source, attempt_id, opened_at)`. Row level security on,
  no policy, every privilege revoked from `public`, `anon`, `authenticated`, `service_role`.
- `public.provider_invitation_set_open_key(source, attempt, key_hash)`: only while the
  attempt's dispatch is `started` (reserved, nothing sent), once per attempt (the primary key
  refuses a second). Malformed input is 22023.
- `public.provider_invitation_open(source, attempt, key_hash) returns jsonb`: under the key
  row's lock, requires the key, a `submitted` attempt with a `provider_accepted` dispatch,
  `expires_at` in the future, and the recipient's Auth address still equal to the dispatch
  recipient; at most 10 opens per link per rolling hour (`private.provider_invitation_open_limit()`).
  Records the open and returns `{ auth_user_id, email }`. Every refusal raises the same
  P0001 "Invitation link not valid" (the limit adds detail `open_limit` for logs).
- Both functions execute only as `service_role`.
- `r0_invitation_attention` and `r0_provider_access_queue` no longer report `link_lapsed` for
  an attempt that has an open key; otherwise unchanged from `20261013001000`.

**`vendor-invite`**: after a successful claim it generates 32 random bytes (base64url, 43
characters), stores the SHA-256 with `provider_invitation_set_open_key`, then invites with
`invitation_key` in the metadata. If the key cannot be stored, the reserved dispatch is
marked `unknown` and Auth is never called. On a successful acceptance it removes
`invitation_key` from the recipient's own metadata (best effort; the database stops
honoring the key at acceptance either way).

**Template** (`supabase/templates/provider-invitation.html`): with a key, the button and
copyable link are `{{ .SiteURL }}/invitation/open?invitation=…[&kind=existing_provider]&key=…`
and the copy says the link works until the invitation expires. Without a key (a dispatch by
a `vendor-invite` that predates this change) it falls back to the 24-hour Auth link, so the
deploy order cannot produce a broken email.

**Site**

- `/invitation/open`: reads the link in the browser and shows Continue. Loading the page
  sends nothing. `referrer: no-referrer`, `noindex`. A 410 shows the generic "no longer
  valid" text with the contact path; an outage keeps the button for a retry; only a
  `/set-password?…` redirect is followed.
- `POST /api/invitations/open` (Node runtime, service key): parses and hashes the key, calls
  `provider_invitation_open`, then `auth.admin.generateLink({ type: "magiclink", email })`
  (sends no email) and returns `/set-password?invitation=…[&kind=…]&token_hash=…&type=magiclink`.
  P0001 is 410 with one message; any other failure is 503. The key is never logged.
- `/set-password` accepts `type=magiclink` alongside `invite` and `recovery`. Verifying it
  signs the provider in and confirms the address; the password and `/invitation`
  acceptance steps are unchanged.

## Decisions taken while building

- **Key in Auth metadata.** The plaintext key sits in `raw_user_meta_data` from dispatch
  until acceptance, readable by the recipient and by service-role/database administrators.
  It opens only that recipient's own invitation, the database holds only its hash, and
  acceptance removes it. Mercurius sending the email itself (keeping the key out of Auth)
  would change the reviewed TRACE-063/071 dispatch contract and was not chosen.
- **Magic link for an invited, unconfirmed user** verified against local Auth before
  relying on it: `generateLink("magiclink")` works for a user created by
  `inviteUserByEmail`; verifying it signs in and confirms the email; each token is single
  use and a newer one invalidates older ones; `user_metadata: { invitation_key: null }`
  removes only that key.
- **Opens after the password is set but before acceptance** are allowed, so a provider who
  closed the tab can finish. Acceptance ends the link.
- **Already-sent invitations** keep their 24-hour Auth links.
- **Key-store failure** marks the reserved dispatch `unknown` rather than leaving it
  `started`, matching the existing rule that a reservation is never silently retried.
  Recovery is to close the attempt and prepare a new one.

## Evidence (local)

- SQL `077_invitation_open_link.sql`: 40 assertions over both invitation paths (privileges,
  key once and only before Auth, wrong source/key, before Auth acceptance, day 3, expiry,
  changed address, hourly limit incl. rolling window and unrecorded refusals, acceptance,
  attention with and without a key).
- `vendor-invite` runtime: 23 cases (4 new: key recorded between claim and invite with the
  right source; key failure stops the send; acceptance clears the caller's own key; a
  refused acceptance clears nothing).
- Unit `invitation-open-link`: 7 (parsing, redirect path, route success hashes the key and
  ignores body-supplied addresses, malformed links, generic refusal without minting or
  logging the key, outages).
- Browser `invitation-open`: 7 (light 320 / dark 1440 with axe; GET spends nothing; meta
  referrer and robots; Continue posts the link values and follows only `/set-password`;
  invalid, outage and incomplete states).
- Local end-to-end `scripts/r0-existing-provider-access.mjs` with real Auth, the mail sink,
  served `vendor-invite` and the site: 37/37, including the rendered email, a page load that
  spends nothing, a day-3 open, single-use sign-in, a wrong key, the link ending at
  acceptance and the key removed from metadata.
- Regression: 390 unit, lint, typecheck, all 11 Edge suites, 3889/3890 SQL (the one failure,
  `003` test 16, is local data: six admin accounts in the local database).

## Hosted work (owner-authorized, in this order)

1. `supabase db push --linked` (applies `20261014001000` only).
2. Deploy `vendor-invite` from the merged commit (`verify_jwt = true`). Emails still use the
   old link until step 4; the key is stored but unused.
3. Deploy the site (adds `/invitation/open` and `/api/invitations/open`).
4. Paste the updated `supabase/templates/provider-invitation.html` into Auth → Email
   Templates → Invite (subject unchanged).
5. Acceptance with an owner-controlled mailbox: the email links to `/invitation/open`;
   Continue reaches the password step; acceptance works; the link then shows "no longer
   valid".

## Hosted rollout and acceptance (2026-12-03 UTC)

Owner instructions 2026-12-03 ET: "yes, close TRACE-107 separately and push the
migration" (the migration is TRACE-163's; this instruction is recorded verbatim in
OWNER-APPROVALS by PR #245, DEC-2026-075), then "yes, send the test invitation to my
mailbox". The owner submitted the
public application form, prepared and sent each invitation in the admin panel, and used
the emails. Every check below is a read-only readback; no record was changed by this
closeout.

**Steps 1–4, read back**

1. **Migration.** `20261014001000` is applied on hosted. The deployed
   `public.provider_invitation_open` still requires a `submitted` attempt with a
   `provider_accepted` dispatch.
2. **`vendor-invite`.** Version 102, `verify_jwt = true`. Its source was downloaded on
   2026-12-03 and is identical to `main`. Keys have been stored since 2026-10-22
   (12 keys, all on the application path).
3. **Site.** `GET /invitation/open` returns 200 (noindex, no-referrer). An empty
   `POST /api/invitations/open` returns 410.
4. **Template.** The owner pasted the template earlier, but the hosted Auth template was not
   the TRACE-107 one before 2026-12-03 16:07 UTC (see the finding below). The owner
   pasted it again between 16:14 and 17:14 UTC.

**Finding: keyed emails sent before the re-paste carried the 24-hour Auth link.**

- Test 2 was dispatched 16:07:29 UTC with a key stored, and accepted 16:14:25 UTC with
  **0 opens**. The open is required before the magic link, so that email used the Auth link.
- Before test 3 there were 11 keys and 0 opens in production. Every keyed email dispatched
  before the re-paste should be treated as having carried the 24-hour Auth link.
- **No current impact.** At readback, no live (submitted and unexpired) keyed attempt was
  dispatched before the re-paste.
- **Panel labels.** `r0_invitation_attention` and `r0_provider_access_queue` skip
  `link_lapsed` for any keyed attempt. So they would not flag such an attempt's lapsed
  24-hour link. TRACE-163's per-attempt "Email link" label has the same assumption.
  The owner instructed the fix ("yes, add the cutoff migration to #245"). It is migration
  `20261210001000` in PR #251: a key counts only if stored at or after
  2026-12-03 17:14:32 UTC.

**Step 5: acceptance, owner mailbox (plus-address), "TRACE-107 link test 3 (synthetic)"**

| Event | Source | Time (UTC) |
| --- | --- | --- |
| Dispatch, provider accepted, key stored | database | 17:14:32 |
| Email link starts `https://www.mercuriusmarketplace.com/invitation/open?invitation=…&key=…` | owner's report | — |
| Landing page first loaded | owner's report | 21:27 |
| Continue: `POST /api/invitations/open` returned 200 | owner's report | about 21:43 |
| Open recorded; the first open ever in production | `provider_invitation_opens`, 1 row | 21:43:04.8 |
| Address confirmed by the magic link | `email_confirmed_at` | 21:43:06 |
| Password set | owner's report | about 21:43:52 |
| Accepted by the invited user ("Invitation accepted") | `vendor_invitation_acceptances` | 21:44:00 |

**After acceptance**

- `invitation_key` is removed from the account's metadata, and the provider is bound to
  the account.
- Onboarding stays `review`, inactive. Marketing is off. No vendor role.
- `recovery_sent_at` stays null: `generateLink("magiclink")` does not set it, so it is not
  evidence of a magic link.

**Reuse**

- Reloading the link still shows the landing page and its "works until your invitation
  expires" copy. This is by design: a GET reads nothing and spends nothing, so mail
  scanners cannot use the link up.
- The refusal happens on Continue. The attempt is now `accepted`. The deployed
  `provider_invitation_open` requires `submitted`, so the POST returns 410 and the page
  shows "no longer valid" (SQL 077; local end-to-end 37/37).
- At closeout this was verified from the deployed definition and the attempt's state, not
  by a click. If the owner presses Continue once, that observation can be added here.

**Synthetic records left in place (owner: "The synthetic records stay put until you say
otherwise")**

- Providers "TRACE-107 link test 2 (synthetic)" and "TRACE-107 link test 3 (synthetic)".
  Each is bound to its Auth account, in `review` and inactive.
- The refused first application and its provider in review.
- Both plus-address Auth accounts. The test password is in the owner's vault.

