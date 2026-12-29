# How It Works walkthroughs (TRACE-200) — 2026-12-23

**Owner instruction (2026-12-23):** redesign `/how-it-works` as a homeowner walkthrough, reduce the overlapping section on `/homeowners` to an introduction that links to it, add a provider walkthrough to `/vendors`; one draft PR for design review.
**Status:** merged by the owner as `7393a23` (#344) on 2026-12-23 and live; Codex review open. Presentation and copy only: no migration, no change to a rule, price, URL, page title, description or analytics event.
**Superseded in part (TRACE-202, 2026-12-24):** the `/vendors#how-it-works` provider walkthrough was replaced by the three steps and answers on the white-first vendors page; its wording is carried there ([record](VENDORS-PAGE-WHITE-FIRST.md) §2).

## 1. What changed

| Page | Change |
|---|---|
| `/how-it-works` | Split hero with the `/services` hero's type, spacing and action hierarchy; "What you can do today" beside "How invitations work"; five steps that follow one example job, each saying what You, Provider and Mercurius do beside a labelled example screen; change, cancellation and support terms in short; one closing action. Join early access is primary and Browse services secondary, in the hero and the closing. The page is now a server component. |
| `/homeowners` | Only the "Getting Started" section: three short lines and one link to the walkthrough. Its extra Join early access button was removed because the page's closing section follows directly. |
| `/vendors` | New section `#how-it-works` after "Why Work With Mercurius?". Both "See How It Works" links open it and move keyboard focus to it. Apply to Join stays primary in the hero and is repeated in the section. |

Example screens (`ExampleCard`) are static, always labelled "Example", name no provider or customer and hold no control. The completion example shows a photo count, never a photo, so stock cannot read as finished work.

## 2. Claims and their sources

| Claim | Source |
|---|---|
| Browsing and early access are open; joining is not a booking, a place in line or a promise | R0 launch configuration; `src/lib/earlyAccessExperience.ts`, `/early-access` |
| Unavailable service shows "Not available yet in your area" | CFG-002, CFG-009; `src/components/ui/status.tsx` |
| Offered to one provider at a time, up to four hours; consent before offering beyond a chosen provider | `src/lib/offerStatus.ts` and the matching migrations |
| Itemized quote, reviewed by Mercurius, tax confirmed before approval, 24 hours, declining does not cancel | DEC-2026-045; `src/lib/quoteProposals.ts`, `HomeownerJobDetailDialog.tsx` |
| Appointment time recorded after acceptance; never called a "confirmed appointment" (MPS E1 open) | DEC-2026-007; `src/lib/appointments.ts` |
| Customer pays Mercurius; work starts only after payment | DEC-2026-050 A; migrations `20261113001000`, `20261120001000` |
| Completion photos; 48 hours to report an issue; review at 72 hours; silence never confirms | Phase 4 completion rules; `HomeownerJobDetailDialog.tsx` |
| Rescheduling and cancellation terms | `/reschedule-policy` (pinned by unit test) |
| Payout eligible 48 hours after confirmation unless on hold, weekly transfer; 10% of service subtotal; tips to provider | Launch configuration, DEC-2026-067; `src/lib/commission.ts` |

Example prices are invented and labelled so.

## 3. Photos

Recorded in [`how-it-works-imagery-manifest.json`](../docs/imagery/how-it-works-imagery-manifest.json). One new photo (Unsplash License): the hero street. Two reused from the approved library in new placements: the drywall photo and the pest-control technician. The owner approved the hero photo and the drywall placement on 2026-12-29 ("Approve both photos"). The pest-control placement left with the `/vendors` walkthrough in TRACE-202 and needs no approval.

## 4. Decisions for the owner and Codex

- **D-1 Photos.** Closed 2026-12-29: both remaining `/how-it-works` placements approved.
- **D-2 Commission.** The provider walkthrough states the 10% commission, already public on `/vendors/apply`. Keep it on `/vendors`?
- **D-3 "Vetted".** The word has no approved definition (MPS checklist G1 open), so neither walkthrough uses it. It remains on the homepage, pricing and another `/homeowners` section. "Clean background check" remains in the `/vendors` requirements and background-check wording on `/homeowners`. Define or remove.
- **D-4 Sourcing promises.** FAQ and pricing wording ("we'll work to source", "can still submit a request") conflicts with CFG-002 and CFG-009.
- **D-5 Area.** FAQ, footer and `/homeowners` name Cape Coral and Fort Myers; the launch area is all of Lee County.
- **D-6 "Few offers at first".** The section tells providers booking is by invitation, so expect few offers. Confirm the wording.
- **For Codex:** session replay is off on a URL with a fragment (`replayAllowed`), so it stops after a visitor uses the in-page link on `/vendors`. The click event is still sent with `/vendors` as its destination.

D-3 to D-5 concern copy outside this slice; nothing there was changed.

## 5. Evidence

Tests: `tests/unit/how-it-works.test.ts`, `tests/e2e/how-it-works.spec.ts` (axe and reflow at 320, 390, 768, 1024 and 1440 px, destinations, keyboard order and focus, header clearance, layout shift). Screenshots: `docs/agent/evidence/trace200-how-it-works/`. Not checked: Safari, Firefox, a screen reader, a physical phone.
