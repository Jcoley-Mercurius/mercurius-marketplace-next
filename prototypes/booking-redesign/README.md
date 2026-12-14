# Booking redesign prototype: handoff for design review

**Status:** a clickable local prototype for Josh's design review. No app code under `src/`
was changed. Production booking, payment and notifications stay closed. All services,
prices, providers, ZIP behaviour and requests here are synthetic. No customer data was used.
**Traceability:** none assigned yet. Codex should assign an entry before any
implementation slice starts.

## Route used

Claude Design with Fable was not reachable from this session. The only design tool here
syncs design-system files and cannot build a canvas. So this is a **standalone Claude
Code prototype**: plain HTML, CSS and JS with a mock server in `localStorage`, served
locally. It uses the repo's design tokens (`globals.css`) and copy rules. Geist falls back
to the system font. Nothing is published or shared.

## Preview

```bash
node prototypes/booking-redesign/serve.mjs
```

Open http://127.0.0.1:4173. Set `PROTOTYPE_PORT` to change the port. The start page
links each walkthrough. **Scenarios** in the top banner toggles the failure cases:

| Scenario | What it does |
|---|---|
| Signed in / Admitted | Turn off to see sign-in and early access, the gated path |
| Slow responses | Shows the loading states |
| Availability check fails | The next ZIP check fails, then Retry recovers |
| Price changes on submit | The final recheck returns a higher price that you must accept |
| Response lost on submit | The request is saved but the reply is lost, so you get the "check and finish" path |
| Payment fails | The next checkout attempt is declined |

**Reset prototype data** restores the seeded requests.

### Walkthroughs

1. **Single fixed-price service.** Services → House Cleaning → ZIP 33904. You see the price on step 1, then details (address, dates, phone), then a review with nothing left to fill in. Edit a line from review. Request service, then the confirmation offers checkout. After checkout the request shows a waiting state.
2. **Quote from a provider profile.** Provider "Gulfside Home Care" → Pressure Washing. The provider is shown as Preferred and the line as Quote required, with no checkout. In My requests: R-1038 quote ready, R-1035 revised quote with a diff, R-1032 expired quote with recovery.
3. **Mixed Plan Builder plan with a ZIP change.** Plan Builder (33904) → Check this plan → change the ZIP to 33912. Pool becomes unavailable and cleaning goes from $160 to $170 with an explanation. The bar shortcut jumps to Pool; remove it or register interest. With "Price changes on submit" on, the final recheck stops submission until you accept.
4. **Booking closed or unavailable.** Try 34102 (outside Lee County), 33924 (waitlist), Window Cleaning (no providers), "Admitted" off (early access), "Availability check fails" (Retry), or a preferred provider at 33957 (offer any provider).
5. **Interrupted submission.** Turn on "Response lost on submit" and submit. You see the unknown state. Reload, then "Check and finish submitting" twice. It still yields one request, and the confirmation shows the count for that submission reference.
6. **Managing a booking.** R-1041 scheduled: reschedule and cancel sheets show the fee and refund for the selected time before the visit (the prototype control "Appointment is … away"). R-1044 payment failed: retry. R-1046 provider unable: choose what happens next. After a visit ("Provider marks it complete" in the prototype controls) the homeowner confirms completion or reports a problem. R-1027 completed: receipt, review, report, book again. R-1030 weekly lawn: a change to one visit is separate from a change to future visits, which needs approval.

Each request detail page has **Prototype controls** to move it through accept,
unable, schedule, expire, resend and complete.

## Audit: three biggest friction points today

Captured from the local production build with synthetic route stubs (`capture/before.mjs`) at 390×844 and 1440×900, in `screenshots/before/`.

1. **Price and availability come late.**
   - Step 1 shows only "lowest published rates".
   - The first local price appears on step 2, inside the address card, after the ZIP. ZIP is the fourth address field, below street, city and state; city and state are prefilled.
   - Services pages send people to early access, not to a request.
   - Evidence: `phone-01-services`, `phone-03-details-empty`, `phone-04-details-availability`.
