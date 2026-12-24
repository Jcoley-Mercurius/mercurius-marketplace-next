# Homeowner emails: go-live rehearsal and switch-on checklist

TRACE-187; sixth email added by TRACE-188; test mode added by TRACE-190. Status: **rehearsed locally; nothing is switched on.** Every step in section 3 changes
production and needs the owner's authorization for that step (AGENTS.md). This file records no
secret and no customer data.

## 1. What exists

Twelve emails to homeowners, each one email for one recorded event, alongside the in-app notice:

| Email | Sent when | Real command rehearsed |
|---|---|---|
| Provider confirmed | a request becomes scheduled with a provider; not for a one-time service inside a plan while plan checkout is open (TRACE-189) | `vendor_accept_job` |
| Quote ready | an operator sends a quote that needs an answer | `admin_send_itemized_quote` |
| Please confirm your completed service | a provider marks a service complete | `vendor_complete_job` |
| Service cancelled | a request is cancelled | `record_job_operation` (`customer_cancel`) |
| Plan ready | every service in a plan of two or more has a confirmed price | `submit_service_requests`, `vendor_accept_job`, `money_publish_snapshot` |
| Provider withdrew | the assigned provider withdraws and the request stays open | `record_job_operation` (`provider_cancel`, operator `no_show`), in SQL 158 |
| Not available yet | no eligible provider accepted the request; not after a provider withdrawal | `vendor_decline_job`, in SQL 161 |
| Your choice is needed | the preferred provider can't take the request and another eligible provider needs the homeowner's consent | `vendor_decline_job`, `consent_to_provider_fallback`, in SQL 162 |
| Appointment set | an operator records or changes the appointment; no date or time in the email (TRACE-194) | `admin_record_appointment`, in SQL 164 |
| Replacement proposed | an operator proposes a replacement provider and time after a withdrawal (TRACE-195) | `admin_propose_replacement`, in SQL 165 |
| Support reply | Mercurius replies on a support request the homeowner opened (TRACE-195) | `post_support_message`, in SQL 165 |
| Dispute update | an operator updates or decides a dispute (TRACE-195) | `admin_decide_dispute`, in SQL 165 |

Decisions: DEC-2026-090 to -101, -103, -104 and -105 (personal settings). Wording: approved by the owner for all twelve
(OWNER-APPROVALS).

## 2. What the rehearsal proved, and what it did not

SQL `157_homeowner_email_go_live` (50 checks) runs each journey through the real commands on the
local database, as the signed-in homeowner, provider and operator:

- With the switch off (as shipped), the commands work and nothing is queued.
- With it on, each command queues exactly one email for the homeowner, the in-app notice is still
  written once, and the dispatcher's claim returns the account's confirmed address.
- An email that is no longer true is not sent: provider confirmed after the work started or the
  request was cancelled; completion after the homeowner already confirmed; a quote that was
  replaced. A retried cancellation queues nothing more.
- No email is queued for a provider or an operator.

The provider-withdrew email has its own rehearsal, SQL `158_homeowner_email_provider_withdrew`
(42 checks), through the same real command: one email per withdrawal, none for a homeowner-reported
no-show or a withdrawal during `awaiting_terms`, and none once the request is cancelled or a later
withdrawal replaced it.

**Not proven by any test, and only the steps below can prove it:**

1. A real email leaving through Resend and arriving.
2. The database reaching the site within seconds (pg_net to `/api/cron/homeowner-emails`).
3. The 40-second second try running on the production host (TRACE-184).
4. The Production Resend key being allowed to read email status (TRACE-183); without it, sending
   works and the delivery counts stay empty.
5. Plan ready on production: it also needs the `plan_checkout` gate, which stays closed pending the
   money review. The other six emails do not depend on it.

## 3. Switch-on checklist

In this order. Steps 1 to 3 change nothing a homeowner can see.

1. **Confirm the migrations are on the hosted database** (read-only):
   `select version from supabase_migrations.schema_migrations where version >= '20261223001000' order by 1;`
   Expected: `20261223001000`, `20261224001000`, `20261225001000`, `20261226001000`,
   `20261227001000`, `20261228001000`, `20261229001000`, `20261230001000`,
   `20261231001000`, `20270101001000`, `20270102001000`, `20270103001000`, `20270104001000`, `20270105001000`, `20270106001000`, `20270107001000`, `20270109001000`.
   (`20270108001000`, if listed between them, belongs to the sourcing queue, TRACE-196, not to email.)
   And `select to_regproc('net.http_get') is not null;` must be true.
