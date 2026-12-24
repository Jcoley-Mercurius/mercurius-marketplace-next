# Homeowners page: "A+ — Homeowner Lifestyle" (TRACE-201) — 2026-12-24

**Owner instruction (2026-12-24):** redesign `/homeowners` to the approved A+ concept (the left side of the supplied comparison; Concept C is not implemented); draft PR for founder review; no merge or production promotion without separate approval.
**Status:** prototype for founder and Codex review. Not released. Presentation, copy and page metadata only: no migration, no change to a rule, price, route, sign-in or analytics event.

## 1. What changed

| Section | Implementation |
|---|---|
| Hero | Split hero: "More time for the home you love.", Join early access (primary), Browse services, "Opening by invitation in Cape Coral & Fort Myers.", and a notice over the photo labelled "Example". |
| Home services, without the runaround | Two photos in one frame cut by a diagonal, beside the copy and two points. The diagonal keeps its angle at every width. |
| Featured services | Four-tile photographic mosaic on three parallel diagonals from 1024 px; below that two stacked tiles and a diagonal pair. Each tile links to its row on `/services` (`#service-<id>`), where the early-access or, for an invited account, request action lives. |
| Your home services, in one place | A static, labelled example of the homeowner account: dashboard section names, the shared `Status` component, four progress steps, a completion update with a representative photo, and the record line. No control. |
| Local professionals. Greater clarity. | Photo beside the application-review wording the page already carried. |
| Getting started | The three steps (Join early access; Receive your invitation; Request, approve and confirm) and the one link to `/how-it-works` (TRACE-200). |
| Closing | Full-width photo with "A better way to care for your home." and Join early access. |

Removed: the animated hero cards, the "Why Homeowners Love Us" card strip, the auto-rotating "What Homeowners Get" carousel and the pointer-following glow. The page is now a server component with no script of its own. It gained its own title and description (`For homeowners | Mercurius Marketplace`).

## 2. Claims and their sources

| Claim | Source |
|---|---|
| Join early access, invitation by area and service, free | `src/lib/earlyAccessExperience.ts`, `/early-access`; TRACE-200 wording |
| Mercurius coordinates provider matching, scheduling and job updates | The previous `/homeowners` hero; MPS lifecycle |
| Request, quote approval, appointment time, provider completion photos, homeowner confirms or reports an issue, record kept | [How It Works record](HOW-IT-WORKS-REDESIGN.md) §2 |
| Applications include license, insurance and background-check documentation for Mercurius to review | The previous `/homeowners` benefits text, unchanged |

Not used, although the mockup shows them: "curated network", "trusted marketplace", "reliable service". None has an approved definition.

## 3. Photos

No new photo was sourced. The Unsplash connector did not connect in the implementing session and the stock libraries' image hosts were outside its network allowlist; nothing was purchased or generated. Every slot reuses a file already in the repository and is `pending_owner_review` in this placement. Record and briefs for the five photos the design still needs: [`homeowners-imagery-manifest.json`](../docs/imagery/homeowners-imagery-manifest.json). Each slot is one constant in `src/lib/homeownersPage/imagery.ts`.

## 4. Deviations from A+ and decisions

- **D-1 Photography (owner).** Five stand-ins: hero has no people; the diagonal pair is two different homes; the mosaic photos are tighter crops with fewer people; the professionals photo has no homeowner; the closing photo is a street, not a waterfront at sunset. Supply or generate the missing photos, or approve the stand-ins.
- **D-2 No "before and after".** The pair is not labelled as a result, and a real before/after could read as Mercurius work, which the imagery rules forbid. Confirm how a true pair may be captioned.
- **D-3 Completion photo in the example.** TRACE-200 showed a photo count only. The brief asks for completion photography, so the example shows a photo captioned "Representative photo". Confirm.
- **D-4 Area wording.** The brief specifies Cape Coral and Fort Myers; the launch area is all of Lee County (TRACE-200 D-5, still open). The page and its description follow the brief.
- **D-5 `how-it-works-pro.jpg`.** Already on the homepage, with no recorded source or licence. Confirm its origin.
- **D-6 Examples are labelled.** The hero notice and the app preview carry the word "Example", which the mockup does not show, and the preview's labels are the product's own (Overview, Upcoming, Past Services, Invoices; "Completion pending") instead of the mockup's.
- **D-7 "Getting started" heading.** Kept as a visible heading above the three steps for heading order; the mockup has none.
- **D-8 Preview deployment not created.** `vercel.json` disables deployments for every branch but `main` because previews share the production database and email keys (DEC-2026-037). Screenshots stand in.
- **For Codex:** white text on a photo in the closing (a dark layer sits between; axe cannot measure contrast over an image); mosaic focus is an inset ring because the tiles are clipped; the page title changed from the site default.

## 5. Evidence

`tests/unit/homeowners-page.test.ts`; `tests/e2e/homeowners.spec.ts` (axe and reflow at 320, 390, 768, 1024 and 1440 px, heading and section order, destinations, keyboard order, example holds no control, layout shift); `tests/e2e/how-it-works.spec.ts` still passes. Screenshots: `docs/agent/evidence/trace201-homeowners-a-plus/`. Not checked: Safari, Firefox, a screen reader, a physical phone, dark theme by eye.
