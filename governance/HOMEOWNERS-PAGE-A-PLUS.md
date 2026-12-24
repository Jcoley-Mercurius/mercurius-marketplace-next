# Homeowners page: "A+ — Homeowner Lifestyle" (TRACE-201) — 2026-12-24

**Owner instruction (2026-12-24):** redesign `/homeowners` to the approved A+ concept (the left side of the supplied comparison; Concept C is not implemented); draft PR for founder review; no merge or production promotion without separate approval.
**Status:** released: the owner merged PR #345 to `main` on 2026-12-24 and approved the nine images the same day. Codex review is not recorded. Presentation, copy and page metadata only: no migration, no change to a rule, price, route, sign-in or analytics event.

## 1. What changed

| Section | Implementation |
|---|---|
| Hero | Split hero with a generated lifestyle image: "More time for the home you love.", Join early access (primary), Browse services, "Opening by invitation in Cape Coral & Fort Myers.", and a notice over the photo labelled "Example". |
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

## 3. Images

All nine images were generated with Higgsfield on the owner's instruction of 2026-12-24 ("generate the five missing photos with Higgsfield"), after no stock photo could be sourced: the Unsplash connector did not connect and the stock libraries' image hosts were outside the session's network allowlist. Nothing was purchased. The five slots need nine images because the diagonal pair takes two and the mosaic four. Provenance (job, checksum, crop, review state): [`homeowners-imagery-manifest.json`](../docs/imagery/homeowners-imagery-manifest.json). Crops are built by `scripts/build-services-page-imagery.mjs --set=homeowners`; each slot is one constant in `src/lib/homeownersPage/imagery.ts`. The page no longer uses any library photo or `how-it-works-pro.jpg`.

None shows a real person, home or job. Captions say "Representative image", never "photo". All nine are `approved_by_owner` (owner instruction 2026-12-24, after the owner merged PR #345).

## 4. Deviations from A+ and decisions

- **D-1 AI-generated images (owner).** The images are approved (2026-12-24). Still open: confirm the Higgsfield commercial-use terms for the account's plan, and decide whether the page should say the images are AI-generated. The people shown are synthetic and stand for homeowners and service professionals in general, not Mercurius providers or customers.
- **D-2 No "before and after".** The pair is two views of well-kept yards and is not labelled as a result; a before/after could read as Mercurius work, which the imagery rules forbid.
- **D-3 Completion image in the example.** TRACE-200 showed a photo count only. The brief asks for completion photography, so the example shows an image captioned "Representative image". Confirm.
- **D-4 Area wording.** The brief specifies Cape Coral and Fort Myers; the launch area is all of Lee County (TRACE-200 D-5, still open). The page and its description follow the brief.
- **D-5 Examples are labelled.** The hero notice and the app preview carry the word "Example", which the mockup does not show, and the preview's labels are the product's own (Overview, Upcoming, Past Services, Invoices; "Completion pending") instead of the mockup's.
- **D-6 "Getting started" heading.** Kept as a visible heading above the three steps for heading order; the mockup has none.
- **D-7 Preview deployment not created.** `vercel.json` disables deployments for every branch but `main` because previews share the production database and email keys (DEC-2026-037). Screenshots stand in.
- **For Codex:** white text on an image in the closing (a dark layer sits between; axe cannot measure contrast over an image); mosaic focus is an inset ring because the tiles are clipped; the page title changed from the site default; `build-services-page-imagery.mjs` gained the `homeowners` set and its crop roles.

## 5. Evidence

`tests/unit/homeowners-page.test.ts`; `tests/e2e/homeowners.spec.ts` (axe and reflow at 320, 390, 768, 1024 and 1440 px, heading and section order, destinations, keyboard order, example holds no control, layout shift); `tests/e2e/how-it-works.spec.ts` still passes. Screenshots: `docs/agent/evidence/trace201-homeowners-a-plus/`. Not checked: Safari, Firefox, a screen reader, a physical phone, dark theme by eye.