2. **Vercel, Production environment only:** set `CRON_SECRET` (a new random value of 16 or more
   characters) and `HOMEOWNER_EMAILS_ENABLED=true`; redeploy. `RESEND_API_KEY` and
   `RESEND_FROM_EMAIL` are already used by the owner emails. Nothing is sent yet: the database
   switch is still off, so nothing is queued.
3. **Tell the database where to ask** (the same secret as step 2, typed in the SQL editor, never
   committed or pasted into chat):
   `update private.homeowner_email_dispatch set url = 'https://<production domain>/api/cron/homeowner-emails', secret = '<CRON_SECRET>', updated_at = now();`
   Skipping this step keeps emails to the once-a-day run and the admin button.
4. **Turn the database switch on in test mode** (TRACE-190), in one statement, with the confirmed
   address of the owner's own homeowner account (typed in the SQL editor, never committed):
   `update private.homeowner_email_settings set enabled = true, test_recipients = array['<owner test address>'];`
   From this moment every real event queues an email, but only an account whose confirmed address
   is on the list is sent one. Every other email is closed as "Not sent: test mode is on and this
   address is not on the test list" and is never sent later. `/admin/homeowner-emails` shows
   "Test mode" and how many addresses are listed.
5. **One real test, on that homeowner account:** submit a request and cancel it from the
   dashboard. Expected within about a minute: one email, "Your Mercurius service was cancelled".
   The request is offered to a real provider while it is open, so cancel promptly or choose a
   service with no provider.
6. **Read the result** on `/admin/homeowner-emails`: one email accepted by Resend, nothing under
   "needs attention", and, after "Check delivery status", one delivered. If delivery stays "not
   checked", the Resend key cannot read emails (item 4 above); sending is unaffected.
7. **End test mode** when the owner decides to email every homeowner:
   `update private.homeowner_email_settings set test_recipients = '{}';`
   Normal sending starts from that moment. Emails closed during test mode stay unsent.

## 4. Turning it off again

`update private.homeowner_email_settings set enabled = false;` stops queueing and sending at once;
emails already queued stay unsent. Removing `HOMEOWNER_EMAILS_ENABLED` in Vercel also stops
sending. Neither undoes an email already sent.

## 5. Known limits at switch-on

- While plan checkout is closed, a plan of several services sends one provider-confirmed email
  per provider (TRACE-189 changes that only once plan checkout is open).
- Test mode compares against the account's confirmed sign-in address. It holds back emails to
  homeowners only; the owner alerts and every in-app notice are unaffected.
- Events from before the switch was turned on are never emailed.
- Provider emails (TRACE-193, DEC-2026-102: one email to a provider per job offer, none for a recurring
  service's visits) have their own
  switch, `provider_enabled`, which this checklist leaves off. Step 4 does not turn it on. Turning
  it on is a separate owner-authorized step: `update private.homeowner_email_settings set
  provider_enabled = true;`, and off again with `false`. It works only while the email switch is
  also on. Test mode holds provider emails back too. Wording: approved by the owner.
- The provider switch now covers four emails (TRACE-193, -194, -195): a new job offer, a
  completion the homeowner confirmed, the cancellation of a job the provider had accepted, and a
  reply to a support request the provider opened. Turning `provider_enabled` on starts all four.
- Since TRACE-202 (DEC-2026-107) the provider switch covers seven emails: also an appointment set
  or changed, the homeowner's answer to a time the provider proposed, and the homeowner's answer
  to a replacement job the provider accepted. Turning `provider_enabled` on starts all seven.
- TRACE-202 also adds three homeowner emails behind the email switch: a provider's proposed new
  time (always sent), a problem recorded on a service (follows "Booking updates") and a dispute
  received (always sent).
- Personal settings (TRACE-197, DEC-2026-106): a homeowner can turn off "Booking updates" on their
  account page and a provider "Job updates" on their profile page; both are on by default and
  every other email is always sent. A refused email shows on the operator page as not sent, with
  "the recipient turned these emails off". The switches and test mode above still decide first:
  a personal setting never turns email on. During a test-mode rehearsal, leave the tester's own
  settings on, or the optional emails will be refused for that reason.
- Vercel Hobby runs the scheduled sweep once a day (14:00 UTC); the within-seconds path is step 3.
