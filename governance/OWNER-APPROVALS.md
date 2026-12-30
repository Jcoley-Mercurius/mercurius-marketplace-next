# Mercurius Owner Approvals

**Owner:** Repository owner, as stated in the audit conversation
**Recorded:** 2026-08-29

| System | Disposition | Approved artifacts | Qualification |
|---|---|---|---|
| Mercurius Technology System (MTS) | **APPROVED** | `mts/MTS-AUDIT.md`, `mts/TECHNOLOGY-BLUEPRINT.md`, and the current technology roadmap direction | Approval establishes the audit and blueprint as governing inputs. It does not waive their release gates or turn unverified production behavior into evidence. |
| Mercurius Product System (MPS) | **APPROVED** | `mps/MPS-AUDIT.md` and `mps/PROPOSED-MPS.md` | The proposed MPS becomes the approved product baseline. Values that the document explicitly leaves for later configuration—such as metric thresholds, exact ZIPs, and operational SLAs—remain open implementation decisions. |
| Mercurius Design System (MDS) | **APPROVED** | `mds/MDS-AUDIT.md` and `mds/DESIGN-SYSTEM-BLUEPRINT.md` | The blueprint and its recommended defaults become the design authority. Runtime rendering remains a required implementation verification gate because it was unavailable during the audit. |

The owner has stated that no additional product-authority approval chain is required. Legal, financial, privacy, security, and platform-provider constraints may still require specialist validation where the approved systems identify it.

The approved authority chain is now **MPS → MDS → MTS → implementation evidence**. No additional system-level approval is outstanding.

## Find a Pro on desktop, and the spotlight icon — 2026-12-29

Recorded from the implementation conversation for TRACE-222 (provisional).