2. **A blocked plan line sits far from the action that is blocked.**
   - In a mixed plan with one unavailable service, Pool's "Remove" is about 1,600 CSS px above the disabled "Request service".
   - The bottom only says "Resolve each service above to submit."
   - Changing a cadence means going Back twice.
   - Evidence: `phone-05-review-blocked-plan`.
3. **Confirmation stops at a generic link.**
   - It ends with "View your requests". There is no link to each request, and no word on who acts next.
   - Detail lives in a dashboard dialog, not a page you can link to.
   - Evidence: `phone-07-confirmation`.

## Before and after, measured

Matched screens are in `screenshots/before/` and `screenshots/after/`, at the same viewports.

| Measure | Before | After |
|---|---|---|
| Where the first local price appears | Step 2, after the ZIP field (4th address field) | Step 1, next to the service |
| Required fields filled before you see availability (single fixed service) | Service plus ZIP on step 2 (1 typed field, after a step change) | 1: home size. ZIP is carried from Services; if it isn't, ZIP plus home size |
| Price and primary action visible without scrolling (phone, step 1) | Not checked; the price isn't on step 1 | Yes, both (automated check) |
| Steps to resolve a blocked plan item (phone) | Scroll about 1,600 px up, then Remove; a cadence change needs 2 Backs | 2 taps: bar shortcut, then Remove. Cadence and edits are inline or in a sheet, with no Back |
| After submitting | A generic "View your requests" | One card per request, showing who acts next, the reference, and checkout only when eligible |

Observed usability differences only. No conversion gain is projected.

## Layout exploration

Two mobile layouts were explored. They're shown at `#/compare` and in `screenshots/after/desktop-44-compare`.

- **Layout A, step pages with cards.** Keeps today's page-per-step structure. ZIP, address and availability come on step 2, and blocked lines and the action they block stay apart on review.
- **Layout B, the plan ledger (chosen).** ZIP sits at the top. Each service is one line with its status and price on the first row, and edits happen inline. A sticky bar names what needs a decision and carries the one primary action. On desktop the bar becomes a side summary.

Layout B is carried through on phone and desktop for ZIP entry, review and booking detail.

## Reusable components and behaviour

