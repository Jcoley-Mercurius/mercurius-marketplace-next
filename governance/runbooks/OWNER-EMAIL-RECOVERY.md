# Runbook: owner-email recovery (Q-13)

**Status: PROPOSED FOR OWNER ADOPTION.** It describes implemented behavior on `main` `85715cf`. It authorizes nothing.

**Read first:** [README](README.md) §1 and §2.

**Authorities and records:**
- [7.2C-1](../PHASE-7-OWNER-EMAIL-LEDGER-7-2C-1.md), [Codex checkpoint](../PHASE-7-OWNER-EMAIL-LEDGER-CODEX-REVIEW.md), [7.2C-2](../PHASE-7-OWNER-EMAIL-LEDGER-7-2C-2.md);
- DEC-2026-066 (open a contact submission on demand);
- [R0 vendor readiness](../R0-VENDOR-READINESS.md) (TRACE-104) and [7.1 tracing](../PHASE-7-APPLICATION-NOTIFICATION-TRACING.md) for application emails.

**What these emails are:**
- Operational emails to the owner inbox (EO-8 OPEN). Each saved record stays saved whatever happens to its email.
- **Nothing resends or acknowledges automatically, and there is no bulk action.**

## 1. What brings an item in

| Ledger | A row is created when | Page |
|---|---|---|
| Contact submission | A contact form is saved (trigger, same transaction) | `/admin/owner-emails` |
| Renewal document | A **provider** submits a renewal document (`submitted_as = 'provider'`). An operator upload creates none | `/admin/owner-emails` |
| Vendor application | An application is saved | `/admin/recruiting`, "Application emails" |

A row **needs attention** in state `failed`, `missed`, `unknown` or `resend_requested`. Two states are derived when the row is read, using the 10-minute window (`r0_notification_stale_after()`):
- `pending` older than 10 minutes reads `missed`;
- `sending` older than 10 minutes reads `unknown`.

The 10-minute window is a detection window, not an SLA (OQ-1 §4).

## 2. Where to look

- **`/admin/owner-emails`** ("Owner Emails"):
  - "Owner emails needing attention" gives exact counts for Contact form, Renewal documents and Total.
  - Filters: All, Contact form, Renewal documents. Pages hold 50, with "Load older".
  - "Show all tracked emails" also lists settled and in-progress rows.
  - Contact rows have "View submission", opened on demand (DEC-2026-066). Renewal rows have "Open Compliance Expiry".
- **`/admin/recruiting`** ("Recruiting Readiness"): "Application emails needing attention", each with "Open application".
- **Delivery evidence cards** on both pages are labels only. They never gate an action. They stay empty while the receiver is dormant ([Email evidence](EMAIL-EVIDENCE.md)).
- **Outside the app, read only:** the owner inbox and the Resend log. Change nothing in Resend.

## 3. Statuses

| State | Label: Owner Emails / Recruiting | Meaning | Actions |
|---|---|---|---|
| `pending` | "Waiting to send" | Saved, not yet claimed (under 10 minutes) | None. Wait |
| `sending` | "Sending" | Claimed, outcome not yet recorded (under 10 minutes) | None. Wait |
| `sent` | "Accepted by Resend" | Resend accepted it. **Not proof of arrival** | None |
| `failed` | "Failed", plus the error label | A recorded provider failure | Resend; Acknowledge |
| `missed` | "No recorded attempt" / "Never sent" | Nothing claimed it within 10 minutes. On Owner Emails this proves no recorded attempt, not that no email was sent: a previous release may have sent it. The Recruiting label was not changed by the 7.2C-1 review | Resend; Acknowledge (both attested on Owner Emails) |
| `unknown` | "Result unknown" | A claim committed, but no outcome was recorded within 10 minutes. The email may have been accepted | Resend; Acknowledge (attested on Owner Emails; confirmed on Recruiting) |
| `resend_requested` | "Resend requested" | An operator allowed one more attempt, and no claim has committed since | Resend; Acknowledge |
| `acknowledged` | "Acknowledged", plus the reason | Settled: no further email | None |
| `untracked` (Recruiting only) | "Not tracked" | Saved before tracking began | Resend (confirmed); Acknowledge |

**Error labels** (Owner Emails):

| Error | Label | What it tells you |
|---|---|---|
| `provider_refused` | "Resend refused the email" | "Check the Resend dashboard for the reason, then resend." |
| `provider_rate_limited` | "Resend rate limit" | "Resend later." |
| `provider_not_configured` | "Email is not configured" | "No email was sent. Configuration needs fixing before a resend." |
| `provider_conflict`, `provider_server_error`, `provider_timeout_or_network` | "Result unknown" | "Check the owner inbox and Resend log before resending." |