- **Report, verbatim:** "We need to make the page fit better for desktop. Also on the business spotlight page , the Icon doesn't show up correctly. We need to fix that."
- **Merge instruction, verbatim:** "Please merge when you can." (PR #416.)
- **Follow-up instruction, verbatim:** "Fix the spotlight shape and the loading placeholders". Merge instruction for the follow-up (PR #417), verbatim: "Yes please merge".

## Home page width on large screens — 2026-12-29

Recorded from the implementation conversation for TRACE-221 (provisional).

- **Report, verbatim:** "on the homepage on the desktop, I notice maybe the width of the whole page doesn't fit. ... It doesn't fit the width of the desktop screen."
- **Direction, verbatim:** "I want to keep the \"make it look,\" but I don't want it to look boxy. I want it to fit the screen".
- **Instruction, verbatim:** "Yes please", in answer to: "Want me to build the widened homepage with the aligned header as its own pull request, and open a pull request for the Geist fix and merge it to main once CI is green?" The owner had been shown a 1920 px preview and told the costs: growth capped near 1,760 px, softer 766 px service photos, a longer page, and a header change that reaches every public page.
- **Merge instruction (2026-12-29), verbatim:** "Yes please merge it", in answer to "Want me to merge PR #413 to main, which deploys the wider homepage to production?", given after CI passed. Merged as `61e6ad0`. Given before Codex review, which remains owed.
- The merge half of the earlier question concerned the Geist fix, which had already been released by another session (PR #367, TRACE-217).

## Authentication Experience 2.0, Concept C+ — 2026-12-28

Recorded from the handoff package the owner supplied with the implementation instruction for TRACE-220 (provisional; recorded as TRACE-219 until PR #369 took that number on `main`, see the record §2e), and from the owner's words in the implementation conversation. The implementer did not witness the design approval; the package's Stage 5 final design approval record is the source for it, and it states that it is not release authorization.

- **Implementation instruction (2026-12-28), verbatim:** "Please follow implementation prompt"
- **Preflight result (2026-12-28), verbatim:** "On number 1, the 6 library photos, we generated those with ChatGPT. We can use them. Governed wording, the board drops, sure. Fix all the wording, use the trace number, and I accept the plan so you can start P1." Said in answer to the preflight report, which asked (1) where the six photographs not already on the site came from, (2) whether to keep three governed sentences the boards leave out, with a recommendation to keep them, (3) whether to adopt the boards' generic error wording in place of the auth provider's text, and (4) whether to use TRACE-219. The implementer reads "sure" on item 2 as accepting the recommendation to keep the sentences; this reading is the implementer's and is flagged for the owner in [the record](AUTHENTICATION-EXPERIENCE-C-PLUS.md) §3. The acceptance covers slice P1 only. It is not approval to merge or release.
- **P1 report (2026-12-28), verbatim:** "Yes accepted and start P2". Said in answer to the P1 report, which stated the implementer's reading that the governed sentences are kept, listed the deviations and the unrun checks, and asked "Do you accept P1, and shall I start P2 (the `/forgot-password` and `/set-password` pages)?". The implementer takes the acceptance to cover that reading. It is not approval to merge or release.
- **P2 report (2026-12-28), verbatim:** "P2 accepted . Start P3". Said in answer to the P2 report, which listed deviations D-9 to D-14 and the unrun checks, and asked "Do you accept P2, and shall I start P3 (the invitation open, accept and receipt pages)?". It is not approval to merge or release.
- **P3 report (2026-12-28), verbatim:** "Yes I accept. Please start P4." Said in answer to the P3 report, which listed deviations D-15 to D-19 and the unrun checks, and asked "Do you accept P3, and shall I start P4 (the homeowner dashboard status region and the portal access-check states)?". It is not approval to merge or release.
- **P4 report (2026-12-28), verbatim:** "Yes I accept and move to P5". Said in answer to the P4 report, which listed deviations D-20 to D-24, the intermittent contrast scan and the unrun checks, and asked "Do you accept P4, and shall I start P5 (run the whole browser suite, finish the evidence, open a draft pull request and request Codex review, then stop without merging)?". It is not approval to merge or release.
- **Release instruction (2026-12-29), verbatim:** "Please watch PR , fix any issues and merge". Said after the P5 report and three status reports on draft pull request #411, each of which said that CI was green, that no Codex review had been posted, and that merging deploys to production (DEC-2026-037). The implementer reads it as the owner's release decision for #411 once CI is green and any review findings are dealt with. It was given without an independent Codex review of the diff; that review stays open and is recorded as such.

## Help Center & Contact 2.0, Concept C+ — 2026-12-27

Recorded from the handoff package the owner supplied with the implementation instruction for TRACE-218 (provisional), and from the owner's words in the implementation conversation. The implementer did not witness the design approval; it is quoted as the handoff's approval record gives it.

- **Stage 4 C+ visual direction (handoff, 2026-12-26).** Verbatim as recorded: "Approved !". The handoff states that this inherits the approved Stage 1 to 3 direction and that it is not release authorization.
- **Implementation instruction (2026-12-27), verbatim:** "Please follow the implementation prompt."
- **Preflight result (2026-12-27), verbatim:** "Approved for slice 1. I agree with 6 and 7." Said in answer to the preflight report, which proposed TRACE-218 (provisional) and Slice 1 (`/faq`), and listed as item 6 the generic request note on `/contact` and as item 7 the unsent-draft approach. Both items are set out in [the record](HELP-CENTER-CONTACT-C-PLUS.md) §1 (P-1 to P-3).

- **Slice 1 report (2026-12-27), verbatim:** "Yes start slice 2. You can also add the Geist on the footer and header for consistency." The implementer reads the second sentence as Geist on the header and footer of the two support pages, which is how it is built (record D-1); the header and footer on other pages are unchanged.

- **Slice 2 report (2026-12-27), verbatim:** "Yes start slice 3". Said in answer to "Shall I start Slice 3 and open a draft pull request for this branch?", so it covers the draft pull request. It is not approval to merge.

- **Draft PR #368 report (2026-12-27), verbatim:** "Yes please watch pr, fix any issues and merge". Said in answer to the report that listed Codex review, founder visual acceptance, operations confirmation of the published channels and hours, and the unrun checks as open before release. This is the owner's instruction to merge PR #368 once CI is green, which releases it (DEC-2026-037). Given before Codex review and before operations confirmation, both of which remain owed; the implementer reads the instruction as the owner accepting the built pages and deviations as reported.

Not covered by the earlier statements: the built pages' visual acceptance, the deviations in the record (§4), operations confirmation of the published channels and hours, any hosted check, merge or release.

**Follow-up instruction (2026-12-28), verbatim:** "Continue Marketplace Contact 2.0 operational acceptance as a narrow follow-up to #368, using our existing TRACE/Matt Pocock workflow. Hermes reproduced a post-commit lost response and an after() scheduling exception in the actual route with mocked dependencies. Both return 500 and the client incorrectly classifies them as a definite refusal. A second synthetic submission created two stored rows. Treat 500 as unknown in src/lib/helpCenter/contact.ts, make src/app/api/contact-submissions/route.ts use neutral unknown-outcome wording, and add regression tests for commit-then-lost-response, post-insert scheduling failure, delivery refusal with a saved record, and unchanged validation/rate limits. Preserve the draft, existing duplicate warning, owner-email ledger, anti-abuse controls, privacy, appearance and all account boundaries. Don’t claim full idempotency; raise it separately if needed. Run the real database integration test locally/CI with fictional fixtures and a mock email provider, and verify the Owner Emails readback. No production submissions, real emails, schema changes or merge without approval. Reconcile the TRACE number and document the results." Implemented as TRACE-219 (provisional; 218 is the merged pages). One point goes beyond the instruction and is for review: a scheduling failure after a confirmed save answers `201` instead of a neutral `500` (record §6b, F-1). Merge is not approved by this instruction.

**Release instruction for the follow-up (2026-12-28), verbatim:** "Yes open pull request and merge once green." Said in answer to the report that listed F-1 (`201` on scheduling failure) for review, F-2 (idempotency) as not done, and Codex review and the trace number as open. This is the owner's instruction to merge the TRACE-219 pull request once CI is green, which releases it (DEC-2026-037). Codex review remains owed after release.

## Homepage 2.0 B+ composition and photography — 2026-12-26

Recorded from the handoff package the owner supplied with the implementation instruction for TRACE-215 (provisional). The implementer did not witness these statements; they are quoted as the handoff's decision record (`slice-state.json`) gives them.

- **HP2-D01, B+ composition and design.** Verbatim as recorded: "I approve the B+."
- **HP2-D02, the ten-image photography collection and the updated visuals.** Verbatim as recorded: "Approved !"
- **Implementation instruction (2026-12-26), verbatim:** "Please follow implementation prompt."

Covered: the composition, section order, copy direction and the ten images in their fourteen placements, as recorded in [`docs/imagery/home-imagery-manifest.json`](../docs/imagery/home-imagery-manifest.json) and [the record](HOMEPAGE-B-PLUS.md).

**Open items (2026-12-26, after the draft PR #364 report), verbatim:** "Yes please request and I approve the other photos and open items." Said in answer to the report's list of open items. The implementer reads this as: (a) go-ahead to request network access to Wikimedia Commons for the Cape Coral original; (b) acceptance of the nine generated images for this page, including the commercial-use item raised for them, on the owner's own authority (the implementer has not read the generation account's terms); (c) acceptance of the two 766 px photos as measured; (d) acceptance of the area wording (record D-1) and deviations D-2 to D-8; (e) acceptance that the Geist and canonical-link findings stay outside this slice. That reading is the implementer's; the owner may correct it.

**Merge (2026-12-26), verbatim:** "Yes please fix any issue and merge once green." Said in answer to the report that the photo gate was closed and that Codex review and the release decision remained. This is the owner's instruction to merge PR #364 once CI is green, which releases it (DEC-2026-037). Given before Codex review, which remains owed along with the trace number; Safari, Firefox, a screen reader, a physical phone and manual zoom were not checked.

On the images: the owner supplied the Cape Coral file in the conversation the same day (2576×1932 as received) and the page is rebuilt from it. The images remain representative; this approval does not allow them to be presented as a Mercurius provider, customer, home or completed job.

Recorded from the implementation handoff the owner supplied in the implementation conversation (TRACE-214, provisional), and from the owner's instruction there, verbatim: "Please follow the implementation prompt."

The handoff states, verbatim: "**Owner decision:** Approved (Josh Coley, December 26, 2026 ET)." and "**Approved experience direction:** Josh Coley, December 26, 2026 (ET)." It approves the Concept C+ consumer experience for `/plan-builder` (welcome, optional guided discovery, recommendation review, studio, review, mobile views) with the supplied prototype as the visual and interaction reference, and asks for one reviewable draft PR.

Not covered: merge, deployment, opening booking, any hosted change, the finished page's visual acceptance, the implementer's wording choices and deviations (`governance/PLAN-BUILDER-C-PLUS.md` §4), and the new image placements, which are recorded as pending in [`docs/imagery/plan-builder-imagery-manifest.json`](../docs/imagery/plan-builder-imagery-manifest.json). The implementer has the handoff's text only; it did not witness the approval being given.

**Built page, images, wording and merge (2026-12-26).** Shown PR #363 with four items listed as needing the owner's word (the two image placements: the AI-generated pressure-washing tile outside Find a Pro and the HVAC category photo for A/C Maintenance; the wording "$80.00 for 2 visits" and the suggestion reason sentences; visual acceptance of the built page from the captures in `docs/agent/evidence/trace214-plan-builder-c-plus/`; and the provisional trace number), the owner answered, verbatim: "Approved. Yes please watch PR and merge once green." This approves the image placements in [`docs/imagery/plan-builder-imagery-manifest.json`](../docs/imagery/plan-builder-imagery-manifest.json), the wording in deviations D-4 and D-14, and the built page as captured, and instructs the merge of PR #363 once CI is green. The answer names no trace number, so TRACE-214 stays provisional. Released on the owner's instruction without the Codex exact-commit review, which is owed after release. Not approved: opening booking or any hosted change.

## Early access reused images — 2026-12-26

Recorded from the owner's instruction in the implementation conversation for PR #356 (TRACE-210, provisional).

**Verbatim:** "I approve the reused images for early access". This approves the five existing images in their `/early-access` placements as recorded in [`docs/imagery/early-access-imagery-manifest.json`](../docs/imagery/early-access-imagery-manifest.json): the `/homeowners` hero (also used on the confirmed-save result) and the four `/services` featured photos used as the Lawn Care, Pool Service, House Cleaning and Handyman shortcuts.

Not covered: any other placement or new image. The images remain representative; this approval does not allow them to be presented as a Mercurius provider, customer, home or completed job.

**Design and merge (2026-12-26), verbatim:** "I approve the design, merge once CI is green". This is the founder's visual acceptance of the `/early-access` A+ page as shown in PR #356 (captures in `docs/agent/evidence/trace210-early-access-a-plus/`, deviations D-1 to D-14 in [the record](EARLY-ACCESS-PAGE-A-PLUS.md)) and the instruction to merge PR #356 once CI is green, which releases it (DEC-2026-037). Given before Codex review, which remains open along with the trace number; Safari, Firefox, screen reader, physical phone and dark rendering were not checked.

## Public redesign surfaces, Find a Pro images and spotlight rule — 2026-12-26

Recorded from the owner's instructions in the implementation conversation for PR #352 (TRACE-206, provisional).

**Images (2026-12-25), verbatim:** "Yes, I approve the images, merge once CI is green". This approves the four generated Find a Pro images in `docs/imagery/find-a-pro-imagery-manifest.json` and instructs the merge of PR #352 once CI is green.

**Design direction (2026-12-26), verbatim:**

> Founder-approved design direction: Pure white (#FFFFFF) backgrounds and primary surfaces are mandatory for Marketplace's redesigned public experience. Coral buttons are not required. Retain approved button styles and use the full Mercurius palette, including coral, deep slate, navy and sage, intentionally for accents, typography, hierarchy and emphasis. Avoid cream- or sage-dominant backgrounds. Record this direction in MDS and keep any site-wide token changes separately reviewed.

Recorded in MDS §3.4. It does not approve a site-wide token change.

**Spotlight (2026-12-26), verbatim:** "I approve spotlight rotation rule, build it next." The rule approved is the one proposed in `governance/FIND-A-PRO-C-PLUS.md` D-2: every listed provider with a bio and a service-linked photo is a candidate; alphabetical order, one per day; labelled as a rotation, not a ranking or placement; every provider stays in the grid. The same instruction keeps ZIP matching as a follow-up without a separate specification now.

**Spotlight label and merge (2026-12-26).** Shown the reworded label, "Listed businesses with an introduction and a photo of their work take turns here, one a day, in alphabetical order. Not a ranking, a recommendation or a paid placement.", the owner answered, verbatim: "The new label wording is fine, keep it". Asked whether to merge PR #355 once CI is green and an independent review is clean, the owner answered, verbatim: "Yes please".

**Public wording fixes and readiness target (2026-12-26).** Verbatim: "January 4 is a tentative readiness target, not an official launch date." "Fix the support hours and FAQ wording findings". "Fix the service-area and home page sourcing wording too". Findings and their state: `governance/LAUNCH-READINESS-FINDINGS.md`.

**Scope and white-first (2026-12-26).** Verbatim: "Keep this focused on find a pro page… We are working on a home page redesign in another chat." Then: "Ok to commit the pure white for every where else on the site.  And good to fix number 2 as well" (number 2 = Find a Pro early-access links carrying the chosen service).

## Sourcing: requests awaiting a first offer — 2026-12-21

Josh reviewed a draft spec for listing never-offered requests in the admin Sourcing queue and approved it on 2026-12-21 (America/New_York), recorded as [DEC-2026-105](DECISION-LOG.md). The decisions, verbatim:

> I approve the Phase 9 “Awaiting first offer” spec with these decisions.
>
> 1. Amend MPS §9 and X-2 to include eligible pending requests awaiting their first offer in the admin-only Sourcing queue.
> 2. Show them immediately, including during the normal interval between saving a quote request and starting matching.
> 3. Allow a deposit quote to appear in both Sourcing and Quote Aging when each entry represents distinct work. Require one entry per request within Sourcing.

He was asked what "eligible" means there, and approved the tickets the same day, verbatim:

> I approve both linked Phase 9 tickets. For MPS §9, use “a pending request awaiting its first provider offer that meets X-2.” Apply the X-2 queue conditions without a provider eligibility check.

The second instruction also authorized publishing the two tickets (#331, #332) and a draft PR for the first, with this scope, verbatim:

> This authorizes ticket creation and the Ticket 1 draft PR. Stop before merge, hosted verification, or migration work.

It does not authorize a merge, a hosted query or check, a migration, a deployment, automatic matching, a notification or a customer-facing change.

## Homeowner emails sent automatically — 2026-12-17

Josh was told on 2026-12-17 (America/New_York) that homeowner emails were built to be started by an admin because the recorded decisions did not allow a schedule, and was asked: "Should homeowner emails send automatically on a schedule, or stay admin-started?" Recorded as [DEC-2026-091](DECISION-LOG.md). The answer, verbatim:

> Send automatically

It did not name an interval, and did not authorize turning the email switches on, a hosted change or a merge.

Josh then said the Vercel plan is Hobby ("Vercel is Hobby"), which allows a cron no more often than daily, and was asked on 2026-12-17 whether once a day is fast enough for the plan-ready email or whether it should be sent within minutes. The answer, verbatim:

> Daily is fine

This confirms the once-a-day interval. It authorizes nothing else.

Later on 2026-12-17 Josh changed this: "actually want it within mins". Told that Hobby cannot schedule faster than daily, and offered (a) the database asking the site to send when a plan becomes ready, free, with one secret stored in Supabase at switch-on, or (b) Vercel Pro at about $20 a month with a 10-minute schedule, Josh chose:

> Send on the event (Recommended)

Recorded as [DEC-2026-092](DECISION-LOG.md). It did not authorize storing the secret, turning any switch on, a hosted change or a merge.

Josh was shown the full text of the plan-ready email on 2026-12-17 (subject "Your Mercurius plan is ready to review" and the body in `src/lib/homeownerEmails.ts`, `homeownerEmailMessage`), told it goes out from the sender address the existing owner emails use, and asked "Do you approve this wording as written?". The answer, verbatim:

> Approve email wording

This approves that wording for the `plan_ready` email. A change to the text needs a new approval. It did not name a different sender address, and authorizes no switch, hosted change or merge.

Asked on 2026-12-17 "what other improvements are next?", Josh was offered, first, one email to the homeowner when a provider marks a job complete, linking to the confirm button, described as a single event email and not a reminder, needing his yes and his approval of the wording. The answer, verbatim:

> Completion email

Recorded as [DEC-2026-093](DECISION-LOG.md). It approves building that email. The wording had not been shown when this was said and is not approved by it. It authorizes no reminder, switch, hosted change or merge.

Josh was then shown the full text of the completion email on 2026-12-17 (subject "Please confirm your completed Mercurius service" and the body in `src/lib/homeownerEmails.ts`, `homeownerEmailMessage`, kind `completion_confirm`), told that its 72-hour sentence matches the in-app notice and that it says nothing about payout, and asked "Do you approve the completion email wording as written?". The answer, verbatim:

> Approve completion email

This approves that wording for the `completion_confirm` email. A change to the text needs a new approval. It authorizes no switch, hosted change or merge.

On 2026-12-18 Josh asked for delivery tracking ("Start delivery tracking"). He was then told that the delivery-receipt system (TRACE-155) is built but has never been armed in production, that an earlier statement that owner emails already record delivery was wrong, and was offered (a) a simple status check, where the admin page asks Resend for the latest status of each sent email, or (b) extending the receipt system to homeowner emails, which works only after its activation checklist is approved and changes fingerprinted functions. The answer, verbatim:

> Simple status check

Recorded as [DEC-2026-094](DECISION-LOG.md). It authorizes no change to the receipt system, no arming, no switch, hosted change or merge.

Asked on 2026-12-19 "What other improvements are next?", Josh was offered, first, a "faster retry for a failed email": that today a failed email waits for the next event, the daily run or the admin button; that "a retry a few minutes later, with a cap on attempts" would close that gap; and that it needed his approval because DEC-2026-010 forbids any other scheduler, with the statement that it would use "the same database trigger mechanism, not a new one". The answer, verbatim:

> Retry failed emails

Recorded as [DEC-2026-095](DECISION-LOG.md), which also states where the build differs from that description (about 40 seconds, one quick retry, no trigger). It authorizes no scheduler, reminder, switch, hosted change or merge.

Asked again on 2026-12-19 "What other improvements are next?", Josh was offered three homeowner emails, numbered 1 to 3: (1) "Provider confirmed", one email when a provider accepts the homeowner's request; (2) "Quote ready to review", one email when a quote needs the homeowner's answer; (3) "Service cancelled", one email when a booked service is cancelled. He was told each is a single event email and not a reminder, and that the exact wording would be shown for approval before any of them counts as done. The answer, verbatim:

> Let's handle 1-3 for the next improvement

Recorded as [DEC-2026-096](DECISION-LOG.md). It authorizes no reminder, switch, hosted change or merge.

Josh was then shown, on 2026-12-19, the full text of the three emails (subjects "A provider confirmed your Mercurius service", "A quote is ready for you to review" and "Your Mercurius service was cancelled", and the bodies in `src/lib/homeownerEmails.ts`, `homeownerEmailMessage`, kinds `provider_confirmed`, `quote_ready` and `service_cancelled`). He was told that the first does not mention an appointment, the second says "review" and not "approve" and omits the 24-hour expiry, the third states no refund or fee and is sent whoever cancelled, that a plan of several services sends one provider-confirmed email per provider, and that a provider withdrawal with a replacement sought sends none. He was asked "Do you approve the wording of the three emails as written?". The answer, verbatim:

> Yes approved

This approves that wording for the three emails. A change to the text needs a new approval. It authorizes no switch, hosted change or merge.

Asked on 2026-12-20 "What other improvements are next?", Josh was offered, first, a "Provider withdrew email": that "if a provider backs out and a replacement is being sought, the homeowner gets no email today, because the request isn't cancelled", and that this "adds one email saying a new provider is being found", following the same pattern as the last three. The answer, verbatim:

> Provider withdrew email

Recorded as [DEC-2026-097](DECISION-LOG.md), which also states where the build differs from that description (the email does not promise that a new provider is being found). It authorizes no reminder, switch, hosted change or merge.

Josh was then shown, on 2026-12-20, the full text of the email (subject "An update on your Mercurius service provider" and the body in `src/lib/homeownerEmails.ts`, `homeownerEmailMessage`, kind `provider_withdrew`). He was told that it does not say a new provider is being found, though the option had been described that way, and that he could ask for the stronger line; that it is sent for a provider's own cancellation or an operator-recorded no-show, not for a no-show the homeowner reports or a withdrawal before a provider was confirmed; that it is skipped once the request is cancelled, a replacement is settled or a later withdrawal replaced it; and that it gives no reason, names no provider and states no refund or fee. The answer, verbatim:

> Approve withdrew wording

It approves the wording only. It authorizes no switch, hosted change or merge.

Asked again on 2026-12-20 "What other improvements are next?", Josh was offered five options, the first being fewer emails for plans. He answered by sending that option back in full, verbatim:

> Fewer emails for plans (recommended). A five-service plan can send up to six emails: one per confirmed provider, then "plan ready". This would send only the plan-ready email for plans and keep the per-provider email for single services. It is worth doing before switch-on, given your concern about email volume and cost.

Recorded as [DEC-2026-098](DECISION-LOG.md), which states how "a plan" is decided in the build and that nothing changes while plan checkout is closed. It authorizes no gate, switch, hosted change or merge.

Asked again on 2026-12-20 "What other improvements are next?", Josh was offered, first, a "Test-recipient mode for switch-on": that "today the email switch is all-or-nothing: turning it on emails every homeowner with a qualifying event", and that this "adds a setting that sends only to addresses you list, so you can run the go-live checklist on production without emailing a real homeowner". The answer, verbatim:

> Test-recipient mode

Recorded as [DEC-2026-099](DECISION-LOG.md), which states that an email held back in test mode is closed and never sent later. It authorizes no switch, hosted change or merge.

Asked again on 2026-12-20 "What other improvements are next?", Josh was offered, first, a "No provider found notice": that "when every provider declines or the offers expire, the homeowner sees it only on the dashboard: no in-app notice, no email", and that the build would be "both an in-app notice and an email", with the wording shown for approval. The answer, verbatim:

> No provider found notice

Recorded as [DEC-2026-100](DECISION-LOG.md). The description was wrong on one point, which the decision entry states: the in-app notice already existed, so only the email was built. It authorizes no reminder, switch, hosted change or merge.

Josh was then shown, on 2026-12-20, the correction (the in-app notice already existed; only the email was built) and the full text of the email (subject "Your Mercurius request is not available yet in your area" and the body in `src/lib/homeownerEmails.ts`, `homeownerEmailMessage`, kind `no_provider`). He was told that it uses the approved phrase and does not say a search continues, that it says nothing about payment or refunds, that it is sent once when the last eligible provider declines or the offers run out, that it is skipped once the request is cancelled, offered again or matched, and that it is not sent after a provider withdrawal, where only the provider-withdrew email goes out. The answer, verbatim:

> Approve email wording

Asked again on 2026-12-20 "What other improvements are next?", Josh was offered, first and as the recommendation, a "Provider choice email": that when matching needs the homeowner to pick or consent to a provider they get an in-app notice ("Provider choice needed") but no email, that this is the one homeowner event that needs them to act and still depends on them opening the app, and that it would be an eighth email built the same way as the others, with wording for approval first. The answer, verbatim:

> Provider choice email

Recorded as [DEC-2026-101](DECISION-LOG.md). It authorizes no reminder, switch, hosted change or merge.

Josh was then shown, on 2026-12-20, the full text of the email (subject "Your choice is needed on a Mercurius request" and the body in `src/lib/homeownerEmails.ts`, `homeownerEmailMessage`, kind `provider_choice`). He was told that it is sent once when the preferred provider declines or withdraws and another eligible provider could take the request, that it is skipped once the choice is made, the request is cancelled or it has moved on, that no reminder follows, that after a withdrawal it is sent in addition to the provider-withdrew email, and that it will be rare until offers at other terms are switched on. Asked "Do you approve this wording for the provider-choice email?", the answer on 2026-12-21, verbatim:

> Yes approved. Open a PR

It approves the wording and asks for the pull request. It authorizes no switch, hosted change or merge.

Asked on 2026-12-21 "What other improvements are next?", Josh was offered a "Provider notices page" and chose it. That option was wrong: the page already exists (`/vendor/notifications`, TRACE-153), and nothing was built. He was told so, and was offered instead a "Provider offer email": that providers get no email at all, that a job offer reaches them only as an in-app notice with a four-hour window, that it would be built on the same outbox pattern as the homeowner emails "with its own switch left off and wording for you to approve first", and that "it needs your decision because emailing providers is new". The answer, verbatim:

> Provider offer email

Recorded as [DEC-2026-102](DECISION-LOG.md). It authorizes no reminder, switch, hosted change or merge.

Josh was then shown, on 2026-12-21, the full text of the email (subject "You have a new job offer on Mercurius" and the body in `src/lib/homeownerEmails.ts`, `homeownerEmailMessage`, kind `provider_offer`). He was told that it is sent once per offer to the provider it was made to, that it is skipped once the offer is answered, expired or released, that it leaves out the homeowner, address, service, price and any clock time, that provider emails need their own switch as well as the homeowner one and both are off, that test mode covers it, that there is no reminder, that a recurring service emails its provider for every visit ("If you'd rather email only the first offer of a recurring service, say so and I'll change it"), and that it shares the homeowner outbox and operator page. Asked "Do you approve this wording for the provider job-offer email?", the answer, verbatim:

> Yes approve wording

It approves the wording. It authorizes no switch, hosted change or merge.

Asked next "Should I open the pull request for the provider job-offer email?", after being told that "a recurring service still emails its provider for every visit's offer, as built", the answer, verbatim:

> Yes please email only the first offer

Read as: open the pull request, and change the build so a recurring service emails its provider only for its first offer. The email is now not queued for the offer of a recurring service's visit; the in-app notice for each visit is unchanged. It authorizes no switch, hosted change or merge.

Asked on 2026-12-21 "What other improvements are next?", Josh was offered four more emails. He asked instead, verbatim:

> Okay, just tell me: are we just basically doing plumbing for email notifications, right? Are we worried about too many emails? I guess we could fix that by giving them options within their settings, I assume.

He was told that no such setting exists (the only unsubscribe in the code is for the early-access list), and that if he wanted one it could be: "A small set of groups", "Some always on: emails that need an answer (confirm completion, accept a replacement, a quote to review) probably should not be switchable off", and "Checked at send time". The answer, verbatim:

> Draft the email settings grouping

He was shown the grouping recorded in [DEC-2026-106](DECISION-LOG.md): for homeowners, "Needs your answer" (always on), "Booking updates" ("Can turn off, on by default") and "Support and disputes" (always on); for providers, "New job offers" (always on), "Job updates" ("Can turn off, on by default") and "Support" (always on); settings on the homeowner's account page and the provider's profile page; in-app notices unchanged; a send-time check; the operator switches above it. Three points were put to him: whether the three always-on groups should stay so, whether optional groups start on ("my recommendation") or off, and that "Provider withdrew" was placed under booking updates though "you may want it always on". The answer, verbatim:

> Approve the grouping as drafted

It approves the grouping, the defaults and the placement of "Provider withdrew" as drafted. It authorizes no switch, hosted change, pull request or merge, and no change to any email's wording.

Josh was then shown, on 2026-12-21, the full wording of the two settings cards as it stands in `src/lib/serviceEmailSettings.ts` and `src/components/account/ServiceEmailSettings.tsx`: titles "Service emails" and "Job emails", the switches "Booking updates" and "Job updates" with the sentence under each, the saved messages, the "Always sent" lists with their reasons, and the two error messages. He was told that the emails themselves do not mention the setting and that their approved footers are untouched, "so I've left it for you to decide". The answer, on 2026-12-22, verbatim:

> Approve card wording

It approves the card wording as shown. It authorizes no change to any email's wording, no switch, hosted change, pull request or merge.

Asked on 2026-12-23 "What other improvements are next?", Josh was offered four options, each re-checked against `main` and the notification contract first and described as events that "still reach people only through in-app notices": (1) a "Proposed new time email (recommended)": "When a provider proposes a different appointment time, the homeowner must answer, but today they only find out if they open the app", and "it would always send, like the other answer-needed emails"; (2) "Provider appointment emails": "Email the provider when an appointment is set or changed, when the homeowner answers their proposed time, and when the homeowner accepts or declines a replacement. These would sit under the provider's 'Job updates' switch"; (3) a "Dispute received email": "Confirm to the homeowner that their dispute was received. Providers stay un-notified, per DEC-2026-054"; (4) a "Service problem email": "Tell the homeowner when a no-show, an unfinished job or similar is recorded", with the note that the in-app notice passes the other party's reason word for word (G3-05) and that "The email would have to use fixed wording with no free text". He was told each "needs your approval of the wording before I open a pull request, and nothing sends until you turn the email switches on". The answer, verbatim:

> Take care of all 1-4 please

Recorded as [DEC-2026-107](DECISION-LOG.md). It authorizes no reminder, switch, hosted change, pull request or merge. Not said when the options were offered, and decided while building, for the owner to confirm with the wording: the service-problem email is placed under the homeowner's "Booking updates" setting; it is sent whoever recorded the problem, except a no-show recorded by an operator, which the provider-withdrew email already covers; and four sentences on the two settings cards approved under DEC-2026-106 are extended to name the new emails.

Josh was then shown, on 2026-12-23, the full text of the six emails (subjects "Your provider proposed a new appointment time", "An appointment is set for your Mercurius job", "The homeowner answered your proposed time", "The homeowner answered your replacement job", "We received your Mercurius dispute" and "A problem was recorded on your Mercurius service", and the bodies in `src/lib/homeownerEmails.ts`, `homeownerEmailMessage`, kinds `time_proposed`, `provider_appointment_set`, `provider_time_answered`, `provider_replacement_answered`, `dispute_received` and `service_problem`), and the four extended sentences on the settings cards (`src/lib/serviceEmailSettings.ts`). Under "Choices I made that you should confirm" he was told that the service-problem email "sits under 'Booking updates'", that "I did not say this when I offered the option" and "If you want it always sent, say so"; that it "does not say what the problem was"; that it "is sent whoever recorded it", except a no-show recorded by an operator; that the two "answered" emails to providers "do not say accepted or declined"; that the dispute email "makes no statement about payment or timing"; and that "The provider switch now covers seven emails instead of four". Asked "Do you approve the wording of the six emails and the four settings-card sentences?", the answer, on 2026-12-24 (UTC), verbatim:

> Approve wording

It approves the wording as shown and leaves the listed choices as built. It authorizes no switch, hosted change, pull request or merge.

Asked on 2026-12-21 "What other improvements are next?", Josh was offered three options, each checked against the code and the notification contract first: (1) an "Appointment set email (recommended)": when an operator records or changes the appointment the homeowner gets an in-app notice but no email, and "under the standard wording rule the email would not state the time; it would point to the dashboard"; (2) a "Provider email when the homeowner confirms the work": in-app notice today, no email, "the event that starts the 48-hour payout clock", and "the email would name no amount"; (3) a "Provider email when a job is cancelled": in-app "Job cancelled" notice today, no email. He was told that options 2 and 3 "would sit behind the separate provider switch" and stack on the provider job-offer pull request, and that the two in-app notice fixes were withdrawn as something to build alone because they belong to a package that must be money-reviewed. The answer, verbatim:

> Yes lets do 1-3

Recorded as [DEC-2026-103](DECISION-LOG.md). It authorizes no reminder, switch, hosted change or merge.

Josh was then shown, on 2026-12-21, the full text of the three emails (subjects "Your Mercurius appointment is set", "A homeowner confirmed your completed job" and "A Mercurius job you accepted was cancelled", and the bodies in `src/lib/homeownerEmails.ts`, `homeownerEmailMessage`, kinds `appointment_set`, `provider_work_confirmed` and `provider_job_cancelled`). He was told that the work-confirmed email says "Payout is handled separately" and does not state the 48-hour rule or weekly payout, and that "if you want the rule stated, say so and I'll add it"; that the cancellation email goes only for jobs the provider had accepted; that one provider switch now covers three emails; that the provider gets no appointment email; that an email no longer true is skipped; and that there are no reminders. Asked "Do you approve the wording of these three emails?", the answer, verbatim:

> Approve wording

It approves the wording as shown, without the 48-hour rule stated. It authorizes no switch, hosted change, pull request or merge.

Asked on 2026-12-21 "What other improvements are next?", Josh was offered three options, each checked against the code and the notification contract first and each described as an in-app notice today with no email: (1) a "Replacement provider email (recommended)": when a provider withdraws and an operator proposes a replacement provider and time, "the homeowner must accept before anything is scheduled"; (2) a "Support reply email": "an email would say a reply is waiting and link to the support page, without quoting the reply"; (3) a "Dispute update email": "the email would say there is an update and point to the dashboard, without the operator's notes or any amount". He was told each would be "one email per event, skipped if no longer true, behind the existing switch, with wording for you to approve first". The answer, verbatim:

> Let's continue the plumbing, and please do 1 through 3, please.

Recorded as [DEC-2026-104](DECISION-LOG.md). It authorizes no reminder, switch, hosted change or merge. Not said when the options were offered, and found while building: a provider can open a support request too, and that reply email is placed behind the provider switch.

Josh was then shown, on 2026-12-21, the full text of the three emails (subjects "Please review your replacement provider", "Mercurius replied to your support request" and "There is an update on your Mercurius dispute", and the bodies in `src/lib/homeownerEmails.ts`, `homeownerEmailMessage`, kinds `replacement_proposed`, `support_reply`, `provider_support_reply` and `dispute_update`). He was told that providers can open support requests too, that "I did not mention this when I offered the option", and that a provider's reply email uses the same words, links to the provider support page and sits behind the provider switch, which now covers four emails; that nothing is quoted; that the dispute email does not say whether it is an update or a final decision ("If you want a separate 'decision' email, say so"); that the provider is not emailed about a dispute; that stale emails are skipped; that internal support notes send nothing; and that there are no reminders. Asked "Do you approve the wording of these three emails?", the answer, verbatim:

> Approve wording

It approves the wording as shown, including one dispute email for both an update and a decision. It authorizes no switch, hosted change, pull request or merge.

It approves the wording only. It authorizes no switch, hosted change or merge.

Asked on 2026-12-19 "What other improvements are next?", Josh was offered a fix for the "plan-ready edge case": when a plan becomes payable because a separate checkout expired, the homeowner is told late; described as a small change to when the notice fires, needing a database migration and no decision from him. The answer, verbatim:

> Plan-ready edge case

Built as TRACE-185 under [DEC-2026-090](DECISION-LOG.md) (one notice when a plan is ready). No new decision: the notice, its wording and its once-per-plan rule are unchanged. It authorizes no gate opening, hosted change or merge.

Asked on 2026-12-19 "What other improvements are next?" after the three emails, Josh was offered, first and as the recommendation, an "Email go-live test": run each of the five emails through the real accept, send-quote, cancel and complete commands on the local database, and write the exact switch-on checklist, including one real test email to his own address, with the statement "Nothing gets switched on without you." The answer, verbatim:

> Email go-live test

Recorded under TRACE-187 ([HOMEOWNER-EMAIL-GO-LIVE](HOMEOWNER-EMAIL-GO-LIVE.md)). It authorizes a local rehearsal and a written checklist. It authorizes no switch, environment variable, hosted change, real send or merge.

## Plan-ready notice and homeowner emails — 2026-12-17

Josh was told on 2026-12-17 (America/New_York) that a proposed "plan is ready" email and reminder conflicted with recorded decisions (DEC-2026-010: email and reminder timing inactive; DEC-2026-078: homeowner notices in-app, reminders none) and that no homeowner service email exists, and was asked whether to build the in-app notice only or to open a homeowner email channel as well. Recorded as [DEC-2026-090](DECISION-LOG.md). The instruction, verbatim:

> Yes, build in the app notice and also the emails. I want to start adding those. I think that's more professional. Probably nobody checks them, right, but I think that could be an option. The problem with emails: it could scale real quickly and get pricey, right?

It approved the in-app notice and starting homeowner emails. It did not name a reminder, a schedule or an activation date, and did not authorize a migration push, a hosted change, a merge, real sends or a gate opening.

## Booking redesign plan-payment rules — 2026-12-16

Josh answered the four points DEC-2026-088 left open, as presented to him with a recommendation for each, on 2026-12-16 (America/New_York). Recorded as [DEC-2026-089](DECISION-LOG.md). The instruction, verbatim:

> I agree with all four of your recommendations

The four recommendations as presented to him, verbatim:

1. "**A provider declines, or none is found, for one service.** Does the whole plan wait, or can the homeowner pay for the services that are confirmed? I recommend letting them remove the stuck service and pay for the rest; otherwise one unavailable service blocks the whole plan indefinitely."
2. "**A service in the plan needs a quote.** Does the plan payment wait until that quote is accepted? I recommend yes, so the single payment covers a known total."
3. "**Single-service fixed-price requests.** These are paid at intake today, before a provider confirms. Keep that, or move them to pay-after-confirmation to match plans? I recommend keeping it for now, since changing it alters a working payment path."
4. "**Refunds on a combined charge.** I recommend that cancellation and refund rules keep applying per service, with the one charge split behind the scenes. Finance should confirm the split."

It did not authorize a migration push, a hosted change, a merge or activation. Item 4 keeps the finance confirmation of the split open.

## Booking redesign slice 2 decisions — 2026-12-15

Josh answered decisions 3, 4 and 5 of the booking redesign list, as presented to him after slice 1 (TRACE-171), on 2026-12-15 (America/New_York). Recorded as [DEC-2026-088](DECISION-LOG.md). The instruction, verbatim:

> On number 3, I want to go with the alternative, but on 4 and 5, I agree with your recommendations.

The options as presented to him, verbatim:

- **3. When does a multi-service plan get paid?** Recommended: "open payment per service once its provider confirms, so one slow service doesn't hold up the others." Alternative: "one payment for the whole plan after every provider confirms. That is simpler to explain, but the slowest provider delays everything." **He chose the alternative.**
- **4. What does a homeowner see when a quote is revised?** Recommended: "a "Review revised quote" state showing what changed with the old and new totals, and nothing is charged until they accept the new one." **Approved.**
- **5. Offer-window wording.** Recommended: "say "Each provider has up to four hours to answer; if they pass, we offer it to the next one." This describes the process without promising when the homeowner gets a yes." **Approved.**

It did not authorize a migration, a payment-path change, a hosted change, a merge or activation, and it did not settle how a plan payment behaves when a provider declines, when a service needs a quote, or how one charge is refunded per service.

## Booking redesign slice 1 and suggestion rules — 2026-12-15

Josh answered the open decisions listed for the booking redesign prototype ([handoff](../prototypes/booking-redesign/README.md), merged in PR #300) on 2026-12-15 (America/New_York). Recorded as [DEC-2026-087](DECISION-LOG.md). The numbers are those of the list given to him in the session that day. The instruction, verbatim:

> Yes, I agree to both 1 and 2 for slice 1, so let's go ahead and implement slice 1. Once that's implemented, present me with 3, 4, and 5 that are needed for slice 2, and then we can work in that direction. Number 11: you used a handwritten list. That's fine. Make sure that it's linked to real offers and that that data is pulled in. I agree with the "no thanks." We don't want to keep hounding people over and over.

What the numbers referred to, as listed to him:

- **1.** Keep early access for people who are not invited; link invited homeowners from the Services page straight to the request.
- **2.** Prices may be shown before sign-in or invitation: the local price as soon as a ZIP code is entered.
- **11.** Service suggestions use a hand-written pairing list.
- **13 ("no thanks").** A declined suggestion stays declined across requests for that service.
- **3, 4, 5.** Not decided. They are to be presented after slice 1: when a multi-service plan is paid, what a homeowner sees when a quote is revised, and the offer-window wording.

It authorized implementing slice 1 in the application. It did not open public booking (`PUBLIC_BOOKING_OPEN` stays false), change any price, fee, payout, matching or cancellation rule, or authorize a migration, hosted change or merge.

## Phase 7 delivery milestone closed with exceptions; Phase 8 transition — 2026-12-11

Josh approved the Phase 7 boundary amendment proposed in [PR #286](https://github.com/Jcoley-Mercurius/mercurius-marketplace-next/pull/286) §5 ([closeout handoff](PHASE-7-FINAL-CLOSEOUT-HANDOFF.md), head `5ad170a`) on 2026-12-11 (America/New_York). Recorded as [DEC-2026-086](DECISION-LOG.md). The approval, verbatim:

> I approve the Phase 7 boundary amendment in PR #286 §5:
> close the delivered Phase 7 milestone with the named exceptions
> and transition to Phase 8. All carried pre-booking gates remain
> mandatory. No finance sign-off or production activation is implied.

The §5 statement it approves, as written in #286 at `5ad170a`, verbatim:

> I accept Phase 7's delivered engineering milestone with the exceptions in this handoff and authorize transition to Phase 8. I amend the phase-boundary timing as specified in §4; I am not declaring the original Phase 7 gate fully passed. The carried acceptance, security, finance, communications and operational gates remain mandatory before booking/payment activation. I approve no hosted action, service activation or financial sign-off through this statement. O3b stays postponed and Sentry dormant.

The same instruction's directions, verbatim:

> Finish #284/#285 reconciliation and exact-head checks, preserving
> both records. Incorporate Codex's review dispositions from #286.
>
> Prepare the final Phase 7 acceptance/status reconciliation with
> my approval recorded verbatim and every carryover linked to the
> existing follow-up register. Do not add Phase 7 enhancements.
>
> Keep K-10, runbook adoption and identified admin-access decisions
> explicit where still unresolved. Do not invent approvals.
>
> Then prepare one bounded Phase 8 security/recovery inventory and
> implementation sequence. No hosted writes, merge or activation.
> Return the final closeout for release review.

**What it settles.**
- The Phase 7 delivered engineering milestone is closed with the exceptions named in #286 §4.
- Phase 8 may start.
- The destination and deadline of each #286 §4 row become the approved boundary timing.

**What it is not.**
- Not a declaration that the original roadmap Phase 7 gate passed ("staged failures and SLA breaches create the correct alert, queue item, audit event, and user communication"). That gate's evidence is carried as acceptance debt, before booking activation.
- Not approval of the scope-freeze exit scope (card K-1), which stays unapproved.
- Not the M1-B finance sign-off by Josh or by the bookkeeper. Each must still give a separate verbatim F-1..F-9 statement.
- Not a waiver of any carried gate.
- Not any hosted action, service, booking, payment, scheduler or email activation.
- Not the merge of any PR.

**Still unresolved (#286 §5: "A separate answer is needed"; this instruction gives none):**
- K-10 (does DEC-2026-069 approval D cover ongoing manual production scans?);
- K-12 (runbook adoption, X-7);
- AG-1 (an identified-account decision on the second hosted admin; the 2026-12-10 recipient move did not settle it).

Substantive decisions that a §4 row only times also stay open. They include:
- K-4 wording;
- K-9's T-10 alert yes/no, decided before the `offer_terms` gate opens;
- the K-11 email-activation card;
- PD-9's purge policy.

**Unchanged:** O3b spending stays postponed (Hobby plan, known log-retention gap). Sentry stays dormant.

## Homeowner early-access experience — 2026-09-28

Josh approved the [homeowner early-access experience v0.1](HOMEOWNER-EARLY-ACCESS-EXPERIENCE.md) on 2026-09-28 ET: public form composition, optional account step, signed-in waiting home, and route/state sweep. The [reconciliation](HOMEOWNER-EARLY-ACCESS-RECONCILIATION.md) records MDS/roadmap precedence and remaining R0 gates. Design approval does not activate live collection, booking, hosted email, deployment or domain changes.

## Phase 4 acceptance and Phase 6 start — 2026-09-26

The owner accepted Phase 4 and released the Phase 6 review-before-start hold (DEC-2026-019),
after the TRACE-097 repair of the Codex review findings and a Codex re-review the owner reported
as clear. This accepts the implementation checkpoint only; PR #54/#55 merge and CI, hosted
checks, Phase 7 communications and scheduler activation remain open, and no external activation
is authorized.

## Phase 5 closure — 2026-09-26

The owner closed Phase 5 and authorized Phase 6 implementation (DEC-2026-017) after the Codex
closure review and its fixes (PR #52). Phase 4 is **not** accepted and stays open. This closes the
synthetic implementation checkpoint only; the activation gates carried to Phases 6–10 in
PHASE-5-CLOSURE-READINESS.md remain open, and no external activation is authorized.

## Phase 3 acceptance — 2026-09-03

The owner accepted Phase 3 as closed and authorized Phase 4 implementation and
a draft PR (DEC-2026-005). This accepts the implementation checkpoint; human
screen-reader/zoom, brand review and cross-platform visual follow-ups remain
separate. No unperformed manual checks are claimed to have passed.

## Provider profile reference approvals — 2026-11-05 (recorded 2026-11-17)

These are existing owner decisions, transcribed from the approval pages of the three design references on 2026-11-17. They do not constitute acceptance of the rendered gallery or a new production-interaction approval.

| Reference and source page | Owner instruction | Approved scope |
|---|---|---|
| `Mercurius-Provider-Card-Redesign.pdf`, page 6 of 6 | “I want to lock that in on the design.” | Consumer card visual direction: identity-led cover, consistent service/business/location/offer/profile-link composition, typography and spacing. Public imagery, prices, coverage and claims must remain supported. |
| `Mercurius-Profile-Interior-Redesign.pdf`, page 7 of 7 | “I love it. That's approved as well.” | Interior visual direction: identity, gallery, service/package selection, coordinated price summary, hierarchy and the referenced mobile composition. Remaining sections and dynamic behavior were sent to a separate exploration. |
| `Mercurius-Complete-Profile-and-Dynamic-Concept.pdf`, page 7 of 7 | “Let's lock that in to explore the concept of dynamic profile.” | Further exploration of optional service focus over published work, offers and prices, with All services available. Specific interaction/content decisions and production integration are not approved by this record. |

The owner separately assigned the bounded local review gallery on 2026-11-16. PR #171's final revision was merged as `a44a062` on 2026-11-17 and retrospectively code-reviewed by Codex at `b4eb800`. Merge and engineering review do not establish owner visual acceptance. See [the review record](DYNAMIC-PROFILES-REVIEW.md), [the task checkpoint](../docs/agent/DYNAMIC-PROFILES-HANDOFF.md) and TRACE-156.

The dropdown/chips breakpoint, history replacement, retained ZIP and business-wide review sentence are implemented prototype directions, still requiring Josh's desktop/phone review before becoming production interaction authority. Sentence case already follows MDS §9. The proposed first integration retains reset-on-service-change and the first eligible published offer as its temporary no-context card lead; those recommendations are not new owner approvals.

## Initial profile gallery layout and design — 2026-11-17

Josh approved the initial layout/design shown at the local profile gallery and requested implementation of the design cards and profiles with reasonable refinements:

> I approve the initial layout and design ( We want implementation to make our design cards etc). So Please review and make any updates you see fit. Also can we go ahead and make the profile changes before finishing phase 7 or do them along side each other?

This establishes the initial gallery composition as the implementation baseline and authorizes profile presentation work alongside Phase 7 in separate worktrees/PRs. It is a bounded sequencing direction, not Phase 7 acceptance. Codex has scoped P2A (real directory cards) first and P2B (dynamic profile route) next in [the integration handoff](DYNAMIC-PROFILES-INTEGRATION.md).

Keep the directed prototype defaults and the bounded implementation choices described in that handoff. This record does not assert unperformed manual, screen-reader, real-phone or exact-build visual checks, expand pricing/access policy, or authorize a merge/deployment or hosted change. The owner's local serving commit was not independently verified. Acceptance of the integrated candidate still requires real-data-contract and rendering evidence.

## Dynamic profile P2B visual acceptance and P2C photos — 2026-11-18

Josh replied "approved" to the P2B comparison images and the P2C contact sheet, then confirmed the scope as "P2B and all P2C photos".

| Item | Approved scope | Not covered |
|---|---|---|
| P2B provider profile (PR #175, merged as `55e9667`) | Visual acceptance of the live-route composition shown in the desktop and phone comparison images, which use synthetic providers | Real phones, screen readers, forced colours, 200% browser zoom and inspection of the production site |
| P2C illustrative service photos (PR #176) | All 11 photos in [the manifest](../docs/imagery/service-imagery-manifest.json), for the labelled panel below a provider's own media, including the Interior Painting photo showing a worker from behind | Merge or release of PR #176, Codex review, any other placement, and any photo for pressure washing, window cleaning or tree trimming |
| TRACE-177 illustrative service photos (PR #311), 2026-12-17: “Approve all twelve” | The twelve photos on the review sheet, recorded in [the manifest](../docs/imagery/service-imagery-manifest.json): house cleaning, deep cleaning, gutter cleaning, interior painting, plumbing repair, trash can cleaning, irrigation maintenance, pool service, lawn care, shrub and hedge trimming, tree trimming, pest control. Nine replace photos approved under P2C. Approved as presented: the Unsplash License (not CC0), and a worker's face in profile in the house cleaning and pest control photos. Placements: the labelled provider-profile panel, and beside a service requested without a chosen provider | Merge or release of PR #311, Codex review, and any photo for pressure washing, window cleaning or a ground-level AC condenser. The AC maintenance photo approved under P2C is unchanged and is not shown in the request |
| TRACE-199 `/services` photos (PR #341, merged as `1dfb36b`), 2026-12-23: “Approve all seven photos” | The six category photos and the closing-section photo added in PR #341, recorded in [the manifest](../docs/imagery/services-page-imagery-manifest.json), in their `/services` placements. Approved as presented, including that the Specialty photo was taken by the lock's maker and that the closing photo is cropped to leave out a small business plaque | The hero and four featured photos (TRACE-161; approved separately below), any other placement, and Codex review |
| TRACE-161 `/services` photos, 2026-12-23: “Approve the top photos” | The hero photo and the four featured-service photos (Lawn Care, House Cleaning, Pool Service, Handyman), described to the owner as “the main photo at the top and the four featured services”, recorded in the same manifest, in their `/services` placements | Any other placement, and Codex review |
| TRACE-200 `/how-it-works` photos (PR #344, merged as `7393a23`), 2026-12-29: “Approve both photos” | The hero street photo, and the drywall repair photo in its second placement introducing the worked example, as recorded in [the manifest](../docs/imagery/how-it-works-imagery-manifest.json) and live on `/how-it-works` | Any other placement, Codex review, and decisions D-2 to D-6 in [the record](HOW-IT-WORKS-REDESIGN.md) |

The photos remain illustrative. This approval does not allow them to be presented as a provider's team, completed work, customer results or before-and-after evidence.

## Gallery management implementation — 2026-11-19

Josh authorized Codex to handle the three proposed increments: recovery of #178 onto main,
bulk service editing with clear caption/save controls, and ordering plus explicit before/after
pairing: “Can you do that now for me handle 1-3?”

Scope and acceptance evidence: [TRACE-156 gallery management](../docs/agent/GALLERY-MANAGEMENT.md).
This is implementation authorization; it does not claim visual acceptance, a hosted migration
push, merge/deployment, provider-photo tagging or Phase 7 acceptance.

## Profile photo framing correction — 2026-11-24

Josh asked Codex to inspect and fix public profile pictures that did not fit their frames:
“Can you fix that, or do we need Claude to fix that?” This authorizes the bounded implementation
in [TRACE-156 photo framing](../docs/agent/PROFILE-IMAGE-FRAMING.md). It does not establish
owner visual acceptance of the resulting crop/viewer or authorize merge/deployment.

## Phase 7.5F SLA-breach observation — 2026-11-25

Josh approved the Phase 7.5F decisions and the 7.5F-1 database implementation (2026-11-25, America/New_York), recorded as [DEC-2026-069](DECISION-LOG.md). The instruction's approval text, verbatim:

> I approve:
> - OD-1: record the five proposed rules and their specified qualifying kinds: T-3, T-4 failure aging, T-5, T-8 and T-10.
> - OD-2: manual operator scans only; no scheduler.
> - P-1: include dispute and dispute-appeal tickets once under T-8.
> - P-2: classify observations, runs and purge logs as operational records, with 90-day logical retention and the reviewed manual purge mechanism. This does not approve a scheduler or assert automatic physical deletion at 90 days.
> - P-3: any authenticated admin may scan.
> - P-4: defer derived first-response lateness reporting.
> - P-5: no historical backfill.
> - P-6: no scan cadence established by this implementation.
> - P-7: any authenticated admin may use the manual purge control after separately authorized production activation.
>
> This approves implementation and local verification, including the planned concurrency CI step. It does not authorize hosted queries, migration pushes, release, production scans or purges.

The same instruction scoped the work to 7.5F-1 (database foundation) and excluded 7.5F-2, any hosted action, merge, deployment, production scan or purge, scheduler, notification, email activation, booking or payment change. Plan: [7.5F](PHASE-7-SLA-BREACH-OBSERVATION-PLAN-7-5F.md); record: [7.5F-1](PHASE-7-SLA-BREACH-OBSERVATION-7-5F-1.md).

## Phase 7.5G-2 sourcing queue name — 2026-11-27

Josh approved OD-4a for the Phase 7.5G-2 sourcing queue (2026-11-27, America/New_York), recorded as [DEC-2026-070](DECISION-LOG.md). The instruction's approval text, verbatim:

> I approve the admin-only name “Sourcing” and description:
> “Requests awaiting a provider or fallback consent. No sourcing deadline is set. Counts reflect stored matching state.”
>
> Record this approval with the actual date. It does not decide OD-4b, eligible-provider definitions or sourcing deadlines.

The same instruction authorized local implementation, tests, commits, pushes and PR creation for 7.5G-2, and excluded hosted queries or pushes, merge, deployment, production scans or purges, email activation, a scheduler, matching changes, booking and payments. Plan: [7.5G-2](PHASE-7-SOURCING-QUEUE-PLAN-7-5G-2.md) §11.4.

## Phase 7 O2 operator alerts — 2026-11-29

Josh decided FD-A, FD-B and FD-G of the [scope-freeze proposal](PHASE-7-SCOPE-FREEZE-PROPOSAL.md) §9.3 for package O2 (2026-11-29, America/New_York), recorded as [DEC-2026-071](DECISION-LOG.md). The instruction's decision text, verbatim:

> Owner decisions:
> - FD-A: approve durable in-app business alerts, addressed to Josh
>   as project owner. Do not automatically address every admin.
> - FD-B: existing aged/attention queue items are the correct alert
>   for CFG-015 scenarios SF-1..SF-5. No additional messages.
> - FD-G: create scan-time alerts for newly observed T-5 completion
>   and T-8 first-response breaches. T-3/T-4 remain covered by FD-B.
>   T-10 alerts remain undecided.
> - Preserve manual scans: no scheduler or scan cadence is approved.
> - These decisions authorize no email or external alert channel.

The same instruction asked for a bounded O2 implementation design and a design PR for Codex review before implementation, and excluded hosted actions, migration pushes, merge, deployment, email activation, a scheduler, booking and payment changes. Design: [O2](PHASE-7-OPERATOR-ALERTS-O2-DESIGN.md).

## Phase 7 O2 alert retention and webhook terms — 2026-11-29

Josh answered the O2 design's open decisions AR-1 (terms E-1..E-7) and W-1..W-5 (design §8.1) on 2026-11-29 (America/New_York), recorded as [DEC-2026-072](DECISION-LOG.md). The instruction's decision text, verbatim:

> AR-1:
> E-1: Alerts and acknowledgements use 90-day operational-record retention.
> E-2: Expiry is measured from alert creation, including unacknowledged alerts.
> E-3: Expired alerts disappear from lists/counts and cannot be acknowledged.
> E-4: A still-qualifying condition may re-alert after expiry at its next producer run.
>      For SLA alerts, this requires observation purge and subsequent re-observation.
> E-5: Physical deletion will use a separately reviewed manual purge, expired rows only.
>      O2 does not implement deletion; that obligation remains open.
> E-6: After deletion, a qualifying episode may alert again; no tombstones.
> E-7: Recipient history remains for the life of the configuration as configuration evidence.
>
> W-1: Repeated failure means failed status with at least two attempts.
> W-2: Manual webhook checks are accepted while payments remain inactive.
>      Reassess detection latency before payment activation.
> W-3: Show the minimal immutable at-check metadata specified in the design.
> W-4: Only the configured recipient may run the webhook check.
> W-5: Implement the keyed, database-owner-only test-alert function.
>      Running it in Production still needs separate authorization.

The same instruction relayed Codex's five technical conditions on design revision 2 (recorded in the [O2 implementation record](PHASE-7-OPERATOR-ALERTS-O2.md) §1.2, not here, because they are review conditions, not owner decisions). It authorized local implementation, tests, commits, pushes and PR creation, and did not authorize hosted queries or pushes, recipient configuration, test alerts, merge, deployment, production scans, checks or purges, a scheduler, email activation, booking or payments. "No other scope-freeze decisions are approved."

## Phase 7 C2a support notices — 2026-11-30

Josh approved Part A of the [C2a plan](PHASE-7-SUPPORT-NOTICES-C2A-PLAN.md) on 2026-11-30 (America/New_York), recorded as [DEC-2026-073](DECISION-LOG.md). The instruction's approval text, verbatim:

> I approve C2a Part A, A-1 through A-7, as written in PR #231
> at head 9217600, including Codex's recorded implementation conditions.
>
> Record this as Josh's owner approval dated November 30, 2026 ET.
> This approves only C2a; the other ten notification groups remain open.

The same instruction authorized merging the documentation-only PR #231 if its head and passing exact-head CI were unchanged (verified: head `9217600`, CI run 46512570586 success; merged as `main` `3e71bbd`), and the C2a implementation, its tests and documentation, commits, a push and an implementation PR for Codex review. It did not authorize pushing the migration to hosted, merging the implementation PR, production checks, O2 test alerts, scans or webhook checks, or any email, reminder, scheduler, booking or payment activation.

## Reviewed recipient correction — 2026-12-03

Josh instructed this change on 2026-12-03 (America/New_York), recorded as [DEC-2026-075](DECISION-LOG.md). The instruction, verbatim:

> In the Mercurius admin (Next.js + Supabase), the "Provider invitation" panel on an application at /admin/applications shows the recipient email as a locked display tied to the application's "Reviewed recipient" (the email the vendor typed when applying). If the vendor misspelled their email, there is no way to correct it, and the "Link existing account" panel validates the Auth user against that same reviewed recipient, so binding also breaks.
>
> Please add an admin-only way to correct the reviewed recipient email:
> 1. In the application side panel (Provider invitation section), add an "Edit recipient" control next to the recipient email. It opens an input with email-format validation and a required "reason for change" field.
> 2. On save, update the application's reviewed recipient email in Supabase (and the linked provider record's contact email if it's derived from it), keeping the original submitted email unchanged in its own field for audit.
> 3. Write an audit/event entry: old email, new email, reason, admin user, timestamp.
> 4. Any invitation already prepared for the old address should be marked superseded/invalid so a new one is prepared for the corrected address. "Prepare invitation" and the invitation link must use the corrected email.
> 5. "Link existing account" must validate against the corrected reviewed recipient.
> 6. Enforce this server-side (admin role check via RLS or server action), not just in the UI.
> 7. Do not send any email automatically, and do not change activation, Marketing enabled, or checklist status.
>
> Also, the invitation panel says the link is valid for 24 hours while the "Invitation expiry" field defaults to 7 days. Make the link's actual validity match the expiry field, or label the difference clearly.
>
> Show me the files changed and any migration needed.

The instruction did not authorize commits, pushes, a PR, hosted queries, a hosted migration push, merge or deployment. A later instruction the same day, verbatim: "Please go ahead and commit and open a PR so codex can review". It authorized the commit, push and PR for Codex review only; hosted queries, the migration push, merge and deployment remain unauthorized. The owner also confirmed, verbatim: "Yes, the template was pasted" (the TRACE-107 hosted invitation template). It then instructed, verbatim: "yes, close TRACE-107 separately and push the migration", authorizing the hosted readback, dry run and `supabase db push --linked` of `20261209001000`, and closing TRACE-107 in a separate change. Merge and deployment were not authorized. After the hosted TRACE-107 acceptance showed that keyed emails sent before the template re-paste carried the 24-hour Auth link, it instructed, verbatim: "yes, add the cutoff migration to #245". That authorized adding forward-fix migration `20261210001000` to the PR. #245 had already been merged by the owner (2026-12-04 00:16 UTC), so the fix was opened as a follow-up PR (#251). Its hosted push, merge and deployment were not authorized. It then instructed, verbatim: "yes, push the migration to hosted", authorizing the hosted readback, dry run and `supabase db push --linked` of `20261210001000`. Merge was not authorized.

## Phase 7 C2b homeowner notices — 2026-12-05

Josh approved three rows of the C2 owner-choice table on 2026-12-05 (America/New_York), recorded as [DEC-2026-076](DECISION-LOG.md). The instruction, verbatim:

> I approve rows 6, 7 and 9 as written

The rows, as written in the table:

> 6 — G3-05, what homeowners see: "Homeowner notices show standard wording and a checked link for each recognized event, never stored operator or other-party reasons, matching DEC-2026-065 for vendors. Reasons stay on the access-checked detail page."
>
> 7 — G3-05, what gets stored: "New notices stop copying free-text reasons into the stored title and body. Existing rows are unchanged."
>
> 9 — C1 O-4, dispute resolution title: "A resolution notice is titled 'Dispute resolved'. 'Dispute updated' stays for other updates. The provider is still not notified (DEC-2026-054)."

During implementation, Claude found that three reasons are visible to the homeowner only in the notice text (an operator's exception reason, an operator's reason for adding a recurring visit, and an operator-recorded customer-cancellation reason) and asked how to handle them. Josh chose the option, verbatim:

> Show on detail pages (Recommended) — Add each reason to the homeowner's existing panel (cancellation/fee outcome, visit list) through readers outside the money fingerprint, in the same C2 PR. Operator promises stay true; notices still show standard wording only.

The earlier instruction of 2026-12-04 ET ("implement the next independently authorized C2 correction in a bounded PR") authorizes the implementation, tests, documentation, commits, a push and a PR for Codex review. It does not authorize a hosted query or migration push, merge, deployment, production checks, email, a scheduler, booking or payment changes.

## Phase 7 matching measurement and notification channels — 2026-12-06

Josh approved lines K-3 (option (a)), K-5, K-6 and K-7 of the owner card in the [M2 plan](PHASE-7-MATCHING-MEASUREMENT-M2-PLAN.md) §13 (PR #265, head `55b2c73`) on 2026-12-06 (America/New_York), recorded as [DEC-2026-078](DECISION-LOG.md) (K-3), DEC-2026-079 (K-5), DEC-2026-080 (K-6) and DEC-2026-081 (K-7). Codex recommended each line. The instruction, verbatim:

> I approve K-3 (a), K-5, K-6 and K-7

The lines, as written in the plan:

> K-3: MPS §10 groups 1–10 channel and fallback as written in the C2a plan §2.2, with **group 4 = (a)**: an in-app notice to the homeowner when a request enters "consent needed" or "exhausted" (not for plan visits), with the stored and shown copy in this plan §7. Reminders (groups 3, 5, 7) stay none under DEC-2026-010
>
> K-5: OD-3 and the matching version as in this plan §3–§4: per-run counts of distinct providers, taken under the request lock at each run that changes state; headline = offerable providers after excluding earlier attempts, with gate-blocked, other-blocked and previously offered counted separately; counts only, no provider list; a code-defined `matching_version` stored with every run record and changed whenever eligibility, exclusion, gating, consent or ranking rules change
>
> K-6: PD-5: build the K-5 record in M2 now, rather than before the Phase 9 cohort
>
> K-7: OD-4b option (a): no "sourced" outcome in beta (measure exhaustion and operator re-match only). AC-1 D-1 confirmed: lifecycle measures come from operational records and none is sent to PostHog

The approval does not instruct the implementation of M2 or of any notification producer, and does not authorize a hosted query, dry run or migration push, merge, deployment or production check. M2 also waits on Codex's ruling on the event shape and the plan's §12 questions.

## Phase 7 matching measurement implementation — 2026-12-07

Josh instructed the M2 implementation on 2026-12-07 (America/New_York), after #265 (the M2 plan) merged as `b4f0c00`. The instruction, verbatim:

> Codex ruled S-1; implement M2 as one bounded PR

It authorizes implementing [DEC-2026-078](DECISION-LOG.md)..081 as the [M2 plan](PHASE-7-MATCHING-MEASUREMENT-M2-PLAN.md) describes, with Codex's event-shape ruling S-1, as one PR for Codex review: code, migration file, tests, records and a push. Record: [PHASE-7-MATCHING-MEASUREMENT-M2.md](PHASE-7-MATCHING-MEASUREMENT-M2.md). It does not authorize a hosted query, dry run or migration push (needed before merge under DEC-2026-037), merge, deployment, production check or any activation. The plan's §12 Q2–Q6 were not ruled separately; the implementation follows the plan's recommendations and asks Codex to confirm them.

On 2026-12-07 ET, with #266 open at head `0448ef3`, Josh authorized the hosted migration push before merge (DEC-2026-037). The instruction, verbatim:

> Please run migration

Readback, dry run (only `20261214001000`), push and readback were done; evidence in the [M2 record](PHASE-7-MATCHING-MEASUREMENT-M2.md) §5.1. It does not authorize the merge or any activation.

## Phase 7 M1-B dispute money context — 2026-12-07

Josh authorized M1-B implementation on 2026-12-07 (America/New_York), after #269 (M1-A) merged as `1dbd70f`. Recorded as [DEC-2026-084](DECISION-LOG.md) (K-8, M1-B part). The authorization, verbatim:

> I authorize local implementation of Phase 7 M1-B as one separate PR for Codex money review. This does not waive finance review or authorize production changes.

On retention, verbatim:

> Identify M1-B's retention decision separately: M1-A's seven-year approval must not be silently extended to it. Present the recommended financial-record classification for owner approval before hosted rollout.

The limits, verbatim:

> No hosted query/push, merge, deployment, payment activation or other activation. Q-1–Q-5 remain unresolved. O3b stays postponed and Sentry dormant.

It also directed what M1-B must record and preserve (private append-only financial context for admin dispute decisions; the obligation and hold, refund and payout references; before/after values labelled as the copied lifecycle dispute/completion blocker, not payout eligibility; payout rules, participant-visible output, permissions, replay and rollback; snapshot consistency and lock order proven by the planned concurrency tests; `public.money_payable` unchanged and pinned; money fingerprint and matcher pin preserved), and the checks, records and PR to produce. Implemented as recorded in [PHASE-7-AUDIT-COMPLETENESS-M1B](PHASE-7-AUDIT-COMPLETENESS-M1B.md). It decides no retention class (M1 Q-7 is presented there, §8, unapproved) and does not authorize the finance sign-off, the hosted migration push before merge (DEC-2026-037), the merge, Q-1..Q-5 or any activation.

On 2026-12-07 ET, with #272 open at head `ad970ec`, Josh answered M1 Q-7 ([M1-B record](PHASE-7-AUDIT-COMPLETENESS-M1B.md) §8). Recorded as [DEC-2026-085](DECISION-LOG.md). The decision, verbatim:

> I approve M1 Q-7 option A

Option A as presented: the CFG-011 class "Financial and completed-service records: 7 years" for `private.dispute_decision_money_context`, clocked from the row's `read_at`, kept at least as long as the dispute decision it names. It does not authorize a purge or scheduler, the finance sign-off, the hosted push, the merge or any activation.

On 2026-12-07 ET, with #272 open at head `18573a7`, Josh authorized the hosted migration push before merge (DEC-2026-037). The instruction, verbatim:

> Please run migration

Readback and dry run (only `20261216001000`) were done; Claude held the push for exact-head CI. #272 was then merged by the owner as `8c28708`, and the migration was found already applied on hosted by an unestablished mechanism; Claude did not push. Evidence in the [M1-B record](PHASE-7-AUDIT-COMPLETENESS-M1B.md) §10.1. It does not waive Codex's money review or the finance review, and authorizes no activation.

On 2026-12-09 ET, with `main` at `7e39b4a` (#279 merged), Josh designated the M1-B finance reviewers. The designation, verbatim:

> Josh Coley and the bookkeeper are the designated M1-B finance reviewers.

> This is designation only, not sign-off.

On how the sign-off is to be given, verbatim:

> After Codex’s full money review, Josh and the bookkeeper must each confirm or raise findings against finance checklist F-1 through F-9, identifying the final reviewed commit. Record their statements separately and verbatim. Do not infer either person’s sign-off.

The bookkeeper is recorded as Josh designated them, by role. This is not DEC-2026-060's "accountant", and no record links the two. The designation answers [M1-B record](PHASE-7-AUDIT-COMPLETENESS-M1B.md) §11.4: it names two reviewers, and each gives a separate statement. No sign-off exists. Neither statement may be inferred from the other, from this designation or from Codex's review.

The same instruction authorized read-only release verification of the isolation guard (#275, `20261217001000`), verbatim:

> I authorize only:
> 1. Running scripts/m1b-isolation-guard-readback.sql against the linked production database, after confirming it is the reviewed SELECT-only script and exposes no secrets or customer data.
> 2. Read-only Vercel inspection of the current Production deployment and the deployment serving www.mercuriusmarketplace.com.

The limits, verbatim:

> No migration push, production RPC probe, redeploy, rollback, merge, test alert, SLA scan, webhook check, email, scheduler, payment or booking activation is authorized. Do not rerun CI.

Results are in the [M1-B record](PHASE-7-AUDIT-COMPLETENESS-M1B.md) §12.8: every readback row matched, the migration was already recorded (nothing pushed), and the serving deployment is READY on `7e39b4a`, which contains the guard. The instruction does not authorize V-3b, the PostgREST probe. It does not clear Codex's full money review or B-1/B-5, and it authorizes no activation.

## Phase 7 M1-A audit communications — 2026-12-07

Josh approved Q-6 option A and authorized K-8 for M1-A on 2026-12-07 (America/New_York), after #268 (the [M1 repair plan](PHASE-7-AUDIT-COMPLETENESS-M1-REPAIR-PLAN.md) revision 3) merged as `4d887cb`. Recorded as [DEC-2026-082](DECISION-LOG.md) (Q-6) and DEC-2026-083 (K-8). The decisions, verbatim:

> I approve Q-6 option A in the M1 repair plan revision 3: retain RC-1, RC-2 and RC-3 together for seven years from RC-3.closed_at. Existing notifications retain their separate policy. This approves no purge or scheduler.
>
> I authorize K-8 for M1-A implementation only, as one bounded Phase 7 PR.

The same instruction set the limits, verbatim:

> Do not implement M1-B or decide Q-1–Q-5. No hosted query/push, merge, deployment, purge, email, scheduler, booking or payment activation. O3b remains postponed and Sentry dormant.

It also directed what M1-A must preserve and prove (private append-only capture records; completion checks including zero-message actions; nesting, rollback and replay; independent expected counts covering nested matching and cancellation notices; participant-visible behaviour and access rules; expected counts under concurrent recipient and account changes; unchanged money and matcher fingerprints), and the records and PR to produce. Implemented as recorded in [PHASE-7-AUDIT-COMPLETENESS-M1A](PHASE-7-AUDIT-COMPLETENESS-M1A.md). It does not authorize the hosted migration push before merge (DEC-2026-037), the merge, M1-B, Q-1..Q-5, any purge or any new message or reason code.

On 2026-12-07 ET, with #269 open at head `3dbd1fd`, Josh authorized the hosted migration push before merge (DEC-2026-037). The instruction, verbatim:

> Please run migration

Readback, dry run (only `20261215001000`), push and readback were done; evidence in the [M1-A record](PHASE-7-AUDIT-COMPLETENESS-M1A.md) §7.1. It does not authorize the merge or any activation.

## Phase 7 vendor pricing-notice reasons — 2026-12-06

Josh approved line K-2 of the [Phase 7 closeout decision card](PHASE-7-FOLLOW-UP-REGISTER.md#owner-decision-card--closeout-blockers-2026-12-06-et) (PR #262, head `f05f898`) on 2026-12-06 (America/New_York), recorded as [DEC-2026-077](DECISION-LOG.md). The instruction, verbatim:

> I approve K-2

The line, as written on the card:

> Exact decision: Does DEC-2026-076 row 7 ("New notices stop copying free-text reasons into the stored title and body. Existing rows are unchanged.") apply to the vendor rows written by `admin_publish_package_draft` and `admin_suspend_package`?
>
> Recommendation: Yes, for new rows only (Claude). The vendor page already hides stored text (DEC-2026-065). Before changing copy, the implementation must show where the vendor can read the reason on an access-checked page, or stop and report

The approval does not instruct the implementation, and does not authorize a hosted query, dry run or migration push, merge, deployment or production check.

**Implementation instruction, 2026-12-06 ET.** The owner then instructed the implementation. Its opening line and its authorization line, verbatim:

> Implement DEC-2026-077 / K-2 as one bounded Phase 7 PR.

> No hosted query/push, merge, deployment, email or activation is authorized by this implementation prompt.

It also directed that the vendor-reading destination be shown first, that recipients, transaction and replay behaviour, permissions, pricing state and email behaviour be preserved, a forward migration changing no money-fingerprinted or matcher function, a PR for Codex review with final-head CI, and that all other K-card choices stay unresolved. Implemented as recorded in [PHASE-7-VENDOR-PRICING-NOTICES-K2](PHASE-7-VENDOR-PRICING-NOTICES-K2.md).

## Phase 7 O3a errors, uptime and health — 2026-12-01

Josh approved the O3a approval card of the [O3 decision card](PHASE-7-OBSERVABILITY-O3-DECISION-CARD.md) §1, as written in PR #233 revision 4 at head `6e36453`, on 2026-12-01 (America/New_York), recorded as [DEC-2026-074](DECISION-LOG.md). The instruction's approval text, verbatim:

> I approve the O3a approval card in #233 revision 4 at 6e36453,
> subject to Codex's implementation conditions below. This approves
> O3a's service selection, restricted data categories, Josh-only vendor
> email alerts, $0 monthly budget, monitoring scope, proposed beta
> objective and O3-13 classification.
>
> It does not approve O3b or production activation.

Codex's implementation conditions, as the same instruction states them, verbatim:

> Implement O3a in a separate PR, preserving unrelated edits:
> - minimal, uncached GET /api/health;
> - production-only Sentry error reporting, dormant without configuration;
> - strict data allowlisting, normalized route templates and approved
>   exception types/code-defined messages;
> - tracing, replay, profiling, attachments and other unapproved telemetry off;
> - tests inspecting actual outbound SDK payloads for browser and server
>   errors, including nested and SDK-added fields, with synthetic transport;
> - no real telemetry during local or CI tests;
> - ADR, configuration-variable documentation and activation checklist.
>
> Describe /api/health as application liveness only. Do not claim database,
> authentication or webhook health. Distinguish scrubbed event fields from
> network connection metadata.

The same instruction asked for the approval to be recorded accurately and for the UptimeRobot Free email-alert statement to be updated from UptimeRobot's official availability-monitoring documentation (card §1, §4.2). It authorized the O3a implementation in a separate PR, appropriate checks, commits, a push and an implementation PR for Codex review, and, if #233 must merge first, preparing #233's final head for the owner's release decision. It did not authorize accounts, DSNs, monitors, alert rules, production telemetry, hosted changes, merge or deployment. C2a verification, O2 checks and Phase 7 acceptance stay pending, and O3b's decisions stay separate.

**Vendor application A+ release (2026-12-27).** Asked whether to watch draft PR #366 (TRACE-216, provisional) for CI results and review comments, the owner answered, verbatim: "Yes please watch and merge when green." The owner had been told that Codex review, owner visual acceptance on a device, a real private upload and finalize, Safari, Firefox, screen reader and phone checks were outstanding, and of deviations D-1 to D-12 ([record](VENDOR-APPLICATION-A-PLUS.md)). Merging releases it (DEC-2026-037); those checks are owed after release.

**Geist font fix and release (2026-12-27).** Told that Geist was downloaded but not applied on any page (D-1 of the [vendor application record](VENDOR-APPLICATION-A-PLUS.md)) and offered a separate PR, the owner answered, verbatim: "Yes if small fix and the site needs it applied please take care of it on another PR". Shown before-and-after captures of `/`, `/vendors`, `/vendors/apply` and `/services`, the owner said, verbatim: "The change is small but does make the wording look tighter but they are very similar", and then, verbatim: "Merge the Geist PR when green too". Recorded as TRACE-217 (provisional). Merging releases it (DEC-2026-037). The instruction covers that one PR; Codex review and the trace number are owed after release.