**Reused as they are:**
- Lifecycle states and labels (`serviceRequestStatus.ts`, `lifecycle.ts`, `status.tsx`)
- Availability outcome copy (`ServiceAvailabilityList`)
- Itemized quote terms and 24-hour expiry; approve and decline (declining doesn't cancel)
- CFG-006 cancel and reschedule tiers (`cancellation.ts`)
- `intakeCheckoutAllowed` eligibility; submission-key idempotency and lost-response retry
- A session draft per tab; recurring parent plus child visits with per-visit payment
- The "Request service" CTA

**New patterns, marked PROPOSAL in `styles.css`:**
- Plan line card with an inline cadence or price question
- "Preview · rechecked before you submit" tag
- Sticky action bar with a summary and an attention shortcut; it steps aside while the keyboard is open
- Refreshed-price notice with Accept
- Error summary with jump links
- A next-action block on detail ("who acts next" plus one primary action)
- Preferred/Confirmed and Preferred/Assigned qualifiers
- Policy sheets that show the fee or refund for this visit
- Requests grouped as Needs your answer (problems and soonest expiry first), Upcoming visits, Waiting on someone else, and Done
- Phone number collected with the address on step 2, so the review step has no required fields
- "What happens next" steps on each confirmation card
- A completion step where the homeowner confirms the visit or reports a problem (existing "Completion pending" state)

## Product decisions and server capabilities needed

These are things the prototype assumes and the authorities don't yet settle:

1. **Services to request entry** while booking is gated (`PUBLIC_BOOKING_OPEN = false`, early access). Owner decision on when Services links to `/request`.
2. **ZIP-level availability preview before the address.** `preview_service_request_selections` already takes only a ZIP, so this is a client change. Confirm it's acceptable to show prices before sign-in or admission.
3. **Checkout for multi-service plans after provider confirmation.** Today only a single fixed, non-quote request checks out at intake.
4. **A dedicated request detail route,** for example `/requests/[id]`, instead of the `/dashboard?job=` dialog.
5. **A homeowner request to change future visits.** Today the homeowner can only ask to stop; ops controls cadence, pause, skip and replace. Needs a new request type and an ops queue item.
6. **A homeowner-facing label for a revised quote.** `quote_revision` exists, but there's no homeowner copy or diff view.
7. **Refund wording when a paid request's provider is unable** and no replacement is accepted. Confirm against payment policy.
8. **Not used:** live calendar inventory or direct time booking (requests stay windows plus provider confirmation), and cross-device drafts (the draft stays in `sessionStorage` per tab).

## Smallest implementation slice

**Show local price and availability on step 1.** Move the ZIP into the service step, call the existing preview RPC once coverage is confirmed, and show the price, model and status on each line, using the existing outcome copy. This needs no schema or policy change beyond decision 2. Keep the existing draft, coverage check and submit unchanged.

## Proposed implementation order

1. **Availability and intake.** Depends on decisions 1–2 and the existing preview RPC.
   - ZIP on step 1 and line cards
   - Sticky bar with attention shortcut
   - Inline edit sheet and error summary
   - Final recheck with refreshed-price acceptance
   - Keyboard handling
   - Per-request confirmation cards
2. **Quote and checkout.** Depends on slice 1's line model, decision 3 and decision 6.
   - Quote review on detail, with the revision diff and expiry recovery
   - Checkout offered only when eligible
   - Payment-failed retry
3. **Booking management and recurring care.** Depends on decision 4, decision 5 for future-visit changes, decision 7, and the CFG-006 copy already in `cancellation.ts`.
   - Detail route with a next-action block
   - Reschedule and cancel sheets with the amounts for this visit
   - Provider-unable choices
   - Completed receipt and review
   - Plan versus visit separation

**Interactions that worked:** every walkthrough above ran end to end in the automated pass at phone width, and walkthroughs 1 and 3 also at desktop width. Back, Edit, Retry and next-action controls all work.

## Checks actually run

`capture/after.mjs` on Playwright Chromium against the local prototype:
**91 passed, 0 failed, 0 console errors.** Results are in `screenshots/after/results.json`; 62 screenshots.
`capture/_sweep.mjs` checked every route and step at 320 px and 390 px: no horizontal overflow, and no control under 44 px tall.

- Walkthroughs 1–6, including the scenario cases above, with assertions on price, status, focus and request counts
- axe (WCAG 2.0/2.1/2.2 A and AA) on step 1, details with errors, review, confirmation, revised quote, blocked plan, dashboard and booking detail: no violations
- No horizontal overflow at 390 px on step 1, details and review, or at 320 px on details and the dashboard
- Keyboard:
  - every tabbed control had a visible focus style (13 checked)
  - focus moves to the step heading on navigation, and to the error summary on errors
  - error links focus their field
  - fields carry `aria-describedby` and `aria-invalid`
  - sheets trap focus, and Escape returns focus
- On-screen keyboard emulated by shrinking the viewport to 390×500: the sticky bar steps aside, the focused field and its error aren't covered, and the primary action is back in reach after the keyboard closes

`capture/before.mjs` ran against a local `next build` / `next start` on port 3103, with Supabase stubbed by synthetic responses copied from `tests/e2e/request.spec.ts`.

**Not done:**
- no real phone or real on-screen keyboard
- no screen-reader pass
- no usability session with homeowners
- Geist not loaded
- no owner review yet

To re-run, start `serve.mjs` first:

```bash
PW_CHROMIUM=/opt/pw-browsers/chromium node prototypes/booking-redesign/capture/after.mjs
```

Leave out `PW_CHROMIUM` where the project's own Playwright browser is installed.

## Second review pass (2026-12-13)

A second review of the first version found and fixed these:

- **Sideways scrolling on a phone.** The details step overflowed by 24 px at 390 px, and every page overflowed at 320 px. The first pass only checked step 1 and review.
- **Undersized tap targets.** The cadence select (40 px) and "What's included" (32 px) are now 44 px.
- **Dashboard grouping.** Scheduled visits and the active plan were listed under "Needs you", so 8 of 10 requests looked urgent. They now sit under "Upcoming visits"; the six that need an answer are sorted with problems and the soonest expiry first, and each card says what happened and shows its expiry.
- **Status wording.** A ready quote said "Quote required" and a provider who couldn't take a request said "Matching". They now use the existing labels "Quote ready" and "Provider choice needed".
- **A required field on the review step.** The phone number was asked for at the moment of submitting. It moved to step 2.
- **Missing completion step.** The prototype skipped from scheduled to completed. The homeowner now confirms completion or reports a problem, as the existing lifecycle expects.
- **Confirmation wording.** "An eligible provider responds either way" was replaced with what paying now does and doesn't do, plus the steps that follow.
- **Recurring plan detail.** It showed "Visit: Not set" for a plan with a confirmed next visit, and the weekly visits fell on different weekdays.

## Third pass: proactive guidance and suggestions (2026-12-13)

Owner direction: guide the homeowner, suggest, and upsell where it helps providers earn more.
Every suggestion here is optional, priced, one tap to accept and one tap to decline ("No thanks"
is remembered for that request). Nothing is pre-selected and nothing blocks the primary action.

| Where | What the homeowner sees | Revenue lever |
|---|---|---|
| Step 1 | "Worth considering": related services available at their ZIP with a price, added to the same request in one tap | Larger request |
| Step 1 and review | For a one-time fixed service the homeowner didn't choose deliberately: the per-visit price of a regular plan | Recurring revenue |
| Review | One add-on they haven't taken, with its price | Larger ticket |
| Step 2 | A tip that a range of three or more days is easier for a provider to fit | Higher acceptance |
| Confirmation | "While you wait": related services at the same ZIP | Second request |
| Waiting | Each provider has up to four hours to answer an offer | Fewer support contacts |
| Scheduled visit | The exact time a change stops being free and a cancellation stops being fully refunded; "Add to this visit" asks the provider for an add-on | Fewer fees and surprises; larger ticket |
| After the visit | Confirm or report, with the deadlines below | Faster provider payout |
| Completed | "Keep it up with [provider]": the regular-plan price, plus one related service | Repeat and recurring revenue |
| My requests | A one-line summary of what needs an answer and the next visit | Faster answers |

### Completion and payout wording

The owner described the rule as 48 hours to confirm, with confirmation releasing the money. The
written authorities say something slightly different, and the prototype follows them:

- **48 hours** from the provider's completion is the window to report a problem (DEC-2026-009).
- **72 hours** without an answer sends the visit to Mercurius review (DEC-2026-006). An earlier automatic confirmation at 72 hours was removed.
- Funds become payout-eligible **48 hours after** the homeowner confirms (CFG, provider payout).

If the owner wants "48 hours to confirm, then released on confirmation", that is a change to these decisions and needs recording before implementation.

### New decisions these suggestions need

9. **Service pairings.** Which services are suggested together. The prototype uses a hand-written list; no "popular with others" claims are made because there is no data behind them.
10. **Adding to a confirmed visit.** A homeowner request for an add-on that the provider accepts or declines, with the price and payment changing only on acceptance. New server capability.
11. **Regular-plan pricing.** The per-visit prices shown are synthetic. Real cadence prices come from provider offers; the promotions gate stays closed, so no discounts are implied.
12. **Offer-window wording.** "Up to four hours to answer an offer" follows the exclusive four-hour offer rule. Confirm it is acceptable homeowner copy, given the rule against promising a universal response time.
13. **Suggestion frequency.** Whether a declined suggestion should stay declined across requests (the prototype remembers it for one request only).

## Next

Josh's design review of the prototype. After that, Codex sets the first slice and its
traceability entry before any change to `src/`.
