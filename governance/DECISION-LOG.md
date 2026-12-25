# Mercurius Decision Log

Use this log for material decisions made after the approved MPS, MDS, MTS, and configuration baseline. Do not duplicate decisions already recorded in `OWNER-APPROVALS.md` or `CONFIGURATION-DECISIONS.md`.

## Decision template

```text
Decision ID: DEC-YYYY-NNN
Status: PROPOSED | APPROVED | SUPERSEDED | DEPRECATED
Date:
Decision:
Context:
Alternatives considered:
Rationale:
MPS impact:
MDS impact:
MTS impact:
Data/payment/security impact:
Implementation owner:
Required evidence:
Supersedes:
```

## Decisions

### DEC-2026-024 — Existing-provider profile-setup access; vendor role at reviewed binding

**Status:** APPROVED owner decision. **Date:** 2026-09-30 (America/New_York).

**Decision:** Existing providers created before the rebuilt onboarding, which have no application, may be given access to set up their existing profile through a bounded path (TRACE-105): an auditable owner-confirmed contact for the exact contractor; an access invitation with the TRACE-063 reservation, dispatch, expiry, refusal, reconciliation, acceptance and receipt protections; an operator-reviewed binding of the accepted account; and, at that binding, the `vendor` role for portal access. This changes TRACE-068's role timing for this path only. Application-based onboarding is unchanged.

**Context:** None of the eight owner-confirmed real vendors has an application; TRACE-065 refuses application review for an existing provider and the canonical invitation reads its recipient from an application snapshot. Fabricating applications, consent or evidence was ruled out.

**Rationale and limits:** The `vendor` role gates only the `/vendor` routes; data rights come from `contractors.user_id`. Profile edits are column-restricted, job actions need an assigned request or an eligible live offer, and no money command is vendor-callable. The one gap was TRACE-060 compatibility (legacy `is_active` made a provider matching-eligible and therefore listable), so an access-managed provider no longer counts as eligible on that flag. Setup access is not compliance approval, listing, matching, activation or permission to transact.

**MPS impact:** R0 profile preparation reaches existing providers without an application; invited, bound (setup), approved/activated and listed stay distinct. **MDS impact:** email, acceptance, vendor card and operator panels say setup is separate from approval and listing; no promise of jobs, booking, listing, Founding Vendor or Credits. **MTS impact:** private append-only records, operator commands with reasons and idempotency, service-only receipt writers, onboarding interlock; migration `20260930001000`. **Data/payment/security impact:** identity is proven by exact account ID against the confirmed contact; no new money capability; no production data in source.

**Required evidence:** SQL 072, `vendor-invite` runtime tests, local end-to-end, hosted owner-mailbox test before real invitations. **Open:** the compliance path for access-managed providers is a separate slice.

### DEC-2026-025 — Owner-only operational coverage for R0 (backup-administrator exception)

**Status:** Owner instruction recorded as a requested exception. **Date:** 2026-09-30 (America/New_York).

Josh is the sole administrator and operational contact for R0; there is no independent backup administrator. The layered-launch R0 contract requires a named least-privilege backup admin. Josh requested an exception. No duplicate account is created to imply backup coverage, and Josh is not described as his own backup.

Compensating arrangements (not a substitute): MFA and stored recovery codes for Supabase, Vercel, GoDaddy, Resend and Google Workspace; admin sign-in on the controlled `mercuriusmarketplace.com` mailbox; a daily `/admin/recruiting` check; honest response expectations under CFG-010; an incident note that nothing transactional is live in R0, so unavailability delays recruiting responses rather than harming bookings or payments.

Acceptance of this exception is part of Josh's dated R0 go/no-go (TRACE-105) and must be restated there. It does not carry to R1. Two production admin accounts on `@mercurius.com` (domain ownership unconfirmed) are not trusted coverage and stay unchanged until their identities and dependencies are resolved.

