# Launch readiness: public experience findings

**Status:** tracker. Opened 2026-12-26 from a read-only sweep of the signed-out public pages at commit `687bd50`, against the six items the owner named. January 4 is a tentative readiness target, not a launch date (owner, 2026-12-26). The "January 4 launch experience audit" document itself was not found in the repository; this tracker reconciles against the owner's list, not that document.

Fixed items were fixed on the owner's instruction (2026-12-26): "Fix the support hours and FAQ wording findings" and "Fix the service-area and home page sourcing wording too". Open items are recorded, not scheduled; they do not widen the redesign.

| # | Area | Finding | Where | Authority | State |
|---|---|---|---|---|---|
| 1 | Support hours | Hours shown as Mon–Fri 8am–6pm and Saturday 9am–2pm "EST" | `src/app/contact/page.tsx` | CFG-010 | **Fixed** (TRACE-209): Monday–Friday, 9 a.m.–5 p.m. Eastern Time |
| 2 | Support hours | "We respond within 24 hours" beside "within 1 business day" | `src/app/contact/page.tsx` | CFG-010 | **Fixed** (TRACE-209) |
| 3 | Invitation-only | FAQ said visitors can submit a request and that Mercurius may source a provider | `src/app/faq/page.tsx` | CFG-002 ("Do not claim active sourcing"), CFG-014 | **Fixed** (TRACE-209) |
| 4 | Invitation-only | FAQ wording "quote or matching required" / "quote or provider match" differs from the labels the site shows | `src/app/faq/page.tsx` | CFG-002 | **Fixed** (TRACE-209). `src/app/terms/page.tsx` still says "matching required": open, legal text |
| 5 | Invitation-only | Sourcing claims in `NegotiatedRatesSection` ("our team can source a qualified local pro", "ask us to source", "an honest sourcing path") | `src/components/home/NegotiatedRatesSection.tsx` | CFG-002 | **Fixed in the file** (TRACE-209). The component has no importers, so it is not rendered on the home page or anywhere else: no visitor saw these lines. Found by the independent review of `514c103`; candidate for removal as dead code |
| 6 | Service area | "Cape Coral & Fort Myers" and "Southwest Florida" where the approved area is all of Lee County | footer, home hero, homeowners hero and description, contact, FAQ, terms, privacy | CFG-001 | **Fixed** (TRACE-209). Terms and Privacy opening sentence changed; owner to confirm the legal pages |
| 7 | Invitation-only | Plan builder shows "Available now" / "Available in {zip}" to signed-out visitors and "ask to be notified in the request" | `src/components/planning/PlanBuilder.tsx` | CFG-014 | Open |
| 8 | Invitation-only | Home steps say "before you book" with no mention of invitation | `src/components/home/HowItWorksSteps.tsx` | CFG-014 | Open |
| 9 | Recurring pricing units | Monthly shown as "/month" on Pricing and Services; other cadences are per visit; profiles say "monthly, per visit" | `src/lib/pricingPage/model.ts`, `src/lib/servicesPage/catalog.ts` | DEC-2026-048 | Open. Not verified that the hosted monthly figure is a per-visit amount |
| 10 | Recurring pricing units | Plan builder words per-visit prices as "per week / per month" totals; four separate formatters | `src/components/planning/PlanBuilder.tsx` | DEC-2026-048 | Open |
| 11 | Service counts | "Browse from 40+ home services" is hard-coded (seed catalogue plus migration: 49; hosted count not verified) | `src/components/home/HowItWorksSteps.tsx` | — | Open |
| 12 | Early Access preselection | Three Find a Pro buttons do not pass the active service filter | `FindAProDirectory.tsx`, `FindAProClosing.tsx` | — | **Fixed** (TRACE-212): the closing, unavailable and growing-network links carry the service named in the address |
| 13 | Accessibility tests | No automated axe or reflow check on `/contact`, `/faq`, `/terms`, `/privacy`, `/register`, `/login`, `/forgot-password` | `tests/e2e/light-only.spec.ts` | MDS §8 | Open in part: `/register` and `/login` (and `/login/vendor`) covered by `tests/e2e/auth-entry.spec.ts` (TRACE-219 P1); `/contact` and `/faq` by TRACE-218 |
| 14 | Dead code | `MarketingCta` ("Get started today") has no importers | `src/components/marketing/MarketingShell.tsx` | — | Open, low |
| 15 | Route protection | The request proxy matches `/admin` and `/vendor` only; homeowner pages rely on the client layout redirect. MTS asks for homeowner routes to be protected server-side as well. Recorded as a difference between source and blueprint during the TRACE-219 preflight (G7). Not shown to expose data: RLS and RPC checks were not examined in that work | `src/proxy.ts` (`config.matcher`), `src/app/(homeowner)/layout.tsx` | MTS "Protect homeowner routes server-side as well as admin/vendor routes" | Open, needs MTS review |

Checked and consistent: Early Access `?service=` handling and validation; "Booking is opening by invitation" on home, services, pricing, providers, homeowners, how-it-works, vendors, register, service detail and profiles; support wording on How It Works, the request confirmation and the support centre; all other counts are derived from data; no "Book now" or instant-booking wording.

Not verified: hosted data, Safari, Firefox, screen reader, the signed-out `/request` closed state.