A contact or renewal record saved before tracking has no row. Resend refuses it with "Not tracked; recovery for records saved before tracking is a separate proposal." (`55000`). That recovery is OPEN.

## 4. Controls

| Control | Command | Rules enforced by the database |
|---|---|---|
| **Resend email** (Owner Emails) | `POST /api/admin/owner-emails` → `owner_email_request_resend`, then a service-key claim and one send | Only from `failed`, `missed` or `unknown`; from `resend_requested` it proceeds without a new request. `missed` and `unknown` need `p_confirm_no_email`, recorded as `no_matching_email_found` |
| **Acknowledge** (Owner Emails) | `owner_email_acknowledge` | Reason 1–500 characters. From `failed`, `resend_requested`, `missed` or `unknown`. `missed` and `unknown` need `p_inbox_checked`, recorded as `inbox_evidence_reviewed` |
| **Resend email** (Recruiting) | `POST /api/admin/application-notifications` → `r0_request_application_notification_resend` | From `failed`, `missed`, `unknown` or `untracked`. `unknown` and `untracked` need confirmation, which the dialog sends |
| **Acknowledge** (Recruiting) | `r0_acknowledge_application_notification` | Reason 1–500 characters |
| **View submission** | `owner_email_contact_submission` | Contact rows only; nothing is logged |

## 5. Permission and confirmation

- Admin (`vendor_require_operator()`). Every action opens a confirmation dialog; one row per action.
- **Owner Emails, `missed` or `unknown`:** the dialog adds an attestation checkbox. Check the owner inbox and the Resend log **before** ticking it.
  - Resend: "I checked the owner inbox and the Resend log and found no email for this submission." (or "renewal document").
  - Acknowledge: "I checked the owner inbox and the Resend log for this submission." The reason says what you found, including when the email **did** arrive.
- **Recruiting:** no checkbox. The `unknown` and `untracked` dialog says "Resend only after checking the owner inbox and the Resend log."; do that check first.

## 6. Procedure and verification

1. Refresh. Work only rows marked as needing attention.
2. `failed`: read the error label.
   - Refused: check the Resend dashboard reason first.
   - Rate limit: resend later.
   - Not configured: stop (§8).
   - Otherwise resend, or acknowledge with a reason.
3. `missed` or `unknown`: search the owner inbox and the Resend log for this record.
   - **Found:** Acknowledge, and say it was found.
   - **Not found:** Resend, with the attestation.
4. **Verify:**
   - the page reloads after every action;
   - the row shows `sent` or `acknowledged`, with the reason;
   - the attention count drops;
   - for a resend: "Resend accepted the email. Confirm it arrived in the owner inbox." Then check the inbox.

## 7. Unknown outcome: no duplicate email

| What you see | What it means | Do |
|---|---|---|
| "Another resend is already in progress. Refresh to see its result." (409) | Another claim holds the row | Refresh. Do not press again |
| "The resend was allowed, but the database did not confirm the send attempt. Nothing was sent from this request. Refresh to see the current state before acting again." | No send was made without a claim result. The row is `resend_requested` (claim did not commit) or `sending`, then `unknown` (claim committed) | Refresh. If `unknown`, wait for it, then follow §6 step 3 |
| "The email was attempted but its result was not saved. Check the owner inbox and the Resend log." | It may have been sent | Wait for `unknown`, then follow §6 step 3 |
| "Resend result unknown", "The resend could not be completed…", "Acknowledgement not confirmed" | The answer was lost | The page reloads in every case. Read the row before anything else |
| Row stays `sending` | Under 10 minutes since the claim | No action exists; wait for it to settle |

**Never** resend a `missed` or `unknown` row without checking the inbox and the Resend log, and never tick an attestation you did not check.

## 8. Stop and escalate (S-6)

Stop and escalate when:
- **`provider_not_configured`**, or failures across many rows. Configuration, secrets, domain and DNS are production changes (SEPARATE AUTHORIZATION).
- The same row fails again after a resend.
- Resend shows delivered, but the inbox has nothing.
- A record is "Not tracked" on Owner Emails.
- Anything suggests a send to a recipient other than the owner inbox.

**Not an error:**
- A renewal row reads "<business> — License" while the email says "License or business tax receipt" (7.2C-2 §3.2, a finding awaiting Codex).

Real-email and inbox acceptance is part of email activation (EO-6 T-5/T-6), not this runbook.
