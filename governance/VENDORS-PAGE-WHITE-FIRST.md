# Vendors page: white-first recruitment page (TRACE-202) — 2026-12-24

**Owner instruction (2026-12-24):** refine `/vendors` to the supplied white-first mockup, with the approved Homeowners page (TRACE-201) as the authority for type, colour, spacing, buttons and icons; return a preview with desktop and mobile captures for approval before release.
**Status:** prototype for founder and Codex review. Not released, no pull request opened. Presentation, copy and page metadata only: no migration, no change to a rule, price, route, sign-in or analytics event.

## 1. What changed

| Section | Implementation |
|---|---|
| Hero | "Reach local homeowners, grow on your terms." in the Homeowners headline style ("your terms." never splits), the approved subhead, Apply as a provider (primary, `/vendors/apply`), See how it works (to `#how-it-works`), "Cape Coral, Fort Myers & greater Lee County", one image. |
| Terms row | Free to join, no setup fee or lead fees; commission from `STANDARD_COMMISSION_LABEL` on completed Marketplace jobs; accept or decline matched offers. Thin rules above and below. |
| What Mercurius handles for you. | One image and three points (storefront, one matched provider at a time, job updates and completion photos). Replaces the card strips. |
| Your Marketplace work, in one place. | One static, labelled illustration of the vendor portal: matched offer shown, public profile and job record described. No control. Link to the live directory, `/providers`. |
| As the Marketplace grows | Quote tools, route planning, business insights, community opportunities, each written as "would" or "could", with "These are plans, with no dates set" and the invitation limit. One image under the introduction (added 2026-12-24 on the owner's request for more images). |
| How to get started | Three steps (Apply; Set up your profile; Choose your jobs), the invitation line, and five answers under "Before you apply" (cost, requirements, approval and storefront review, matched offers, payout) as native `<details>`. |
| Closing | "Join the local provider network." with Apply as a provider beside one image (added with the one above). White, with a rule above. |

Removed: the tinted hero, the four benefit cards twice over, the dark "Smart Tools" band, the support and "What We Look For" sections, the green closing band, the pointer-following glow and the entrance animations. The five-step provider walkthrough of TRACE-200 (`ProviderWalkthrough.tsx`) is replaced by the three steps and the answers; its content is carried in §2. The page is now a server component with no script of its own and has its own title and description (`For vendors | Mercurius Marketplace`).

Shared component touched: `Header` shows "Apply as a provider" (to `/vendors/apply`) in place of "Join early access" on `/vendors` only, desktop and menu, as in the mockup.

## 2. Claims and their sources

| Claim | Source |
|---|---|
| Free to join, no setup fee; commission on completed jobs; tips are the provider's | `/vendors/apply` (hero and review step); `src/lib/commission.ts`; DEC-2026-067 |
| "No lead fees" | Owner instruction 2026-12-24. Consistent with the commission model (nothing is charged for an offer); the phrase itself is new. See D-2. |
| One provider at a time; up to four hours to accept or decline | CONFIGURATION-DECISIONS, Exclusivity; TRACE-200 wording |
| Application reviewed against network needs; portal invitation by email; Mercurius approves the profile before homeowners see it; approval does not guarantee jobs | TRACE-200 walkthrough wording, unchanged |
| License or registration, liability insurance, clean background check, equipment and transportation, phone or computer | The previous page's "What We Look For", shortened |
| Payout eligible 48 hours after homeowner confirmation unless on hold; weekly transfer; eligible date is not a transfer date; failed or unconfirmed transfers are not counted as paid | The previous page's payout text, unchanged; CONFIGURATION-DECISIONS, Provider payout |
| Homeowner booking opens by invitation; early offers may be limited | TRACE-200 |
| Quote tools, route planning, business insights, community opportunities | Owner instruction 2026-12-24. No authority defines them. See D-3. |

Not carried over: "Smart Job Matching" and the other tool cards, "Direct Platform Support", "Onboarding & Guidance". The subhead's "Mercurius support from setup through job follow-up" stands in for them.

## 3. Images

No approved or licensed production photograph exists for these scenes, and the Unsplash connector did not connect. Four images were generated with Higgsfield in the owner's account (1 credit each) by the implementer, following TRACE-201. Provenance: [`vendors-imagery-manifest.json`](../docs/imagery/vendors-imagery-manifest.json); crops from `scripts/build-services-page-imagery.mjs --set=vendors`. None shows a real person, business, home or job; all are captioned "Representative image". Sources are 1872 px wide, so the largest hero crop is 1560 px.

- **Hero and tradesperson:** generated without a specific instruction; the owner approved keeping them on 2026-12-24 ("Yes to keeping the two"). `approved_by_owner`.
- **Planning in a van and lawn-care closing:** generated after the owner asked for more images through the page ("Can we add more thru the page? ... Rest of page looks bland?"); the owner approved them on 2026-12-24 ("Approved"). `approved_by_owner`.

## 4. Deviations and decisions

- **D-1 Images (owner).** The brief asks for approved, licensed production photography; all four are AI-generated. The owner approved all four on 2026-12-24. Still open: confirm the Higgsfield commercial-use terms and whether the page should say the images are AI-generated (same question as TRACE-201 D-1). The lawn-care operator wears no eye protection.
- **D-2 "No lead fees" (owner, Codex).** New public fee wording. Confirm it as a standing commitment.
- **D-3 Growth items (owner).** Published as plans without dates. "Community opportunities" touches property-management and HOA work, which MPS §1 defers unless approved; the copy says "could" and "as partnerships open". Confirm the four items and this wording.
- **D-4 Page background.** Every section uses the site's page background token (`bg-background`), as on Homeowners. That token is a warm off-white, not `#fff`; cards are white. A pure white page would change the token for the whole site.
- **D-5 Active navigation.** The mockup shows the active header link in green with an underline. The shared header marks it with a neutral fill on every page, including Homeowners; not changed here.
- **D-6 Area wording.** "Cape Coral, Fort Myers and greater Lee County", as instructed. The launch area is all of Lee County (TRACE-200 D-5 is still open for the homeowner pages).
- **D-7 Portal preview is static.** The mockup's three tabs are drawn as one view with the other two described; the page has no script and the preview no control. Labelled "Illustrative preview, with made-up details".
- **D-8 Footer.** The shared footer stays; the mockup draws a one-line footer.
- **D-9 Preview deployment not created.** `vercel.json` disables deployments for every branch but `main` (DEC-2026-037). A local build and screenshots stand in.
- **For Codex:** the `Header` change; removal of `ProviderWalkthrough.tsx`, `PROVIDER_WALKTHROUGH_IMAGE` and their TRACE-200 tests and manifest entry; `build-services-page-imagery.mjs` gained the `vendors` set; the page title changed from the site default.

## 5. Evidence

`tests/unit/vendors-page.test.ts`; `tests/e2e/vendors.spec.ts` (axe and reflow at 320, 390, 768, 1024 and 1440 px, headline wrap, 44 px targets, heading and section order, destinations including the header, keyboard order, `<details>` by keyboard, preview holds no control, one background, layout shift). Run 2026-12-24 with the session's Chromium: vendors, homeowners and how-it-works specs 40 passed before the two later images, and the vendors spec 16 passed after them; unit 2309 passed; lint 0 errors; typecheck clean; build clean with the synthetic test environment. Screenshots: `docs/agent/evidence/trace202-vendors-white-first/`. Not checked: Safari, Firefox, a screen reader, a physical phone, dark theme by eye, the full browser suite.
