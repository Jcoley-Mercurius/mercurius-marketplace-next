# Home page: "Homepage 2.0 — B+" (TRACE-215, provisional) — 2026-12-26

**Owner instruction (2026-12-26, Josh):** implement the founder-approved B+ home page on `/` from the supplied implementation prompt and handoff package (two canonical visuals, composition specification, ten approved images, placement register, QA matrix).
**Status:** implemented on branch `claude/festive-ritchie-wodjsn` as a **draft** pull request (#364). On 2026-12-26 the owner instructed the merge once CI is green ([OWNER-APPROVALS](OWNER-APPROVALS.md)); merging releases it (DEC-2026-037). The Codex exact-commit review and trace number confirmation are owed after release (§7). Not merged; merging to `main` releases (DEC-2026-037).
**Scope:** presentation, composition and discovery on one public route. No migration; no change to an API route, RPC, RLS policy, catalog rule, admission rule, price, fee, promotion, matching, payout, spotlight selection rule, analytics event, consent behaviour, shared header, shared footer or any other route.
**Trace number:** TRACE-215 is the next free number (TRACE-214 is taken by Plan Builder 2.0, PR #363) and is provisional until Codex confirms it. No DEC number is taken: the handoff's local ids (HP2-D01, HP2-D02, HP2-R01 to R10) are the owner's decisions and requirements for this slice.
**Base:** `main` `f4ac6e7717c8f4d0130e36bde0b0f33f6d2d6348` (PR #362, TRACE-213), with `main` `e1a5934` (PR #363, Plan Builder 2.0, TRACE-214) merged in afterwards. Captures and the performance comparison were taken before that merge; `npm run check` and the home, Plan Builder, early-access and white-surface browser suites were re-run after it.
**Supersedes:** the previous composition of `/` (hero, how-it-works steps, problem/solution, trust positioning, plan callout, spotlight cards, closing band). The handoff package, its mockups and its history are not committed (handoff README).

## 1. What changed

| # | Section | Implementation |
|---|---|---|
| 1 | Hero | `HeroSection.tsx`, now a server component with no entrance animation. Eyebrow, H1 "Local home services. One managed experience.", lead, **Join early access** (navy, `EARLY_ACCESS_CTA` → `EARLY_ACCESS_PATH`), **Explore services** → `/services`, area note, the hero image (the page's only eager image) and a three-item value rail. |
| 2 | Service discovery | `ServiceMosaic.tsx` + `src/lib/homePage/services.ts`. "What does your home need?" The tiles are the `/services` featured services (`featuredServices`, TRACE-161/205): same ids, catalog names and destinations. Four form the approved mosaic from 1024 px; fewer form an even row; none leaves the heading and **Browse all services**. Two columns below 1024 px, one below 340 px. |
| 3 | Managed difference | `ManagedDifference.tsx`. "More than finding a pro.", three rows, **See how Mercurius works** → `/how-it-works`. |
| 4 | Plan Builder gateway | `PlanBuilderCallout.tsx`. `id="bundle-builder"` kept; "Your home. Your plan."; **Build my home plan** → `/plan-builder` (green). The panel is static text labelled "Illustrative preview" and "Illustrative example · not a quote": no control, amount, cadence choice, ZIP, total or storage. The four-thumbnail rail shows from 1024 px only. |
| 5 | Local professionals | `LocalProfessionals.tsx`, `SpotlightProviders.tsx`, `src/lib/homePage/spotlight.ts`. "Meet the people behind the work.", **Find a Pro** → `/providers`, one representative image captioned "Representative image; not a listed provider.", and the governed rows (§3). |
| 6 | Pricing | `PricingClarity.tsx`. "Know what to expect before work begins.", two rows, **Explore pricing** → `/pricing`. No number. |
| 7 | Region | `LocalByDesign.tsx`. "Local by design.", the credited Cape Coral photograph (§4). |
| 8 | Vendors | `VendorGateway.tsx`. "Reach local homeowners, grow on your terms.", **Explore the vendor experience** → `/vendors` (green), **Apply as a provider** → `/vendors/apply` (shared label and path). |
| 9 | Closing | `FinalCTASection.tsx`. One bordered white panel, "A better home service experience starts here.", **Join early access** (navy), decorative photo. |
| 10 | Footer | Shared `Footer`, unchanged. |

`src/app/page.tsx` sets the route's title and description and renders per request (`dynamic = "force-dynamic"`, as `/services` does), so the service tiles in the first response name the current catalog. Shared pieces are in `HomeParts.tsx`. Surfaces are white, separated by a hairline rule and spacing (MDS §3.4, TRACE-213); navy is the early-access action, green the plan and vendor actions, coral only the eyebrow bar and the "Quote / coverage to resolve" label.

### Existing parts: kept, changed, replaced

| Part | Disposition |
|---|---|
| Shared `Header`, `Footer`, `MarketingShell`, skip link, consent, account menu | **Kept**, untouched |
| `EARLY_ACCESS_CTA`, `EARLY_ACCESS_PATH`, `featuredServices`, `serviceDetailHrefFor`, `serviceRowHref`, `readPublicCatalog`, `VENDOR_APPLY_CTA`/`PATH`, `buttonVariants`, image build script and `responsive()` | **Reused** |
| `HeroSection`, `PlanBuilderCallout`, `SpotlightProviders`, `FinalCTASection` | **Rewritten** in place |
| Spotlight selection (two reads, order, limit, listing intersection) | **Kept**; display changed (§3) |
| `HowItWorksSteps`, `ProblemSolutionSection`, `TrustPositioningSection`, `TestimonialsSection`, `ScrollReveal`, `NegotiatedRatesSection` | **Removed** (no other importer) |
| `scripts/build-services-page-imagery.mjs` | **Extended** with a `home` set and four roles |

## 2. Service tiles and states

| Catalog read | Result |
|---|---|
| All four featured services | Mosaic; names from the catalog; each links to its reviewed page, else its row on `/services` |
| Some missing | Missing ones are omitted, never substituted; even row |
| None of the four | Heading, **Browse all services**, and "Service availability varies by area and provider. The Services page lists the full catalog." |
| Read failed or timed out | The existing static fallback names (`fallbackPublicCatalog`), as on `/services` |

A tile states no price, supply, availability or booking action. Bookability stays with the destination pages and their admission rules; this page has no request link in any signed-in or signed-out state.

## 3. Provider rows

The selection rule is the existing one (TRACE-104) and is not changed: `featured_providers` where `is_active`, newest first, limit 4; then `r0_public_providers`; a placement shows only while its business is in the public listing. Two browser reads under the visitor's own access, none per row, no cache, no elevated access. The listing read is skipped when there are no placements.

| State | Shown |
|---|---|
| Loading | `role="status"` "Loading provider profiles" with a two-row placeholder |
| 1–4 rows | Name, the business's own logo or its initials, "View profile" → `/providers/<id>`; two columns from 640 px |
| No placements, or none listed | "Featured placements are currently being curated. Browse every provider currently available through Mercurius." + **Browse the provider directory** |
| Either read failed or unreadable | "Spotlight placements could not be confirmed right now. The provider directory remains the source of current public listings." + the same link |

No longer shown here: completed-job count (and its extra read), tier, headline, bio and badges. They remain on the directory and profile pages.

## 4. Images

Ten approved assets, fourteen placements from 1024 px (the four service photos repeat as plan thumbnails), ten below. Record: [`docs/imagery/home-imagery-manifest.json`](../docs/imagery/home-imagery-manifest.json); filled placement matrix: [`ASSET-PLACEMENT-MATRIX.csv`](../docs/agent/evidence/trace215-homepage-b-plus/ASSET-PLACEMENT-MATRIX.csv). Handoff checksums verified (`sha256sum -c`: all OK). Files are built to `public/images/home/` (37 WebP files, 2.8 MB) by `node scripts/build-services-page-imagery.mjs --set=home <sources>` at each source's own proportions; the page crops with the approved object positions. No stock image, regeneration or other page's photo is used.

- **Nine generated images** are captioned as representative and never presented as a provider, customer, home or completed work. The owner accepted them for this page on 2026-12-26 ([OWNER-APPROVALS](OWNER-APPROVALS.md)); the implementer has not read the generation account's terms (gate G-2, closed on the owner's statement).
- **Cape Coral aerial:** "Cape Coral, Florida" by David Wilson, CC BY 2.0, as recorded in the handoff. The page credits it with a link to the source and to the licence and states "Cropped and resized." **Source confirmed on 2026-12-26** from the Commons file record: 2816×2112, author David Wilson, CC BY 2.0, attribution required, SHA-1 `4fa4aa9608d0583d7dd8b231109072494d5a9679`. The file host answered 429 to this build environment, so the owner supplied the file in the conversation. The copy received is **2576×1932**: the same photograph, reduced and re-encoded in transit, so it does not match the Commons SHA-1. It matches the approved preview (mean difference 0.7 of 255 at 200×150). The page files (640, 960, 1440, 2080 px) are built from it; the largest size the page needs is 1950 px (gate G-1, closed with this difference recorded).
- **Sharpness of the two 766×510 photos (cleaning, pool)**, measured in Chromium ([`sharpness.txt`](../docs/agent/evidence/trace215-homepage-b-plus/sharpness.txt)): at 2× the tile needs 747 px at 1440 (source 766: adequate), 392 px at 390 (adequate), 794 px at 768 (1.04× enlargement) and 1081 px at 1023 (1.41× enlargement, the widest two-column layout). At 3×, 584 px at 390 (adequate) and 864 px at 320 single-column (1.13×). Adequate at the two approved design widths; soft on 2× tablets between about 780 and 1023 px. No replacement was made; the owner accepted them as measured on 2026-12-26 (gate G-3, closed).
- The aerial is not enlarged at any width or density measured.

## 5. Deviations from the approved visuals (accepted by the owner 2026-12-26)

| # | Item | Reason |
|---|---|---|
| D-1 | **Area wording.** The visuals say "Southwest Florida's managed marketplace", "Cape Coral & Fort Myers, Florida" and an "initial Marketplace focus" on those two cities. The page says "Lee County's managed marketplace", "Lee County, Florida", and "Mercurius serves Lee County, Florida, including Cape Coral and Fort Myers. Service availability varies by location and provider." The eyebrow "Rooted in Southwest Florida" is kept. | CFG-001 (all Lee County ZIPs) and the owner's instruction of the same day (TRACE-209, launch-readiness finding 6) replaced the two-city wording on the home hero with "Lee County, Florida". A higher authority conflicts with the composition's copy; the page follows the authority. Accepted by the owner 2026-12-26. |
| D-2 | Tile names are the catalog's ("Lawn Care", "House Cleaning", "Pool Service"), not the visuals' casing. | Names come from the catalog (HP2-R02). |
| D-3 | Header and footer are the shared ones, which differ from the shell drawn in the visuals. | Prompt: keep the shared shell. |
| D-4 | Provider rows carry the existing disclosure "Approved providers selected by Mercurius"; the visuals' business names and "listing examples" footnote are not published. | Real records only; review text is not published. |
| D-5 | Content width is the existing `container-wide` (1216 px at 1440) against about 1268 px in the visual. The page is 5,318 px tall at 1440 against about 4,940 px, and 8.0k px at 390 against about 6.3k px. | Shared container and the real header/footer; type scale from MDS. |
| D-6 | `/` is now rendered per request (was static). | Tiles must name the current catalog (as `/services`). |
| D-7 | Completed-job counts, tier, headline, bio and badges are no longer shown in the home page rows. | Approved row design: name, mark, profile link. |
| D-8 | The mosaic's desktop arrangement starts at 1024 px; 768 px shows the two-by-two grid. | Tiles are too narrow for the mosaic below 1024 px. |

## 6. Findings outside this slice

- **Geist is not applied on public pages (pre-existing, site-wide).** `--font-sans` is declared in `@theme` (on `:root`) as `var(--font-geist-sans)`, but that variable is set on `<body>`, so it does not resolve and text falls back to the system stack. Measured on `/`, `/services` and `/vendors`, on the base commit as well; the font file is downloaded and unused. Fixing it changes type on every page and its visual baselines, so it is not done here. **Decision needed:** a separate shared-shell slice. **Done** in TRACE-217 (provisional), on the owner's instruction of 2026-12-27.
- `public/how-it-works-pro.jpg` and `public/warranty-illustration.webp` may no longer be referenced. Left in place.
- `npm run check` needs `NEXT_PUBLIC_SUPABASE_URL` for its build step; without it the build stops (same on the base commit).

## 7. Gates

| Gate | Status | Note |
|---|---|---|
| MDS foundation | **REVIEW REQUIRED** | White surfaces, tokens, navy/green/coral roles verified by computed style. Geist is not applied site-wide (§6). |
| MDS fidelity | **PASS WITH APPROVED EXCEPTIONS** | Section-by-section comparison done at 1440 and 390; the owner accepted D-1 to D-8 on 2026-12-26. |
| MDS product quality | **REVIEW REQUIRED** | axe: no violations at 320 and 1440 and in the empty and error states; reflow at 320/390/768/1024/1440; keyboard order and focus; 44 px targets. Not checked: Safari, Firefox, a screen reader, a physical phone, 200%/400% zoom by hand. |
| MPS | **PASS WITH APPROVED EXCEPTIONS** | No product rule changed. D-1 accepted by the owner. |
| MTS | **PASS WITH APPROVED EXCEPTIONS** | Checks pass (PR evidence). The aerial source is a 2576 px copy of the original. Codex review owed. |

Open gates:

- **G-1:** closed 2026-12-26. Source, author, licence and attribution confirmed; rebuilt from the owner-supplied 2576×1932 copy (not byte-identical to the 2816×2112 Commons file).
- **G-2:** closed on the owner's statement of 2026-12-26.
- **G-3:** closed; accepted as measured, 2026-12-26.
- **G-4:** closed; the owner accepted D-1 to D-8 on 2026-12-26 (the reading of that statement is recorded in OWNER-APPROVALS).
- **G-5 (open):** Codex exact-commit review and trace number confirmation, owed after release on the owner's instruction.
- **G-6:** closed; the owner instructed the merge once CI is green, 2026-12-26. PR #363 (TRACE-214) merged first; its records and the Plan Builder test are reconciled in this branch.

## 8. Evidence

Folder: [`docs/agent/evidence/trace215-homepage-b-plus/`](../docs/agent/evidence/trace215-homepage-b-plus/) — before and after captures at 320, 390, 768 and 1440; filled QA matrix and placement matrix; performance comparison; sharpness measurements. Tests: `tests/unit/home-page.test.ts`, `tests/e2e/home.spec.ts`, and the home-page case in `tests/e2e/plan-builder.spec.ts`. All browser evidence uses the synthetic fixture server and mocked reads; no production account, data or request was used. Commands and counts are in the pull request.