**Update 2026-09-30:** Josh confirmed sole-admin coverage under this exception for R0.5. Verified read-only the same day: both `@mercurius.com` accounts have been removed from production (see [R0 release report](R0-RELEASE-CANDIDATE.md#production-state-verified-2026-09-30)); the two remaining admin accounts are Josh's.

### DEC-2026-026 — Light-only R0 recruiting launch; dark-mode repair deferred

**Status:** APPROVED owner instruction; temporary exception to the MDS dark-mode requirement. **Date:** 2026-09-30 (America/New_York).

**Decision:** The R0 recruiting release renders light mode only on every public, homeowner, vendor and admin route. The theme control is removed; saved `dark`/`system` preferences and the OS dark preference are ignored (the saved value is not erased); the pre-hydration theme script forces `light`, so no dark first paint; `<meta name="color-scheme" content="light">` and `color-scheme: light` keep native controls light. The `.dark` tokens and `dark:` styles stay in the codebase unchanged. One constant, `LIGHT_ONLY_LAUNCH` in `src/components/theme/themeMode.ts`, holds the decision.

**Context:** Josh directed a light-only recruiting launch with dark mode repaired later. Existing browser evidence records dark-theme contrast failures (for example the invitation queue's fixed light palette). The MDS blueprint and roadmap (Phase 2 gate, R0.3) require light/dark support, so this is a recorded, time-bound deviation, not a change to the MDS.

**Alternatives considered:** Fix dark mode first (delays recruiting); default to light but keep the toggle (exposes the known dark defects); remove dark styles (loses work the repair needs).

**MPS impact:** None. **MDS impact:** Temporary exception to theme support; light-mode contrast remains a hard gate (two homeowner-page light-contrast failures found by the new check were fixed with existing tokens). **MTS impact:** None beyond the client theme provider. **Data/payment/security impact:** None.

**Required evidence:** `tests/e2e/light-only.spec.ts` (fresh, saved dark, saved system with OS dark; 320/1440 px; public, homeowner, vendor, admin; navigation/reload; mobile menu; form errors) and the hosted light-only check in TRACE-105.

**Follow-up (TRACE-106):** Dark-mode repair release — fix dark contrast defects, re-run light/dark axe, `@visual` and manual checks, then set `LIGHT_ONLY_LAUNCH` to `false`. Required before any release that shows a theme choice, and before the R1 gate unless Josh records otherwise.

### DEC-2026-027 — Legacy providers start onboarding review without an application

**Status:** APPROVED owner instruction; a closed exception to application intake. **Date:** 2026-10-04 (America/New_York).

**Decision:** The eight providers listed before the rebuilt onboarding, and only these eight, start onboarding review without submitting `/vendors/apply`: All Surface Pressure Cleaning & Sealing; Flash Handyman Service; Garden of Eden Lawn Service; Maritzas Cleaning Services; P & P Cleaning Solutions; Sparkling Squeegees Window Cleaning; Spiffy Clean Canz; TDJ Construction. Josh confirmed this is the full list; every other provider applies. An operator starts review from the provider's vendor page; the system writes an operator application record from the existing profile and confirmed contact (marked as not submitted by the provider) and opens review at revision 1. The MPS §8 activation checklist, evidence, activation and listing rules are unchanged: Josh holds each provider's identity, agreement, license, insurance and ACH authorization outside the platform, uploads the license and insurance documents through the existing operator upload, records every checklist item and activates.

**Context:** Supersedes, for these eight only, the 2026-10-03 choice to close the access-managed compliance path with a real application (`20261003001000`, which stays in place). The providers already set up their profiles through Existing Provider Access (DEC-2026-024) and their documents were collected manually before the checklist existed in the platform.

**Alternatives considered:** Require the application (rejected by Josh: the providers are already onboarded in substance); mark them listable without a checklist (rejected: no license/insurance expiry, renewal or suspension control).

**MPS impact:** None to the §8 checklist; intake exception for eight named legacy providers. **MDS impact:** One operator panel on the vendor page. **MTS impact:** Migration `20261004001000` (closed list recorded once by exact name for access-managed providers without onboarding; `r0_start_legacy_provider_review`; `r0_legacy_review_status`; operator document upload while a legacy review is open; no new-application notice for the operator record). **Data/payment/security impact:** Operator-only commands; no email, role, listing or payment change at the start.

**Required evidence:** SQL 074; browser `legacy-provider-review`; after the hosted push, the migration notice reports 8 of 8 providers recorded.

### DEC-2026-028 — Bind a provider's account while it is suspended

**Status:** APPROVED owner instruction. **Date:** 2026-10-05 (America/New_York).

**Decision:** An operator can bind a provider's account (accepted invitation or stated account ID) while the provider is in onboarding review **or suspended**. A provider activated with no bound account is repaired by Suspend → bind → Activate: activation from suspension re-checks the MPS §8 checklist and grants the vendor role through the unchanged TRACE-068 path. An account is never bound to an active provider (the command says to suspend first, as release already does), and a rejected provider is still refused.

**Context:** TRACE-068 lets activation proceed with no bound account (recorded `no_account`, no role), and no transition returns an active provider to review, so such a provider could never receive portal access. A live invitation-onboarded provider was activated before its accepted account was bound; Josh expects the same mistake as more operators onboard providers.

**Alternatives considered:** Bind and grant the role on an active provider in place (rejected: the role would no longer follow only from a reviewed activation); a transition from active back to review (rejected: larger state-machine change, re-opens vetting).

**MPS impact:** None to the §8 checklist or role semantics. **MDS impact:** The provider account panel explains the repair on an active provider and offers binding on a suspended one. **MTS impact:** Migration `20261005001000` (`vendor_link_existing_account` and `vendor_bind_invited_account` status guard only). **Data/payment/security impact:** Operator-only commands; no role is granted by binding.

**Required evidence:** SQL 075 and updated 034/037; browser `invitation-binding`; hosted migration push by the owner.

### DEC-2026-029 — Provider invitations default to 7 days; Auth email link 24 hours

**Status:** APPROVED owner instruction. **Date:** 2026-10-13 (America/New_York).

**Decision:** Provider invitations default to **7 days** on both operator forms. The Supabase Auth email link ("Set up your Mercurius provider account") lasts **24 hours** (`otp_expiry = 86400`), up from 3 hours; this supersedes the 3-hour lifetime decided 2026-09-13 (TRACE-071). The operator queues flag a lapsed link after 24 hours. The owner's goal is one lifetime: the email link should stay usable for the whole invitation. Hosted Auth refuses an email link expiry above 86400 seconds ("Must be no more than 86400", observed in the dashboard 2026-10-13), so the owner chose a Mercurius-owned invitation link that stays valid until the invitation expires and creates a fresh Auth session when used. That link is TRACE-107 ([PHASE-5-INVITATION-OPEN-LINK.md](PHASE-5-INVITATION-OPEN-LINK.md)); until it is deployed, an invitation outlives its email link after 24 hours and the existing recovery (revoke, prepare a new attempt) applies.

**Context:** Invitations were prepared with a 7-day expiry, but the emailed link expired after 3 hours, so a provider who opened the email later had a dead link inside a live invitation.

**Alternatives considered:** A 7-day Auth link (refused by hosted Auth); a "send me a new link" page on an expired link (rejected by the owner in favor of the Mercurius-owned link); shortening invitations to 24 hours (rejected: too little time for providers).

**MPS impact:** None. **MDS impact:** The application invitation form now prefills a 7-day expiry; expiry help text names the 24-hour email link; lapsed-link labels name 24 hours. **MTS impact:** Auth email link lifetime 86400 s (local config and hosted Auth settings); migration `20261013001000` adds `private.provider_invitation_link_lifetime()` and points `r0_invitation_attention` and `r0_provider_access_queue` at it. **Data/payment/security impact:** A leaked or forwarded invitation email is usable for 24 hours instead of 3. The link stays single-use, scanner-safe (`token_hash` on `/set-password`) and bound to one attempt.

**Required evidence:** SQL 076; unit `invitation-link-lifetime`; browser `invitation-operations`; owner sets the hosted Auth email link expiry to 86400 and applies the migration (owner-authorized hosted actions).

### DEC-2026-030 — Operator document upload for providers under review

**Status:** APPROVED owner instruction. **Date:** 2026-10-14 (America/New_York).

**Decision:** An operator can upload a license or insurance document on the provider's behalf while the provider is in onboarding review, as already allowed for active and suspended providers and the eight legacy reviews (DEC-2026-027). The upload awaits review. Checklist item 4 or 5 is satisfied only when an operator selects the document, with an expiry, through the unchanged checklist command. The provider itself still submits only while active or suspended. The License document type is labeled "License or business tax receipt", matching R0 onboarding standard v1 item 4 (a local business tax receipt is the licensing evidence for trades without a state license). No new document type is added.

**Context:** `/vendors/apply` accepts an application with no documents, and applicants reach the vendor portal only at activation. Documents a vendor sends Mercurius directly during review had no path into the checklist.

**Alternatives considered:** Require documents on the application (owner: applicants may not have them yet; the application slice that follows makes more fields required but keeps documents optional); a separate tax-receipt document type (larger change; no rule yet for which checklist item it satisfies).

**MPS impact:** None to the §8 checklist. **MDS impact:** The vendor page's document section covers review as well as renewal. **MTS impact:** Migration `20261015001000` (`private.vendor_renewal_submitter` status guard and `vendor_renewal_document_overview.operator_upload`). **Data/payment/security impact:** Operator-only; the same private bucket, path, verification and retention rules.

**Required evidence:** SQL 078 and updated 040/074; browser `renewal-documents`/`onboarding-checklist`; hosted migration push by the owner.

### DEC-2026-032 — Closed applications leave the default applications view

**Status:** APPROVED owner instruction. **Date:** 2026-10-15 (America/New_York).

**Decision:** `/admin/applications` opens on "Open applications", which hides every application whose queue state is Rejected or Abandoned. Closed applications are not deleted. "All, including closed", "Rejected" and "Abandoned" in the status filter still show them, and a line above the table says how many are hidden, with a "Show closed applications" link. An application rejected or abandoned in the dialog stays open in the dialog and leaves the default view once the dialog closes. A `/admin/recruiting` link to a closed application still opens it.

**Context:** The queue showed every rejected application indefinitely. Only their documents are on a timer (CFG-011: 90 days, then quarantine and deletion). The owner asked for rejected applicants to come off the list.

**Alternatives considered:** Deleting rejected application rows. Not chosen: the row carries the closure outcome, date and reason, holds, and each document retention step, which CFG-011 retention depends on, and deleting production data needs a separate owner decision. How long the record itself is kept is proposed in DEC-2026-033.

**MPS impact:** None. **MDS impact:** The applications queue defaults to open applications and states how many closed ones are hidden. **MTS impact:** Client filter only (`matchesApplicationQueueFilter` in `src/lib/applicationQueueState.ts`); no schema, data or route change. **Data/payment/security impact:** None; nothing is deleted.

**Required evidence:** Unit `application-queue-state`; browser `application-retention` (hidden by default, shown on request, leaves the view after rejection).

### DEC-2026-033 — How long a closed application's record is kept

**Status:** PROPOSED for owner review. Drafted by Claude at the owner's request on 2026-10-15. Not legal advice; confirm with counsel before approving. Nothing is implemented or deleted under it.

**Decision (proposed):** For a vendor application closed as rejected or abandoned that never became a provider:

1. **Applicant details, 3 years after closure.** Names, email, phone, address, business name and description, website, license and insurance numbers, credentials, service areas, notes, the closure reason text and document file names are kept for 3 years from the closure date. After that they are erased from the application and its retention records.
2. **De-identified closure record, 7 years after closure.** The application id, outcome (rejected or abandoned), application and closure dates, closure source, and the dates and outcomes of each document retention step (quarantine, deletion, hold placed or released) are kept for 7 years from closure, then deleted.
3. **Holds pause both clocks.** An active investigation or legal hold (CFG-011) stops erasure and deletion until it is released.
4. **Not covered.** An application whose applicant became a provider (including one rejected through onboarding review) follows the provider's records, not this rule. CFG-011's 90-day document rule is unchanged.

**Context:** CFG-011 sets 90 days for rejected or abandoned vendor documents but says nothing about the application record or its closure and retention audit. DEC-2026-032 hides closed applications from the default view; this decides when they actually go.

**Rationale:** Three years matches CFG-011's support-ticket retention, covers a disputed rejection or a complaint, and lets operators recognise a repeat applicant. The de-identified record proves that documents were deleted on schedule, and 7 years matches the longest CFG-011 period, while holding no personal data.

**Alternatives considered:** Keep everything indefinitely (current behavior; holds personal data with no purpose limit). Delete the whole record with the documents at 90 days (loses the record of why and when someone was rejected, and the proof of deletion). One period for everything (either keeps personal data too long or drops the audit too early).

**MPS impact:** None. **MDS impact:** None until implemented; an erased application would show as "Details erased under retention". **MTS impact:** A later slice: an additive migration with an observable, held-aware erasure and deletion job, as CFG-011 requires of retention jobs. **Data/payment/security impact:** Reduces personal data kept. Running it on production data needs owner authorization.

**Required evidence (when implemented):** SQL suite for erasure, deletion and holds; job observability; owner authorization before the first hosted run.
### DEC-2026-031 — Required vendor application fields; insurance and documents stay optional

**Status:** APPROVED owner instruction. **Date:** 2026-10-14 (America/New_York).

**Decision:** `/vendors/apply` requires, in addition to the existing required fields, the applicant's last name, a business address, at least one Lee County service area and a license or business tax receipt number. The form and `/api/vendor-applications` both enforce them. The insurance policy number and all documents stay optional at submission, so a vendor without insurance yet can apply and obtain it during review; Mercurius collects the documents during review (DEC-2026-030) and activation still requires reviewed, current license and insurance evidence (MPS §8).

**Context:** Applications arrived with skipped fields and no documents. The form had no address field at all and sent an empty address.

**Alternatives considered:** Also require license and insurance documents (owner: applicants may not have them yet and need to obtain them); require the insurance policy number (owner, same day: a vendor without insurance must still be able to apply); keep the application lenient.

**MPS impact:** None to the §8 checklist. **MDS impact:** Required markers and step messages on the application; new business address field. **MTS impact:** Route validation only; no migration (columns unchanged and nullable for earlier and operator-created applications). **Data/payment/security impact:** None.

**Required evidence:** unit `vendor-readiness`; browser `vendor-service-areas`.

### DEC-2026-034 — Operators correct vendor package prices with a reason

**Status:** APPROVED owner instruction. **Date:** 2026-10-15 (America/New_York).

**Decision:** An operator can see every vendor's package prices in one place (`/admin/vendor-prices`) and correct the prices of any package, managed-template or custom: tier prices, add-on prices and the quote deposit. Corrections are also offered on the admin vendor page and in the Package Reviews queue. Every correction requires a reason, records the old and new values, the reason and the operator, and notifies the linked vendor account. The vendor sees what changed and why, not which operator. The vendor does not have to accept; the corrected price applies to the package as saved, and whether it is customer-facing still depends on the package, review flag and provider eligibility. A correction is not an approval: a price still outside the soft-launch guardrail band stays in Package Reviews until approved there. Package name, tiers offered, cadence, mode and active state are unchanged. Prices already agreed on requests, quotes and checkout snapshots are unchanged. On the admin vendor page the managed-template editor no longer saves prices directly; activation and availability are unchanged.

**Context:** Operators could change prices only by direct table writes for managed-template packages, with no reason or history, could not edit vendors' custom packages, and the guardrail queue could approve or pause but not correct. MPS §4 gives the admin "supervised" offering configuration and "send/correct with reason" for prices.

**Alternatives considered:** Approval of every price change before it is customer-facing (not chosen; the existing out-of-band guardrail stays the only gate); vendor acceptance of operator prices (not chosen: vendor is notified only); corrections without a reason (not chosen).

**MPS impact:** Implements the §4 admin price/offering row; no change to fees, payout or price display rules. **MDS impact:** New admin Vendor Prices page; correction dialog; vendor "Price changes by Mercurius" panel on Pricing & Packages and Managed Pricing. **MTS impact:** Migration `20261016001000` (`private.vendor_package_price_corrections`, `admin_correct_package_prices`, `admin_package_price_corrections`, `vendor_my_package_price_corrections`). **Data/payment/security impact:** Operator-only command (`vendor_require_operator`), all or nothing, refused on a stale package or price read; the history table is private; the vendor read omits operator identity. Direct admin table writes remain possible through existing RLS (not removed in this slice).

**Required evidence:** SQL 079; unit `package-price-corrections`; browser `vendor-prices`; hosted migration push by the owner.

### DEC-2026-038 — Promotional commission: 7.5% on any qualifying promotion

**Status:** APPROVED owner decision (Josh), recorded in the pricing review of 2026-10-18 ("Josh approved early promotions and directed that Mercurius cut its commission in half on any promotion"). **Date:** 2026-10-18 (America/New_York).

**Decision:** Ordinary commission stays 15% of the final service subtotal (CFG-005). A booking with one valid applied promotion pays 7.5% on its qualifying commissionable service amount, whether a first or a repeat booking; relief is automatic for a valid applied promotion, never discretionary, and never applied twice. Vendor-funded discount: commission is 7.5% of the discounted eligible amount (e.g. $100 − $10 = $90 paid, $6.75 commission, $83.25 to the vendor). Mercurius-funded discount: commission is 7.5% of the eligible amount before the discount and the discount is a platform subsidy kept apart from commission revenue (e.g. $90 paid, $7.50 commission, $92.50 to the vendor, $10 subsidy). Promotional package: 7.5% of its actual approved price; no invented regular price. One promotion per booking, no stacking with Credits initially; Credits never offset commission. A vendor-funded offer needs the vendor's approval of the offer revision; a Mercurius-funded offer needs admin authorization (with a budget). Changes to amount, scope or funding need approval again. The rate applies only while the booking or occurrence qualifies; a later non-promotional visit pays 15%. Accepted bookings are not repriced when a campaign changes or ends. Taxes, tips and unrelated charges keep their treatment. This replaces the review's proposed 10% rate and first-booking-only restriction.

**Context:** MPS §7.6 requires promotion funder, limits, stacking, refund allocation, expiry timezone and display to be defined; DEC-2026-015 §3 refuses every promotion at checkout until funding, limits and allocation are approved.

**Still open (blocks checkout use):** ~~refund allocation; restoration; the money path carrying the rate and subsidy~~ — answered by DEC-2026-041 items 1–3 (2026-10-18). DEC-2026-015 §3 stays in force for checkout until DEC-2026-041 is implemented and passes the two-person finance review.

**Alternatives considered:** 10% promotional rate and first-booking-only relief (the review's proposal; superseded by the owner); relief only for vendor-funded offers (not chosen).

**MPS impact:** Amends §7.2 for qualifying promotions and answers §7.6 funder, limits, stacking and display. **MDS impact:** Operator Promotions page and vendor offer approval show the rate and a worked split. **MTS impact:** Migration `20261018003000` (offers, redemptions, economics, reservation; not wired to checkout). **Data/payment/security impact:** No charge, refund or payout changes; subsidy and relief are tracked separately in redemption snapshots.

**Required evidence:** SQL 084; unit `promotion-offers`; browser `pricing-approval`; `scripts/pricing-concurrency.mjs`. **Supersedes:** the general 15% statement in CFG-005 and MPS §7.2 for qualifying promotions only.

**Amended:** DEC-2026-067 (2026-11-23): the standard becomes 10% prospectively, so the half-rate is 5% for snapshots published after `20261201001000`; bookings and redemptions recorded at 7.5% keep it. The worked examples above describe the 7.5% period.

### DEC-2026-039 — Vendors approve the exact revision of an operator-prepared price; price meaning and add-ons are priced end to end

**Status:** APPROVED owner instruction (implementation task 2026-10-18). Items marked "owner to confirm" are implementation choices for review. **Date:** 2026-10-18 (America/New_York).

**Decision:** (1) A package an operator prepares for a vendor is a private draft and is published only after the authenticated account bound to that vendor approves its exact revision; approval never publishes by itself; any change to price, scope, rule, cadence, add-on, vendor, service or replaced package needs approval again; operators cannot approve for vendors; a notice is not consent. (2) Several named packages may share a vendor, service and cadence; a second active package with the same name for the same vendor and service is refused; a replacement is a new revision of the package's lineage and pauses the previous one, so the approved live revision stays live until replaced and earlier bookings keep theirs. (3) A price is exact, starting at, a range, or quote after walkthrough; only exact prices can be booked as a fixed price; estimates are shown as estimates and need the provider's quote. (4) Add-ons are priced per unit with quantities, required or optional, by cadence, and reach the request amount; a range add-on makes the selection an estimate; included scope cannot be charged again. (5) When several rule-based levels match the same answers, or none does, there is no exact price (previously the cheapest matching level was used). (6) Provider notes are shown for information and are not enforced.

**Amended:** DEC-2026-046 (2026-10-24) removes the vendor's approval as a condition of publication (item 1); approval stays available and recorded.

**Context:** Operator drafts (DEC-2026-035) and corrections (DEC-2026-034) took effect with a vendor notice only. The review asked for revision-bound vendor approval and truthful price meaning end to end.

**Owner to confirm:** ~~DEC-2026-034 corrections; the "first booking" definition~~ — answered by DEC-2026-041 items 3 and 4 (2026-10-18).

**Alternatives considered:** Approval that publishes automatically (not chosen: approval and publication stay separate); operator checkbox as consent (not chosen); in-place edits of live packages for replacements (not chosen: would change rows that requests reference).

**MPS impact:** Implements §4 "approve price/quote: vendor propose; admin send/correct" for prepared prices and §5.3 snapshot content for offerings. **MDS impact:** Draft package editor with homeowner preview; approval state, delivery and history; vendor approval panel; "From", "Set by your answers", estimate and walkthrough wording; required add-ons in the shown price; corrected Managed Pricing copy; Vendor Prices vendor filter. **MTS impact:** Migrations `20261018001000` and `20261018002000`. **Data/payment/security impact:** Restated request preview, submission, finder and checkout source; checkout refuses add-on requests until the money snapshot verifies add-ons; no hosted change until pushed by the owner.

**Required evidence:** SQL 082, 083, 080 (updated), 066 (updated); unit `pricing-content`, `package-drafts`; browser `pricing-approval`, `vendor-prices`; `scripts/pricing-concurrency.mjs`. **Supersedes:** DEC-2026-035's "publishing is not gated by the vendor" and its same-cadence refusal.

### DEC-2026-040 — Legacy live packages without vendor approval evidence

**Status:** APPROVED, option (a), by DEC-2026-041 item 5 (2026-10-18). **Date:** 2026-10-18.

**Context:** Hosted read-only aggregate (2026-10-18): 14 active packages; 6 published from operator drafts without vendor approval (DEC-2026-035), 8 from the vendor's own editor; none carries a recorded vendor approval. Nothing was changed, marked approved or taken offline.

**Options:** (a) Leave them live; vendor-authored packages count as the vendor's own prices, and send the 6 operator-published ones to their vendors for approval as replacement drafts (recommended). (b) Pause the 6 until approved. (c) Treat all 14 as needing approval before R1.

**Required evidence for any option:** the approval inventory (`admin_pricing_approval_inventory`) after the hosted push.

### DEC-2026-041 — Pricing owner decisions: promotion refunds, add-on checkout, first booking, corrections, legacy packages, unlinked vendors, unmatched levels

**Status:** APPROVED owner decisions (Josh), answers to the open questions of the pricing slice (TRACE-112–114). **Date:** 2026-10-18 (America/New_York).

**Decision:**

1. **Promotion refunds and restoration.** Refunds are calculated from the original accepted snapshot: the homeowner's refundable actual payment is refunded, and the corresponding vendor proceeds, Mercurius commission and platform subsidy are reversed proportionally. A vendor-funded discount is not cash and creates no further refund entitlement. Existing approved cancellation charges and fee treatment are preserved; no new fees. A promotion reservation is released after a failed checkout or an expired unpaid request. After cancellation before service, redemption eligibility is restored only when the homeowner receives a full refund and no charge is retained; never automatically after a partial refund, a retained charge or delivered service, except by a documented admin exception. Restoration never extends campaign dates or overrides eligibility. Refunds, releases and restorations are idempotent.
2. **Checkout with add-ons: yes.** The authoritative money snapshot includes required and selected optional add-ons, quantities, the applicable promotion, its funding and the commission, all validated server-side, and preserves the accepted breakdown. Homeowners can select optional add-ons in the intake. These changes go through the existing two-person finance review (`money_publish_snapshot` actor and approver); nothing bypasses it.
3. **First booking.** Eligible when the homeowner has no previous completed Marketplace service; pending, declined, expired or cancelled requests do not consume eligibility. At most one active first-booking reservation per homeowner, revalidated when the booking is committed. The restriction applies only to offers marked first-booking; every other qualifying promotion, including repeat-booking offers, still receives 7.5% (DEC-2026-038).
4. **Operator price corrections.** A material change (price, included scope, quantities, cadence or material terms) requires the vendor's approval of the replacement revision; notification alone is insufficient. Spelling or formatting corrections stay operator-managed. Operators may suspend an incorrect listing while approval is obtained. Accepted bookings keep their original terms. Supersedes DEC-2026-034 for material changes.
5. **The 14 live packages (DEC-2026-040 option a).** They stay live unless a known error warrants suspension. The six operator-published packages get replacement drafts sent for vendor approval; the live revision stays live until its approved replacement is published. Legacy approval status is recorded accurately; the approval evidence for the other eight is verified; no historical approval is fabricated.
6. **Unlinked-vendor notice: email on file.** When the vendor account is not linked, the notice goes to the existing vendor contact email through the existing notification system, and explains that account linking and authenticated approval are required. Email delivery is not approval; replying cannot approve. Missing or failed delivery stays visible to the operator. The notice carries no sensitive information.
7. **No matching level: no exact price.** The homeowner sees "Price requires confirmation" and which answer prevented an exact match. The next level is never chosen automatically and the lowest level's price is never shown as applicable. A "Starting at" amount is shown only when the vendor has explicitly approved an applicable fallback rule.

**Order:** the four decision-free fixes from the source comparison; these decisions; two-person finance review and end-to-end verification; then the migrations prepared for review (owner dry run and push before merge, DEC-2026-037).

**MPS impact:** Answers §7.6 refund allocation and restoration; amends §4 for corrections. **MDS impact:** optional add-on picker; "Price requires confirmation" with the blocking answer; operator delivery status including email. **MTS impact:** money source and snapshot carry add-ons and promotion economics; promotion release/restore paths; email notice through the existing notification system. **Data/payment/security impact:** reviewed money code changes (R1); no hosted change until pushed by the owner.

**Amended:** DEC-2026-046 (2026-10-24): items 4 and 5 no longer require the vendor's approval before an operator publishes.

**Supersedes:** DEC-2026-034 for material corrections; DEC-2026-039 "owner to confirm"; the first-booking definition implemented in `20261018003000`; DEC-2026-040 (decided).

### DEC-2026-042 — How a homeowner applies an offer; matching keeps the priced selection

**Status:** APPROVED owner directions (Josh), "Continue the existing Mercurius pricing implementation", 2026-10-20 (America/New_York). Items marked "implementation choice" are for review.

**Decision:**

1. **Explicit selection.** A homeowner selects an eligible displayed public offer or enters a promotion code. Nothing is applied, replaced or switched automatically. Code-only offers are never listed publicly. When several offers qualify, each shows its actual saving on the same service and selected add-ons; the greatest is labelled "Best savings" and is not selected. One promotion per booking; no Credits stacking. Where Credits are eligible the homeowner compares and chooses between Credits and a promotion (no Credits ledger exists yet, so nothing to compare). Applying another offer replaces the previous one and updates the total.
2. **Server-side validation and confirmation.** Eligibility, dates, redemption limits and campaign budget are checked on the server before the booking is committed. If an offer becomes unavailable or the total changes, the homeowner is told and must confirm; another offer is never substituted and the undiscounted amount is never charged without confirmation. The selected offer revision, funding, discount, commission base and 7.5% promotional commission are snapshotted with the booking. Commission stays 15% on ordinary bookings and 7.5% on any qualifying applied promotion, repeat bookings included; Credits never offset commission (DEC-2026-038).
3. **Automatic matching.** Unsupported add-on combinations are refused explicitly: add-ons are never silently removed, the total never misstated, and a request is never accepted for a provider who cannot fulfill it; supported add-on flows are preserved.
4. **Deferred.** Vendor-approved "Starting at" fallback pricing and operator typo-only edits; price confirmation and vendor approval stay in use where those are absent.
5. **Gates and rollout.** The promotions gate stays closed until the required two-person finance review passes. The unpaid-reservation cleanup schedule is prepared for Josh's authorization, not activated. Production migrations, real vendor notifications and the gate each need their own authorization; after the migrations are applied and the replacement-draft workflow is verified, the six operator-published packages get replacement drafts and approval requests, without duplicates and without fabricated historical approval.

**Implementation choices (TRACE-116, for review):** the offer is chosen on the final review for each exactly priced service and reserved in the same transaction as the request; until checkout starts the homeowner can replace or remove it from the request; a request whose offer was released by cleanup, or whose confirmed price changed, cannot reach checkout until the homeowner chooses again (`private.promotion_selections`). A request carrying add-ons or an offer is matched only to the package, price level and revision it was priced from; when that provider cannot take it, matching stops for operator review. Add-ons without a chosen offering are refused at submission. Recurring visits of a request with add-ons carry its priced selection. Code lookups: 10 unknown codes per homeowner per hour. Cleanup also releases unpaid reservations whose offer ended, changed or was retired, since such a reservation can no longer reach checkout and would otherwise hold a first-booking slot and campaign limits.

**Context:** PRICING-IMPROVEMENTS §5.2 left offer application open; nothing reserved an offer for a request.

**MPS impact:** Answers the remaining §7.6 display question (how a promotion is applied). **MDS impact:** "Offers" on the request review (choice list, "Best savings" label, code entry, totals after offers); "Offer" section on the homeowner's request; gate and cleanup state on the operator Promotions page. **MTS impact:** Migration `20261018006000`; `scripts/install-promotion-sweep.sql` (inactive schedule template). **Data/payment/security impact:** restated `money_source`, `promotion_reserve`, `promotion_release_unpaid`, `submit_service_requests`, `find_eligible_packages_core`, `create_service_occurrence`, `admin_send_package_draft`; all money behavior stays behind the closed gate and is part of the finance review.

**Required evidence:** SQL 087; `scripts/pricing-concurrency.mjs`; unit `promotion-selection`; browser `request` (offers), `promotion-selection`, `pricing-approval`. **Supersedes:** PRICING-IMPROVEMENTS §5.2 (open question).

### DEC-2026-106 — Each person's own email settings

**Status:** **APPROVED** by the owner (Josh), 2026-12-21, as drafted ("Approve the grouping as drafted"). The wording of the settings cards was approved on 2026-12-22 ("Approve card wording"). **Date:** 2026-12-21.

**Source of approval.** The owner raised it ("I guess we could fix that by giving them options within their settings, I assume."), asked for a draft ("Draft the email settings grouping") and approved it ("Approve the grouping as drafted"); all recorded verbatim in [OWNER-APPROVALS](OWNER-APPROVALS.md) with the grouping as offered.

**Decision.** The sixteen emails are grouped. Each audience has one optional group, on by default, that a person can turn off for themselves. Every other email is always sent.

| Audience | Group | Emails | Setting |
| --- | --- | --- | --- |
| Homeowner | Needs your answer | confirm completed service, quote ready, plan ready, your choice is needed, review replacement provider | Always on |
| Homeowner | Booking updates | provider confirmed, appointment set or changed, provider withdrew, service cancelled, not available yet in your area | Optional, on by default |
| Homeowner | Support and disputes | support reply, dispute update | Always on |
| Provider | New job offers | new job offer | Always on |
| Provider | Job updates | homeowner confirmed completion, accepted job cancelled | Optional, on by default |
| Provider | Support | support reply | Always on |

- **Email only.** In-app notices are unchanged whatever a person chooses.
- **Checked when the email is about to be sent,** so a choice made after an email was queued still counts. An email refused this way is closed as "Not sent: the recipient turned these emails off".
- **The operator switches stay above it.** A personal setting cannot turn on email that the email switch, the provider switch or test mode holds back.
- **Where.** The homeowner's account page and the provider's profile page. Each page shows its audience's optional group as a switch and lists the always-sent groups with the reason.
- **Separate from marketing consent** (CFG-014; TRACE-103's "Mercurius news, offers and product updates"), which keeps its own card and command.

**Points for the owner and Codex.**

- **A new kind is always-on until a decision puts it in a group.** The database function treats any kind it does not list as always sent.
- **Provider withdrew is optional,** under booking updates, as drafted and approved; the draft flagged it as the one the owner might want always on.
- **A person with both roles** has both settings, each changed from its own page.
- **Operators cannot see or change a person's setting** from the operator page. A refused email appears there as not sent, with the reason.
- **The emails themselves do not yet mention the setting.** Their approved footers are unchanged; adding a line to them would be a wording change for the owner.
- **`homeowner_email_claim` is replaced again,** restated from `20270106001000` with the one new refusal placed first.

**Not decided here.** No per-email switches, no "turn everything off", no unsubscribe link in an email, no change to any email's wording, no change to in-app notices, no operator view of settings. No business or money function is changed.

### DEC-2026-107 — Emails for a proposed time, a service problem, a dispute received, and three provider updates

**Status:** **APPROVED** by the owner (Josh), 2026-12-23, to build; wording of the six emails and the four extended settings-card sentences approved 2026-12-24 ("Approve wording"). **Date:** 2026-12-23.

**Source of approval.** "Take care of all 1-4 please", recorded verbatim in [OWNER-APPROVALS](OWNER-APPROVALS.md) with the four options as offered.

**Decision.** Six emails, each one email for one recorded event, through the existing outbox and dispatcher (TRACE-179), to the account's confirmed address:

1. **Proposed time (homeowner).** When a provider's proposed new time is recorded, by the provider or by an operator for them (`record_job_operation`, `reschedule_request` with initiator `provider`; N-APT-02). It needs the homeowner's answer, so it is always sent. Not sent once the request is no longer the open one, the homeowner has answered, or the proposed time has passed. A homeowner's own request for a new time sends nothing.
2. **Provider updates (provider; three emails).** (a) An operator records or changes the appointment (`admin_record_appointment`; N-APT-01), to the assigned provider; skipped under the same test as the homeowner's appointment email, and if that provider is no longer assigned. (b) The homeowner answers the provider's proposed time (`respond_to_reschedule_request`; N-APT-03); skipped once that request is closed, for example because the appointment was recorded, which has its own email. (c) The homeowner accepts or declines a replacement (`homeowner_respond_replacement`; N-CXL-05), to the provider who had accepted the replacement job; an acceptance is skipped if the job is no longer scheduled with them.
3. **Dispute received (homeowner).** When a dispute is raised (a new row in `public.disputes`; N-FUL-09). One per dispute. Skipped once Mercurius has updated or decided it: the update email (DEC-2026-104) speaks then.
4. **Service problem (homeowner).** When a no-show, an unfinished or partly finished job, or the homeowner being unavailable is recorded (`record_job_operation`; N-FUL-07). One per recorded operation. Skipped if the service was cancelled since or a later recorded problem exists.

**Points for the owner and Codex.**

- **No free text (G3-05).** None of the six carries anyone's reason, a name, a time or an amount. The in-app notices are unchanged, so G3-05 stays open for them.
- **The two answer emails to the provider do not say which answer.** "The homeowner answered"; the in-app notice has the answer. This keeps a stale or mis-ordered email from telling a provider they have, or do not have, a job.
- **Service problem: who is told, and when.** Sent whoever recorded the problem, as the in-app notice is. Not sent for a no-show recorded by an operator: that is a provider withdrawal and the provider-withdrew email (DEC-2026-097) is queued for it. It does not say which kind of problem, so it does not say the homeowner was unavailable or the provider did not show. It states no fee or refund: consequences are decided per case (DEC-2026-053 E9). The provider is not emailed.
- **Personal settings (DEC-2026-106).** Service problem follows the homeowner's "Booking updates"; the three provider emails follow "Job updates", as offered. Proposed time ("needs your answer") and dispute received ("support and disputes") are always sent. Four sentences on the cards are extended to name the new emails.
- **Provider switch.** The three provider emails need the provider switch (DEC-2026-102) as well as the email switch; it now covers seven emails. Every switch stays off.
- **Dispute acknowledgement says only what the in-app notice says:** received, and Mercurius will review the evidence. No date, outcome, or statement about payment.
- **After an accepted proposed time** the operator records the appointment; the provider then gets the appointment email and the "answered" email is skipped if it has not gone out yet.

**Not decided here.** No acknowledgement of a new support request (N-SUP-01). No footer line pointing to the settings. No email to admins. No reminder (DEC-2026-010, -078). The two in-app notice defects (K-4 / PD-4) and G3-05 for in-app notices are untouched. No business or money function is changed.

**MPS impact:** §10 email channel for reschedule proposed, fulfillment exception and dispute opened; §6.3 both parties told of the appointment. **MDS impact:** six labels and one reworded sentence on the operator email status page; four sentences on the settings cards. **MTS impact:** migration `20270109001000` (six kinds; triggers on `public.job_operations`, `public.job_reschedule_responses`, `public.job_replacement_responses` and `public.disputes`; `private.email_preference_allows` and `homeowner_email_claim` replaced). **Data/payment/security impact:** additive; recipients derived server-side, never client-supplied; no free text leaves the database in an email; each trigger swallows its own failures so the command is never blocked; no money function changed.

**Required evidence:** SQL `168_remaining_event_emails` (and `164`, `165` updated for the events that now send an email); unit `homeowner-emails`; browser `homeowner-emails`.

### DEC-2026-104 — Emails for a proposed replacement, a support reply and a dispute update

**Status:** **APPROVED** by the owner (Josh), 2026-12-21, to build; wording approved the same day ("Approve wording"). **Date:** 2026-12-21.

**Source of approval.** "Let's continue the plumbing, and please do 1 through 3, please.", recorded verbatim in [OWNER-APPROVALS](OWNER-APPROVALS.md) with the three options as offered.

**Decision.** Three emails, each one email for one recorded event, alongside the in-app notice that already exists for it, through the existing outbox and dispatcher (TRACE-179), to the account's confirmed address:

1. **Replacement proposed (homeowner).** When an operator proposes a replacement provider and time after a withdrawal (`admin_propose_replacement`; N-CXL-04). One per proposal. Sent only while that proposal is the one waiting for the homeowner's answer and its time has not passed.
2. **Support reply (the requester).** When Mercurius replies on a support request with a message the requester can see (`post_support_message`; N-SUP-03). One per reply, to the recipient the in-app notice uses. Not sent once the requester has written back or a later reply has been queued. Internal notes send nothing.
3. **Dispute update (homeowner).** When an operator updates or decides a dispute (`admin_decide_dispute`; N-FUL-10). One per recorded change of the dispute's status. An earlier update's email is not sent once a later one exists.

**Points for the owner and Codex.**

- **A provider can open a support request too.** The reply email then goes to that provider, links to the provider support page, and needs the provider switch (DEC-2026-102) as well as the email switch. So the provider switch now covers four emails. A requester with a homeowner role gets the homeowner version. Every switch stays off.
- **Nothing is quoted.** The replacement email names no provider and gives no time (the in-app notice does both). The support email quotes neither the reply nor the request and names no ticket. The dispute email does not say whether it is an update or a decision and carries no notes, outcome or amount: those are read with the service, behind sign-in.
- **The provider is not emailed about a dispute,** as they are not notified in the app (DEC-2026-054).
- **Support footer.** The support email's footer says "because you contacted Mercurius support", since the requester may have no service request.
- **Ordering of support replies.** Support messages are append-only and carry their transaction's time, so "a later reply replaces an earlier one" is decided by the order in which the emails were queued, and "the requester wrote back" by a requester message later than the queueing time.
- **Appeals.** A decision on an appeal that does not change the dispute's status sends no email; only a recorded status change does.
- **After a replacement is accepted** the request becomes scheduled and the existing provider-confirmed email (DEC-2026-096) is sent, as before.

**Not decided here.** No email for the acknowledgement of a new support request, for a dispute being raised (N-FUL-09), for the replacement provider or admins (N-CXL-03, N-CXL-05), or for reschedule requests. No reminder (DEC-2026-010, -078). No business or money function is changed.

**MPS impact:** §10 email channel for replacement proposed, support response and dispute updated/resolved. **MDS impact:** four labels and one reworded sentence on the operator email status page. **MTS impact:** migration `20270106001000` (four kinds; columns `proposal_id`, `message_id`, `dispute_id`; triggers on `public.job_replacement_proposals`, `public.support_ticket_messages` and `public.disputes`; `homeowner_email_claim` replaced). **Data/payment/security impact:** additive; recipients derived server-side, never client-supplied; no free text leaves the database in an email; each trigger swallows its own failures so the command is never blocked; no money function changed.

**Required evidence:** SQL `165_replacement_support_dispute_emails`; unit `homeowner-emails`; browser `homeowner-emails`.

### DEC-2026-105 — Requests awaiting a first offer appear in the admin Sourcing queue

**Status:** **APPROVED** by the owner (Josh), 2026-12-21 (America/New_York). **Date:** 2026-12-21.

**Source of approval.** The owner's two instructions of 2026-12-21, recorded verbatim in [OWNER-APPROVALS](OWNER-APPROVALS.md) ("Sourcing: requests awaiting a first offer — 2026-12-21").

**Decision.**

1. The admin-only Sourcing queue also lists pending requests awaiting their first provider offer, quote and fixed-price, under the label "Awaiting first offer". MPS §9 and X-2 of the [7.5G-2 plan](PHASE-7-SOURCING-QUEUE-PLAN-7-5G-2.md) are amended.
2. They appear immediately, including during the normal interval between saving a quote request and starting matching. An entry does not mean the request is late.
3. A deposit quote may appear in both Sourcing and Quote Aging when each entry represents distinct work. Within Sourcing, each request has exactly one entry.
4. The X-2 conditions decide entry, with **no provider eligibility check**.

**Context.** A quote request is saved before the browser starts matching in a separate call; if that call never happens, the request waits unseen. A fixed-price request waits for an operator's offer. X-2 excluded both because "no search has finished". `awaiting_match` alone supplies no evidence about whether matching ran.

**Alternatives considered.** Listing only requests with an eligible provider (not chosen: it would hide the requests with no supply). A grace period before a new request is listed (not chosen: a new timing rule).

**What it is not.** No automatic matching, scheduler, notification, customer copy, deadline, aging or priority; no new operator command, link or control. The queue stays read-only, and its approved name and description stand (DEC-2026-070). OD-3, OD-4b and OD-6 stay open. `rematch_failed` stays in offers at other terms.

**Release.** Client first ([#331](https://github.com/Jcoley-Mercurius/mercurius-marketplace-next/issues/331)); the reader change ([#332](https://github.com/Jcoley-Mercurius/mercurius-marketplace-next/issues/332)) waits until that client is verified live on the production domain. Until then the reader does not return the new kind.

**MPS impact:** §9 Sourcing entry condition. **MDS impact:** one label on the admin Sourcing page. **MTS impact:** none in #331; one reader function restated in #332. **Data/payment/security impact:** none; reads only, admin only.

**Required evidence:** unit `sourcing-queue`, browser `admin-sourcing` (#331); SQL 134 and a rehearsed reader restore (#332). **Supersedes:** X-2's original wording only.
### DEC-2026-103 — Appointment email to the homeowner; work-confirmed and job-cancelled emails to the provider

**Status:** **APPROVED** by the owner (Josh), 2026-12-21, to build; wording approved the same day ("Approve wording"). **Date:** 2026-12-21.

**Source of approval.** "Yes lets do 1-3", recorded verbatim in [OWNER-APPROVALS](OWNER-APPROVALS.md) with the three options as offered.

**Decision.** Three emails, each one email for one recorded event, alongside the in-app notice that already exists for it, through the existing outbox and dispatcher (TRACE-179), to the account's confirmed address:

1. **Appointment set (homeowner).** When an operator records or changes the appointment (`admin_record_appointment`; N-APT-01). One per recorded operation; an operation that keeps the appointment as it was sends none. Sent only while the request is still scheduled at that time and the time has not passed.
2. **Work confirmed (provider).** When the homeowner confirms the work is complete (N-FUL-03). One per confirmation, to the assigned provider's account. Sent only while that confirmation stands and the job is not flagged disputed.
3. **Job cancelled (provider).** When a job the provider had accepted is cancelled (N-CXL-01). One per cancellation. Sent only while the job is cancelled and still that provider's.

**Points for the owner and Codex.**

- **Switches.** The appointment email follows the homeowner email switch. The two provider emails also need the provider switch of DEC-2026-102 (`provider_enabled`), so turning that one switch on now starts three provider emails, not one. Every switch stays off. Test mode (DEC-2026-099) holds all three back.
- **No date or time in the appointment email (DEC-2026-076).** It says an appointment was set or changed and points to the dashboard. The in-app notice carries the Eastern time and the operator's reason; the email carries neither.
- **The provider is not emailed about the appointment.** The option offered and chosen was the homeowner's email. The provider's in-app notice for N-APT-01 is unchanged.
- **Payout wording.** The work-confirmed email says "Payout is handled separately", as the in-app notice does. It states no amount, no 48-hour eligibility and no payout day, although those are approved policy (payout eligible 48 hours after homeowner-confirmed completion; weekly ACH), because a dispute or hold can change them after the email is sent. The owner was offered the rule stated instead and approved the wording without it.
- **Only accepted jobs (found while building).** A provider holding an offer they have not answered is already on the request, and the existing in-app notice tells them "A job assigned to you was cancelled" if the homeowner cancels then. The email is not sent in that case: only when the job had left the offer stage. A provider who withdrew is no longer on the request and is not emailed.
- **A confirmed job is closed out at once.** `homeowner_confirm_completion` moves the job through `homeowner_confirmed` to `completed` in one command; the email is queued on the first step and is still true after the second.
- **Recurring visits.** `admin_record_appointment` refuses recurring visits, so no appointment email exists for them. Each visit's confirmation and each accepted visit's cancellation emails the provider.

**Not decided here.** No reminder before an appointment (DEC-2026-010, -078). No email for reschedule requests (N-APT-02/03), quote results, payouts sent, or close-out (N-FUL-04). No change to the two in-app notice defects (N-REQ-03 copy; two notices per cancellation, G3-04): they remain in the money-reviewed package of K-4. No business or money function is changed.

**MPS impact:** §10 email channel for appointment, completion confirmed and cancellation (provider). **MDS impact:** three labels and one reworded sentence on the operator email status page. **MTS impact:** migration `20270105001000` (three kinds; one trigger on `public.job_operations`, two on `public.service_requests`; the operation constraint widened; `homeowner_email_claim` replaced). **Data/payment/security impact:** additive; recipients derived server-side from the request, never client-supplied; each trigger swallows its own failures so the command is never blocked; no money function changed.

**Required evidence:** SQL `164_appointment_and_provider_emails`; unit `homeowner-emails`; browser `homeowner-emails`.

### DEC-2026-102 — Provider email when a job offer is made to them

**Status:** **APPROVED** by the owner (Josh), 2026-12-21, to build; wording approved the same day ("Yes approve wording"). **Date:** 2026-12-21.

**Source of approval.** "Provider offer email", recorded verbatim in [OWNER-APPROVALS](OWNER-APPROVALS.md) with what was offered.

**Decision.** A provider gets one email when an exclusive job offer is made to them, alongside the in-app notice that already exists for that event (N-REQ-01; MPS §10 "provider offer"). One email per offer row, except the offers of a recurring service's visits, to the offered provider's own account, sent only while that offer is still open when it goes out, through the existing outbox and dispatcher (TRACE-179), to the account's confirmed address. It is the first email to a provider.

**Points for the owner and Codex.**

- **Its own switch, off.** `private.homeowner_email_settings.provider_enabled`, default false. A provider email is queued and sent only while both it and the homeowner email switch are on, so switching the homeowner emails on does not start provider emails. Turning it on is a separate owner decision made in the database. The server switch `HOMEOWNER_EMAILS_ENABLED` and the dispatcher are shared.
- **Wording.** It says an offer was made, that it is the provider's alone until its response deadline, "up to four hours after it was made" (CFG-009; the in-app notice says "respond within four hours"), and where to accept or decline. It names no homeowner, address, service or amount, gives no clock time, and promises no earnings. Its footer is a provider footer and points to provider support.
- **No reminder.** MPS §10 also lists an expiry reminder; none is built (DEC-2026-010, DEC-2026-078).
- **A recurring service emails only its first offer (owner, 2026-12-21: "Yes please email only the first offer").** A provider accepts each visit of a recurring service separately, and each visit's offer writes its own in-app notice. The email is sent for the offer of the recurring service itself and not for the offers of its visits (a request with a `recurrence_parent_id`). Consequence: a visit's offer, which also has a four-hour window, reaches the provider in the app only. As first built, every visit's offer was emailed; the owner changed it after seeing that.
- **Shared outbox.** The email is stored in `private.homeowner_email_notices` (kind `provider_offer`, new column `offer_id`) and appears on the operator page under the homeowner emails, labelled "Job offer (provider)". The table and page keep their names. Test mode (DEC-2026-099) holds provider emails back as well.

**Not decided here.** No other provider email (homeowner answers, quote results, payouts). No reminder. No change to the matcher, the offer, its window or its in-app notice. Every switch stays off.

**MPS impact:** §10 provider offer, email channel. **MDS impact:** one label, one badge and one sentence on the operator email status page. **MTS impact:** migration `20270104001000` (switch column and gate, `offer_id`, kind, one trigger on `public.job_match_attempts`, `homeowner_email_claim` and `admin_homeowner_emails` replaced). **Data/payment/security impact:** additive; recipient derived server-side from the offer's provider, never client-supplied; the trigger swallows its own failures so matching is never blocked; no money function changed.

**Required evidence:** SQL `163_provider_email_offer`; unit `homeowner-emails`; browser `homeowner-emails`.

### DEC-2026-101 — Homeowner email when their provider choice is needed

**Status:** **APPROVED** by the owner (Josh), 2026-12-20 (America/New_York), to build; wording approved 2026-12-21 ("Yes approved. Open a PR"). **Date:** 2026-12-20.

**Source of approval.** "Provider choice email", recorded verbatim in [OWNER-APPROVALS](OWNER-APPROVALS.md) with what was offered.

**Decision.** A homeowner gets one email when the matcher records that their preferred provider can't take a request and offering it to another eligible provider needs their consent (MPS §6.2), alongside the in-app notice "Provider choice needed" that already exists for that event (N-REQ-04, M2, DEC-2026-078). Same event and same rule as that notice: once per change into the state, to the request's homeowner, never for a plan visit. Sent only while the request still waits for the choice when it goes out, through the existing outbox, to the account's confirmed address.

**Points for the owner and Codex.**

- **Wording.** It says the preferred provider can't take the request, that it will not be offered to another provider without consent, that nothing is scheduled, and where to allow other providers or cancel. It names no provider, service, amount or time (DEC-2026-076 rows 6–7), promises no provider, and sets no deadline: none exists.
- **One email, no reminder.** The choice can stay open indefinitely; no second email is sent (DEC-2026-010, -078).
- **After a provider withdrawal, both emails are sent.** A confirmed preferred provider who withdraws, with another provider eligible, puts the request in this state in the same transaction. The provider-withdrew email (DEC-2026-097) says the provider is gone; this one asks for the decision only the homeowner can make. This differs from the not-available email (DEC-2026-100), which is not sent on top of a withdrawal, because here nothing proceeds until the homeowner acts.
- **How often it can happen today.** For a fixed-price one-time request, another provider is offerable only through offers at other terms (O-10, DEC-2026-063), whose gate is closed in production; until it opens such a request runs out ("not available yet") instead of asking for a choice. Quote and recurring requests reach this state today.

**Not decided here.** No reminder or follow-up. No change to the matcher, its in-app notice, the consent command or the dashboard. Both email switches stay off.

**MPS impact:** §6.2 fallback consent, §10 email channel. **MDS impact:** one label on the operator email status page. **MTS impact:** migration `20270103001000` (kind, one trigger on `private.matching_runs`, `homeowner_email_claim` replaced). **Data/payment/security impact:** additive; the trigger swallows its own failures so matching is never blocked; no money function changed.

**Required evidence:** SQL `162_homeowner_email_provider_choice`; unit `homeowner-emails`; browser `homeowner-emails`.

### DEC-2026-100 — Homeowner email when no provider accepts a request

**Status:** **APPROVED** by the owner (Josh), 2026-12-20 (America/New_York), to build; wording approved the same day ("Approve email wording"). **Date:** 2026-12-20.

**Source of approval.** "No provider found notice", recorded verbatim in [OWNER-APPROVALS](OWNER-APPROVALS.md) with what was offered.

**Decision.** A homeowner gets one email when the matcher records that no eligible provider accepted one of their requests, alongside the in-app notice "Not available yet in your area" that already exists for that event (N-REQ-04, M2, DEC-2026-078). Same event and same rule as that notice: once per change into the state, to the request's homeowner, never for a plan visit. Sent only while the request is still open and unavailable when it goes out, through the existing outbox, to the account's confirmed address.

**Where the build differs from what was offered (for the owner and Codex).**

- **Only the email is new.** The option was described as "no in-app notice, no email", and an in-app notice and an email were proposed. That was wrong: the in-app notice has existed since M2 (migration `20261214001000`). The notification contract row N-REQ-04 still reads ABSENT and was the source of the error; it is not rewritten here, and a row for this email notes the notice exists.
- **Wording follows CFG-009:** the honest unavailable outcome, "not available yet in your area", with no claim that a search continues. It says nothing is scheduled, as the dashboard does. It says nothing about payment, because a request can reach this state after a provider withdrew.
- **After a provider withdrawal, this email is not sent.** A withdrawal with no other eligible provider puts the request in this state in the same transaction, so both emails are queued. The provider-withdrew email (DEC-2026-097) is sent and this one is closed as "Not sent: the provider-withdrew email covers this request", because what follows a withdrawal is decided per case (CFG-007). The in-app side still writes both notices, as before.

**Not decided here.** No email for "Provider choice needed" (the other N-REQ-04 notice). No reminder or follow-up (DEC-2026-010, -078). No change to the matcher, its in-app notice or any command. Both email switches stay off.

**MPS impact:** §10 match decline/exhaustion, email channel. **MDS impact:** one label on the operator email status page. **MTS impact:** migration `20270102001000` (kind, one trigger on `private.matching_runs`, `homeowner_email_claim` replaced). **Data/payment/security impact:** additive; the trigger swallows its own failures so matching is never blocked; no money function changed.

**Required evidence:** SQL `161_homeowner_email_no_provider`; unit `homeowner-emails`; browser `homeowner-emails`.

### DEC-2026-099 — Test-recipient mode for the homeowner emails

**Status:** **APPROVED** by the owner (Josh), 2026-12-20 (America/New_York). **Date:** 2026-12-20.

**Source of approval.** "Test-recipient mode", recorded verbatim in [OWNER-APPROVALS](OWNER-APPROVALS.md) with what was offered.

**Decision.** The homeowner email settings gain a list of test addresses. While the list is not empty, a homeowner email is sent only when the account's confirmed address is on it. The list is empty by default, which is the behavior before this decision. The owner sets and clears it in the database, as with the switch itself (DEC-2026-090).

**Implementation choices (for the owner and Codex).**

- **An email held back is closed, not parked.** It is recorded as "Not sent: test mode is on and this address is not on the test list" and is never sent later. Clearing the list starts normal sending from that moment and cannot release a backlog of old emails to real homeowners.
- **Emails are still queued for everyone** during test mode, so the operator page shows how many would have gone out.
- **One place.** The check is in `homeowner_email_claim`, which every send path uses (the event trigger, the daily run, the admin button). It runs after the "still true?" checks, so a stale email is refused for its real reason.
- **The operator page shows that test mode is on and how many addresses are listed, not the addresses.**
- Matching ignores case and surrounding spaces. It compares the account's confirmed sign-in address.

**Not decided here.** No screen to edit the list (database only). No change to the owner alert emails, in-app notices, wording, queueing or any command. Switching on remains the owner's act; this entry authorizes no switch or hosted change.

**MPS impact:** none (operational control). **MDS impact:** a "Test mode" badge and one sentence on the operator email status page. **MTS impact:** migration `20270101001000` (one column; `homeowner_email_claim` and `admin_homeowner_emails` replaced). **Data/payment/security impact:** additive; the list holds email addresses in a private table no client role can read; no money function changed.

**Required evidence:** SQL `160_homeowner_email_test_recipients`; browser `homeowner-emails`. **Supersedes:** the go-live checklist's "There is no test-recipient mode".

### DEC-2026-098 — Fewer emails for a plan: the plan-ready email replaces the per-provider emails

**Status:** **APPROVED** by the owner (Josh), 2026-12-20 (America/New_York). **Date:** 2026-12-20.

**Source of approval.** The owner answered "What other improvements are next?" by sending back the first option in full ("Fewer emails for plans (recommended). …"), recorded verbatim in [OWNER-APPROVALS](OWNER-APPROVALS.md).

**Decision.** A homeowner who books several one-time services together gets the plan-ready email (DEC-2026-090) and no provider-confirmed email (DEC-2026-096 item 1) for the services it covers. A single service keeps its provider-confirmed email.

**How "a plan" is decided (implementation choice, for Codex review).** The provider-confirmed email is left out only when, at the moment the provider is confirmed, all of these hold:

1. the `plan_checkout` gate is open;
2. the service is one-time;
3. it was booked in one submission with at least one other one-time service that is not cancelled;
4. the plan-ready notice for that submission has not been written yet.

Reasons: the plan-ready email exists only while `plan_checkout` is open and only counts one-time services (`money_plan_payment_state`), so in any other case leaving the provider-confirmed email out would leave the homeowner with no email at all.

**Consequences the owner was told.**

- **Nothing changes today.** `plan_checkout` is closed pending the money review, so every service still sends its own email until that gate opens.
- A plan that never becomes ready (one service never gets a provider, or a price is never confirmed) produces no email for the providers that did confirm; the in-app notices are still written.
- If the other service is cancelled *after* a provider was confirmed, the email left out earlier is not sent later.
- A recurring service booked alongside one-time services keeps its own email.

**Not decided here.** No change to the plan-ready email, its wording, any other email, any in-app notice or any command. No reminder (DEC-2026-010, -078). Both email switches and the `plan_checkout` gate stay as they are.

**MPS impact:** §10 email coverage for N-REQ-03 inside a plan. **MDS impact:** none. **MTS impact:** migration `20261231001000` (one function replaced). **Data/payment/security impact:** additive; reads the gate and the plan-ready record; no money function changed.

**Required evidence:** SQL `159_homeowner_email_fewer_plan_emails`; SQL 157 updated for the plan journey. **Supersedes:** DEC-2026-096's "a plan of several services sends one provider-confirmed email per provider", while plan checkout is open.

### DEC-2026-097 — Homeowner email when a provider withdraws and the request stays open

**Status:** **APPROVED** by the owner (Josh), 2026-12-20 (America/New_York), to build; wording approved the same day ("Approve withdrew wording"). **Date:** 2026-12-20.

**Source of approval.** "Provider withdrew email", recorded verbatim in [OWNER-APPROVALS](OWNER-APPROVALS.md) with what was offered.

**Decision.** A homeowner gets one email, alongside the in-app "Service update" notice that already exists (N-CXL-02), when the provider assigned to one of their requests withdraws and the request stays open: the provider's own cancellation, or a no-show recorded by an operator. One email per withdrawal. It is sent only while that withdrawal is still the open one when it goes out: not once the request is cancelled (the cancellation email covers that), not once a replacement is settled, and not for an earlier withdrawal that a later one replaced. It goes to the account's confirmed address through the existing outbox (DEC-2026-090 to -096), names no provider, service, amount, time or reason, and points to the dashboard.

**Where the build differs from what was offered (for the owner and Codex).**

- The option was described as "one email saying a new provider is being found". The email does not say that. It says the provider "is no longer assigned" and that "Mercurius is arranging what happens next". Reason: CFG-007 decides a withdrawal's outcome case by case, and the request can end `exhausted` with no provider left to offer it to; a promise of a replacement would be a product commitment no authority makes. The owner was told this and offered the stronger line when shown the wording, and approved it as written.
- A no-show **reported by the homeowner** sends no email. They reported it themselves, and the report alone does not establish a withdrawal. A no-show recorded by an operator does.
- A withdrawal while terms are still being agreed (`awaiting_terms`) sends no email: the homeowner has not been told a provider was confirmed.
- No refund, credit or fee is stated (CFG-006/CFG-007; G2-03 stays open).

**Not decided here.** No reminder or follow-up (DEC-2026-010, -078). No email when no provider can be found. No change to the in-app notice, to `record_job_operation`, or to any money behavior. Both email switches stay off.

**MPS impact:** §10 notification coverage for N-CXL-02, email channel. **MDS impact:** one label on the operator email status page. **MTS impact:** migration `20261230001000` (kind, `operation_id` column, one trigger on `public.job_operations`, `homeowner_email_claim` replaced). **Data/payment/security impact:** additive; the trigger swallows its own failures so a withdrawal is never blocked; no money function is changed.

**Required evidence:** SQL `158_homeowner_email_provider_withdrew`; unit `homeowner-emails`; browser `homeowner-emails`. **Supersedes:** the DEC-2026-096 note that a withdrawal with a replacement sought sends no email.

### DEC-2026-096 — Three more homeowner emails: provider confirmed, quote ready, service cancelled

**Status:** **APPROVED** by the owner (Josh), 2026-12-19 (America/New_York), to build; wording approved the same day ("Yes approved"). **Date:** 2026-12-19.

**Source of approval.** "Let's handle 1-3 for the next improvement", recorded verbatim in [OWNER-APPROVALS](OWNER-APPROVALS.md) with what was offered.

**Decision.** A homeowner gets one email, alongside the in-app notice that already exists, when:

1. **Provider confirmed.** One of their requests becomes scheduled with a provider. One email per request and provider.
2. **Quote ready.** A quote that needs their answer is attached to one of their requests. One email per quote; a revised quote is a new quote.
3. **Service cancelled.** One of their requests is cancelled, whoever cancelled it. One email per cancellation.

Each is sent only while it is still true when it goes out, to the account's confirmed address, through the existing outbox (DEC-2026-090 to -095). Each names no provider, service, amount or time and points to the dashboard.

**Wording choices (approved by the owner 2026-12-19; for Codex review).**

- *Provider confirmed* does not say an appointment is scheduled or ask the homeowner to review appointment details. The in-app notice N-REQ-03 does, and the notification contract records that as a conflict, because no appointment may be recorded yet. The email does not repeat it. The in-app notice is unchanged.
- *Quote ready* says "review", not "approve": a quote cannot be approved while tax is pending (DEC-2026-015 §4; N-QTE-03, N-QTE-08). It repeats "A quote is not a payment" and does not state the 24-hour expiry (DEC-2026-008); the dashboard shows it.
- *Service cancelled* states no refund, fee or credit outcome: CFG-006 decides that per cancellation, and a fixed sentence could be wrong. It points to support.

**What it is not.** Not a reminder and not a follow-up (DEC-2026-010, DEC-2026-078): no email is sent because time passed, including when a quote is about to expire. Not marketing (CFG-014). No change to any existing command, in-app notice, cancellation rule or quote rule. Not activation: both email switches stay off.

**Not covered, for a later decision.** A provider who withdraws when a replacement is being sought (N-CXL-02) does not cancel the request, so no cancellation email is sent. A provider accepting at other terms (N-QTE-09, gate off) or as a replacement awaiting the homeowner's acceptance (N-CXL-03) sends no email until the request is scheduled. In a plan of several services, each provider's confirmation is its own email, and the plan-ready email (DEC-2026-090) may follow.

**Implementation:** TRACE-186.

### DEC-2026-095 — A homeowner email that did not go out is tried once more within a minute

**Status:** **APPROVED** by the owner (Josh), 2026-12-19 (America/New_York). **Date:** 2026-12-19.

**Source of approval.** "Retry failed emails", recorded verbatim in [OWNER-APPROVALS](OWNER-APPROVALS.md) with what was offered.

**Decision.** When a run of the homeowner email outbox leaves an email refused or with an unknown result, that email is tried again shortly afterwards without waiting for the next event, the daily run or an operator. The limit of three attempts stays.

**As implemented.** The run started by the database or by the daily schedule (`/api/cron/homeowner-emails`) answers its caller and then, about 40 seconds later, runs the outbox once more. The database offers an `unknown` result again after 30 seconds instead of 15 minutes; a claim whose result never came back still waits 15 minutes. Every attempt on an email carries the same idempotency key. The further try is skipped when the first run took longer than 10 seconds, and the route is allowed 60 seconds.

**Differs from what was offered.** The owner was offered "a retry a few minutes later" built "with the same database trigger mechanism". It is sooner (about 40 seconds), there is one quick retry and not a series, and no trigger was added: the wait happens inside the request that saw the failure. An admin-started run does not retry by itself; the admin sees the counts and can run again.

**What it is not.** Not a scheduler, a timer or a queue of future work (DEC-2026-010 stands): nothing happens unless a run has just seen a failure. Not a reminder or a second email (DEC-2026-078). Not a retry of an email that bounced after Resend accepted it (DEC-2026-094: shown, not acted on). Not activation.

**For review.** A provider outage longer than a minute still uses two attempts quickly and leaves the third for the next event, the daily run or an operator. If the host ends the request early, the further try does not happen and the email waits as before. The 30-second rule relies on Resend's idempotency key (kept 24 hours; attempts stop at 23).

**Implementation:** TRACE-184.

### DEC-2026-094 — Homeowner emails show Resend's last reported status

**Status:** **APPROVED** by the owner (Josh), 2026-12-18 (America/New_York). **Date:** 2026-12-18.

**Source of approval.** "Start delivery tracking", then "Simple status check" over extending the TRACE-155 receipt system, both recorded verbatim in [OWNER-APPROVALS](OWNER-APPROVALS.md).

**Decision.** For each homeowner email Resend accepted, the operator can see what Resend last reported (delivered to the mail server, bounced, marked as spam, delayed, failed, suppressed). The status is read from Resend on request; it is not pushed.

**As implemented.** After each dispatcher run (scheduled, on the event, or started by an admin) the server asks Resend `GET /emails/{id}` for emails sent in the last 7 days that have no settled status, at most once every 10 minutes each, and stores one short label on the outbox row. Only `last_event` is read from the reply; nothing else is stored, logged or returned.

**What it is not.** Not delivery evidence in the sense of the [evidence plan](PHASE-7-EMAIL-DELIVERY-EVIDENCE-PLAN.md): it is not signed, keeps no history, and is not a coverage claim. It does not arm, change or read the TRACE-155 receiver, tables or functions, and does not settle EO-1 to EO-8. Not a retry, a second email or a suppression rule: a bounce is shown, and nothing is sent or withheld because of it (EO-4 stays open). Not activation.

**For review.** A lookup needs a Resend API key that may read emails; with a send-only key every lookup returns nothing and the page shows "not checked". Whether the Production key allows it was not checked. Resend's reply to a lookup contains the email's recipient and text, which this code discards unread apart from one field.

**Implementation:** TRACE-183.

### DEC-2026-093 — Homeowner is emailed when a provider marks a service complete

**Status:** **APPROVED** by the owner (Josh), 2026-12-17 (America/New_York), for the email and its wording. **Date:** 2026-12-17.

**Source of approval.** "Completion email", recorded verbatim with the offer it answered in [OWNER-APPROVALS](OWNER-APPROVALS.md).

**Decision.** When a provider marks a service complete (N-FUL-02), the homeowner gets one email asking them to confirm or report an issue, in addition to the existing in-app notice. This is the second event named under DEC-2026-090 item 2.

**As implemented.** One email per completion: a service marked complete again after rework is a new event. The email is not sent if, when it is claimed, that completion no longer waits for the homeowner. Its text follows the in-app notice: silence does not confirm completion (MPS §6.4) and Mercurius reviews after 72 hours (DEC-2026-006). It names no provider, service, amount or payout.

**What it is not.** Not a reminder: nothing is sent at 24, 48 or 72 hours (DEC-2026-010, DEC-2026-078 unchanged). Not a change to completion, confirmation, escalation or payout rules. Not activation, and no hosted change or merge is authorized by it.

**Wording.** Approved by the owner as written on 2026-12-17 ("Approve completion email"; [OWNER-APPROVALS](OWNER-APPROVALS.md)); `tests/unit/homeowner-emails.test.ts` checks its subject and key sentences. **Open.** The 72-hour sentence repeats the in-app notice; whether that review happens without a scheduler is the existing DEC-2026-006 / DEC-2026-010 position and is not changed here.

**Implementation:** TRACE-182.

### DEC-2026-092 — A homeowner email is sent when its event is recorded

**Status:** **APPROVED** by the owner (Josh), 2026-12-17 (America/New_York). **Date:** 2026-12-17.

**Source of approval.** "actually want it within mins", then the choice "Send on the event" over upgrading the hosting plan, both recorded verbatim in [OWNER-APPROVALS](OWNER-APPROVALS.md).

**Decision.** A homeowner email goes out within minutes of its event. Because the hosting plan schedules no faster than daily, the database asks the site for a run when an email is queued. The daily run (DEC-2026-091) stays as the sweep for retries, and the admin's run stays.

**As implemented.** A trigger on the outbox calls `net.http_get` (pg_net, already installed by `20260729103856`) to the address in `private.homeowner_email_dispatch`, presenting the secret stored there as a bearer token; the route is the one the schedule calls and the secret is `CRON_SECRET`. The request is made after commit, carries no homeowner data, and a failure to make it cannot undo the plan change. Empty by default: no request is made until an operator stores the address and secret.

**What it is not.** Not a general database webhook: one trigger, one route, one purpose. Not a retry mechanism: an email that fails waits for the next event, the daily run or an admin. Not activation, and no hosted change, secret storage or merge is authorized by it.

**For review.** The bearer secret is stored in a private table no API role can read (precedent: `public.internal_worker_tokens`), not in Supabase Vault; pg_net keeps each response for a few hours in `net._http_response` (counts only). Codex should confirm both are acceptable.

**Implementation:** TRACE-181.

**Wording.** The owner approved the plan-ready email text as written on 2026-12-17 ("Approve email wording"; [OWNER-APPROVALS](OWNER-APPROVALS.md)). The text is `homeownerEmailMessage` in `src/lib/homeownerEmails.ts`; `tests/unit/homeowner-emails.test.ts` checks its subject and key sentences, not every word.

### DEC-2026-091 — Homeowner emails are sent automatically on a schedule

**Status:** **APPROVED** by the owner (Josh), 2026-12-17 (America/New_York). **Date:** 2026-12-17.

**Source of approval.** The owner's answer of 2026-12-17 ET to the question "Should homeowner emails send automatically on a schedule, or stay admin-started?", recorded verbatim in [OWNER-APPROVALS](OWNER-APPROVALS.md) ("Homeowner emails sent automatically — 2026-12-17").

**Decision.** The homeowner email outbox (DEC-2026-090 item 2) is run on a schedule, so a queued email goes out without an operator. This is an exception to DEC-2026-010 for this one job.

**As implemented (not chosen by the owner; change on request).** A Vercel Cron on production once a day (14:00 UTC), calling a route that requires `CRON_SECRET`. The owner confirmed on 2026-12-17 that the Vercel plan is Hobby, which refuses a deployment with a cron more frequent than daily, so the first choice of every 10 minutes was withdrawn before merge. The admin's manual run stays and sends at once. The owner confirmed the daily interval ("Daily is fine").

**What it is not.** Not a scheduler for anything else: lifecycle batches, reminders, expiry, the evidence purge and matching stay unscheduled (DEC-2026-003, 004, 010). Not a reminder or a second email. Not activation: the database switch and `HOMEOWNER_EMAILS_ENABLED` stay off until the owner turns them on, and `CRON_SECRET` has to be set in Vercel. No migration push, hosted change or merge is authorized by it.

**Implementation:** TRACE-180.

### DEC-2026-090 — Homeowner is told in the app when a plan is ready; homeowner service emails begin

**Status:** **APPROVED** by the owner (Josh), 2026-12-17 (America/New_York). **Date:** 2026-12-17.

**Source of approval.** The owner's instruction of 2026-12-17 ET, recorded verbatim in [OWNER-APPROVALS](OWNER-APPROVALS.md) ("Plan-ready notice and homeowner emails — 2026-12-17"). It was given after he was told that the first proposal (an email and a reminder) went beyond DEC-2026-010 and DEC-2026-078, and that no homeowner service email exists today.

**Decision.**
1. When every provider in a plan has confirmed, the homeowner gets one in-app notice that the plan is ready to review. It uses standard wording and opens the plan on the dashboard (DEC-2026-076 rows 6 and 7).
2. Mercurius starts sending service emails to homeowners. The first is the same "plan is ready" event. This changes the DEC-2026-078 position that homeowner notices are in-app only, for the events an owner decision names.

**Constraints that still apply.** MPS §10 and MTS §5: each email is tied to one business event, sent once, recorded durably with a stable idempotency key, retried within limits and reconcilable. Emails of this kind are transactional; marketing consent (CFG-014) is separate and is not implied.

**What it is not.** Not a reminder, expiry warning or payment notice: none was approved, a plan has no lapse window, and DEC-2026-078 groups 3, 5, 7 and 8 are unchanged. Not a scheduler or Cron activation (DEC-2026-010). Not an authorization to send real messages before the owner turns the email switch on, nor a migration push, hosted change, merge or gate opening.

**Implementation:** TRACE-178 (item 1); TRACE-179 (item 2: built, switched off, started by an admin; no schedule).

### DEC-2026-089 — Plan payment: remove a stuck service and pay the rest; wait for accepted quotes; single fixed requests unchanged; refunds per service

**Status:** **APPROVED** by the owner (Josh), 2026-12-16 (America/New_York). **Date:** 2026-12-16.

**Source of approval.** The owner's instruction of 2026-12-16 ET, recorded verbatim with the four recommendations in [OWNER-APPROVALS](OWNER-APPROVALS.md) ("Booking redesign plan-payment rules — 2026-12-16"). It settles the points DEC-2026-088 left open.

**Decision.**
1. When a provider declines, or none is found, for one service in a plan, the homeowner may remove that service and pay for the rest. The plan does not wait indefinitely.
2. A plan payment waits until every quote in the plan is accepted, so the one payment covers a known total.
3. A single-service fixed-price request is still paid at intake, as today.
4. Cancellation and refund rules (CFG-006) keep applying per service. The one charge is allocated to the plan's requests. **Finance confirms the allocation before activation.**

**What it is not.** Not a fee, payout, cancellation or matching change; each request keeps its own money snapshot (DEC-2026-067). No migration push, hosted change, merge or activation is authorized.

**Implementation:** TRACE-172 (b).

### DEC-2026-088 — Booking redesign slice 2: one plan payment after every provider confirms; revised-quote review; offer-window wording

**Status:** **APPROVED** by the owner (Josh), 2026-12-15 (America/New_York). **Date:** 2026-12-15.

**Source of approval.** The owner's instruction of 2026-12-15 ET, recorded verbatim with the options he was shown in [OWNER-APPROVALS](OWNER-APPROVALS.md) ("Booking redesign slice 2 decisions — 2026-12-15").

**Decision.**
1. A plan with more than one service is paid once, for the whole plan, after every provider in it has confirmed. Not per service.
2. A revised quote is shown to the homeowner as "Review revised quote", with what changed and the old and new totals. Nothing is charged until the homeowner accepts the new quote.
3. Homeowner wording for the offer window: "Each provider has up to four hours to answer; if they pass, we offer it to the next one." It describes the process (CFG matching: one exclusive four-hour offer at a time) and promises no time for an acceptance.

**Context.** Today a single fixed, non-quote request can be paid at intake; a plan with several services is saved without payment ("Online payment isn't available for a plan with more than one service"). `quote_revision` exists, but a homeowner has no read of an earlier quote's amount. Offer copy named the deadline but not what happens after it.

**Not settled by this decision (owner, before item 1 is built).**
- A provider declines, or none is found, for one service: does the plan wait, or can the homeowner pay for the rest?
- A service in the plan needs a quote: does the plan payment wait for the quote to be accepted?
- A single-service fixed request is paid at intake today, before a provider confirms. Does that stay?
- One charge covering several requests: refunds, cancellation (CFG-006) and the fee snapshot stay per request; the allocation needs finance review.

**What it is not.** Not a price, fee, payout, cancellation or matching change. Item 3 does not change the offer window or promise a response time. No migration, payment path or hosted change is authorized.

**Implementation:** TRACE-172. Item 3 implemented. Items 1 and 2 not started: each needs a new server capability (a plan checkout; a homeowner read of the superseded quote) and a Codex-defined slice with money review.

### DEC-2026-087 — Booking redesign slice 1: local price on the first request step; invited homeowners reach the request from Services; suggestion rules

**Status:** **APPROVED** by the owner (Josh), 2026-12-15 (America/New_York). **Date:** 2026-12-15.

**Source of approval.** The owner's instruction of 2026-12-15 ET, recorded verbatim in [OWNER-APPROVALS](OWNER-APPROVALS.md) ("Booking redesign slice 1 and suggestion rules — 2026-12-15").

**Decision.**
1. Booking stays by invitation. A person who is not invited keeps the early-access path. On `/services`, a row's action leads to `/request?service=<id>` only for a signed-in homeowner whose active invitation covers that service.
2. Prices may be shown before sign-in or invitation, and the price for a ZIP code as soon as it is entered.
3. Slice 1 of the booking redesign is implemented: the first step of `/request` asks for the ZIP code and shows each selected service's price, pricing model and status for it.
4. For later slices (not implemented here): service suggestions use a hand-written pairing list, show only prices read from real provider offers, and a declined suggestion stays declined across requests for that service.

**Context.** The prototype's handoff named these as open. Before this decision `/services` carried no `/request` link for anyone (TRACE-161; [record](SERVICES-PAGE-OPTION-C.md) §1), and `/request` showed lowest published rates on step 1 and the address check on step 2 (TRACE-098).

**What it changes in earlier records.** TRACE-161's "no `/request` link on `/services`" now holds for the server HTML and for every visitor who is not invited for that service. The anonymous check in `early-access.spec.ts` is unchanged and still passes.

**What it is not.** Not public booking: `PUBLIC_BOOKING_OPEN` stays false, the `/request` admission gate (TRACE-103) is unchanged, and the request command still enforces admission (TRACE-101). Not a price, fee, payout, matching, cancellation or promotion change: DEC-2026-015 still keeps promoted rates off intake. No migration, no new server read, no hosted change. Item 2 needs no new surface in slice 1: `/plan-builder` already checks a ZIP code for any visitor (TRACE-165) and `preview_service_request_selections` is granted to `anon` (TRACE-098).

**Open, for the owner.** Decisions 3, 4 and 5 of the same list (payment timing for multi-service plans, revised-quote display, offer-window wording), needed before slice 2.

**Implementation:** TRACE-171.

### DEC-2026-086 — Phase 7 delivery milestone closed with named exceptions; transition to Phase 8 (boundary amendment)

**Status:** **APPROVED** by the owner (Josh), 2026-12-11 (America/New_York). **Date:** 2026-12-11.

**Source of approval.** The owner's instruction of 2026-12-11 ET, recorded verbatim in [OWNER-APPROVALS](OWNER-APPROVALS.md) ("Phase 7 delivery milestone closed with exceptions; Phase 8 transition — 2026-12-11"): "I approve the Phase 7 boundary amendment in PR #286 §5: close the delivered Phase 7 milestone with the named exceptions and transition to Phase 8. All carried pre-booking gates remain mandatory. No finance sign-off or production activation is implied."

**Decision.** The roadmap's Phase 7 boundary is amended:
- the delivered engineering milestone (code at `main` `1c44709`) is closed with the exceptions in the [closeout handoff](PHASE-7-FINAL-CLOSEOUT-HANDOFF.md) §4;
- Phase 8 starts;
- each carried item keeps its requirement IDs and the destination and deadline in §4.

**Context.** Phase 7 ran from 2026-11 to 2026-12-11. Its gate requires staged failures and SLA breaches to produce the correct alert, queue item, audit event and user communication. That is demonstrated only in part: synthetic SQL and CI evidence, and production O2 checks on empty queues. Notices, gate tests (F1, SF-1..SF-13), email evidence, current-release verification and finance sign-off remain open ([follow-up register](PHASE-7-FOLLOW-UP-REGISTER.md)).

**Alternatives considered.** Keep the original gate and leave Phase 7 open until every item closes (#286 §1). Rejected by the owner's choice.

**Rationale.** The owner's direction to end rolling Phase 7 work ("We need to close phase 7. It's gone on way too long, and we need to get to phase 8.", #286 §1). The missing evidence is moved, not relabelled as passed.

**MPS/MDS/MTS impact.** None changed. MTS §11 and §16 controls and the CFG-011 targets now carry into Phase 8.

**Data/payment/security impact.** None directly. Every pre-booking gate stays mandatory. Bookings, payments, scheduler and email collection stay inactive.

**What it is not.**
- Not Phase 7 gate acceptance.
- Not K-1, K-10, K-12 or AG-1.
- Not the M1-B finance sign-off.
- Not any hosted action, merge or activation.

**Implementation owner:** Claude records (TRACE-162); Phase 8 inventory TRACE-170.

**Required evidence:** each carried item's closure evidence as the register states it, before booking activation.

**Supersedes:** nothing. It amends the timing of the roadmap Phase 7 gate only.

### DEC-2026-085 — M1-B dispute money context kept seven years (M1 Q-7 option A)

**Status:** **APPROVED** by the owner (Josh), 2026-12-07 (America/New_York). **Date:** 2026-12-07.

**Source of approval.** The owner's instruction of 2026-12-07 ET, recorded verbatim in [OWNER-APPROVALS](OWNER-APPROVALS.md) ("Phase 7 M1-B dispute money context — 2026-12-07"): "I approve M1 Q-7 option A". It answers §8 of the [M1-B record](PHASE-7-AUDIT-COMPLETENESS-M1B.md) at PR #272 head `ad970ec`.

**What it settles:** `private.dispute_decision_money_context` takes the CFG-011 class "Financial and completed-service records: 7 years", clocked from the row's `read_at`, and is kept at least as long as the `dispute_decisions` row it names (its foreign key already requires the context row to be deleted first). Decided separately from DEC-2026-082, which covers M1-A's RC-1..RC-3 only.

**What it is not.** Not a purge, scheduler or deletion path (any purge is a separate, reviewed package, PD-9). Not a change to CFG-011's legal-hold wording. Not the finance sign-off, the hosted push, the merge or any activation. **Implementation:** the class is stated in the table comment and header of migration `20261216001000` (not yet pushed, so amended in place) and in the M1-B record; nothing deletes rows.

### DEC-2026-084 — M1-B (dispute decision money context, D-2) implemented in Phase 7 as one separate PR for Codex money review (closeout K-8, M1-B part)

**Status:** **APPROVED** by the owner (Josh), 2026-12-07 (America/New_York). **Date:** 2026-12-07.

**Source of approval.** The owner's instruction of 2026-12-07 ET: "I authorize local implementation of Phase 7 M1-B as one separate PR for Codex money review. This does not waive finance review or authorize production changes." Recorded verbatim in [OWNER-APPROVALS](OWNER-APPROVALS.md) ("Phase 7 M1-B dispute money context — 2026-12-07").

**What it settles:** Claude may implement M1-B as the [M1 repair plan](PHASE-7-AUDIT-COMPLETENESS-M1-REPAIR-PLAN.md) revision 3 §4 describes (migration, SQL 144, the concurrency script, pin and record updates), with local evidence, one implementation PR for Codex money review and exact-head CI.

**What it is not.** Not the finance review or a waiver of it. Not a retention class for the new record (M1 Q-7, open; DEC-2026-082 does not extend to it). Not Codex's B-1 or B-5 ruling; not Q-1..Q-5. Not authorization for a hosted query, dry run or migration push (needed before merge under DEC-2026-037), merge, deployment, payment activation or any other activation. Not Phase 7 acceptance. O3b stays postponed; Sentry stays dormant.

**Implementation:** TRACE-162, closeout checklist item 6; migration `20261216001000`; record [PHASE-7-AUDIT-COMPLETENESS-M1B](PHASE-7-AUDIT-COMPLETENESS-M1B.md). **Evidence:** SQL 144; `scripts/m1b-dispute-context-concurrency.mjs`.

### DEC-2026-083 — M1-A (audit communication capture, D-1) implemented in Phase 7 as one bounded PR (closeout K-8, M1-A part)

**Status:** **APPROVED** by the owner (Josh), 2026-12-07 (America/New_York). **Date:** 2026-12-07.

**Source of approval.** The owner's instruction of 2026-12-07 ET: "I authorize K-8 for M1-A implementation only, as one bounded Phase 7 PR." It answers §7.2 of the [M1 repair plan](PHASE-7-AUDIT-COMPLETENESS-M1-REPAIR-PLAN.md) revision 3 (#268, merged as `4d887cb`). Recorded verbatim in [OWNER-APPROVALS](OWNER-APPROVALS.md) ("Phase 7 M1-A audit communications — 2026-12-07").

**What it settles:** Claude may implement M1-A as the plan's §3 describes (migration, SQL 143, the concurrency script, pin and record updates), with local evidence, an implementation PR for Codex review and exact-head CI.

**What it is not.** Not M1-B (D-2) or its timing; not Q-1..Q-5. Not authorization for a hosted query, dry run or migration push (needed before merge under DEC-2026-037), merge, deployment, purge, email, scheduler, booking or payment activation, or any new message or reason code. Not Phase 7 acceptance. O3b stays postponed; Sentry stays dormant.

**Implementation:** TRACE-162, closeout checklist item 6; migration `20261215001000`; record [PHASE-7-AUDIT-COMPLETENESS-M1A](PHASE-7-AUDIT-COMPLETENESS-M1A.md). **Evidence:** SQL 143; `scripts/m1a-audit-capture-concurrency.mjs`.

### DEC-2026-082 — M1-A capture records kept seven years as one unit (Q-6 option A)

**Status:** **APPROVED** by the owner (Josh), 2026-12-07 (America/New_York). **Date:** 2026-12-07.

**Source of approval.** The owner's instruction of 2026-12-07 ET, recorded verbatim in [OWNER-APPROVALS](OWNER-APPROVALS.md) ("Phase 7 M1-A audit communications — 2026-12-07"): "I approve Q-6 option A in the M1 repair plan revision 3: retain RC-1, RC-2 and RC-3 together for seven years from RC-3.closed_at. Existing notifications retain their separate policy. This approves no purge or scheduler."

**What it settles:** RC-1 (`private.audit_capture_sessions`), RC-2 (`private.audit_communications`) and RC-3 (`private.audit_communication_captures`) take the CFG-011 class "Financial and completed-service records: 7 years", clocked from RC-3 `closed_at`, and are deleted only together. `public.notifications` keeps its own class (platform messages, 3 years), unchanged.

**What it is not.** Not a purge, scheduler or deletion path (any purge is a separate, reviewed package, PD-9). Not a change to the notifications policy or to CFG-011's legal-hold wording. **Implementation:** the class is stated in the table comments of migration `20261215001000` and in the M1-A record; nothing deletes rows.

### DEC-2026-081 — No "sourced" outcome in beta (OD-4b option (a)); AC-1 D-1 layer split confirmed (closeout K-7)

**Status:** **APPROVED** by the owner (Josh), 2026-12-06 (America/New_York). **Date:** 2026-12-06.

**Source of approval.** The owner's instruction of 2026-12-06 ET, "I approve K-3 (a), K-5, K-6 and K-7", applied to the lines of the [M2 plan](PHASE-7-MATCHING-MEASUREMENT-M2-PLAN.md) §13 (PR #265, head `55b2c73`), where Codex's recommendations were presented together. Recorded verbatim in [OWNER-APPROVALS](OWNER-APPROVALS.md) ("Phase 7 matching measurement and notification channels — 2026-12-06").

**What it settles (as written):** OD-4b option (a): no "sourced" outcome in beta (measure exhaustion and operator re-match only). AC-1 D-1 confirmed: lifecycle measures come from operational records and none is sent to PostHog

**Recommendation it accepted:** Approve both. **Consequence as presented:** No sourced measure; CFG-002 and CFG-009 copy unchanged; M2 sends nothing to PostHog. This settles OQ-1 OD-4 (OD-4b) and AC-1 D-1.

**What it is not.** Not a change to CFG-002 or CFG-009 copy. Not a decision on AC-1 D-3..D-6. Not an instruction to implement M2 or any producer; M2 also waits on Codex's ruling on the event shape and the M2 plan §12 questions. Not approval of any other card line (K-1, K-4, K-8..K-13). Not authorization for a hosted query, dry run or migration push, merge, deployment or production check. Not F1 completion or Phase 7 acceptance.

**Implementation:** TRACE-162, closeout checklist item 5. Nothing to build for the decision itself; M2 sends nothing to PostHog. **Reads:** OQ-1 §6.3, §6.4; AC-1 D-1; CFG-002, CFG-009.

### DEC-2026-080 — Pool record and matching version built in M2 now; PD-5 deferral not taken (closeout K-6)

**Status:** **APPROVED** by the owner (Josh), 2026-12-06 (America/New_York). **Date:** 2026-12-06.

**Source of approval.** The owner's instruction of 2026-12-06 ET, "I approve K-3 (a), K-5, K-6 and K-7", applied to the lines of the [M2 plan](PHASE-7-MATCHING-MEASUREMENT-M2-PLAN.md) §13 (PR #265, head `55b2c73`), where Codex's recommendations were presented together. Recorded verbatim in [OWNER-APPROVALS](OWNER-APPROVALS.md) ("Phase 7 matching measurement and notification channels — 2026-12-06").

**What it settles (as written):** PD-5: build the K-5 record in M2 now, rather than before the Phase 9 cohort

**Recommendation it accepted:** Build now. **Consequence as presented:** One matcher change and one review; MR-9 closes in Phase 7.

**What it is not.** Not an instruction to implement M2 or any producer; M2 also waits on Codex's ruling on the event shape and the M2 plan §12 questions. Not approval of any other card line (K-1, K-4, K-8..K-13). Not authorization for a hosted query, dry run or migration push, merge, deployment or production check. Not F1 completion or Phase 7 acceptance.

**Implementation:** TRACE-162, closeout checklist item 5 (M2); not started. **Reads:** scope-freeze PD-5, MR-9; DEC-2026-079.

### DEC-2026-079 — Eligible-provider count (OD-3) and matching version (closeout K-5)

**Status:** **APPROVED** by the owner (Josh), 2026-12-06 (America/New_York). **Date:** 2026-12-06.

**Source of approval.** The owner's instruction of 2026-12-06 ET, "I approve K-3 (a), K-5, K-6 and K-7", applied to the lines of the [M2 plan](PHASE-7-MATCHING-MEASUREMENT-M2-PLAN.md) §13 (PR #265, head `55b2c73`), where Codex's recommendations were presented together. Recorded verbatim in [OWNER-APPROVALS](OWNER-APPROVALS.md) ("Phase 7 matching measurement and notification channels — 2026-12-06").

**What it settles (as written):** OD-3 and the matching version as in this plan §3–§4: per-run counts of distinct providers, taken under the request lock at each run that changes state; headline = offerable providers after excluding earlier attempts, with gate-blocked, other-blocked and previously offered counted separately; counts only, no provider list; a code-defined `matching_version` stored with every run record and changed whenever eligibility, exclusion, gating, consent or ranking rules change

**Recommendation it accepted:** Approve. **Consequence as presented:** M2 implements §3–§4. This settles OQ-1 OD-3 with the refinement that a count is taken at each run that changes state (M2 plan §3.1, §6).

**What it is not.** Not a change to eligibility, ranking, exclusion, gating or consent rules. Not a provider list. Not an instruction to implement M2 or any producer; M2 also waits on Codex's ruling on the event shape and the M2 plan §12 questions. Not approval of any other card line (K-1, K-4, K-8..K-13). Not authorization for a hosted query, dry run or migration push, merge, deployment or production check. Not F1 completion or Phase 7 acceptance.

**Implementation:** TRACE-162, closeout checklist item 5 (M2); not started. **Reads:** MPS §5.2, §6.2, §11; OQ-1 §6.2; M2 plan §3–§4.

### DEC-2026-078 — MPS §10 notification channels for groups 1–10; group 4 homeowner notice (closeout K-3, option (a))

**Status:** **APPROVED** by the owner (Josh), 2026-12-06 (America/New_York). **Date:** 2026-12-06.

**Source of approval.** The owner's instruction of 2026-12-06 ET, "I approve K-3 (a), K-5, K-6 and K-7", applied to the lines of the [M2 plan](PHASE-7-MATCHING-MEASUREMENT-M2-PLAN.md) §13 (PR #265, head `55b2c73`), where Codex's recommendations were presented together. Recorded verbatim in [OWNER-APPROVALS](OWNER-APPROVALS.md) ("Phase 7 matching measurement and notification channels — 2026-12-06").

**What it settles (as written):** MPS §10 groups 1–10 channel and fallback as written in the C2a plan §2.2, with **group 4 = (a)**: an in-app notice to the homeowner when a request enters "consent needed" or "exhausted" (not for plan visits), with the stored and shown copy in this plan §7. Reminders (groups 3, 5, 7) stay none under DEC-2026-010

**Recommendation it accepted:** Approve with (a). **Consequence as presented:** M2 carries the N-REQ-04 producer and SF-7's communication is a notice. Groups 2, 6, 7, 9 need no producer; 8 and 10 wait for PD-3; group 5 "accepted" and "declined to provider" need a fingerprint check first. "This plan" in the quoted text is the M2 plan. Group producer states stay as the C2a plan §2.2 records them; group 5's "accepted" and "declined to provider" notices are not built until their fingerprint check is done.

**What it is not.** Not a change to the N-REQ-03 acceptance copy (PD-4, K-4) or to any money-fingerprinted function. Not an instruction to implement M2 or any producer; M2 also waits on Codex's ruling on the event shape and the M2 plan §12 questions. Not approval of any other card line (K-1, K-4, K-8..K-13). Not authorization for a hosted query, dry run or migration push, merge, deployment or production check. Not F1 completion or Phase 7 acceptance.

**Implementation:** TRACE-162, closeout checklist items 3 and 5. Group 4's producer (N-REQ-04) is in M2; not started. **Reads:** C2a plan §2.2; NM-1 §5.2 N-REQ-04, §7.3 G3-01; DEC-2026-010, DEC-2026-076 row 6; CFG-009.

### DEC-2026-077 — DEC-2026-076 row 7 also applies to vendor pricing notices (G3-05 vendor rows, closeout K-2)

**Status:** **APPROVED** by the owner (Josh), 2026-12-06 (America/New_York). **Date:** 2026-12-06.

**Source of approval.** The owner's instruction of 2026-12-06 ET, "I approve K-2", applied to line K-2 of the Phase 7 closeout decision card ([follow-up register](PHASE-7-FOLLOW-UP-REGISTER.md), PR #262 at `f05f898`). Recorded verbatim in [OWNER-APPROVALS](OWNER-APPROVALS.md) ("Phase 7 vendor pricing-notice reasons — 2026-12-06").

**What it settles (as written):** DEC-2026-076 row 7 ("New notices stop copying free-text reasons into the stored title and body. Existing rows are unchanged.") applies to the vendor notice rows written by `admin_publish_package_draft` and `admin_suspend_package`, which today store `<package name>: <operator reason>` (C2b record §6.3). New rows only; existing rows are unchanged. The vendor page already shows standard wording, not stored text (DEC-2026-065). **Condition, as written:** before changing copy, the implementation must show where the vendor can read the reason on an access-checked page, or stop and report.

**What it is not.** Not an instruction to implement. Not approval of any other card line (K-1, K-3..K-13), PD-4 or a change to a function inside the money fingerprint or the matcher. Not authorization for a hosted query, dry run or migration push, merge, deployment or production check. Not F1 completion or Phase 7 acceptance.

**Implementation:** TRACE-162, closeout checklist item 2. *2026-12-06 ET:* instructed by the owner (OWNER-APPROVALS) and implemented for Codex review on `claude/phase7-k2-reason-notice` (migration `20261213001000`, SQL 141; [record](PHASE-7-VENDOR-PRICING-NOTICES-K2.md)); not pushed to hosted, not merged. *As first written:* "not started". Expected shape (recommendation, not approval): one additive migration restating the two functions, outside the money fingerprint and the matcher, with SQL and unit tests. **Reads:** DEC-2026-065, DEC-2026-076; NM-1 §7.3 G3-05; C2b record §6.3.

### DEC-2026-076 — C2b homeowner notice wording, no free-text reasons in new notices, "Dispute resolved" (G3-05 homeowner, C1 O-4)

**Status:** **APPROVED** by the owner (Josh), 2026-12-05 (America/New_York). **Date:** 2026-12-05.

**Source of approval.** The owner's instruction of 2026-12-05 ET, "I approve rows 6, 7 and 9 as written", applied to the C2 owner-choice table given to the owner on 2026-12-04/05 ET, and the owner's answer the same day on the reasons gap. Both are recorded verbatim in [OWNER-APPROVALS](OWNER-APPROVALS.md) ("Phase 7 C2b homeowner notices — 2026-12-05").

**What it settles (as written):**
- **Row 6 (G3-05, what homeowners see):** "Homeowner notices show standard wording and a checked link for each recognized event, never stored operator or other-party reasons, matching DEC-2026-065 for vendors. Reasons stay on the access-checked detail page."
- **Row 7 (G3-05, what gets stored):** "New notices stop copying free-text reasons into the stored title and body. Existing rows are unchanged."
- **Row 9 (C1 O-4):** "A resolution notice is titled 'Dispute resolved'. 'Dispute updated' stays for other updates. The provider is still not notified (DEC-2026-054)."
- **Reasons gap:** three reasons were visible to the homeowner only in the notice text: an operator's exception (waiver) reason, an operator's reason for adding a recurring visit, and an operator-recorded customer-cancellation reason. The owner chose "Show on detail pages": each reason is added to the homeowner's existing panel through readers outside the money fingerprint, in the same C2 PR.

**What it is not.** Not approval of FD-C rows 1–5, 8 or 10 (Part B groups, G3-04/G2-03 wording, PD-3/PD-4 carryovers), G3-02, G3-06 or FD-H. A producer inside the money fingerprint (`create_recurring_visit_core`) is not changed under this decision; its stored reason stays until the PD-4 package. Not authorization for a hosted query, dry run or migration push, merge, deployment or production check. Not F1 completion or Phase 7 acceptance.

**Implementation:** TRACE-162, package C2b ([record](PHASE-7-HOMEOWNER-NOTICES-C2B.md)). **Reads:** DEC-2026-054, DEC-2026-065, DEC-2026-068, DEC-2026-073; NM-1 §7.3 G3-05; C1 O-3, O-4.

### DEC-2026-075 — Operators may correct a provider's reviewed invitation recipient

**Status:** APPROVED owner instruction. **Date:** 2026-12-03 (America/New_York).

**Source of approval.** The owner's instruction of 2026-12-03 ET, recorded verbatim in [OWNER-APPROVALS](OWNER-APPROVALS.md) ("Reviewed recipient correction — 2026-12-03").

**Decision:**
- **Who may correct.** An admin may correct the reviewed recipient email of a provider under application review. The correction needs a valid address and a reason.
- **What it records.** It keeps the applicant's submitted address unchanged, and records the old address, new address, reason, operator and time.
- **What it supersedes.** It supersedes any invitation prepared for the old address. Preparing, sending and account linking then use the corrected address.
- **Enforcement and limits.** It is enforced in the database. It sends no email, and changes no activation, marketing flag or checklist status.
- **Link wording.** The invitation panel must not state a link lifetime that differs from the expiry without saying so.

**Context:** A misspelled application email blocked both the invitation and existing-account linking. Editing the application row records a new application version, and rebinding to it reopens review and strands the checklist evidence.

**Implementation choices for review** ([PHASE-5-RECIPIENT-CORRECTION.md](PHASE-5-RECIPIENT-CORRECTION.md) §3):
- **Version-keyed record.** The correction is an append-only record keyed to the bound application version, not an application edit.
- **"Superseded" as revoked.** A superseded invitation is closed as `revoked`, with the reason in its event.
- **Refusals.** The command refuses while an account is linked or a dispatch result is unknown.
- **Per-attempt link fact.** Link validity is labelled per sent attempt from TRACE-107 facts.

**MPS impact:** None; an admin override recording actor, time, reason and before/after values (MPS §9). **MDS impact:**
- **New controls.** "Edit recipient", a "Corrected email" field and the "Save recipient" confirmation with "Reason for change".
- **New facts.** "Submitted by applicant", the "Recipient corrections" history, and per attempt "Sent to" and "Email link".
- **Changed text.** The expiry help text.

**MTS impact:** Migration `20261209001000` adds:
- the `vendor_recipient_corrections` table;
- the `private.vendor_reviewed_recipient` resolver;
- the `vendor_correct_recipient` command.

It also re-points the five recipient readers at the resolver.

**Data/payment/security impact:**
- **Access.** Admin only, via a security-definer command. The table is RPC-only: no table privilege for `anon`, `authenticated` or `service_role`.
- **Binding.** A correction changes which identity an invitation or link can bind, so it is refused once an account is bound.
- **Orphan Auth user.** An unconfirmed Auth user created for a misspelled address stays in Auth, unable to accept.

**Required evidence:**
- SQL 139, plus SQL 001 updated;
- unit `recipient-correction`;
- browser `invitation-operations`;
- Codex review;
- hosted dry run and push of `20261209001000` (owner-authorized).

### DEC-2026-074 — O3a: Sentry Developer and UptimeRobot Free, restricted error data, Josh-only vendor email alerts, $0 budget, uptime scope and beta objective

**Status:** **APPROVED** by the owner (Josh), 2026-12-01 (America/New_York). **Date:** 2026-12-01.

**Source of approval.** The owner's instruction of 2026-12-01 ET, recorded verbatim in [OWNER-APPROVALS](OWNER-APPROVALS.md) ("Phase 7 O3a errors, uptime and health — 2026-12-01"). It approves the O3a approval card ([O3 decision card](PHASE-7-OBSERVABILITY-O3-DECISION-CARD.md) §1 and §7.1) as written in PR #233 revision 4 at head `6e36453`, subject to Codex's implementation conditions stated in the same instruction.

**What it settles (card §1, §7.1):**
- **S (O3-1, O3-2):** Sentry Developer for error reporting, accepting its No-Charge terms; UptimeRobot Free for uptime, at its 5-minute interval.
- **Monitoring scope (O3-3):** three HTTPS GET monitors expecting 200 on `/`, `/login` and `/api/health`; Sentry for server and browser errors in production only. Webhook health is deferred to payment activation (W-2).
- **`/api/health`:** GET only; 200 with a fixed `{"status":"ok"}` and `Cache-Control: no-store`; no authentication, database call, environment value, version or dependency status. It is **application liveness only**: it claims nothing about the database, authentication or webhooks.
- **D (O3-8a):** UptimeRobot holds only the three public URLs, the status and timing it records and the alert contact. Sentry receives only: exception type; stack frames (file, function, line); release (commit SHA); environment; server or browser; route path without the query string; HTTP method and status; the O1 request id; timestamp; browser and OS name with major version; the exception message only when its text is fixed in Mercurius code. Not sent: user identity, names, email addresses, IP addresses, cookies, headers, request and response bodies, query strings, referrers, form values, local variables, console and URL breadcrumbs, session replay, performance tracing, profiling and attachments. The limit is enforced by an allowlist in the SDK and proved by tests.
- **R (O3-9):** alerts go to Josh only, by each vendor's own email. Separate from O2's in-app alerts; not Mercurius email (FD-H). The card's "optional vendor app push" is not named in the approval and is not treated as approved.
- **O3-4:** MTS §14's 99.5% monthly for critical routes is the beta baseline objective; the webhook objective waits for payment activation.
- **B (O3-10a):** $0 a month; any on-demand or pay-as-you-go allowance stays at $0; a paid plan needs a new budget approval.
- **O3-13:** Sentry events are 30-day alert copies, not CFG-011's 90-day log record; the CFG-011 gap remains until O3b.

**Codex's implementation conditions** (from the same instruction; review conditions, not further owner decisions): a minimal, uncached `GET /api/health`; production-only Sentry error reporting, dormant without configuration; strict data allowlisting, normalized route templates and approved exception types with code-defined messages; tracing, replay, profiling, attachments and other unapproved telemetry off; tests inspecting the actual outbound SDK payloads for browser and server errors, including nested and SDK-added fields, through a synthetic transport; no real telemetry during local or CI tests; an ADR, configuration-variable documentation and an activation checklist; scrubbed event fields distinguished from network connection metadata.

**What it is not.** Not approval of O3b (O3-5..O3-7, O3-8b, O3-10b, O3-11, O3-12). Not production activation: no Sentry or UptimeRobot account, DSN, monitor, alert rule, production telemetry, hosted change, merge or deployment. Not a change to CFG-011, the PostHog contract, O1 or O2. Not C2a verification, O2's checks or Phase 7 acceptance.

**Implementation:** TRACE-162, package O3a, in a separate PR stacked on #233. **Reads:** MTS §2, §5, §11, §14, §15 item 6; CFG-011; CFG-013; O1 (#223); DEC-2026-071/072.

### DEC-2026-073 — C2a support acknowledgement and reply notice (Part A, A-1..A-7)

**Status:** **APPROVED** by the owner (Josh), 2026-11-30 (America/New_York). **Date:** 2026-11-30.

**Source of approval.** The owner's instruction of 2026-11-30 ET, recorded verbatim in [OWNER-APPROVALS](OWNER-APPROVALS.md) ("Phase 7 C2a support notices — 2026-11-30"). It approves Part A of the [C2a plan](PHASE-7-SUPPORT-NOTICES-C2A-PLAN.md) §2.1 as written in PR #231 at head `9217600`, including Codex's recorded implementation conditions (plan §1.2, conditions 1–4).

**What it settles (plan §2.1, as written):**
- **A-1:** one in-app acknowledgement to the requester when they open a request through Support; the Support page is the fallback. No email.
- **A-2:** title "Support request received", body "Your support request has been saved. You can view its status and any replies in Support.", link `/support`, type `support`, severity `info`; no ticket number, subject or free text.
- **A-3:** only requests opened through Support (`open_support_ticket`); none for tickets that other commands create.
- **A-4:** the requester receives it only if the account holds the `homeowner` or `vendor` role; an admin-only account gets none.
- **A-5:** an operator reply notifies the ticket's user only when that user can open the ticket and holds an A-4 role; provider- and operator-filed schedule exceptions notify no one. Ticket access is unchanged.
- **A-6:** transactional, in-app; retention follows every other notice (G3-06 open).
- **A-7:** the admin reply result and help text in plan §4.2, which report only what an attempt saved and created, never delivery or reading.

**What it is not.** Not approval of Part B (the other ten FD-C notification groups stay open), G3-05, G3-02, PD-3, PD-4 or FD-H. Not authorization for a hosted query, dry run or migration push, merge of the implementation PR, production checks, O2 test alerts, scans or webhook checks, email, reminders, a scheduler, booking or payment changes. Not F1 completion or Phase 7 acceptance.

**Implementation:** TRACE-162, package C2a: migration `20261208001000`, SQL 138 ([record](PHASE-7-SUPPORT-NOTICES-C2A.md)). **Reads:** NM-1 §5.5 (N-SUP-01..03); 7.5D F-1, R-2; DEC-2026-054, DEC-2026-063, DEC-2026-065.

### DEC-2026-072 — O2 alert retention, expiry and deletion terms (AR-1 E-1..E-7) and webhook-alert rules (W-1..W-5)

**Status:** **APPROVED** by the owner (Josh), 2026-11-29 (America/New_York). **Date:** 2026-11-29.

**Source of approval.** The owner's O2 implementation instruction (2026-11-29 ET), recorded verbatim in [OWNER-APPROVALS](OWNER-APPROVALS.md) ("Phase 7 O2 alert retention and webhook terms — 2026-11-29"). It answers the O2 design's §8.1, each term as Codex and Claude recommended.

**What it settles:**
- **E-1:** alerts and their acknowledgements are CFG-011 operational records with 90-day retention.
- **E-2:** expiry runs from the alert's creation, for unacknowledged alerts too.
- **E-3:** an expired alert is hidden from every list and count and cannot be acknowledged (one live predicate on every path). This is **logical expiry**: the row stays stored.
- **E-4:** a still-qualifying condition may alert again after expiry, at its producer's next run, as a new generation. For T-5/T-8 the producer runs only when an observation is newly inserted, so an SLA re-alert needs the 7.5F purge of the old observation and a later re-observation; an expired SLA alert never re-alerts on its own.
- **E-5:** **physical deletion** is a separately reviewed manual purge of expired rows only. O2 builds none; the obligation stays open.
- **E-6:** after physical deletion a qualifying episode may alert again. No tombstones.
- **E-7:** recipient history is kept for the life of the configuration as configuration evidence, never purged with alerts.
- **W-1:** "repeated failure" (MTS §10 step 7) is `status = 'failed'` with at least two attempts.
- **W-2:** webhook alerts come from manual checks while payments stay inactive. Detection latency is reassessed before payment activation (O2-M stays isolated and unproposed).
- **W-3:** a webhook alert shows the minimal immutable at-check metadata: event id, event type, status, attempt count and received time as at the check.
- **W-4:** only the configured recipient may run the webhook check.
- **W-5:** the keyed, database-owner-only test-alert function is implemented. Running it in Production needs separate authorization.

**What it is not.** Not authorization for hosted queries or migration pushes, recipient configuration, a test alert, merge, deployment, a production scan, check or purge, a scheduler or cadence, email or an external channel, booking or payment changes. Not a decision on T-10 alerts (FD-G), the alert purge itself, or any other scope-freeze decision. Not Phase 7 acceptance.

**Implementation:** TRACE-162, package O2: migration `20261207001000`, SQL 137, `scripts/operator-alerts-concurrency.mjs`, `/admin/alerts` ([record](PHASE-7-OPERATOR-ALERTS-O2.md)). **Reads:** CFG-011; DEC-2026-069 P-2; DEC-2026-071; MTS §10 step 7.

### DEC-2026-071 — FD-A, FD-B, FD-G: in-app operator alerts addressed to the project owner; CFG-015 queue items are the alert; T-5 and T-8 alert at scan time

**Status:** **APPROVED** by the owner (Josh), 2026-11-29 (America/New_York). **Date:** 2026-11-29.

**Source of approval.** The owner's Phase 7 O2 instruction (2026-11-29 ET), recorded verbatim in [OWNER-APPROVALS](OWNER-APPROVALS.md) ("Phase 7 O2 operator alerts — 2026-11-29").

**What it settles** (against the [scope-freeze proposal](PHASE-7-SCOPE-FREEZE-PROPOSAL.md) §4 and §9.3):
- **FD-A:** the alert channel is durable in-app business alerts, addressed to Josh as project owner (CFG-010 escalation owner). Alerts are not addressed to every admin automatically. This extends DEC-2026-068 to a new alert producer for this purpose only.
- **FD-B:** for the CFG-015 scenarios SF-1..SF-5, the existing aged/attention queue item is the correct alert. No additional message is produced.
- **FD-G:** alerts are created at scan time for newly observed T-5 (completion confirmation) and T-8 (first response) breaches. T-3 and T-4 stay covered by FD-B. T-10 alerts are undecided.
- DEC-2026-069's manual scans are preserved: no scheduler and no scan cadence.

**What it is not.** Not an email, SMS, push or external alert channel (MTS §15 item 6 stays undecided). Not a scheduler or cadence. Not a decision on T-10 alerts, on alert retention, on the webhook "repeated failure" threshold or latency, or on the HQ-6 test-alert mechanism (O2 design §8.1). Not a change to existing notification producers (NM-1 G3-03), to `/admin/notifications` (DEC-2026-068), or to AG-1. Not authorization for implementation, hosted queries or pushes, merge, deployment, booking or payment changes. Not Phase 7 acceptance.

**Implementation:** TRACE-162, package O2 ([design](PHASE-7-OPERATOR-ALERTS-O2-DESIGN.md), for Codex review). **Reads:** CFG-010, CFG-011, CFG-015; DEC-2026-068; DEC-2026-069; MTS §10 webhook step 7, §11.

### DEC-2026-070 — OD-4a: the admin-only sourcing queue is named "Sourcing", with a fixed description

**Status:** **APPROVED** by the owner (Josh), 2026-11-27 (America/New_York). **Date:** 2026-11-27.

**Source of approval.** The owner's Phase 7.5G-2 implementation instruction (2026-11-27 ET), recorded verbatim in [OWNER-APPROVALS](OWNER-APPROVALS.md) ("Phase 7.5G-2 sourcing queue name — 2026-11-27").

**What it settles** (against the [7.5G-2 plan](PHASE-7-SOURCING-QUEUE-PLAN-7-5G-2.md) §11.1 and the [7.5G plan](PHASE-7-OPERATIONS-QUEUES-PLAN-7-5G.md) §7.1):
- **OD-4a:** the operator-facing name of the queue is "Sourcing" and its description is exactly "Requests awaiting a provider or fallback consent. No sourcing deadline is set. Counts reflect stored matching state." Admin pages only: the overview row label and the `/admin/sourcing` heading and description.

**What it is not.** Not OD-4b (no "sourced" outcome is defined), not an eligible-provider definition or count (OD-3, C-3), not a sourcing deadline, `aged` rule or due time (OD-6). Not a customer copy change: CFG-002 and CFG-009 stand. Not authorization for hosted queries or pushes, merge, deployment, a scheduler, matching, booking or payment changes. The kind and event labels in the plan stay implementation proposals.

**Implementation:** TRACE-159, Phase 7.5G-2 ([plan](PHASE-7-SOURCING-QUEUE-PLAN-7-5G-2.md) §11.4). **Reads:** CFG-002, CFG-009, CFG-010; DEC-2026-063 (`offer_terms` gate off); DEC-2026-049 item 8 (plan visits stay with the plan's provider).

### DEC-2026-069 — OD-1, OD-2 and P-1..P-7: SLA-breach observation records, manual operator scans, 90-day retention

**Status:** **APPROVED** by the owner (Josh), 2026-11-25 (America/New_York). **Date:** 2026-11-25.

**Source of approval.** The owner's Phase 7.5F implementation instruction (2026-11-25 ET), recorded verbatim in [OWNER-APPROVALS](OWNER-APPROVALS.md) ("Phase 7.5F SLA-breach observation — 2026-11-25").

**What it settles** (against the [7.5F plan](PHASE-7-SLA-BREACH-OBSERVATION-PLAN-7-5F.md) §9–§10 and the [operations queues contract](PHASE-7-OPERATIONS-QUEUES-CONTRACT.md) §9):
- **OD-1:** five rules are recorded, with the plan's qualifying kinds: T-3 (`proposal_missing` 24 h, `proposal_review` 4 h, `quote_decision` 12 h), T-4 failure aging (`payment_failed` 24 h), T-5 (`confirmation_overdue` 72 h), T-8 (support first reply, CFG-010) and T-10 (`unanswered` offer terms 24 h). No other rule, and no new threshold.
- **OD-2:** manual operator scans only. No scheduler.
- **P-1:** dispute and dispute-appeal tickets are recorded once, under T-8 (labelled by ticket kind); there is no separate T-9 record.
- **P-2:** observations, detector runs and purge logs are operational records (CFG-011 "Operational application logs"), with **90-day logical retention** and the reviewed manual purge. This approves no scheduler and does not assert automatic physical deletion at 90 days: rows are hidden at 90 days and deleted only when an operator runs the purge.
- **P-3:** any authenticated admin may scan.
- **P-4:** derived first-response lateness reporting is deferred.
- **P-5:** no historical backfill.
- **P-6:** this implementation establishes no scan cadence.
- **P-7:** any authenticated admin may use the manual purge control, after separately authorized production activation.

**What it is not.** Approval of implementation and local verification only, including the planned backend CI concurrency step. Not authorization for hosted queries, migration pushes, release, production scans or purges (plan §10.2 B–E stay separate). Not a scheduler, notification, alert, email activation, booking or payment change. An observation is not an alert: HQ-5 and HQ-6 stay open. Not Phase 7 acceptance.

**Implementation:** TRACE-159, Phase 7.5F-1 database foundation ([record](PHASE-7-SLA-BREACH-OBSERVATION-7-5F-1.md)); 7.5F-2 (operator page) not started. **Dated note (2026-11-27 ET):** 7.5F-2 [operator page](PHASE-7-SLA-BREACH-OBSERVATION-7-5F-2.md) implemented for review; release, first hosted scan and first hosted purge remain separate authorizations. **Reads:** CFG-010, CFG-011, CFG-015; DEC-2026-006 (the completion escalation stays a separate business action); DEC-2026-025 (Josh sole admin in R0); DEC-2026-068 (OD-5 limited, unchanged).

### DEC-2026-068 — OD-5, limited: an admin page showing the in-app notices addressed to the signed-in operator

**Status:** **APPROVED, limited**, by the owner (Josh), 2026-11-24 (America/New_York). **Date:** 2026-11-24.

**Source of approval.** The owner's Phase 7.5E implementation instruction (2026-11-24): "I approve OD-5 only for an admin page displaying existing notifications addressed to the signed-in operator. This does not approve external alert services, email alerts, new notification producers or automation."

**What it settles.**
- **OD-5 (operator alert channel), first step only.** The [operations queues contract](PHASE-7-OPERATIONS-QUEUES-CONTRACT.md) §9 recommended "admin in-app readback first (rows already written)". That step is approved: an admin page lists the existing `public.notifications` rows whose recipient is the signed-in operator's own account.
- **NM-1 G3-03, in part.** Admin in-app rows keep being written by their existing producers, and an admin readback is built. Whether to stop any of them is not decided.

**What it is not.**
- Not an external alert service, an email or SMS alert, a push notification, an error-monitoring or uptime provider (MTS §15 item 6 stays undecided), or a named alert recipient. HQ-6 ("alert delivered to the named recipient") stays unmet.
- Not a new notification producer, a changed producer, recipient or copy, a scheduler, retry, reminder, breach detector or new SLA threshold (OD-1, OD-2, OD-6 stay open).
- Not a view of other accounts' notices. Admins can read every row under RLS ("Admins can view all notifications"); this approval covers only the operator's own.
- Not evidence that anyone was alerted. A row listed or marked read on the page shows only that an in-app record exists and that the operator opened the page.
- Not a retention decision (NM-1 G3-06), a production query, data cleanup, hosted push, merge or deployment.

**Implementation:** TRACE-159, Phase 7.5E ([record](PHASE-7-ADMIN-NOTIFICATION-READBACK-7-5E.md)). Technical choices made in implementation (navigation position, stored text shown as text, request-record mapping, shared hook) are listed there for Codex review and are not owner policy. **Reads:** DEC-2026-065 (vendor readback; its controlled-wording rule is vendor-specific and not extended here); DEC-2026-025 (Josh sole admin in R0). **Not changed:** DEC-2026-010; every 7.3D email activation gate.

### DEC-2026-067 — Pilot standard commission 10%; promotional half-rate 5%; prospective only

**Status:** APPROVED owner decision (Josh), implementation task of 2026-11-23 ("Implement the approved Mercurius Marketplace pilot commission change from 15% to 10%"). **Date:** 2026-11-23 (America/New_York). Implementation: TRACE-160, record [PILOT-COMMISSION-10.md](PILOT-COMMISSION-10.md).

**Decision:** The next pilot uses a 10% standard commission on completed jobs, applied consistently to future eligible bookings of existing and new vendors (e.g. $100 commissionable service → $10 commission, $90 vendor proceeds before other applicable deductions). Membership stays free; no lead fees and no paid placement. No expiration date, subscription, new fee or changed commission basis is introduced. 7% is a possible future decision, not an automatic fallback. DEC-2026-038's rule is unchanged: one valid applied promotion halves the standard, so the promotional rate becomes 5% (vendor-funded: 5% of the discounted amount; Mercurius-funded: 5% of the amount before the discount, the discount remaining a subsidy).

**Effective time and snapshot (implementation, for review):** the rate is stamped on each booking's money snapshot when the two-person review publishes it (`money_snapshots.commission_rate_bps`). Snapshots published before the hosted push of `20261201001000` keep 15% (7.5% promotional) for life: payment, refunds, chargebacks, payout and reconciliation. The exact effective moment is the push's commit, recorded in `private.money_commission_policies.effective_at`. A promotion reserved at 7.5% and still unpaid is released for the homeowner to apply again, never published at 7.5% and never silently repriced.

**Unchanged:** the commission base (final service subtotal after discounts and adjustments, excluding tax and tips); when commission is earned (capture of the finance-reviewed snapshot); rounding (half away from zero, whole cents; refunds recomputed on the cumulative retained subtotal); processor cost as a Mercurius cost; tips 100% to the provider; refund allocation; weekly ACH 48 hours after homeowner-confirmed completion; disputes held; Credits never offset commission; promotion eligibility, funding, stacking, release and restoration; the closed promotions gate.

**Open (record §8):** T-1 accepted bookings without a snapshot take 10% (implemented; owner to confirm); T-2 whether invoices published but unpaid before the push are republished at 10%; T-3 vendor notice wording; renewed two-person finance review of the changed money definitions (DEC-2026-064 condition) before relying on this in R1.

**MPS impact:** Amends §7.2 prospectively. **MDS impact:** Vendor dashboard and application copy, offer approval and Promotions worked examples, finance page wording. **MTS impact:** Migration `20261201001000`. **Data/payment/security impact:** Server-controlled, append-only rate policy; reviewed terms cannot carry a rate; historical snapshots unchanged.

**Required evidence:** SQL 127; the legacy money suites pinned to the historical policy; upgrade rehearsal (`scripts/commission-upgrade-rehearsal/`); unit `commission`, `money`, `promotion-offers`; browser specs listed in the record. **Supersedes:** the 15% of CFG-005, the 85% of CFG-008, MPS §7.2 and the fixed 7.5% figure of DEC-2026-038, for snapshots published after the push only.

### DEC-2026-066 — Operators may open a tracked contact submission on demand (7.2C O-1)

**Status:** **APPROVED** by the owner (Josh), 2026-11-12 (America/New_York). **Date:** 2026-11-12.

**Source of approval.** The owner's Phase 7.2C revision instruction (2026-11-12) states that Josh explicitly approved all recommendations in Codex's plan review on 2026-11-12. The owner-policy part of that approval is O-1:

> Admins may open a tracked contact submission's stored name, email, phone, subject and message **on demand for operational handling**. Require server-side operator authorization. Contact content must not appear in queue summaries, operational logs, analytics or URLs. This does not authorize a hosted push, real email or release.

**What it settles.**
- **Who.** Admins (operators under `vendor_require_operator()`), checked in the database, not only by the page.
- **What.** Only contact submissions that have an owner-email ledger row (tracked). Untracked history is not opened from the new surface.
- **When.** On demand, for operational handling. Nothing is prefetched or listed.
- **Where content must not appear.** Queue summaries (rows show the fixed label "Contact submission", a time and a reference), operational logs, analytics and URLs.

**Technical decisions in the same review (Codex, architecture, not owner policy).** These were settled by Codex as C-1..C-8 and are recorded in the [plan](PHASE-7-OWNER-EMAIL-LEDGER-PLAN.md) §0.1 and §9.2, not here:
- a shared ledger, two slices, contact first;
- inbox-check confirmation for uncertain outcomes, enumerated error categories;
- `oplog.v2`, with `v1` preserved;
- the saved timestamp and the current business name;
- `/admin/owner-emails` under Support;
- bounded pages with exact attention counts.

**What it is not.**
- It does not authorize a hosted migration push, a production query, real email, a merge, a deployment or a release.
- It does not create a support inbox (no reply, assignment or status).
- It does not change recipients, email content, consent, rate limits or retention. No retention class for contact submissions is decided.
- It does not authorize a backfill or a historical resend.

**Implementation:** TRACE-154 (plan), then 7.2C-1. **Reads:** the MPS role table: admin "support need only" for customer contact details ([PROPOSED-MPS.md:81](../mps/PROPOSED-MPS.md#L81)) and "least-privilege support role" for support records ([:89](../mps/PROPOSED-MPS.md#L89)); CFG-011; the existing "Admins can view submissions" policy (TRACE-087). **Not changed:** DEC-2026-010; the application ledger (TRACE-104).

### DEC-2026-065 — Vendor notification readback: all historical notices, standard wording (7.2B B2, G3-05, G3-07)

**Status:** **APPROVED** by the owner (Josh), 2026-11-11 (America/New_York). **Date:** 2026-11-11.

**Source of approval.** The owner's Phase 7.2B implementation instruction (2026-11-11), which states: "Josh approved:
1. **Historical notices:** vendors may access all historical notices addressed to their own account. No date cutoff.
2. **Disclosure:** use standard notification wording with links. Do not automatically expose raw customer or operator reasons."

**What it settles.**
- **B2 / G3-07 (historical rows):** no cutoff. A vendor can reach every notice whose recipient is their own account, of any age. There is no read filter by date.
- **G3-05 (free text), for the vendor readback:** the vendor page shows controlled standard wording and a validated link for each recognized event, never the stored title or body. Customer and operator reasons, notes and other free text in a stored notice are not shown to the vendor. The stored records are unchanged.

**Implementation choices confirmed by Codex in the same instruction (architecture, not product policy):** Notifications sits immediately after Jobs & Requests and before Messages (B1); "Load older" pagination (R1 (b)); an exact unread count over the caller's eligible notices (R2 (b)); the bulk action is "Mark visible as read" and affects only loaded, displayed unread rows (R3 (b)). R4 (cutoff) is answered by item 1: none.

**What it is not.**
- It does not authorize a production database query (including the type-and-month aggregate proposed in contract §9), data cleanup, a change of recipients, a new channel, email, payments, payouts or automation.
- It does not change any producer or stored notification content. Homeowner notifications keep their current display.
- It does not decide G3-05 for homeowners, the producers' own copy, or whether reasons should be written into notices at all; those stay open.
- A notice's link confers no permission. Every destination page checks access itself.

**Implementation:** TRACE-153 ([record](PHASE-7-VENDOR-NOTIFICATION-READBACK.md)). **Reads:** DEC-2026-063 (O-11 in-app notices); DEC-2026-041 item 6. **Not changed:** DEC-2026-010 (email and reminder timing stay inactive); the `offer_terms` gate (off).

### DEC-2026-064 — Sole-owner finance review for CS-4 and the CS-3/O-10 closeout repairs (exception to DEC-2026-060)

**Status:** **APPROVED** by the owner (Josh), 2026-11-08 (America/New_York). **Date:** 2026-11-08.

**Owner's words (implementation session, 2026-11-08):** "Record Josh's explicit exception to the Phase 6 release-review requirement: Josh will perform the sole-owner finance review for CS-4 and the CS-3/O-10 closeout repairs. Do not describe this as two-person sign-off or mark the review completed. Preserve the history of CS-4's missed release gates. This exception does not modify runtime dual-authorization commands, tax requirements or promotion-activation gates."

**What it settles.** DEC-2026-060 named two finance reviewers (Josh + the accountant) for the Phase 6 money-path repairs. For **CS-4 (TRACE-148), CS-3 (TRACE-149) and O-10 (TRACE-150)** only, the finance review is performed by Josh alone.

**What it is not.**
- It is **not** a two-person sign-off and must never be recorded as one.
- It does **not** record any review as done. As of 2026-11-08 the review has not been performed for any of the three.
- It does not change CS-4's history. CS-4 reached `main` and production on 2026-11-06 without its Codex code review, finance review or a recorded push (plan §9.1). Those gates stay recorded as missed, with their dates, and a review performed later is recorded as performed later.
- It does **not** change runtime dual authorization (two-person snapshot publication, money authorities, refund and ACH approvals), tax requirements, or the promotions activation gate (still closed pending its own finance review).

**Amends:** DEC-2026-060 (finance reviewers) for these three slices. **Not changed:** every other Phase 6 gate; the accountant's engagement for other finance reviews; DEC-2026-063.

### DEC-2026-063 — One-time offers at other terms: bind the offer's terms, with homeowner acceptance (O-10, TRACE-126/150)

**Status:** **APPROVED**, 2026-11-08 (America/New_York), with O-11 and P-3. **Date:** 2026-11-07 (proposed); 2026-11-08 (approved).

**Source of approval.** The owner's instruction in the implementation session on 2026-11-08: "Josh has approved O-10, O-11 and P-3 exactly as Codex recommended". It restated them as:
- "Preserve submission-bound terms where applicable; otherwise bind complete provider terms at offer creation."
- "Provider accepts first; homeowner explicitly accepts changed terms before scheduling or payment."
- "No automatic response timeout. Operations sees unanswered terms after 24 hours. In-app notifications for this slice."
- "Do not transfer add-ons or promotions automatically. Clearly disclose omitted optional add-ons and obtain homeowner agreement. Skip candidates unable to meet required scope."

*2026-11-07: this entry was recorded as PROPOSED because the earlier approval text had no recorded owner confirmation. That record is kept below.*

**Text received 2026-11-07 (requirements):** "I approve O-10 option (a), with these requirements:
- Preserve submission-bound terms when the offer matches the submitted package and level.
- Otherwise, bind the selected provider's complete commercial terms when the offer is created.
- Later catalog edits must not reprice that offer. Approved live eligibility checks remain.
- Different provider, scope or price requires explicit homeowner acceptance of the complete terms before charging.
- Provider acceptance alone is not homeowner price consent.
- Changed terms require a new offer and fresh homeowner acceptance.
- Do not transfer add-ons or promotions to another provider without supported, explicitly agreed terms."

It continued: CS-3's current fallback (the accepted offer's current price) is an open repair, not approved permanent policy and not full TRACE-126 closure; "No production changes or Phase 6 acceptance are authorized by this decision."

**What it settles.** Decision O-10 ([bound-terms plan](PHASE-6-BOUND-TERMS-PLAN.md) §8; closure report §10.5): one-time fixed requests offered at a package or level other than the one priced at submission. It reads DEC-2026-060 D-1 together with R-1 (DEC-2026-062). O-11 and P-3 are settled as quoted above.

**Scope.** It authorized implementation (TRACE-150, plan §10), on the owner's 2026-11-08 instruction. It does not authorize a hosted migration push, a merge, a production change, activation of the `offer_terms` gate, payment activation or Phase 6 acceptance; each needs the owner's separate authorization. The finance review is DEC-2026-064's sole-owner review.

**Amends / reads:** DEC-2026-060 D-1; plan R-3 (superseded by option (a)). **Not changed:** DEC-2026-062; DEC-2026-053 E5/E6 (a replacement still works only for the agreed amount); DEC-2026-038/041/042 (the promotions gate stays closed); DEC-2026-049 items 7–8; fee, tax, capture, payout and refund rules.

**Impact.** MPS: §6.2/§6.5 gain a homeowner terms acceptance for other-terms offers. MDS: a homeowner terms review state (existing components). MTS: migration `20261117001000`. Data/payment/security: fingerprinted functions change (plan §10); the finance review is required.

### DEC-2026-062 — Bound terms stay acceptable and payable while the offering is still offered (R-1, TRACE-127/126)

**Status:** **APPROVED** by the owner (Josh), confirmation recorded 2026-11-06 (America/New_York). **Date:** 2026-11-06.

**Owner's words (R-1 confirmed):** "A visit or request priced at bound terms stays acceptable and payable at those terms while its provider still offers that service at that cadence through a live revision of the same offering that is not held in Package Reviews. Price, level, questions and add-ons come from the bound terms. Pausing, archiving or removing the offering, or holding its live revision in Package Reviews, still blocks acceptance and payment."

**What it settles.** It answers reading R-1 of the [bound-terms plan](PHASE-6-BOUND-TERMS-PLAN.md) §2. It reads DEC-2026-049 item 6's live refusal "package offered and not under review" after 6.11A, where every save of an in-use version pauses the bound row and publishes a new revision (DEC-2026-039 item 2, DEC-2026-055 item 2). "Offered" means the offering is still offered through a live revision of the same lineage; it does not require the exact bound row to stay live.

**Scope.** It authorizes the interpretation and the CS-4 implementation (recurring visits, TRACE-127). It also sets the interpretation that later CS-3 work (one-time requests, TRACE-126) will use, but **it does not implement or authorize CS-3**. It does not authorize a production change: hosted migration pushes, merge, payment or automation activation each still need the owner's separate authorization. CS-4 still needs a Codex code review and the two-person finance review (Josh + the accountant, DEC-2026-060) before merge.

**Amends / reads:** DEC-2026-049 item 6 (as read above); DEC-2026-060 D-1 (a) and D-2 (a) (implemented through this reading). **Not changed:** DEC-2026-049 items 7–8 (quote-priced, promotional and replacement-provider visits stay blocked); new-visit changed-terms safeguards; fee, tax, capture, payout and refund rules.

**Impact.** MPS: §6.4/§6.5 accepted-price rule gains this reading. MDS: none (refusal wording unchanged). MTS: CS-4 migration (TRACE-148). Data/payment/security: fingerprinted functions change in CS-4; each change is listed in its PR and needs the finance review.

### DEC-2026-061 — The onboarding decision sets the provider's platform activation (TRACE-146)

**Status:** **APPROVED** by the owner (Josh), 2026-11-05. **Date:** 2026-11-05.

**Context.** DEC-2026-057 item 3 makes `vendor_decide_onboarding` the only way to activate or suspend an onboarded provider, and `20261109001000` refuses every client write to `contractors.is_active`. But the decision never wrote `is_active`; only the removed admin switch did. Everything a homeowner sees (public listing, booking search, price lookup, completed-job counts, recurring-visit checks) reads `is_active`. So a provider activated after 2026-11-03 stayed off the platform, with no path to list it. Found 2026-11-05 for Molina Masters Air (onboarding activated 2026-11-04, `is_active` false).

**Owner's words.** The owner was shown the gap and two remedies: a one-row correction for the affected provider, and a migration that makes the onboarding decision set the flag. The owner answered: "yes, please go ahead and do both, and then push the migration if you need to … fix that for every vendor going forward."

**Decision.**
1. In the same transaction as the decision, `vendor_decide_onboarding` sets `contractors.is_active = true` on activate and `false` on suspend. Reject and renew leave it unchanged. `marketing_enabled` stays the operator's separate listing choice. The direct switch stays closed (DEC-2026-057 item 3).
2. One-time correction, 2026-11-05: Molina Masters Air's `is_active` was set to `true` in production, conditioned on its onboarding status being `active`. This is the owner-approved change of a stored value that DEC-2026-057 item 3 requires. No other stored value is changed. J & M All Purpose LLC (onboarding active since 2026-10-05, `is_active` false) is left as stored pending the owner.

**Amends:** DEC-2026-057 item 3 (the decision now carries the activation it names); the Phase 5 TRACE-068 assertion that activation lists nothing (SQL 035) now holds for `marketing_enabled` only. **Not changed:** legacy providers without an onboarding record (DEC-2026-057 item 3 recovery path); listing exclusion; matching eligibility.

**Impact.** MPS: none (activation already gates participation). MDS: none (the admin Visibility card already says activation happens through the onboarding decision). MTS: migration `20261114001000`. Data/security: one function restated; no grant, table or money function changed. Suspending a provider now also takes it off the public listing and holds its recurring visits as "provider isn't active or listed" until reactivation.

**Required evidence:** SQL 113 and the updated 035; full SQL suite; hosted dry run, push and readback.

### DEC-2026-060 — Phase 6 closure decision sheet answers (TRACE-140)

**Status:** **APPROVED** by the owner (Josh), 2026-11-03 (America/New_York). **Date:** 2026-11-03.

**Owner's words.** The owner was asked whether to accept every recommended option in [closure report §7](PHASE-6-CLOSURE-REPORT.md) as written, and answered "Accept all recommended". For D-10 the recommended option needs two named finance reviewers. Asked who they are, the owner answered "Not named yet; carry", which selects D-10's alternative.

**Finance reviewers (owner, 2026-11-03, later the same day).** Asked what a finance reviewer is, the owner answered: "yeah, I'll be one of the reviewers, and then the bookkeeper will be the other. I don't have a bookkeeper yet, so just put Josh + accountant." Recorded: every two-person finance review in this project (CS-3, the carried 6.6c review F-1, the promotions review F-2, and the other money-path reviews in closure report §4.6) is signed by **Josh** (owner) and **the accountant** (a bookkeeper or accountant, **not yet engaged**). Until the accountant is engaged, no two-person review can be completed. D-10 is unchanged: the 6.6c review stays carried to the R1 gate.

**This decision does not accept Phase 6.** Acceptance still needs the A1 Codex reviews, the repairs below and the A2 human checks (closure report §9).

**Answers** (each item is approved as the §7 row states it; the decision named in the second column is amended in place):

| # | Decision amended | Answer | Work it creates |
|---|---|---|---|
| D-1 | TRACE-126 | (a) A one-time fixed request's agreed price is the tier revision and price bound at submission, as visits have been since 6.6c | CS-3 (money path; two-person finance review before merge) |
| D-2 | TRACE-127 | (a) A visit offered at bound terms may be accepted at those terms after a catalog change | CS-4 |
| D-3 | MPS checklist E1 | (a) For beta, an appointment "recorded by Mercurius with a reason" is confirmed; copy unchanged | none |
| D-4 | DEC-2026-050 | Recommendation A as written: start only when paid; admin exception with a reason for ready, processing, failed and unknown, never for held or terms-blocked; enforced in the start guard trigger; recurring visits now, one-time jobs once TRACE-126 (CS-3) is fixed | CS-5 |
| D-5 | DEC-2026-052 items 1–5, 7, 8 | Recommendations confirmed as written (each keeps current behavior; item 3 marks `quality_feedback` DEPRECATED as a write path) | none |
| D-6a | DEC-2026-054 items 3, 4, 6, 7, 8, 10 | Recommendations confirmed as written (each keeps current behavior) | none |
| D-6b | DEC-2026-054 item 1 | Confirmed: reason categories work not done / not as agreed / quality / damage / no-show / other, for reporting only | a small reporting slice |
| D-6c | DEC-2026-054 item 5, first part | After 48 hours the homeowner uses general support only (no dispute, hold or money change) is the beta behavior | none |
| D-6d | DEC-2026-054 item 5, second part | (a) No operations-opened formal dispute after 48 hours in Phase 6. **The gate is not named**; §4.6 proposes none, so it stays for the owner to name before the capability is planned | none (CS-6 not commissioned) |
| D-6e | DEC-2026-054 items 2 and 9 | No money outcome in beta; decided with finance before the R1 gate | deferred (§4.6) |
| D-7 | DEC-2026-058 | Approved as recommended: hide "Top Rated" on every surface and in the badge editor until objective criteria are approved; stored values and history preserved | CS-2 |
| D-8 | brief §12.4 items 1–3 | Each accepted as a beta restriction. **Gates not named** (§4.6 proposes none) | deferred |
| D-9 | Roadmap Phase 6 light/dark gate vs. DEC-2026-026 | Phase 6 accepts light-only; dark mode carried to TRACE-106 before the R1 gate | deferred (§4.6) |
| D-10 | TRACE-125 | **Alternative selected:** the missed 6.6c two-person finance review is carried as an R1 activation blocker, because no finance reviewers are named | deferred (§4.6) |
| D-11 | DEC-2026-053 scopes P-K1, P-K2, E11 supplemental refund | Carried to the R1 gate as finance-reviewed slices, with the §4.6 conditions | deferred (§4.6) |
| D-12 | DEC-2026-051 items 6–8; DEC-2026-049 items 7–8; DEC-2026-048 | Each deferral approved with the gate, condition and owner in §4.6. DEC-2026-051 items 6–8: after Phase 6, gate to be named. DEC-2026-049 items 7–8 stay blocked; their rules stay PROPOSED. Prepaid plans are outside Phase 6 acceptance, a separate slice before the R1 gate | deferred (§4.6) |

**Consequences recorded with the answers.**
- **Finance reviewers.** CS-3 changes the money kernel and needs a two-person finance review before merge, by Josh and the accountant. Until the accountant is engaged, CS-3 can be built and reviewed by Codex but not merged. Phase 6 acceptance waits on it, because D-1 places it before acceptance.
- **D-4 and one-time jobs.** The start gate covers one-time jobs only once CS-3 merges. Until payments are activated, no gated job can start in production; R1 isn't open, so nothing live is affected (DEC-2026-050 "Consequence of A").
- **Not answered here.** W-6 (operator writes to `special_offer`, closure report §4.4) was not on the decision sheet and stays open. So do the DEC-2026-059 "Open" items.

**MPS impact:** checklist E1, G5, G6 and I3 answered; §6.4 gains the start rule; §6.6 gains the dispute answers. **MDS impact:** blocked-start wording (CS-5); "Top Rated" removed from display (CS-2). **MTS impact:** none until each slice lands. **Data/payment/security impact:** CS-3 and CS-5 change money-adjacent guards and each needs its own review; nothing changes by this record.

### DEC-2026-059 — Vercel Web Analytics as the page-view analytics provider (TRACE-139)

**Status:** **APPROVED** by the owner (Josh), 2026-11-03. **Date:** 2026-11-03.

**Decision.** Vercel Web Analytics (cookieless, first-party `/_vercel/insights`) is the approved provider for aggregate page-view measurement. Every event is redacted before it leaves the browser: the URL fragment and every query parameter except `utm_*` are dropped, and an event whose URL cannot be parsed is not sent.

**Context.** The Vercel integration bot added `<Analytics />` without redaction (PR #131, merged 2026-11-02). The tracker reports `location.href`, so invitation open keys, Auth `token_hash`/`code` and fragment session tokens reached Vercel. MTS §2 leaves the observability provider to the owner.

**Scope.** Page views only. Custom events (roadmap Phase 7 funnel and marketplace events), Speed Insights and any other provider need their own decision. The existing privacy policy wording (analytics vendors, basic usage measurement) covers this use.

**Open.** Whether to purge events collected before the redaction shipped, and whether to re-issue provider invitations opened since 2026-11-02.

**MTS impact:** `src/lib/analyticsRedaction.ts`, `src/components/providers/SiteAnalytics.tsx`. **Required evidence:** unit `analytics-redaction`; hosted page views show bare paths after merge.

### DEC-2026-058 — Hide the "Top Rated" badge until objective criteria are approved (Phase 6.13)

**Status:** **PROPOSED — pending owner approval.** Not approved and not built. **Date:** 2026-11-02. *2026-11-03: **APPROVED** as recommended by DEC-2026-060 (D-7); built by CS-2.*

**Context.** "Top Rated" is one of the operator-managed badges (DEC-2026-047; the badge command in DEC-2026-057 item 4). It is shown on the public provider profile, the eligible-providers row and the spotlight. It reads like a verified rating, but no objective criterion stands behind it: DEC-2026-057 item 4 removed hand-set ratings from every surface. Brief §12.4 reported this.

**Recommendation (pending owner approval):**
- Stop displaying "Top Rated" on every public and operator surface, and stop offering it in the badge editor, until the owner approves objective criteria. Examples of criteria: a minimum number of verified reviews, a verified average, and a review window.
- Preserve the stored values and history. `contractors.badges` keeps "Top Rated" where it is set today, and `private.provider_badge_events` keeps every change. Nothing is rewritten or deleted.
- When criteria are approved, the badge is derived from the verified review summary rather than set by hand.

**Alternatives:** (a) keep it as an operator-set badge with clarifying copy ("Mercurius pick", not a rating); (b) remove it permanently.

**Affected:** `/providers/[id]`, the home eligible-providers row and spotlight, and the admin badge editor (`ProviderBadges`). The `admin_set_provider_badges` allowed list is unchanged until the owner decides.

### DEC-2026-057 — Admin overrides of coverage, catalog, provider status, ratings, request details, package reviews and legacy invoices (Phase 6.13)

**Status:** **APPROVED as amended** (owner instruction, Josh, 2026-11-02, America/New_York, adopting Codex's review answers). The proposal text below the decision is kept as proposed. **Date:** 2026-11-02.

**Reconciled 2026-11-02 (Codex review of PR #132).** The first reading recorded Q2 as approved as recommended. That was wrong. The approval came with an amended Q2, recorded in item 2 below, which supersedes the earlier text: there are no ordinary catalog deactivation controls, and a free-text owner-approval note entered by any admin is not authorization. Items 3, 5 and 8, and the open restrictions, were tightened in the same review. They are noted where they apply. PR #132 had merged before the review fixes; they ship as the forward fix `20261109001000` (brief §12).

**How the answers were read.** The owner's instruction gave seven required corrections and no separate answer sheet:
- Corrections 3–7 amend Q3–Q7.
- Corrections 1 (internal notes) and 2 (stale actions) amend the approved repairs A4 and A6.
- Q1 was not amended, so it is recorded as approved as recommended.
- Q2 was amended by the decision supplied with the approval (recorded in item 2; reconciled 2026-11-02, see above).
- Correction 4 is recorded as the amendment to DEC-2026-052 item 6.

If this reading is wrong, the owner corrects it here.

**Decision (amended answers):**

1. **Coverage (Q1), as recommended.** `/admin/coverage` is a read-only readback. Client writes to `coverage_areas` are closed. The allowlist changes only by reviewed migration (CFG-001 owner authority, as DEC-2026-021).
2. **Catalog hide (Q2, amended; reconciled 2026-11-02).**
   - Ordinary catalog deactivation controls are removed. CFG-002 keeps every service visible.
   - Hiding, restoring or removing a catalog service requires an owner-approved, reviewed change (a migration under the owner's authority, as for coverage). No operator command or control does it. A free-text owner-approval note entered by any admin is not authorization.
   - Direct client changes to `services_catalog.is_active`, client inserts of a hidden service and client deletes are refused.
   - "Popular" and the service add/edit form are unchanged.
   - *Superseded:* the reasoned visibility command with an owner-approval note (first reading). It was merged with PR #132 and applied on hosted (never used: 0 events, 2026-11-03 readback). Forward fix `20261109001000` drops it and keeps its empty history table, append-only.
3. **Provider controls (Q3, amended).**
   - The reviewed linking and release commands stay functional.
   - Direct account reassignment (`contractors.user_id`) is prohibited on every client path.
   - Public-listing exclusion is a separate thing from suspension and eligibility.
   - Onboarded providers are activated and suspended only through `vendor_decide_onboarding`.
   - **Conservative legacy fix (reconciled 2026-11-02):** no direct, unreviewed activation or suspension switch remains for any provider. Client writes to `contractors.is_active` are refused for onboarded and legacy providers alike, and a contractor record created by a client starts inactive. Existing records, their stored `is_active` values and the reviewed legacy onboarding paths are preserved. No new activation mechanism is added.
   - **Operational recovery path for a legacy provider (no onboarding record):**
     - *To stop work now:* "Hide from public listing and matching" on `/admin/recruiting` (`r0_set_public_listing_exclusion`). It takes a reason, is recorded in `r0_public_listing_events`, and removes matching eligibility (`vendor_matching_eligible`). Removing the exclusion is also reasoned and recorded.
     - *To activate or bring under reviewed suspension:* start onboarding review (`r0_start_existing_provider_review` from the provider's real application, or `r0_start_legacy_provider_review` for the closed DEC-2026-027 list), then activate or suspend through `vendor_decide_onboarding`.
     - *Anything else* (for example, changing a stored `is_active` value directly) needs an owner-approved, reviewed migration.
   - **Retained restrictions, not completed workflows** (owner decisions needed; correction 3 says report, don't invent):
     - (a) legacy providers have no reviewed suspension command of their own; the listing exclusion above is the only recorded stop;
     - (b) `vendor_matching_eligible` still refuses listing-excluded records (an R0 design for test, fake and duplicate records), so a listing exclusion is also a matching exclusion. Separating the two is not built.
4. **Ratings, counts and badges (Q4, amended; amends DEC-2026-052 item 6).**
   - Arbitrary client writes to `contractors.rating` and `jobs_completed` are removed.
   - Operator surfaces show the authoritative summaries (`public_review_summaries`, `get_completed_job_counts`) and never present the stored default or hand-set value as a verified statistic.
   - Badges stay operator-managed (DEC-2026-047), through an audited command with a reason, stale protection and keyed replay.
   - **DEC-2026-052 item 6 (amended):** `contractors.rating` is no longer shown as a statistic on any surface or written by any client. The verified public review summary is shown instead. The column and its stored values are unchanged.
5. **Request corrections (Q5, amended).**
   - No direct client writes to request address, ZIP or description, for any role.
   - Before any offer, quote or commercial binding, an operator correction goes through a reasoned, keyed, version-bound command that revalidates coverage and pricing state atomically under the row lock.
   - After an offer, quote, assignment, payment, promotion reservation or bound price, the command refuses. **Retained restriction, not a completed workflow:** a dedicated change workflow is required. None exists and none is built.
6. **Package Reviews (Q6, amended).** Clearing a review takes a reason and is recorded in the vendor-visible correction history, now rather than in the pricing work. The existing guardrails (valid positive fixed tiers; a positive deposit for quote + deposit; publication eligibility) and the `updated_at` stale check move server-side. "Pause" uses the reviewed `admin_suspend_package`.
7. **Legacy invoices (Q7, as recommended).**
   - Client writes are closed.
   - `sync_invoice_on_request_change` (definer trigger) and historical reads are preserved.
   - The create, edit, send, mark-paid and refund controls are removed, and `/admin/invoices` is a read-only legacy readback that points to Finance.
8. **Repair amendments.**
   - (A4, correction 1) Every disclosure path for operator-only notes is closed, including participant reads of `service_requests.notes`, not only the new table. The historical column content is kept, not copied or republished.
   - (A6, correction 2) Admin actions bind to the record version (`updated_at`) or the relevant state, not status alone. Keyed replay is kept, and history is written in the same transaction.
   - (Reconciled 2026-11-02) Every new keyed command binds its key to the actor, the target and the complete intent, including the version read. A changed actor or material payload is refused; a genuine retry returns the original result. Clearing a Package Review is keyed the same way. The badge, request-action, operator-note, Package Review clearance and (kept) catalog visibility records are append-only for every role, including the owner: no update, delete or truncate.

**Not authorized by this decision:** hosted push, merge, payments, automation, financial operations. The review corrections ship as the forward fix in the brief §12.5. Each step needs the owner's separate authorization.

**As proposed — covered by approved authorities, not waiting on this decision:** the 6.13A/6.13B repairs in the brief §8.2/§8.4, including closing client writes on `invoices` (MPS §6.5, CFG-004).

**Questions** (the full sheet, with current behavior, is in the brief §7):

1. **Coverage ZIP edits (F613-4).** *Question:* Should operators keep changing the Lee County ZIP allowlist from `/admin/coverage`, or should allowlist changes go only through a reviewed migration under the owner's authority (CFG-001)? *Recommended:* `/admin/coverage` becomes a read-only readback (ZIP, city, active, waitlist). Changes go through a reviewed migration, as DEC-2026-021 did. *Alternative:* (a) an owner-only audited `admin_set_coverage_zip` command (reason, before/after, five-digit ZIP, state `FL`); (b) keep as is (conflicts with CFG-001). *Affected:* `/admin/coverage`; the intake coverage check (`/api/request-coverage`); the public provider coverage map (`/providers/[id]`); the vendor coverage readback; the admin vendor ZIP picker; matching eligibility; SQL test 064.
2. **Hiding catalog services (F613-5).** *Question:* May an operator hide a catalog service (`services_catalog.is_active = false`) when CFG-002 keeps every service visible, and if so, with what reason and approval? *Recommended:* a reasoned, recorded command; deactivation requires the owner's approval note. "Popular" stays a plain operator toggle, and add/edit of service details is unchanged. *Alternative:* (a) no deactivation in the UI (migration only); (b) a reasoned command without owner approval. *Affected:* `/admin/catalog`; public service pages and intake; the "Not available yet in your area" display.
3. **Provider activation, suspension and public listing (F613-3).** *Question:* How should operators activate, suspend or hide a provider: only through the reviewed onboarding decision and the reasoned public-listing exclusion, or through a new reasoned activation command? *Recommended:* providers with an onboarding record are activated or suspended through `vendor_decide_onboarding`. For legacy providers, the quick action is the existing reasoned "hide from customers" (`r0_set_public_listing_exclusion`), and activation goes through legacy provider review. Client writes to `is_active` and `marketing_enabled` are refused. *Alternative:* a reasoned `admin_set_provider_active` command (reason, expected revision, history). *Affected:* `/admin/vendors` list, toggles and create; `/admin/vendors/[id]` save; public directory and listing (`r0_provider_listable`); onboarding decisions; compliance operations.
4. **Hand-set ratings, badges and job counts (F613-3, 6.8).** *Question:* May operators hand-set a provider's `rating`, `badges` and `jobs_completed`? *Recommended:* refuse client writes to these three fields; current values stay displayed until DEC-2026-052 item 6 decides the canonical source (reviews for rating). *Alternative:* editable with a reason and history until DEC-2026-052 is answered. *Affected:* `/admin/vendors/[id]`; public profile and directory; the admin assignment list on `/admin/requests`.
5. **Admin edits to customer-entered request data (F613-20).** *Question:* May operators correct a homeowner's request address or description, and if so, through what record and notification? *Recommended:* allow through a reasoned command that records before and after and notifies nobody automatically. The command refuses a ZIP change once a provider is offered or matched, because coverage and the offer depend on it. *Alternative:* refuse; the homeowner corrects their own request. *Affected:* `/admin/requests` record dialog; matching and coverage; quote scope; the provider job view.
6. **Package Reviews approval (F613-18).** *Question:* Should clearing a Package Review require a reason and history now, in 6.13, or stay with the pricing work? *Recommended:* carry to the pricing work (a reason the vendor can read, per DEC-2026-046). *Alternative:* add a reason and history in 6.13. *Affected:* `/admin/pricing-reviews`; vendor price editors.
7. **Manual invoices (F613-1).** *Question:* Is manual invoice creation or editing still needed for operations once client writes to the legacy `invoices` ledger are closed? *Recommended:* no. `/admin/invoices` becomes a read-only legacy readback that points to Finance. *Alternative:* a finance-authority command (money-authority holder, reason, two-person review for high risk per MPS §6.5), built in a separate finance-reviewed slice, not 6.13. *Affected:* `/admin/invoices`; homeowner dashboard invoices; homeowner "history" (`HomeownerAccessProvider`); legacy `get_vendor_earnings_metrics`.

**Context:** [PHASE-6-ADMIN-OPERATIONS-BRIEF.md](PHASE-6-ADMIN-OPERATIONS-BRIEF.md) §5–§8; probes A1–A16, H1–H5, V1–V3, B1 reproduced locally (synthetic, rolled back). Hosted read-only aggregates only: no live record shows the defects (coverage 47/47, 1 pending invoice, 0 notes, 0 picks).

**MPS/MDS/MTS impact:** none until approved; items 1–2 apply CFG-001/CFG-002 as written. **Data/payment/security impact:** closes direct client writes only; no money function, threshold or automatic action changes.

### DEC-2026-056 — Vendor earnings, statements and payout-exception display (Phase 6.12B)

**Status:** Items 1–8 **APPROVED** owner instruction (Josh, 2026-11-01, America/New_York), as recommended. Item 7 confirms the 6.12A behavior; item 8 keeps scoped compliance hidden. Items 1–6 are implemented by 6.12B (migration `20261107001000`, [brief](PHASE-6-VENDOR-COMPLIANCE-EARNINGS-BRIEF.md) §11). **Date:** 2026-11-01 (America/New_York).

**Decision:**

1. **Released earnings card retired.** The vendor dashboard no longer shows the legacy-invoice "Released earnings" card; it shows a summary built on the canonical payment records. `get_vendor_earnings_metrics` stays in the database for clients deployed before 6.12B (hosted: 0 released invoices).
2. **No expected payout date.** No payout weekday or cutoff is approved. An eligible payout reads "Eligible since <date>; paid in a weekly transfer Mercurius prepares." The date a payout becomes eligible (48 hours after homeowner confirmation, CFG-008) may be shown.
3. **Hold detail by category only:** dispute; payment not complete or under review; refund in progress; payout onboarding; held by Mercurius. Never the internal hold reason or evidence.
4. **No amount before capture.** Before the homeowner's payment is fully captured the vendor sees "Waiting for payment" with no dollar figure. Amounts come only from captured, retained amounts after refunds and chargeback allocations.
5. **Transfer problem wording.** Unknown: "Mercurius is confirming this transfer with the bank. It isn't counted as paid." Failed: "Not paid. Mercurius will review a retry." Returned: "Returned by your bank. Mercurius will contact you." No promise of when a retry or recovery happens.
6. **Statement.** One per weekly ACH batch: the week, each job's service amount, platform fee, tips and payout, and the transfer status. No bank account, bank reference or approver.
7. **Exceptions.** Vendors see only the current exception (6.12A); exception history stays operator-only.
8. **Scoped compliance.** Not shown to vendors until real service/ZIP requirements are recorded (hosted: 0), since showing it now would mark every vendor non-compliant.

**Questions as proposed:** (1) retire the dashboard "Released earnings" card built on legacy invoices and replace it with a canonical summary — recommended; (2) no expected payout date, since no weekday or cutoff is approved — recommended; (3) holds shown by category only (dispute, payment not complete/under review, refund in progress, payout onboarding, held by Mercurius), never the internal reason — recommended; (4) no amount before capture; amounts only from captured, retained parts — recommended; (5) wording for unknown, failed and returned transfers without retry or recovery promises — recommended; (6) a weekly vendor statement per ACH batch without bank account, reference or approver — recommended; (7) vendors see only the current exception, history stays operator-only — confirm; (8) scoped compliance shown only after cutover requirements exist — recommended.

**Context:** [PHASE-6-VENDOR-COMPLIANCE-EARNINGS-BRIEF.md](PHASE-6-VENDOR-COMPLIANCE-EARNINGS-BRIEF.md) §4, §7, §8. MPS §5.5 forbids an ambiguous `released`; CFG-008 sets weekly ACH and the 48-hour rule but no payout weekday.

**MPS impact:** answers the vendor side of §6.5 "role-appropriate money states" (note added there). **MDS impact:** `/vendor/earnings` and the dashboard earnings summary. **MTS impact:** migration `20261107001000` (`vendor_own_earnings()`). **Data/payment/security impact:** read-only display; no payout kernel, bank-detail, authority or transfer change; money fingerprint unchanged.

### DEC-2026-055 — Vendor Special Offer and vendor self-published prices

**Status:** Items 1 and 2 **APPROVED** owner instruction (Josh, 2026-10-31, America/New_York), as recommended. Implemented by 6.11A (item 2, migration `20261104001000`) and 6.11B (item 1). Record: [PHASE-6-VENDOR-OFFERINGS-BRIEF.md](PHASE-6-VENDOR-OFFERINGS-BRIEF.md) §4, §6, §8. **Date:** 2026-10-31.

**Decision:** (1) `special_offer` is no longer shown publicly, in the vendor profile editor or in completeness prompts. The stored text is kept for operator access. Its five matching-rank points are removed, and the change is recorded as a new ranking version. (2) Vendors may publish and pause their own fixed offerings within the existing guardrails; out-of-band prices still go to Package Reviews. DEC-2026-046's operator-only publication wording applies to operator-prepared drafts. Operator publication without the vendor's approval stays available under its existing safeguards. A change to a version that is live or in use is saved as a new lineage revision (DEC-2026-039 item 2); the version requests were priced from is never rewritten or deleted.

**Questions as proposed:** (1) **Special Offer.** `contractors.special_offer` is vendor-written promotion copy shown publicly as "Current Offer" (8 hosted vendors), prompted by the profile score and worth 5 profile-strength ranking points; no checkout path honors it. Recommended: stop showing it publicly and in the vendor editor and prompts (data kept), and drop its ranking points with a recorded matching-version note. Alternative: show it only after operator review, with no ranking weight. (2) **Vendor self-published prices.** DEC-2026-046 says "only operators publish", while DEC-2026-034, DEC-2026-040(a), MPS §4 ("configure provider offerings: own") and the code let a vendor publish and pause its own fixed prices inside the guardrail band. Recommended: confirm that status quo (DEC-2026-046 covers operator-prepared drafts), with a vendor change to a package already bound to a request saved as a new lineage revision (DEC-2026-039 item 2), never in place. Alternative: vendor changes become drafts that an operator publishes (rebuilds both vendor price editors).

**Context:** 6.11 characterization (TRACE-134) probes P1–P13, Q1–Q2 and hosted read-only counts. **MPS impact:** none until answered; item 1 changes a ranking factor (§6.2). **MDS impact:** profile and public profile copy. **MTS impact:** item 1 restates the profile-strength calculation in matching. **Data/payment/security impact:** none; no money function changes.

### DEC-2026-054 — Dispute categories, outcomes, timing and support reopening

**Status:** **PROPOSED** (2026-10-31, America/New_York). Decision sheet for 6.10 / TRACE-133 (MPS §6.6). No item is approved; current behavior is kept and recorded in [PHASE-6-SUPPORT-BRIEF.md](PHASE-6-SUPPORT-BRIEF.md) §7. **Date:** 2026-10-31. *2026-11-03, DEC-2026-060: items 1, 3, 4, 6, 7, 8, 10 **APPROVED** as recommended (D-6a, D-6b; item 1 needs a reporting slice). Item 5: general support only after 48 hours **APPROVED** (D-6c); the operations-opened formal dispute is **not approved** for Phase 6 (D-6d (a)). Items 2 and 9: no money outcome in beta, decided with finance before the R1 gate (D-6e).*

**Already approved and implemented (not reopened):** 48-hour dispute window from the provider's completion and appeals through tickets with no deadline (DEC-2026-009); the separate 72-hour completion review (DEC-2026-006); disputed work held until resolution (CFG-008); support hours and response target (CFG-010); 3-year ticket and message retention (CFG-011).

**Questions and recommendations:**

1. **Reason categories.** *Now:* free text. *Recommend:* work not done / not as agreed / quality / damage / no-show / other, for reporting only.
2. **Resolution types and money.** *Now:* free-text decision; no refund is recorded or executed; only the dispute's own hold clears. *Recommend:* no change / rework / partial refund / full refund / provider excused, where a refund type opens the existing two-person refund authorization and never executes it.
3. **Dispute response time.** *Now:* the dispute ticket uses CFG-010. *Recommend:* keep for acknowledgement; set a resolution target after pilot data.
4. **Provider response window.** *Now:* statements and photos until the decision; no deadline. *Recommend:* no deadline in beta.
5. **After 48 hours.** *Now:* general support only. *Recommend:* operations may open a formal dispute for the homeowner with a recorded reason.
6. **Provider appeals.** *Now:* none (DEC-2026-009 names homeowners). *Recommend:* general support only in beta.
7. **Reopening.** *Now:* requester cannot reply to a resolved/closed request; operations reopens with a reason. *Recommend:* keep.
8. **Support categories.** *Now:* one general kind. *Recommend:* keep.
9. **Partial work and no-show penalties in outcomes.** *Now:* none. Needs an owner policy with finance review; not recommended for beta.
10. **Provider visibility of homeowner tickets on its jobs.** *Now:* none. *Recommend:* keep.

**MPS impact:** answers the open §6.6 dispute items once approved. **MDS impact:** dispute panel and support wording. **MTS impact:** migration `20261103001000`. **Data/payment/security impact:** none until items 2 or 9 are approved; both need the finance review.

### DEC-2026-053 — Exceptions not covered by CFG-006/007

**Status:** E1–E12 **APPROVED** (owner, 2026-10-30). E1, E2, E4, E6, E9, E10, E12 adopt Codex's recommendations; E3, E5, E7, E8, E11 adopt Codex's **amended** recommendations (the earlier recommendations for those five are withdrawn). The amended wording below was recorded on 2026-10-31 to reconcile the record with the owner's existing approval; it is not a new approval request. **Date:** 2026-10-30 (America/New_York); amended wording recorded 2026-10-31.

**Approved wording:**
- **E1.** With no recorded appointment, a customer cancellation refunds 100% (no provider time was reserved). Once work has started there is no self-serve cancellation: the homeowner reports an issue and operations decides (partial work, 6.10).
- **E2.** The $25 reschedule fee is assessed when requested and collected only as a separate, operations-confirmed, two-person-reviewed charge after the new time is recorded; never deducted from a refund. Until collection is active the fee is shown as assessed, not charged. Under 24 hours, operations decides with a reason; no fee unless the owner sets one.
- **E3 (amended).** Provider-requested rescheduling carries no homeowner fee. The existing appointment stays until an alternative is agreed. If the provider cannot honor it and no alternative is accepted, CFG-007 applies. A proposed time is not a confirmed replacement appointment.
- **E4.** Cancellation-retained amounts are not payable to providers during beta until finance approves a rule.
- **E5 (amended).** An acceptable replacement is one where the homeowner explicitly accepts both the replacement provider and the appointment time. Appointment minus 24 hours is the normal search deadline; a withdrawal inside that window goes immediately to operations. An appointment is never silently extended or inherited. No attempt limit and no automatic substitute acceptance are introduced.
- **E6.** The homeowner never pays more without accepting new reviewed terms; a replacement works for the original agreed amount; if none will, there is no acceptable replacement and the homeowner gets a full refund.
- **E7 (amended).** Replacement-provider paths for recurring visits stay blocked. A provider who withdrew is not automatically re-offered the visit. Operations may arrange an explicit recommitment; otherwise the no-replacement / full-refund-entitlement path applies. Any recommitment preserves the applicable eligibility, accepted terms and identity checks; if the existing contracts cannot support it safely, that gap is returned before any new acceptance mechanism is built.
- **E8 (amended).** For a non-prepaid plan the homeowner requests stopping future visits, and operations uses the existing "Stop future visits" control. Existing visits and offers remain until each is individually assessed and handled, with a preview of the consequences. Nothing is bulk-cancelled, and the request is never presented as a completed cancellation.
- **E9.** Homeowner unavailable and partial completion are recorded only in 6.9; consequences are decided in 6.10; no automatic fee.
- **E10.** Provider cancellation/no-show quality events are recorded and displayed only during beta; any matching or suspension effect needs its own decision.
- **E11 (amended).** Operations may accept a later waiver through an append-only adjustment, including after an earlier refund completed. The original assessment and refund records are preserved. Any additional refund requires separate authorization and duplicate protection.
- **E12.** A homeowner who cancels while a provider withdrawal awaits a replacement decision gets a full refund (no acceptable replacement); no homeowner penalty.

**Architectural corrections given with the approval (bind 6.9A and the amended items):** (1) cancellation during open or uncertain checkout is kept and creates an actionable reconciliation state; payment-kernel changes are a separate finance-reviewed scope; (2) cancellation evidence is atomic and bound to request, actor and record; (3) no cancellation in generic admin status editing; (4) recurring plans use the existing lifecycle controls, visits stay individually accountable (E8); (5) recurring replacement-provider paths stay blocked and no accepted snapshot moves to another provider (E7); (6) later waivers append an adjustment, existing assessments and refunds unchanged, additional refunds separately authorized with duplicate protection (E11); (7) readbacks keep entitlement, authorization and money movement distinct.

**Implementation:** 6.9A / TRACE-131 (E1, E10, E12 and corrections 1–5, 7); 6.9B / TRACE-132 (E3, E5, E7, E8, E11 and the non-money part of E6 and correction 6). E2 collection (F-1), E11 supplemental refund execution (F-2), E4 retained proceeds (F-3) and the payment-kernel repairs (P-K1/P-K2) remain the separately reviewed scopes in [PHASE-6-EXCEPTIONS-BRIEF.md](PHASE-6-EXCEPTIONS-BRIEF.md) §7. Questions and status: §9.

**MPS impact:** §6.6 "either party", no-show, partial work and recurring coverage. **MDS impact:** cancellation preview and refund-status wording; policy page. **MTS impact:** migration `20261101001000`. **Data/payment/security impact:** no money moves in 6.9A; E2, E4, E6, E11 execution needs the two-person finance review and payment activation.

### DEC-2026-052 — Review eligibility, edits, private feedback and provider response

**Status:** **PROPOSED** (2026-10-29, America/New_York). Decision sheet for 6.8 / TRACE-130 (MPS checklist G5, G6, I3). No item is approved. Where an answer is missing, current behavior is kept and recorded in [PHASE-6-REVIEWS.md](PHASE-6-REVIEWS.md) §5. **Date:** 2026-10-29. *2026-11-03: items 1–5, 7 and 8 **APPROVED** as recommended by DEC-2026-060 (D-5). Item 6 was approved as amended by DEC-2026-057 item 4. Item 9 is carried to the Credits gate.*

**Already approved and implemented (not reopened):** one review per completed, homeowner-confirmed service, published on submission whatever the rating (DEC-2026-009, Phase 4 accepted under DEC-2026-019); moderation only for spam, personal information, threats or abuse, or content unrelated to the service, never a low rating alone (DEC-2026-010); legacy private feedback never published (DEC-2026-009); appeal through a support ticket with no deadline (DEC-2026-009).

**Questions and recommendations:**

1. **Review window.** How long after confirmation may a homeowner review? *Current:* no deadline; a closed service can't be reviewed. *Recommend:* no deadline during beta.
2. **Corrections.** May the author correct a review indefinitely, and does a correction change its moderation state? *Current (kept):* any time, with a reason; the state is unchanged (a hidden review stays hidden until an operator decides); a public correction updates the average at once and now shows "Edited". *Recommend:* keep.
3. **`quality_feedback` (I3).** *Current:* no writer; 0 hosted rows; client writes now closed. *Recommend:* mark it DEPRECATED as a write path and keep historical rows read-only under CFG-011. Any future private-feedback field belongs on the canonical review record after its own decision.
4. **Provider visibility and response (G6).** *Implemented as the restrictive default:* a provider sees only its public reviews, as the public does. *Recommend:* keep, with no public provider reply during beta; a provider asks support to check a review against the criteria.
5. **Review after an issue report.** *Current (kept):* paused while `disputed` or `resolved`; reviewable again once the job returns to `completed`. *Recommend:* keep.
6. **`contractors.rating`.** A hand-edited number (hosted: 4.5 on all 29 providers) shown on admin vendor lists, pickers, Smart Picks and Featured Providers; never public. *Recommend:* show the verified public summary there instead and leave the column unchanged; no data change. **Amended and approved 2026-11-02 by DEC-2026-057 item 4:** no surface shows `contractors.rating` as a statistic and no client writes it or `jobs_completed`; the verified summaries are shown instead; column and values unchanged. The other DEC-2026-052 items stay PROPOSED.
7. **Appeals.** *Implemented:* one appeal per moderation decision (as dispute appeals are per resolution version); a retry returns the same ticket. *Recommend:* confirm, with no deadline.
8. **What the author is told.** *Implemented:* the criterion and the operator's reason (the reason was already sent before this slice), never the operator's identity. *Recommend:* confirm, and train operators that the reason is author-visible.
9. **Loyalty points for reviews.** `award_review_points` grants 50 points for a comment of 40+ characters. *Unchanged.* *Recommend:* owner/legal decide incentive and disclosure before Credits activate.

**MPS impact:** answers G5/G6/I3 once approved. **MDS impact:** review panel, provider profile and admin decision wording. **MTS impact:** migration `20261031001000`. **Data/payment/security impact:** none on money; tighter review reads and closed `quality_feedback` writes.

### DEC-2026-051 — Vendor-based pricing; catalog prices are reference defaults; services saved without publishing

**Status:** Items 1–5 APPROVED owner task instruction (2026-10-29, vendor onboarding of pest and other service vendors); items 6–8 PROPOSED, need the owner's decision. **Date:** 2026-10-29 (America/New_York). *2026-11-03: items 6–8 deferred past Phase 6 by DEC-2026-060 (D-12); they stay PROPOSED, gate to be named.*

**Decision:** (1) A vendor's price, price type and cadences for a service are its own package, independent of every other vendor and of the catalog. Catalog pricing mode and prices are reference defaults: they never price a vendor and changing them changes no vendor price. This was already how pricing worked (characterized in TRACE-129); the admin catalog now says so. (2) A vendor with no price for a service is not priced from the catalog. An operator may offer it as that vendor's Custom Quote from the vendor record. The quote is published through the existing draft-and-publish command with a reason (DEC-2026-046): it is never sent for approval and no email is sent; a linked vendor gets the usual inbox notice. It is never automatic. (3) "Save services" on the vendor record saves Services Offered and service ZIP codes only, without publishing and without changing visibility, Marketing or other profile fields. (4) Termite Control, Rodent Control, Mosquito Control and Flea & Tick Control are added to Specialty as shown Custom Quote services with $0 reference prices, offering monthly, quarterly and one-time (default one-time). (5) A service named on a vendor's application with no catalog match can be added to the catalog from the vendor record (Custom Quote, shown), under DEC-2026-044.

**Proposed (not implemented):** (6) A "twice a year" cadence (asked for as "bi-annual"); cadences are a fixed list shared with recurring visits (DEC-2026-049), so a new one is its own slice. (7) Whether a vendor may price cadences the catalog does not offer for the service; today the catalog's cadence list limits every vendor's cadences (an operator can add a cadence to the service, which changes no vendor's price). (8) Whether the catalog reference prices should keep setting the custom-price guardrail band (an out-of-band custom price waits in Package Reviews, including an operator's publication).

**Context:** Onboarding Walter Salazar Pest Control (hidden, Marketing off) needed per-vendor quote-only pricing, pest services missing from the catalog, and a way to save services on a hidden record without Publish. Hosted read-only 2026-10-29: 28 vendors, 23 list at least one service with no package. An automatic quote fallback would have made those 23 quote-matchable at once, so the fallback is an explicit operator action. Found while testing: `admin_publish_package_draft` refused any quote with no price levels (its price-history row required a level change), so no operator could publish a pure Custom Quote.

**Alternatives considered:** Treating every listed service without a package as Custom Quote in matching (not chosen: changes what 23 existing vendors offer). Copying catalog prices into vendor packages (not needed: no displayed or charged price comes from the catalog). Changing Pest Control's catalog row (not requested; it prices no vendor).

**MPS impact:** None to fees, payout, matching or availability rules. **MDS impact:** "Save services" and "Offer as Custom Quote" on the vendor record; "Add to catalog" in the application banner; catalog columns read "Default mode" and "Reference" prices; price history reads "Offered as Custom Quote". **MTS impact:** Migration `20261030001000` (catalog rows; `admin_publish_package_draft` restated with one addition: a quote entry in the price history when no level is published). **Data/payment/security impact:** Catalog rows only; no vendor's services, prices, visibility or Marketing changes until an operator acts. No money function changed.

**Required evidence:** SQL 099, 081; unit `vendor-services`, `package-price-corrections`.

### DEC-2026-050 — May work start before payment?

**Status:** *2026-11-03: Recommendation A **APPROVED** as written by DEC-2026-060 (D-4); built by CS-5 (recurring visits now, one-time jobs after CS-3). The text below is the proposal as it stood.* **PROPOSED** (2026-10-29, America/New_York). This is the 6.7 acceptance item recorded by DEC-2026-049 item 5. No rule is approved, and nothing dependent on it is implemented. Current behavior is unchanged: any payment state permits starting work. SQL 098 characterizes this as current, not approved. 6.7 / TRACE-128 records the payment state in each start event as an audit fact. **Date:** 2026-10-29.

**Questions for the owner:**

1. Which payment states permit starting work: paid; processing; review missing (no or expired snapshot, terms blocked); ready but unpaid; confirmed failure; unknown outcome or partial capture; held by a dispute or refund.
2. How each blocked state behaves for the provider and operations.
3. Whether an operator exception is allowed, and what it records.
4. Whether the rule covers one-time jobs now, or only once TRACE-126 is fixed.

**Recommendation (A, phased):**

- **Start only when paid**, meaning captured ≥ the reviewed snapshot total.
- **Block** the other states, each with its existing queue reason. **Block** processing, telling the provider to wait for the outcome. **Block** unknown until it's reconciled, and never collect again.
- **Allow an admin exception, with a reason,** for ready, processing, failed and unknown only, never for held or terms-blocked. It records actor, time, payment state and reason in the start event, and payout still requires full capture.
- **Enforce it in the start guard trigger,** so every path is covered.
- **Apply it to recurring visits now and to one-time jobs once TRACE-126 is fixed.**

Alternatives:

- **B:** no payment prerequisite. Payout's capture check and the 6.6c unpaid-visit queue remain.
- **C:** gate recurring visits only.

**Consequence of A:** payments aren't activated, so no job could start in production until payment activation. R1 isn't open, so nothing live is affected now. See [PHASE-6-FULFILLMENT.md](PHASE-6-FULFILLMENT.md) §5.

**MPS impact:** §6.4 gains the start rule. **MDS impact:** blocked-start wording for the provider and operations. **MTS impact:** start guard. **Data/payment/security impact:** none on money amounts. The rule reads the existing payment state.

### DEC-2026-049 — Recurring visit operating rules and charge timing

**Status:** Items 1–4 and 9 **APPROVED** owner decision with clarifications (Josh, 2026-10-26; recorded below and implemented by 6.6b / TRACE-124). Items 5 and 6 (existing visits) **APPROVED** owner decision (Josh, 2026-10-27; recorded below and implemented by 6.6c / TRACE-125, not released: the two-person finance review must finish before merge). Items 7 and 8 stay **PROPOSED** (*2026-11-03, DEC-2026-060 D-12: kept blocked past Phase 6 acceptance, gate as in the closure report §4.6*): the owner confirmed only that quote-priced, promotional and replacement-provider visits stay unpayable; the proposed first-visit promotion, per-plan quote and replacement rules are not approved. 6.6a (TRACE-123) builds only what does not depend on these rules: visit identities, operator-created visits on the accepted plan terms, history and guards. **Date:** 2026-10-25, amended 2026-10-26 and 2026-10-27 (America/New_York).

**Owner decision, 2026-10-26 (items 1–4 and 9; supersedes the bracketed defaults for those items where they differ):**

1. **Anchor and cadence.** An explicitly recorded Eastern date and time, with operator, reason, the basis for the agreed time and append-only history. Recording an anchor does not supply any separate appointment confirmation policy still requires. Weekly / every two weeks: calendar-day increments. Monthly / every two months / quarterly: always from the original anchor; a shorter month clamps to its last day and later dates return to the anchor's day (31 Jan → 28/29 Feb → 31 Mar). Monthly is a day of the month, not a weekday pattern; weekends are not shifted. Re-anchoring with a reason changes future proposals only and preserves existing visits, earlier anchors and earlier decisions. A cadence date can be explicitly skipped, or replaced by a visit of the same plan, with a reason; one visit satisfies at most one cadence date; linking does not change the visit's appointment, provider, price or commercial identity; these mappings stay visible across re-anchoring and are not silently reinterpreted.
2. **Horizon and lead time.** Proposals run through today + 60 Eastern calendar days, inclusive, and only enough to bring future non-cancelled visits (off-cadence included) plus proposals up to two; with two or more future visits nothing more is proposed and existing visits are not altered. A cadence date holding a visit is handled whatever the visit's status; cancelled visits do not use the two-visit capacity. The empty state shows the next cadence date and when it enters the horizon. A proposal is at least 24 hours away (resolved appointment instant against the current instant), rechecked on the server at creation. Neither the horizon nor the 24-hour rule restricts the existing manual creation command, which is distinguished from creating a proposal.
3. **Daylight saving: explicit resolution (option A).** Visits keep the Eastern wall time across normal changes. A nonexistent or ambiguous time requires an operator choice before creation; the selected time and offset are shown in the confirmation and history; the exception does not change the anchor. No overnight-anchor ban.
4. **Missed visits and lifecycle.** No automatic make-up visit and no anchor movement for cancelled, declined, missed or skipped dates; a manual make-up visit is reconciled explicitly where it replaces a cadence date. Pause, resume and "Stop future visits" are operations-only in 6.6b. Pause stops all new visit creation, including direct calls to the manual command, with recorded `series_paused` outcomes; existing visits and offers are unchanged. Resume is immediate, keeps the anchor and proposes only eligible future cadence times; dates that passed while paused are not backfilled. Stopping future visits is final, blocks every creation path with recorded `series_ended` outcomes and does not change the plan request's status. The confirmation says existing visits and open offers remain in place and need individual handling, and those visits are shown afterwards. These controls only add restrictions: resuming never reactivates a cancelled plan, restores admission or bypasses provider, terms or other eligibility checks. Cancellation and refund workflows are not expanded here, and the existing per-visit path is not claimed to meet the remaining 6.9 requirements.
9. **Identity.** One visit per plan per Eastern date, cancelled dates keeping their identity. The legacy `job_visits` generator stays stopped; its rows and functions are kept.

**Owner decision, 2026-10-27 (items 5–8, given with the Codex architecture requirements for 6.6c; supersedes the bracketed defaults for items 5 and 6 where they differ):**

5. **When a visit is payable.** Commercial review is eligible only after that visit's own provider acceptance. The existing two-person snapshot publication is unchanged and nothing publishes automatically. Operations sees "review missing" and "ready but unpaid" for an accepted, unpaid visit from its appointment minus 24 hours, or at once when it is accepted after that point. The existing confirmed-failure and unknown-outcome classifications and recovery (DEC-2026-045 G6) are kept. No automatic cancellation and no new homeowner notification. Unpaid-start behavior is unchanged in 6.6c: whether work may start before payment is an explicit 6.7 acceptance item, not a permanent rule set here. Payment is only the homeowner's explicit checkout of the reviewed snapshot: no stored card, automatic charge or new payment activation.
6. **Price change during a plan (existing visits).** A created visit keeps the service price and add-ons of the exact immutable plan terms bound to that visit's creation, never the plan's latest acceptance, checked against the visit's own accepted offer. Later package or tier edits neither change the amount nor force a review at a new price. Applicable live eligibility refusals stay (provider, service, coverage, provider ZIP, package offered and not under review), without substitution or repricing, and name the exception and its recovery. New visits keep the existing changed-terms safeguards (`terms_changed`).
7. **Quote-priced plans and promotions.** Kept blocked: visits of quote-priced or promotional plans are neither created nor payable. The proposed per-plan quote and first-visit promotion rules are **not** approved.
8. **Replacement provider.** Kept blocked: only the plan provider's own acceptance of a visit is payable. The proposed per-visit replacement rule is **not** approved.

**Implementation (6.6c / TRACE-125, migration `20261027001000`):** see [PHASE-6-RECURRING-PAYMENTS-BRIEF.md](PHASE-6-RECURRING-PAYMENTS-BRIEF.md) §9. The same accepted-price exposure on **one-time** requests (DEC-2026-034 "prices already agreed on requests … unchanged") is not changed here; it is tracked as the separate corrective issue TRACE-126 with a characterization case in SQL 097.

**Context:** No approved rule says how recurring visits follow a cadence or when each becomes payable (roadmap Phase 6 carry-in; PHASE-5-CLOSURE-READINESS). Each item needs an answer before its sub-slice; the recommended default is in brackets. See [PHASE-6-RECURRING-VISITS.md](PHASE-6-RECURRING-VISITS.md) §4.

1. **Anchoring.** [The first visit's Eastern date and time, agreed when the plan starts, is the anchor. Weekly and every two weeks: same weekday and time, +7/+14 days. Monthly, every two months, quarterly: the anchor's day of month, or the month's last day when shorter (31 Jan → 28/29 Feb → 31 Mar), always computed from the anchor so it never drifts.]
2. **Horizon.** [Keep the next two visits created, never more than 60 days ahead; operators confirm each proposed visit until scheduled generation is approved separately.]
3. **Daylight saving.** [Visits keep their Eastern wall time. A time that does not exist on a spring-forward date moves to the same minutes after 3:00 AM; a repeated fall-back time uses the first (EDT).] Implemented today: explicit times only; nonexistent times refused; the operator chooses EDT or EST.
4. **Missed visits; pause, resume, end.** [A cancelled, declined, no-show or skipped visit does not move the cadence and creates no automatic make-up visit. Homeowner or operations may pause (no new visits), resume (next visit from the anchor on or after the resume date) or end the plan; ending cancels each remaining scheduled visit individually under CFG-006, never as one charge.]
5. **When a visit is payable.** [Each visit's commercial snapshot is published after its provider accepts that visit; the homeowner receives a payment link through the existing checkout; no stored card and no automatic charge. An unpaid visit 24 hours before its appointment enters an operator queue (no automatic cancellation). Payout unchanged: 48 hours after that visit's homeowner-confirmed completion, held on dispute.] Requires the finance review gate before release.
6. **Price change during a plan.** [Visits keep the accepted plan terms. A provider price change or new revision blocks new visits (as implemented) until the homeowner accepts the new terms through a new plan acceptance; operations is notified through the history.]
7. **Quote-priced plans; promotions on plans.** [Quote-priced plans need a per-plan accepted quote that sets the visit price before visits are created. A promotion applies to the first visit only (one promotion per booking, DEC-2026-038), not to later visits.] Implemented today: both block visit creation.
8. **Replacement provider for one visit.** [When the plan provider declines or lets a visit's offer expire, the existing fallback consent applies per visit; a replacement must accept the plan's visit price; the plan's provider is unchanged.]
9. **Implementation choices to confirm.** One visit per plan per Eastern date (a cancelled visit keeps its date; a replacement on the same date is a 6.9 reschedule). The legacy `job_visits` generator is stopped (0 hosted rows); existing rows and functions are kept.

**MPS impact:** §6.4 gains the approved recurring operating rules (items 1–4, 9) and, with §6.5, the payment timing and accepted-price rules (items 5–6, 2026-10-27); §6.6 recurring cancellation stays with 6.9; items 7–8 stay open. **MDS impact:** proposed visits, pause/resume/"Stop future visits" (6.6b) and unpaid visit states (6.6c). **MTS impact:** cadence and charge-timing commands (6.6b/6.6c); scheduler only with separate activation approval. **Data/payment/security impact:** item 5 touches the money path and needs the two-person finance review; nothing activates payments, Cron or messages.

### DEC-2026-048 — Prepaid plans for recurring cadences

**Status:** APPROVED owner answers (Josh, 2026-10-24, vendor onboarding review item 4) and APPROVED owner rules for the open items (Josh, 2026-10-25, Codex review of PR #110); **not implemented**. Implementation is its own slice ([brief](PHASE-6-PREPAID-PLANS-BRIEF.md)) because it changes checkout, scheduling, payout and refunds, and the money path needs finance review. **Date:** 2026-10-24, amended 2026-10-25 (America/New_York).

**Decision:** A price level can be billed "per visit" (current behavior) or as a "prepaid bundle": a total price and the number of visits it covers (e.g. Quarterly: $135 per quarter, 4 cleanings). Public profile and booking show the total. (1) Checkout charges the full prepaid amount up front and schedules the covered visits with no per-visit charge. (2) Add-ons chosen for a prepaid plan are multiplied by the visits covered and added to the up-front total; no per-visit charges. (3) Renewal: before the period ends the homeowner receives a payment link for the next period through the existing checkout; no card is stored and nothing is charged automatically. (4) Payout: each visit's share (total ÷ visits) becomes eligible 48 hours after that visit's homeowner-confirmed completion, held on dispute as usual; on cancellation, unused visits are refunded at their share under the approved cancellation policy.

**Context:** Spiffy Clean Canz's quarterly plan ($135 prepaid for 4 cleanings) can only be entered as $33.75 per cleaning today. No saved-card or off-session charging exists, which is why renewal is a payment link.

**Owner rules, 2026-10-25 (resolve the earlier open items; they refine items 1–4 above):**

1. **Fee base.** The platform fee is assessed once, at purchase, on the approved bundle service subtotal: the bundle price plus prepaid add-ons, after applicable discounts, excluding tax and tips. The applicable commission rule is snapshotted once with the purchase: 15% ordinarily, 7.5% for a bundle with one valid applied promotion (DEC-2026-038), so ordinary and promotional economics are unchanged. Commission is never assessed again on each visit.
2. **Cancellation.** The CFG-006 windows apply separately to each scheduled visit's allocated share: 72 or more hours before the visit, full refund; 24 to under 72 hours, 50%; under 24 hours, none. The approved weather/emergency waivers (CFG-006) still apply. An unused visit that is not yet scheduled is refunded its full allocated share. Cancelling the plan evaluates each remaining visit individually by these rules.
3. **Rounding.** Whole-cent shares are allocated once, at purchase, in stable visit order: the amount is divided evenly and remainder cents go to the earliest visits. Service amount, add-ons, discounts, commission and any Mercurius subsidy are allocated the same way, so each component's visit shares sum exactly to its bundle total. Shares are never recalculated from the visits remaining.
4. **Renewal.** An unpaid renewal does not activate the next term and authorizes no new-term work; nothing is charged automatically. A provisional schedule for the next term is shown as unpaid. The current paid term and its unused visits are preserved. Paying late requires fresh availability and terms checks before the new term starts. Each renewal creates a new term and a new payment obligation, with protection against duplicate payment and duplicate visits.
5. **Payout.** Payment is collected up front; each visit's vendor proceeds become eligible 48 hours after that visit's homeowner-confirmed completion, subject to existing holds (CFG-008).
6. **Ending.** Ending or not renewing a plan never silently forfeits paid unused visits: they stay schedulable or are refunded under rule 2.
7. **Provider cancellation.** A provider's cancellation of a visit follows the existing replacement/refund policy (CFG-007), with no homeowner cancellation penalty.

**Still required before release:** two-person finance review of the snapshot, allocation, ledger, refund and payout changes (the same gate as DEC-2026-038); the MPS §7 amendment for the prepaid billing mode at implementation.

**MPS impact:** §7 commercial rules gain a prepaid-bundle billing mode (amendment needed at implementation); §6.6/CFG-006 windows apply per visit share as above. **MDS impact:** price-level billing mode in the operator and vendor editors; bundle totals on the public profile and booking; unpaid provisional renewal state. **MTS impact:** none yet (the slice brief lists the expected records). **Data/payment/security impact:** money path, per-visit allocation, payout eligibility per visit share, refunds and renewal obligations; requires finance review before release. Nothing in PR #110 builds or activates a prepaid checkout, entitlement, payout, refund or renewal path.

### DEC-2026-047 — Vendor onboarding review: internal notes, size guide, archive, checklist exception

**Status:** APPROVED owner instruction (Josh, 2026-10-24, vendor onboarding review items 1, 2, 3, 5 and 6) and owner answer to item 5 (exception counts as current until the follow-up date). **Date:** 2026-10-24 (America/New_York).

**Decision:** (1) A package's notes are Mercurius-internal ("Internal notes (not shown to homeowners)"): never rendered on the public profile, kept outside the revision content and edited without a new version, republishing or vendor notice. They belong to the package across its versions. (2) The bedroom-to-size guide is shown once on the public profile ("How we size your home", in Pricing Overview) when a live fixed package is priced by number of bedrooms; package descriptions say only what the service includes. (3) An operator archives a paused or replaced package with a reason: removed from Vendor Prices and its counts, kept under "Archived prices" with the archive record, never turned back on, no vendor notice. A live package must be suspended first; an open replacement draft must be published or discarded first. (4) An operator marks licensing or insurance current without a document by an exception: reason, approver and follow-up due date are required. It is evidence that expires at the end of the follow-up date (America/New_York), so it counts toward activation and matching until then and lapses on its own; it is shown as "Exception: document pending" until a document is recorded over it, and every exception stays in the exception history. It never replaces a current document. Scoped (category/ZIP) compliance is unchanged. (5) "Experience 1 year" is pluralized correctly.

**Context:** Owner review of vendor onboarding, 2026-10-24. Package notes were part of the revision hash that submitted requests are bound to, so a notes edit needed a replacement version; descriptions repeated the size guide on every card; paused and superseded versions had no discard action; licensing could not be current while its document was pending.

**Alternatives considered:** Editing `policy_notes` on live revisions (not chosen: it changes the revision hash and invalidates bound requests); stripping the guide text from descriptions when displayed (not chosen: descriptions are vendor content; an operator replaces them through a draft); an exception without expiry (not chosen by the owner; MPS §8 requires an expiry).

**MPS impact:** §8 activation checklist note: licensing/insurance may be current by a recorded, expiring exception. §6.7 badges unchanged (badges are operator-managed and not derived from this evidence). **MDS impact:** internal notes field and dialog; "How we size your home"; Archive action and Archived prices; exception form, badge and history. **MTS impact:** migration `20261024003000` (new private tables, guards and commands; `operator_package_draft_json`, `pricing_draft_content_from_package`, `admin_package_contents` restated). **Data/payment/security impact:** existing notes copied to the internal table; the legacy column keeps its values for existing revisions (their hashes) and stays readable through the API until those revisions are replaced; an exception can make a provider eligible for matching without a licensing document until its follow-up date. No money-path change.

**Required evidence:** SQL 093; unit `home-size-guide`, `pricing-content`; browser `vendor-prices`, `pricing-approval`, `onboarding-checklist`.

**Amended 2026-10-25 (owner-approved Codex review of PR #110; migration `20261025001000`, SQL 094):** (a) Legacy `vendor_packages.policy_notes` values are Mercurius-internal: anonymous users, homeowners and vendors can no longer read them through the table (column-level SELECT without that column), filters or `select *`, nor write them; the vendor's draft/approval readback omits them from legacy draft content. Values, accepted requests and revision hashes are unchanged; operators read them through the admin readbacks. This replaces the earlier note that the column "stays readable through the API". (b) An archived package is read-only history on every write path (its row, levels, questions and add-ons); the vendor sees it as "Archived" with no publish, edit or delete action and outside paused counts and coverage suggestions. (c) The size guide follows the price levels' rule conditions: "Prices are set by the number of bedrooms" only when bedrooms alone set the price; multi-factor pricing names every factor; square-footage pricing that also asks bedrooms shows no guide. (d) An exception's follow-up due date is after today and at most 14 calendar days after today (America/New_York); expiry stays the end of that date; no automatic renewal: a further exception is a fresh review with its own reason, approver and record, supersedes the current one explicitly, and is shown as a repeat. An exception records documentation pending only and claims no verification, license or insurance. **Rollout:** `20261025001000` is pushed after the PR #110 deploy lands (the narrowed privileges break the client deployed before PR #110; the PR #110 client works on either schema); until then the legacy notes stay readable as before.

### DEC-2026-046 — Operators publish prices without the vendor's approval

**Status:** APPROVED owner instruction (Josh, 2026-10-24: "The admin should be able to publish pricing without the approval of the vendor"). **Date:** 2026-10-24 (America/New_York).

**Decision:** An operator publishes any open draft price, a new package or a replacement (correction) of a live package, with a reason the vendor reads, whether or not the vendor approved it. Sending a draft to the vendor for approval stays available and optional: the vendor can still approve the exact revision or ask for changes, and both are recorded. Publication records and reports whether the vendor had approved the published revision; the vendor is told in their inbox ("Mercurius published a price for you", or "Your approved price is live" when they had approved it). Unchanged: only operators publish; a reason is required; a stale read is refused; distinct package names; the guardrail band still sends an out-of-band price to Package Reviews; accepted bookings and quotes keep their terms; package approval evidence never claims an approval that was not given (`operator_published`). Vendor-funded promotion offers still need the vendor's approval (DEC-2026-038), because the vendor funds the discount.

**Context:** DEC-2026-039 item 1 and DEC-2026-041 item 4 made the vendor's approval of the exact revision a condition of publication. While onboarding vendors the owner needs to set prices without waiting for each vendor account to be linked and to answer; all 14 live production vendors were unlinked at the 2026-10-20 audit, so no operator price could be published at all.

**Alternatives considered:** An approval override with a separate reason (not chosen: the publish reason already records why, and the owner asked for publication without approval, not an exception path). Removing the send-for-approval flow (not chosen: not requested, and it remains useful when an operator wants the vendor's agreement first).

**MPS impact:** §4 offering prices note amended: publication no longer waits for the vendor's approval. **MDS impact:** Publish is available on every open draft; the publish dialog says whether the vendor approved the version and shows a pending change request; admin, vendor and email copy no longer says a price waits for approval. **MTS impact:** `admin_publish_package_draft` restated (`20261024001000`); no schema or data change. **Data/payment/security impact:** Vendors' live prices can change without their consent; the vendor is notified with the reason, and the event history records it. Fees, payout and checkout are unchanged.

**Supersedes:** The publication condition of DEC-2026-039 item 1 ("published only after ... approves its exact revision") and DEC-2026-041 item 4 ("requires the vendor's approval of the replacement revision"); DEC-2026-041 item 5's replacement drafts no longer need approval before publication.

**Required evidence:** SQL 091 (and 080/083/085 updated); browser `vendor-prices`, `pricing-approval`; unit `draft-email-notices`.
**Clarified 2026-10-31 (DEC-2026-055 item 2):** "only operators publish" applies to operator-prepared drafts. A vendor publishes and pauses its own fixed offerings within the existing guardrail (DEC-2026-034); out-of-band prices still wait in Package Reviews.

### DEC-2026-045 — Phase 6.4 quote policy: itemization, deposits, accepted terms, aging, suspended providers, payment failure

**Status:** APPROVED owner decisions G1–G6 (2026-10-22, America/New_York); implementation choices recorded for Codex review. **Date:** 2026-10-22.

**Decision:**

- **G1 Itemized quotes.** Quotes list service, labor, materials and add-on lines with quantities, discounts and the service subtotal, reusing the existing pricing components. Unresolved tax reads "Tax pending confirmation", never $0 or tax-exempt. Preliminary proposals stay drafts or clearly identified estimates. Final quote acceptance and checkout require a complete reviewed breakdown, applicable tax treatment, payment terms and policy version. No tax rule is invented and no taxable transaction is activated without the existing release evidence (DEC-2026-015 §4).
- **G2 Deposits.** The initial beta quote deposit is $0; payment uses the existing reviewed invoice and checkout under its approved timing. No new full-payment deadline. Existing deposit records, accepted terms and recovery paths are preserved and historical agreements are not reinterpreted. Vendors or jobs that require a deposit are flagged for operator review before commitment. Configurable materials deposits, percentages, due dates and refund rules are a separate future policy.
- **G3 Changes after acceptance.** An accepted quote cannot be overwritten or materially replaced through any path, including the older operator send command. The accepted revision, scope, amounts, acceptance evidence and history are preserved. A required material change creates an operator exception; an admin reason alone never authorizes a higher customer charge; no added scope or increased charge without homeowner authorization. No change-order system in this slice; an agreement that cannot be fulfilled follows the approved resolution or cancellation process without new fees or refund rules.
- **G4 Aging.** Queue thresholds: provider proposal missing 24 hours after a quote becomes required from the assigned provider; submitted proposal awaiting operator review or send 4 hours after submission; sent quote awaiting the homeowner 12 hours after sending. The 24-hour quote expiry (DEC-2026-008) is unchanged. Aging creates a queue item only — never acceptance, cancellation, reassignment or extension. Timestamps and history are preserved; ordinary edits do not reset aging; a replacement quote has its own revision and deadline. Queue visibility may ship; reminders and external delivery keep their activation gates.
- **G5 Suspended providers.** A suspended provider cannot submit or revise a proposal and an operator cannot send its pending proposal. Current eligibility is rechecked at proposal, operator send and homeowner acceptance. Historical records, support participation and evidence stay available. Assigned jobs are flagged for operator review; suspension never deletes assignments, cancels jobs or issues refunds by itself.
- **G6 Payment failure.** The accepted quote and request are preserved after a payment failure, reusing the existing obligation, invoice, checkout and idempotent recovery. Confirmed failure is distinct from processing or unknown results; a browser return is not payment confirmation. Duplicate charges and competing active checkout attempts are prevented. No silent repricing, offer removal or current-catalog substitution; changed payable terms need fresh homeowner review. An operator payment-exception item appears immediately for a confirmed failure or an unresolved outcome needing investigation; a confirmed failure unresolved for 24 hours is aged. Failure never automatically cancels, charges again, starts service or releases provider funds.

**Implementation choices (TRACE-119, migration `20261022001000`):** (1) Tax: no command records a confirmed tax treatment, because no approved tax rule exists; every quote sent now shows tax pending and cannot be approved. Approval therefore waits on the tax authority (activation dependency). (2) "Complete reviewed breakdown" is the immutable `request_quote_terms` row of the quote revision; a legacy single-amount quote has none and cannot be approved; nothing is backfilled. (3) A quote amount for a tax-pending revision records the service subtotal; a confirmed revision records subtotal plus tax, the total the money source already requires. (4) Lines are whole cents; quantity times unit price must be whole cents (no rounding rule is introduced). (5) "Before commitment" for a deposit flag means before the quote is sent; an operator records a deposit review first. (6) Eligibility is `private.vendor_matching_eligible`, the existing matching rule (suspension, exclusions, evidence lapse, cutover). (7) G3 is enforced by retiring `admin_send_quote` (it now refuses) and by triggers that refuse any change to a decided quote or to the request fields of an accepted quote, including direct operator writes allowed by RLS. (8) Queue items are computed from recorded events (offer acceptance, decline, expiry, return, proposal and quote times, checkout attempts and webhook receipts), not stored, so they cannot be skipped or reset. Unknown outcome = an attempt in `reconcile`, an open reconciliation flag, or a session past its expiry with no recorded result; confirmed failure = a checkout the payment webhook recorded as expired unpaid.

**Context:** Phase 6.4 first sub-slice left gaps G1–G6 open for owner decision (governance/PHASE-6-QUOTES.md).

**MPS impact:** §6.3 quote rules and §7.5 deposit-plus-quote now have the beta values above; §9 quote-aging and payment-exception queues have thresholds. **MDS impact:** itemized quote editor and breakdown; "Tax pending confirmation"; exception queue; payment return notice no longer reads as confirmation. **MTS impact:** additive tables `request_quote_proposals`, `request_quote_terms`, `request_quote_exceptions`; restated `homeowner_respond_to_quote` and `admin_send_quote`; new guard triggers. **Data/payment/security impact:** no money kernel changed; quote discounts are not promotions, and how a quote discount line maps to a snapshot (which records any discount with promotion terms) is open for finance review.

**Required evidence:** SQL 090 and updated 005/007/023; unit `quote-proposals`; browser `quote-proposals`, `portals`.

### DEC-2026-044 — Operators add services to the catalog; taking one away hides it

**Status:** APPROVED owner instruction. **Date:** 2026-10-21 (America/New_York).

**Decision:** The catalog must grow as vendors are onboarded. Operators add a service from Service Catalog with a name, category, description, icon, search tags, reference prices, the cadences it offers and its pricing mode. Its id is derived from the name, can be changed before it is added, and is fixed afterwards. A new service is shown on the site at once; until an eligible vendor offers it, homeowners see "Not available yet in your area" (CFG-002), and vendors and operators can price it immediately. Taking a service away hides it: the row, its history and vendor prices are kept, and showing it again restores it. Services are not deleted from the operator UI (TRACE-118).

**Context:** While building vendor profiles the owner could not add roof replacement, roof repair, pool construction, pool resurfacing or AC repair: the catalog editor only edited and hid the 45 seeded services.

**Alternatives considered:** A migration seeding the five requested services (not chosen as the fix: the next request would need another migration; the owner can still ask for one). Deleting services (not chosen: `vendor_packages`, `pricing_templates` and operator drafts cascade on delete, and requests and compliance rows refer to the id). Categories added the same way (not requested; the six categories cover the requested services).

**MPS impact:** None to fees, payout, matching or availability rules; a new service follows the existing rules. **MDS impact:** "Add service" dialog sharing the edit form; icon and tags editable; "Shown" switch. **MTS impact:** None to schema; the existing admin-only insert/update policies are the boundary (SQL 089). **Data/payment/security impact:** Catalog rows only; no customer, vendor or price data changes until an operator acts.

**Required evidence:** Unit `service-catalog`; SQL 089; browser `catalog-cadences`.

### DEC-2026-043 — Accepting a provider invitation binds the account automatically

**Status:** APPROVED owner instruction. **Date:** 2026-10-20 (America/New_York).

**Decision:** When the verified recipient accepts an application-based provider invitation, the accepted account is bound to the provider in the same transaction, without a separate operator binding step (TRACE-117). The automatic binding proves everything the operator command (`vendor_bind_invited_account`, TRACE-070) proves: the provider is in review, the receipt answers the current application version, the Auth dispatch and receipt name the same confirmed account, that account's address is the reviewed application recipient, the provider has no account, the account belongs to no other provider and no other invitation is live. If any of these does not hold, acceptance still succeeds and nothing is bound; the operator command stays available as the fallback and reports the specific reason. Binding still grants no role, accepts no evidence, activates nothing and publishes no listing; the vendor role still follows only from a reviewed activation (TRACE-068).

**Context:** Two applicants (2026-10-14 and 2026-10-16) were in review with no invitation sent. The operator binding step re-checked only conditions the database can prove at acceptance, and added a manual step between the vendor accepting and the operator approving.

**Alternatives considered:** Keep the reviewed operator binding (not chosen: the review it added was mechanical). Also auto-bind existing-provider access invitations (not chosen: that binding grants the vendor role under DEC-2026-024, so it keeps its operator review).

**MPS impact:** None to roles or approval; operator review stays at activation. **MDS impact:** Admin account panel copy names manual binding as the fallback. **MTS impact:** Migration `20261020001000`; `vendor_accept_invitation` replaced with the same signature. **Data/payment/security impact:** The link decision records the recipient as actor and the receipt it relied on; release and the reviewed-link predicate are unchanged. Supersedes TRACE-070's requirement that an operator decide the binding, for application-based invitations only.

**Required evidence:** SQL 088; updated SQL 031/033/037/075; hosted migration push before merge.

### DEC-2026-037 — Merges to main deploy to production automatically

**Status:** APPROVED owner instruction. **Date:** 2026-10-16 (America/New_York).

**Decision:** The Vercel project (already connected to `Jcoley-Mercurius/mercurius-marketplace-next`, production branch `main`) deploys every commit on `main` to production automatically. Other branches do not deploy. Merging a reviewed PR with green CI is the release approval. A PR that carries a migration has it pushed to hosted before merge, with the owner's authorization; a missed migration is pushed as soon as it is noticed. Rollback is promoting the previous production deployment. A PR template records the migration and post-deploy steps.

**Context:** `vercel.json` had set `git.deploymentEnabled: false` since 2026-09-04 as a release gate, so merges never deployed, and production ran 2026-10-05 code until a manual deploy of `a245a99` (`dpl_AZEyDTVU95PoyFyzdKRbaTyRHYfS`) on 2026-10-16, eleven days and every merge since PR #88 behind.

**Alternatives considered:** Keep manual deploys (not chosen: production drifted behind). Build on merge but promote by hand (not chosen: the same gap reappears when a promote is forgotten). Preview deployments for every PR (not chosen yet: the Preview environment holds the production Supabase URL, service-role key and email key, so a preview would act on live data and send real email; revisit with a separate preview database).

**MPS impact:** None. **MDS impact:** None. **MTS impact:** `vercel.json` `git.deploymentEnabled` = `{ "main": true, "**": false }`; AGENTS.md release rule; `.github/pull_request_template.md`. **Data/payment/security impact:** Code reaches production on merge; migrations remain an explicit, owner-authorized step before merge and stay additive. This supersedes the manual-promote expectation in older rollout notes for routine releases; `HOSTED-MIGRATION-ROLLOUT.md` still governs coordinated launch releases.

**Required evidence:** The merge of this change deploys itself; its production deployment is recorded in the handoff.

### DEC-2026-036 — Recurring cadences offered on routine-maintenance services

**Status:** APPROVED owner instruction (choice of services delegated to the implementer). **Date:** 2026-10-16 (America/New_York).

**Decision:** Vendors should be able to price weekly, every two weeks, monthly and every two months where those make sense. The catalog adds, without removing anything: every two weeks to House Cleaning, Lawn Care, Pool Service and Dumpster Cleaning; every two months to House Cleaning, Dumpster Cleaning, Trash Can Cleaning, Pest Control, Floor Cleaning, Shrub & Hedge Trimming, Window Cleaning, Irrigation Maintenance, Mulching & Bed Care and Lawn Fertilization; monthly to Window Cleaning, Irrigation Maintenance and Mulching & Bed Care. Weekly stays on House Cleaning, Lawn Care and Pool Service. Project work, repairs and seasonal or annual services (roofing, painting, HVAC, tree trimming, gutters, pressure washing and similar) are unchanged. Defaults, prices, pricing modes and existing vendor packages are unchanged; operators adjust any service later in the Service Catalog.

**Context:** Vendors and operators can price only the cadences a service offers (DEC-2026-035). In production, weekly was on 3 of 45 services, every two weeks on 1, and every two months on none.

**Alternatives considered:** All four cadences on every service (not chosen: weekly roofing or every-two-months HVAC is not a real offering); leaving it to manual catalog edits (not chosen at the owner's request).

**MPS impact:** None to fees, payout or per-visit charging. **MDS impact:** More cadence choices in the vendor and operator price editors for the listed services; catalog editor fields are now labelled. **MTS impact:** Migration `20261016003000` (catalog rows only, additive, idempotent); `seed.sql` matches. **Data/payment/security impact:** Updates `services_catalog.available_frequencies` on 12 rows in hosted when pushed; no customer, vendor or price data.

**Required evidence:** SQL 081; browser `catalog-cadences`; hosted migration push by the owner.

### DEC-2026-035 — Operators draft a price for a specific vendor; "every two months" cadence

**Status:** APPROVED owner instruction. **Date:** 2026-10-16 (America/New_York).

**Decision:** An operator can add a price for a specific vendor from `/admin/vendor-prices` ("Add a price", choosing the vendor) or the admin vendor page. It is saved first as a private draft: a vendor, a catalog service, a package name and description, and one price per visit for each cadence the vendor offers, limited to the cadences the catalog offers for that service. Drafts are visible only to operators and can be edited (refused on a stale read) or discarded. Only an operator publishes a draft, with a reason the vendor reads. Publishing creates the vendor's ordinary custom fixed package (active, one price level per cadence named by the cadence), records the new prices in the DEC-2026-034 price history with the reason, and notifies the linked vendor; the vendor manages it from then on. Publishing is not an approval: a price outside the soft-launch guardrail band waits in Package Reviews. Publishing is refused while the vendor already has an active package for the same service with a price at one of the same cadences; the operator corrects that package instead. "Every two months" (`every-two-months`) is added as a cadence alongside the existing ones, priced and charged per visit like every other cadence. `bi-monthly` keeps its meaning, every two weeks; the `/services` and `/pricing` labels that read it as two months or "bi-monthly" now say every two weeks. Operators choose the cadences a service offers in the Service Catalog editor.

**Context:** Operators could correct an existing package's prices (DEC-2026-034) but not add a price for a vendor. Every cadence code except "every two months" existed; `bi-monthly` was labeled "Every two weeks" on the vendor editor, plan builder, provider pages and admin reviews, but "every 2 months" on `/services`. No production vendor package, tier or request used `bi-monthly` (read-only aggregate count, 2026-10-16), and only one catalog service listed it. The catalog editor could not change a service's cadence list.

**Alternatives considered:** Redefine `bi-monthly` as every two months (not chosen: changes the meaning of an existing code that most screens and the guardrail treat as every two weeks). The vendor publishes Mercurius's draft, or either party does (not chosen: the operator publishes; the vendor is notified, as in DEC-2026-034). Drafts as inactive vendor packages (not chosen: vendors and the vendor editor would see and could publish them).

**MPS impact:** Implements more of the §4 admin "configure provider offerings: supervised" row; no change to fees, payout, per-visit charging or price display rules. **MDS impact:** "Add a price" and Draft prices on Vendor Prices and the vendor page; Publish price dialog; "Cadences offered" in the catalog editor; "Every two months" label and "/2 mo" suffix wherever cadences show. **MTS impact:** Migration `20261016002000` (cadence constraints widened; guardrail, request preview and submission accept `every-two-months`; `private.operator_package_drafts`; `admin_save_package_draft`, `admin_package_drafts`, `admin_discard_package_draft`, `admin_publish_package_draft`). **Data/payment/security impact:** Operator-only commands (`vendor_require_operator`); drafts private; stale reads refused; publish serialized per vendor; existing packages, requests, quotes and checkout snapshots unchanged. The legacy visit generator still schedules only weekly and monthly (unchanged; already true for every two weeks and quarterly).

**Required evidence:** SQL 080; unit `package-drafts`; browser `vendor-prices`; hosted migration push by the owner.

### DEC-2026-021 — Private-beta ZIP allowlist: every Lee County ZIP

**Status:** APPROVED owner decision. **Date:** 2026-09-27 UTC.

Closing TRACE-095's open allowlist item, the owner decided that every Lee County, Florida ZIP
code is covered (CFG-001) and that the list comes from public ZIP-to-county data, not an export
of existing backend rows.

1. **The allowlist is the 47 ZIPs the USPS assigns to Lee County:** 33 standard, 1 unique
   (33965) and 13 PO box. Each was cross-checked against the Census 2020 ZCTA-to-county
   relationship file (county 12071).
2. **Split ZIPs assigned to Lee County are covered whole** (33917, 33921, 33936, 34134), because
   enforcement is ZIP-level.
3. **Neighboring-county ZIPs with Lee County slivers are not covered:** 33955 (Charlotte, 1.5% of
   land in Lee), 34110 (5.2%) and 34119 (1.8%, both Collier).

Committed as migration `20260927010000_cfg001_lee_county_coverage.sql` (additive; activates the
47 ZIPs and changes no other rows). Evidence: SQL 064. Sources: Census
`tab20_zcta520_county20_natl.txt`; USPS county listing via zip-codes.com (`county/fl-lee.asp`).
Reconciling hosted `coverage_areas` rows against this list is part of the reviewed hosted migration
(Phase 8). This authorizes no hosted migration or production change.

### DEC-2026-020 — Request submission: all-or-nothing plans and uncataloged services

**Status:** APPROVED owner decision. **Date:** 2026-09-26 UTC.

Asked during TRACE-095 (slice 6.1), the owner chose:

1. **Mixed plans are refused whole.** If any selected service is unavailable, invalid, stale or
   priced differently from what was shown, no request is created. The homeowner sees each
   service's outcome, may register interest in unavailable ones, removes or fixes them and
   submits again. No partial success.
2. **Uncataloged services are unavailable.** "Something Else" and provider-page service names
   that are not active catalog services create no active request (CFG-002, MPS §6.1). The
   homeowner may send the description as explicit interest instead.

Alternatives declined: creating the eligible subset; keeping free-form requests as
admin-sourcing quote requests. Evidence: SQL 063 and PHASE-6-REQUEST-SUBMISSION.md. This
authorizes no external activation.

### DEC-2026-019 — Accept Phase 4 and release the Phase 6 hold

**Status:** APPROVED owner decision. **Date:** 2026-09-26 UTC.

After Claude's completion-integrity repair (TRACE-097, PR #55, answering review findings
P4-R1/P4-R2 from PHASE-4-CODE-REVIEW.md), the owner reported that Codex's re-review found it
ready, and:

1. **Accepts Phase 4** (canonical product lifecycle) on its roadmap gate: the transition matrix
   and cross-role acceptance tests pass and no record can be stranded in an unmapped state.
   This covers the P4-1–P4-7 dispositions in PHASE-4-CODE-REVIEW.md and the TRACE-097 repair,
   including its design choices D1–D4 as implemented (PHASE-4-COMPLETION-INTEGRITY.md).
2. **Releases the DEC-2026-018 review-before-start hold.** Phase 6 implementation may begin with
   slice 6.1 (TRACE-095) under PHASE-6-SCOPE.md and the roadmap order and gate.

Record limits: Codex's re-review was relayed by the owner and is not yet written into the
repository. The accepted repair is on PR #55, stacked on PR #54; neither is merged, and CI has
not run on #55. Adding `scripts/phase4-completion-integrity.mjs` to CI remains an open owner
decision. Carried-forward gates keep their phases: email/SMS and reminder timing (Phase 7),
hosted migration and Storage checks (Phase 8), scheduler activation, and the Phase 3 manual
screen-reader, zoom and brand follow-ups.

This decision authorizes no hosted migration, deployment, production change, charge, refund,
payout, email, scheduler activation or deletion.

### DEC-2026-018 — Review Phase 4 before beginning Phase 6

**Status:** APPROVED owner direction. **Date:** 2026-09-26 UTC.

The owner requested Codex's P4-1–P4-7 review before any Phase 6 implementation,
then authorized committing/pushing the review and planning documents and opening a PR.
This adds a review-before-start hold to DEC-2026-017's Phase 6 authorization;
it does not accept Phase 4 or change product policy.

Codex completed the review on main `1baf270`: PHASE-4-CODE-REVIEW.md (TRACE-096)
records P4-R1, completion evidence bypass, and P4-R2, completion lock inversion.
Disposition: changes required. Phase 4 remains unaccepted and Phase 6 remains held
pending disposition. Recommendation: Claude repairs the bounded completion command,
Codex re-reviews, then the owner decides acceptance and releases the hold.
That recommendation is not recorded as an owner acceptance or risk waiver.

No hosted change, deployment, scheduler, email or money activation is authorized.

### DEC-2026-017 — Close Phase 5 and authorize Phase 6; Phase 4 stays open

**Status:** APPROVED owner decision. **Date:** 2026-09-26 UTC.
**Supersedes:** DEC-2026-016's single decision for both phases. Its review scope is kept.

After the Codex closure review (PHASE-5-CODE-REVIEW.md) and its fixes (TRACE-093, TRACE-094;
PR #52, merged at `417e642`), the owner:

1. **Closes Phase 5** on the DEC-2026-015 basis: the roadmap gate's synthetic tests, the Codex
   review with P1, P2 and the closure-package finding fixed, and the activation gates carried to
   the later phases named in PHASE-5-CLOSURE-READINESS.md. Post-merge `main` CI:
   run 36256537232 passed backend, lifecycle and application.
2. **Authorizes Phase 6** implementation (customer, vendor and admin workflow rebuild) in bounded
   slices under the roadmap's order and gate.
3. **Does not accept Phase 4.** Phase 4 stays IN PROGRESS: owner acceptance and the Phase 4
   review questions (P4-1–P4-7) remain open. It will be accepted in a separate decision,
   no longer bundled with Phase 5.

Context: Phase 6 steps 2–5 (matching, offers, quotes, scheduling, completion, cancellation,
dispute) build on Phase 4's lifecycle contracts. That work proceeds on contracts not yet
owner-accepted. A Phase 4 finding may require changes to Phase 6 work already built on them.

Alternatives considered: holding Phase 6 until Phase 4 is accepted; accepting Phase 4 with
Phase 5 as DEC-2026-016 planned.

This decision authorizes no hosted migration, deployment, production change, charge, refund,
payout, email, scheduler activation or deletion. The carried-forward gates keep their phases.

### DEC-2026-016 — Phase 4 acceptance through the combined Phase 5 closure review

**Status:** APPROVED owner direction. **Date:** 2026-09-25 UTC.

Phase 4 (PR #5, merged 2026-09-04 at `735df91`) was never owner-accepted. Its two acceptance
gates were final-head CI and owner/code review. The owner chose to have Codex review Phase 4 in
the same pass as the Phase 5 closure review, because Phase 5's payout holds, matching
eligibility and recurring identities build on Phase 4, and then to accept both phases in one
decision once findings are fixed or recorded.

- **CI gate:** every check the Phase 4 gate names is now a standing CI step and passes on
  `main` (run 36138739942). Counts differ from the Phase 4 report because later work added tests.
- **Review gate:** Codex reviews Phase 4 as it stands on `main`, including later Phase 5 changes
  to its matching and recurring-visit contracts (PHASE-5-CLOSURE-READINESS.md, "Phase 4 review").

Alternatives considered: accepting Phase 4 now on CI and the CodeRabbit review alone; closing
Phase 5 with Phase 4 acceptance recorded as an exception.

This direction does not accept either phase and authorizes no scheduler, email, production
change or activation.

### DEC-2026-015 — Phase 5 closure basis, never-submitted renewal uploads, promotions and tax

**Status:** APPROVED owner decisions (2026-09-25); implementation choices recorded for Codex review.
**Date:** 2026-09-25 UTC.

1. **Closure basis.** Phase 5 is assessed against its roadmap gate: concurrent checkout,
   duplicate webhook, partial and full refund, dispute, chargeback, payout and invite tests
   pass in non-production environments, followed by Codex review. As with Phase 3
   (DEC-2026-005), the activation gates that need production, external accounts or people
   are carried forward to named later phases rather than holding Phase 5 open: hosted
   migration and rollout, authorized Stripe and bank tests, finance operator provisioning,
   legacy cutover, real licensing and insurance requirements, and manual accessibility and
   brand acceptance. Codex review is not phase acceptance; the owner closes the phase.
2. **Never-submitted renewal uploads** (TRACE-091) follow TRACE-090's rule: due 7 days after
   the 2-hour upload link expires, measured from the object's `created_at`, then TRACE-074's
   operator-run quarantine, 14-day wait and deletion, with provider holds and the evidence
   exemption. Implementation choice: because a renewal upload can be submitted with the
   provider's session at any time (application uploads need a 110-minute finalize token),
   a submission is refused once the object is 7 days old, 2 hours before quarantine opens,
   so a submission never races a quarantine. The owner accepted this provider-visible refusal
   on 2026-09-25.
3. **Promotions.** None at private beta. Checkout must refuse any promotion or discount until
   the owner approves promotion terms (funding, limits, allocation).
4. **Sales tax.** Carried to the private-beta gate: the owner confirms taxability by service
   category with an accountant before private beta, and checkout must not charge a category
   without an approved tax rule. Test fixtures remain non-policy (DEC-2026-011).

Alternatives considered: holding Phase 5 open until every activation gate passes (1);
deferring renewal uploads (2); defining promotion terms now (3); a zero-tax rule now, or
Stripe Tax (4).

MPS/MDS/MTS impact: none. Items 3 and 4 fix beta configuration within CFG-005 and DEC-2026-011.

This decision does not authorize a hosted migration, deployment, charge, deletion or activation.

### DEC-2026-014 — Per-IP intake limit: client-IP source and implementation choices

**Status:** APPROVED owner fact; implementation choices recorded for Codex review.
**Date:** 2026-09-24 UTC.

Settles DEC-2026-013 item 2 (TRACE-089):

1. **Path (owner, 2026-09-24).** `mercuriusmarketplace.com` is registered with GoDaddy and
   its DNS points straight at Vercel; there is no proxy or CDN in between. A read-only
   check the same day confirmed GoDaddy nameservers, an apex record at a Vercel address and
   a `www` CNAME to Vercel DNS.
2. **Client IP** is Vercel's `x-real-ip` header, trusted only when the route runs on Vercel
   (`VERCEL=1`). Vercel's edge replaces any value the client sent. Elsewhere the header is
   ignored.
3. **Network, not address, for IPv6:** an IPv6 client is counted by its /64 prefix. An
   IPv4-mapped address counts as the IPv4 address.
4. **Unknown IP:** the network limit is skipped and the per-email limit still applies.
5. **Stored key:** SHA-256 of the network, unkeyed, like the email key.
6. **The limit** is DEC-2026-012's 5 accepted submissions per hour per form, checked after
   the per-email limit, with the same 429.

Alternatives considered: `x-forwarded-for` (2); `@vercel/functions` `ipAddress()` for the
same header (2); counting single IPv6 addresses (3); one shared bucket when the IP is
unknown (4); a keyed hash (5).

MTS impact: the MTS §4 anonymous row's launch note now includes the per-IP limit. With the
per-IP limit in place, DEC-2026-013 item 1's "per-IP limit still deferred at launch"
condition for revisiting Turnstile no longer applies.

This decision does not authorize a hosted migration, deployment, domain change or activation.

### DEC-2026-013 — Intake abuse protection: Turnstile, the per-IP limit and implementation choices

**Status:** APPROVED owner decisions. **Date:** 2026-09-24 UTC.

Settles how DEC-2026-012 item 1 is implemented (TRACE-088):

1. **No Turnstile at launch.** DEC-2026-012 rejected Turnstile but recorded no MTS impact.
   The owner left the call to the implementer, who kept the owner's decision. **MTS
   impact:** the Turnstile requirement in MTS §4 (Anonymous role) and §11 (public writes and
   upload grants), and in the roadmap's Phase 5 abuse-protection item, is replaced at launch
   by the honeypot, the minimum fill time and the per-email limit. The `TURNSTILE_*`
   variables in MTS §12 are not used. Revisit Turnstile if intake spam is observed, or before
   launch if the per-IP limit (item 2) is still deferred then.
2. **The per-IP limit is deferred.** The production domain will reach the Vercel-hosted app
   through a path that does not go through Vercel's own domain handling, so which request
   header carries the real client IP is not yet known. Counting a proxy's address would make
   every visitor share one limit. The per-IP limit of 5 per hour is added once that path is
   known. Until then a sender who changes email address is limited only by the honeypot and
   fill time; this risk is accepted.
3. **Old counter rows** are deleted by the recording function each time it runs; no
   scheduled job.
4. **Only accepted submissions count** toward the per-email limit. Refused and invalid
   attempts are not recorded.
5. **Stored keys** are SHA-256 hashes of the normalized email address, not the address.
6. **Fill time** is measured by the browser and trusted, like the honeypot, as a basic
   filter. The browser sends how long the form was open, not a timestamp, so clock
   differences between browser and server do not matter.
7. **Every refusal** (honeypot, fill time, limit) returns the same HTTP 429 "Please try
   again later."

Alternatives considered: adding Turnstile now (1); the first `x-forwarded-for` entry, or one
shared bucket when the IP is unknown (2); `pg_cron` or an operator-run cleanup (3); counting
every attempt (4); a keyed hash with a new secret (5); a server-signed form token (6); a
fake success for honeypot and fill-time refusals (7).

These decisions do not authorize a hosted migration, deployment or activation.

### DEC-2026-012 — Public intake hardening and application record lifecycle

**Status:** APPROVED owner decisions. **Date:** 2026-09-24 UTC.

Answers the open items left by TRACE-084, TRACE-085 and TRACE-086:

1. **Abuse protection.** The vendor application and contact routes each get a hidden
   honeypot field, a minimum fill time of 3 seconds, and submission limits of 5 per hour
   per client IP and 3 per day per email address, counted separately for each form. The
   counters live in a private Postgres table that only the service-key routes can use. A
   refused submission gets a generic "try again later" (HTTP 429). No third-party bot
   check (such as Turnstile) is added.
2. **Contact form writes.** The contact route inserts with the service key, as the
   application route does. The anonymous `contact_submissions` insert policy is dropped
   and `INSERT` is revoked from `anon` and `authenticated`.
3. **Application rows are never deleted.** A spam or duplicate application is closed as
   abandoned with a reason (TRACE-084); its documents follow CFG-011 retention and the
   row stays as the record. No deletion or anonymization command is added.
4. **Duplicate read policy.** The identical `Admins can review vendor application
   documents` `SELECT` policy on `vendor-documents` is dropped; `Admins can read vendor
   documents` stays. Admin access does not change.
5. **Never-submitted uploads.** A file in `vendor-documents` under an application's upload
   path becomes due 7 days after its signed upload grant expires, when neither the
   application's `document_urls` nor any compliance evidence references it. It then
   follows the existing operator-run quarantine, 14-day wait and permanent deletion,
   with application and provider holds respected. Orphaned renewal uploads are not part
   of this decision.

Alternatives considered: Turnstile, a honeypot alone, or deferring (1); keeping the
length-checked anonymous policy (2); a reviewed purge or anonymization after retention
(3); keeping both policies (4); the 90-day clock from upload, or no retention (5).

These decisions do not authorize a hosted migration, deployment or activation.

### DEC-2026-011 — Phase 5 independent contracts and bank-operated ACH

**Status:** APPROVED owner direction; implementation choices below use the owner's delegated chargeback discretion.
**Date:** 2026-09-04 UTC.

The owner authorized a clean Phase 5 branch from current remote main in a separate
worktree, without taking unmerged PR #4 code. Main was fetched at d8cceee; PR #4
was OPEN and unmerged at 91bc94f. Phase 4 schema integration and owner acceptance
remain dependencies, not assumptions or duplicated implementations.

The owner will initiate weekly ACH directly from Mercurius's bank account and
collect the relevant authorization forms during onboarding. There is no ACH API
processor selection to make and no Stripe Connect integration. Store private
form/evidence references, statements and bank outcomes; never bank credentials or
full account details in events, fixtures, logs or exports. Weekly reporting
periods span seven days and do not overlap; no bank submission weekday is invented.

Every vendor must have reviewed, current licensing and insurance evidence.
Category/jurisdiction-specific document sufficiency is reviewed against an explicit
requirement version; uploading a file or accepting an invitation is not activation.
No arbitrary licence exemption, insurance limit or bank-form expiry is inferred.

The owner delegated chargeback treatment. Selected policy: hold disputed funds;
Mercurius absorbs processor and dispute fees; allocate lost unpaid principal to
reviewed service/tax/tip components and recompute the fee on retained service.
Scheduled or already-paid funds require a separate recovery review. No automatic
vendor bank debit, clawback, or netting of future unrelated earnings is authorized.
Chargebacks are not labelled customer refunds. Fee rounding follows the recovered
nearest-cent convention; provider proceeds receive the remainder so totals balance.

MPS §6.5 second-person review is enforced for the new reviewed financial commands
by a separately authenticated approval of the exact command. No finance members
or real approvals are seeded. Release must establish the two authorized operators.

Tax calculation/remittance evidence and complete promotion terms remain required
configuration. Test fixtures are not approved real tax or promotion policy.
No live charges/refunds/payouts/emails, production changes, deployment, merge,
Cron activation, or Homeschool Haven changes are authorized.

### September 4 repository merge authorization

After the independent checkpoints above, the owner authorized merging PRs #4 and
#5, then resolving PR #6's conflicts, requesting CodeRabbit review and merging its
repository checkpoint. This later instruction supersedes earlier no-merge wording
for these PRs only. Production changes, deployment, money/email execution and Cron
activation remain outside that authorization. See PR-6-MERGE-RECONCILIATION.md.

### DEC-2026-004 — Approve Phase 2 checkpoint and defer lifecycle activation

**Status:** APPROVED

**Date:** 2026-09-03

**Decision:** The owner approved the documented live-versus-local differences
for the Phase 2 reconstruction checkpoint and authorized commit, push, and a
pull request. This includes the local grant hardening and preservation of local
checkout/refund validation and payment-to-matching behavior described in the
Phase 2 validation and Edge recovery reports. This is not approval to deploy
those differences to production or to merge the PR automatically.

**Follow-up ownership:** Remaining lifecycle and scheduler implementation,
authenticated gateway integration, concurrency/failure tests, and activation
planning move to Phase 4 (TRACE-010). Payment and payout integrity remain Phase 5.
Supabase Cron is installed and selected, but no worker job is activated.

**Completion policy:** Unconfirmed completion must escalate to admin review,
not automatically become homeowner-confirmed. The escalation deadline remains
to be defined in Phase 4. The existing four-hour vendor offer acceptance window
is a separate matching deadline, not a completion confirmation deadline. Preserve
the recovered worker as reconstruction evidence until the Phase 4 forward change
and tests replace its inherited 72-hour automatic confirmation.

**Closeout:** Phase 2 reconstruction is accepted with these explicit follow-ups.
Phase 3 may begin from the reviewed checkpoint; production activation remains
subject to its own gates. Homeschool Haven must remain untouched.

### DEC-2026-003 — Select Supabase Cron for lifecycle scheduling

**Status:** APPROVED (scheduler provider selection; activation gates remain)

**Date:** 2026-09-03

**Decision:** The owner selected Supabase Cron rather than an external scheduler.
The conversational phrase “Supabase clone” is interpreted as Supabase Cron,
the option under discussion, not a request to clone production data.

**Implementation boundary:** Prepare scheduling within Supabase, with credentials
kept in approved server-side stores. No production job was created or enabled in
this checkpoint. Provider selection does not resolve the inherited worker's
unreviewed lifecycle semantics or approve a change to homeowner confirmation and
payout eligibility. See `SUPABASE-CRON-SETUP.md` for the activation requirements.

**Required evidence:** Duplicate-scheduler check, authenticated gateway/worker
integration against synthetic fixtures, concurrency and failure tests, lifecycle
policy reconciliation, secret-safe configuration, and reviewed activation/stop
procedure. These remaining implementation gates move to TRACE-010 / Phase 4
under DEC-2026-004; they are not claimed as passing at Phase 2 closeout.

### DEC-2026-002 — Authorize deployed Edge Function source inventory

**Status:** APPROVED

**Date:** 2026-09-03

**Decision:** The owner authorized read-only export of deployed Edge Function source and JWT verification settings for Phase 2. Customer data and secret/environment values remain excluded.

**Context:** Eight deployed functions have no local source, including four invoked by the application.

**Security boundary:** Export into ignored local staging, inspect for embedded credentials before adding source to the repository, and preserve existing local implementations until drift is reviewed. No function invocation, deployment, deletion, production database mutation, or secret-store export is authorized.

**Required evidence:** Source/JWT inventory, credential scan, implementation drift review, local reconstruction tests, and confirmation that production remains unchanged.

**Supersedes:** Nothing; extends DEC-2026-001 to deployed function code and non-secret JWT settings.

### DEC-2026-001 — Authorize sanitized live-schema inventory

**Status:** APPROVED

**Date:** 2026-08-29

**Decision:** The repository owner confirmed that the linked Supabase project has a current backup and authorized a read-only, schema-only export for Phase 2. Customer data and secrets must not be exported.

**Context:** Roadmap Phase 2 requires the live backend boundary to be inventoried before the repository can become the canonical reconstructible backend definition.

**Alternatives considered:** Reconstruct from code references alone; defer the inventory.

**Rationale:** Code references and committed migrations are known to omit pre-existing live objects. A sanitized schema inventory is necessary to reconcile that drift without guessing or mutating production.

**MPS impact:** None; this records implementation evidence only.

**MDS impact:** None.

**MTS impact:** Unblocks Roadmap Phase 2 / MTS Slice 3.

**Data/payment/security impact:** Read-only metadata access only. No rows, storage objects, credentials, secret values, production migrations, or other external mutations are authorized.

**Implementation owner:** Codex implementation agent under repository-owner review.

**Required evidence:** Sanitized schema artifact; object inventory; live-to-repository drift report; secret scan; confirmation that no customer rows were committed.

**Supersedes:** Nothing.

### DEC-2026-005 — Accept Phase 3 and authorize Phase 4

**Status:** APPROVED. **Date:** 2026-09-03.

The owner accepted Phase 3 as closed at PR #3 and authorized lifecycle/scheduler
reconciliation, tests, governance updates and a draft PR. Phase 3 manual
accessibility, brand and cross-platform follow-ups remain recorded separately.
PR #3 was verified open/unmerged at 91379e9; Phase 4 initially branched from that
head. Its later merge at db3f406 was independently verified as tree-identical;
the Phase 4 branch was rebased onto that merged main without changing Phase 3.
No merge, deploy, production change, Cron activation or Homeschool Haven operation
is authorized. Heavy checks remain sequential, with MERCURIUS_BUILD_WORKERS=1.

### DEC-2026-006 — Completion escalation deadline

**Status:** APPROVED. **Date:** 2026-09-03.

Asked how long after the homeowner completion-confirmation notice an unanswered
job should escalate to admin review, the owner answered: “72 hours is approved.”
The clock begins with the recorded notice, not provider offer creation. At 72h
the job stays completion-pending and gains an auditable admin-review flag. Silence
never creates homeowner confirmation or payout eligibility. The four-hour vendor
offer deadline is separate. No other inherited reminder/quiet-hour timer is
approved by this decision. Required evidence: boundary, retry, cross-role, failure
and concurrency tests; no confirmation or financial effects on escalation.

### DEC-2026-007 — Vendor acceptance schedules service

**Status:** APPROVED. **Date:** 2026-09-03.

The owner clarified that the four-hour window is the vendor's time to accept the
homeowner's offer, not a quote-validity period. A request becomes scheduled
immediately when the vendor accepts. Do not add payment, separate homeowner quote
approval or mutual appointment confirmation as prerequisites to that scheduling
transition. The four-hour quote-expiry interpretation was discarded before any
quote-expiry migration was applied. Quote validity/revision remains an open
specification, separate from the approved offer window and 72-hour completion review.

### DEC-2026-008 — Homeowner quote approval window

**Status:** APPROVED. **Date:** 2026-09-03.

Asked how long a price quote remains valid for homeowner approval, the owner
answered “24 hour for approval.” New quote revisions therefore expire 24 hours
after being sent. This is separate from the four-hour vendor offer and 72-hour
completion escalation. Replacing or extending a quote creates a new revision;
previous revisions and decisions remain in history. No expiry is retroactively
inferred for a legacy quote that has no recorded notice/deadline.

### DEC-2026-009 — Disputes and rating-neutral reviews

**Status:** APPROVED. **Date:** 2026-09-03.

The owner approved a 48-hour dispute filing window beginning when the vendor
marks the work complete. Homeowners may appeal admin resolutions through the
ticket system. No appeal deadline was specified; none is imposed by this slice.
Every star rating uses the same moderation rules. A separate review-management
system is future work. Previously private feedback is not retroactively published.

### DEC-2026-010 — Operational defaults for Phase 4

**Status:** APPROVED. **Date:** 2026-09-03.

The owner approved at least one completion photo per visit unless a category rule
requires more; separate jobs for recurring visits; cancellations affecting one
visit; and moderation for spam, personal information, threats/abuse, or content
unrelated to the service, never for a low rating alone. Email/reminder timing
stays inactive until separately configured. These decisions do not authorize
Cron activation, real messages, charges, refunds, payouts, merge or deployment.


### DEC-2026-022 — Stage public recruiting before transactional beta

**Status:** APPROVED founder decision. **Date:** 2026-09-28 (America/New_York).

The founder approved R0 public recruiting in the rebuilt app, R1 invited transactions and R2 evidence-led wider opening. [The decision record](LAYERED-LAUNCH-DECISION.md) is the complete scoped contract; CFG-014 records the launch configuration. This is a staged release of the existing MPS product, not acceptance of unfinished Phases 6–10.

**MPS impact:** R0 adds honest exploration, interest, optional verified accounts and vendor preparation before homeowner transactions. An account or homeowner role alone does not authorize a new request. R1 starts the beta and Founding Vendor 90-day clocks.

**MDS impact:** During R0, public request and signup entry points lead to early access; the normal “Request service” commitment CTA is reserved for an admitted homeowner. All waiting, invitation, closed and error states need responsive and accessible designs.

**MTS impact:** Admission must be enforced by authoritative request and checkout boundaries with audited service/area grants and safe revocation. Recruiting records, consent, suppression, retention, hosted delivery, monitoring and rollback are R0 release concerns. R0 cannot inherit the full transactional production gate as though all Phase 6–10 functionality were active, and cannot waive it for R1.

**Implementation:** R0 slices and acceptance are TRACE-100–105. Production schema, email, deployment, domain and transaction activation remain separate owner decisions. The [homeowner early-access design](HOMEOWNER-EARLY-ACCESS-EXPERIENCE.md) was supplied with Josh's 2026-09-28 approval and its [route/state reconciliation](HOMEOWNER-EARLY-ACCESS-RECONCILIATION.md) is recorded under TRACE-100/103. Credits and Founding Vendor authority artifacts remain absent and must be reconciled before accepting those detailed implementations.

### DEC-2026-023 — Revocation blocks all new checkout

**Status:** APPROVED owner clarification. **Date:** 2026-09-28 (America/New_York).

For R0/R1 cohort access, revoking a homeowner's trial admission blocks every new checkout, including checkout for a request created before revocation. Historical request, payment and support records remain available. TRACE-101 enforces this at `money_prepare_checkout` as well as new request submission. An already-issued external Stripe session cannot be expired by a database check alone; session expiration and hosted verification remain an R1 activation gate.
